import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { authRequestHeaders, roleDashboards, signInError, signInUrl } from '../../lms-frontend/src/data/auth.js'
import { createApp } from '../src/app.js'
import { authStore } from '../src/authStore.js'
import { createPool } from '../src/db.js'
import { hashPassword } from '../src/password.js'

const origin = 'https://lms.example.test'
const password = ' fixture passphrase with spaces '
const roles = Object.keys(roleDashboards)

async function openApp(context, store) {
  const app = createApp({
    auth: {
      store,
      publicOrigins: [origin],
      secure: true,
      frontendIndex: fileURLToPath(new URL('../../lms-frontend/index.html', import.meta.url)),
    },
  })
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  context.after(() => new Promise((resolve) => server.close(resolve)))
  const base = 'http://127.0.0.1:' + server.address().port
  return (path, options) => fetch(base + path, { redirect: 'manual', ...options })
}

function post(path, request, body, options = {}) {
  return request('/api/v1/auth/' + path, {
    method: 'POST',
    headers: {
      Origin: origin, ...authRequestHeaders, 'Content-Type': 'application/json', ...options,
    },
    body: body && JSON.stringify(body),
  })
}

test('session mutations require a trusted origin and the LMS request header', async (context) => {
  const blocked = () => assert.fail('An untrusted origin reached the session store')
  const request = await openApp(context, { signIn: blocked, signOut: blocked })
  const signIn = { email: 'student@example.test', password, role: 'student' }
  assert.equal((await post('sign-in', request, signIn, { Origin: 'https://elsewhere.example.test' })).status, 403)
  assert.equal((await post('sign-in', request, signIn, { 'X-LMS-Request': '' })).status, 403)
  assert.equal((await post('sign-out', request, null, { Origin: '' })).status, 403)
  const invalid = await post('sign-in', request, { ...signIn, role: 'owner' })
  assert.equal(invalid.status, 401)
  assert.deepEqual(await invalid.json(), { message: signInError })
})

test('PostgreSQL verifies all roles, protects dashboard documents and data, and revokes sessions', {
  skip: process.env.LMS_AUTH_DB_TEST !== '1',
}, async (context) => {
  const pool = createPool()
  context.after(() => pool.end())
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('CREATE TEMP TABLE registrations (LIKE public.registrations INCLUDING ALL) ON COMMIT DROP')
    await client.query('ALTER TABLE pg_temp.registrations DROP COLUMN IF EXISTS authorized_role')
    const hash = await hashPassword(password)
    await client.query(`INSERT INTO pg_temp.registrations (name, email, course, user_type, password_hash)
      VALUES ('Requested Admin', 'request@example.test', 'mean', 'admin', $1)`, [hash])
    const migration = await readFile(new URL('../migrations/003_auth_sessions.sql', import.meta.url), 'utf8')
    const tempMigration = migration.replaceAll('public.', 'pg_temp.')
      .replace('CREATE TABLE IF NOT EXISTS', 'CREATE TEMP TABLE IF NOT EXISTS')
      .replace(/^BEGIN;/, '').replace(/COMMIT;\s*$/, '')
    await client.query(tempMigration)
    await client.query(tempMigration)
    const { rows: [legacy] } = await client.query('SELECT authorized_role FROM pg_temp.registrations')
    assert.equal(legacy.authorized_role, null)
    for (const role of roles) {
      await client.query(`INSERT INTO pg_temp.registrations (name, email, course, user_type, password_hash, authorized_role)
        VALUES ($1, $2, 'mean', $4, $3, $4)`, [role, role + '@example.test', hash, role])
    }
    await client.query(`INSERT INTO pg_temp.registrations (name, email, course, user_type, password_hash, authorized_role)
      VALUES ('Mismatched Role', 'mismatch@example.test', 'mean', 'student', $1, 'admin')`, [hash])

    const request = await openApp(context, authStore({
      query: (sql, values) => client.query(sql.replaceAll('public.', 'pg_temp.'), values),
    }))
    for (const role of roles) {
      const api = '/api/v1/dashboards/' + role
      const page = roleDashboards[role].path
      assert.equal((await request(api)).status, 401)
      const redirect = await request(page)
      assert.equal(redirect.status, 303)
      assert.equal(redirect.headers.get('location'), signInUrl)
    }

    const student = { email: ' Student@Example.Test ', password, role: 'student' }
    for (const invalid of [
      { ...student, password: password.trim() },
      { ...student, role: 'admin' },
      { ...student, email: 'missing@example.test' },
      { ...student, email: 'request@example.test', role: 'admin' },
      { ...student, email: 'mismatch@example.test', role: 'admin' },
      { ...student, email: 'mismatch@example.test', role: 'student' },
    ]) {
      const response = await post('sign-in', request, invalid)
      assert.equal(response.status, 401)
      assert.deepEqual(await response.json(), { message: signInError })
      assert.equal(response.headers.has('set-cookie'), false)
    }

    for (const role of roles) {
      const login = role === 'student' ? student : { email: role + '@example.test', password, role }
      const started = await post('sign-in', request, login)
      assert.equal(started.status, 200)
      assert.deepEqual(await started.json(), { role })
      assert.equal(started.headers.get('cache-control'), 'no-store')
      const attributes = started.headers.get('set-cookie')
      assert.ok(attributes.startsWith('__Host-lms-session='))
      for (const flag of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']) assert.ok(attributes.includes(flag))
      assert.ok(!attributes.includes('Domain='))
      const Cookie = attributes.split(';')[0]
      const options = { headers: { Cookie } }

      const api = '/api/v1/dashboards/' + role
      const page = roleDashboards[role].path
      const permitted = await request(api, options)
      assert.equal(permitted.status, 200)
      assert.deepEqual(await permitted.json(), {
        title: roleDashboards[role].title, message: 'Dashboard creation in progress.',
      })
      const document = await request(page, options)
      assert.equal(document.status, 200)
      assert.equal(document.headers.get('cache-control'), 'no-store')
      const deniedRole = roles.find((other) => other !== role)
      assert.equal((await request('/api/v1/dashboards/' + deniedRole, options)).status, 403)
      assert.equal((await request(roleDashboards[deniedRole].path, options)).headers.get('location'), page)

      const renewed = await post('sign-in', request, login, { Cookie })
      assert.equal(renewed.status, 200)
      const newCookie = renewed.headers.get('set-cookie').split(';')[0]
      assert.ok(newCookie !== Cookie)
      assert.equal((await request(api, options)).status, 401)
      const { rows: [storedSession] } = await client.query('SELECT token_hash FROM pg_temp.lms_sessions WHERE role = $1', [role])
      assert.ok(/^[0-9a-f]{64}$/.test(storedSession.token_hash) && !newCookie.includes(storedSession.token_hash))
      const ended = await post('sign-out', request, null, { Cookie: newCookie })
      assert.equal(ended.status, 204)
      assert.ok(ended.headers.get('set-cookie').includes('Expires=Thu, 01 Jan 1970'))
      assert.equal((await request(api, { headers: { Cookie: newCookie } })).status, 401)
    }

    const expired = await post('sign-in', request, student)
    assert.equal(expired.status, 200)
    const expiredCookie = expired.headers.get('set-cookie').split(';')[0]
    await client.query('UPDATE pg_temp.lms_sessions SET expires_at = now()')
    assert.equal((await request('/api/v1/dashboards/student', { headers: { Cookie: expiredCookie } })).status, 401)

    const signedIn = await post('sign-in', request, student)
    assert.equal(signedIn.status, 200)
    const sessionCookie = signedIn.headers.get('set-cookie').split(';')[0]
    await client.query("UPDATE pg_temp.registrations SET user_type = 'faculty' WHERE email = 'student@example.test'")
    assert.equal((await request('/api/v1/dashboards/student', { headers: { Cookie: sessionCookie } })).status, 401)
  } finally {
    await client.query('ROLLBACK').finally(() => client.release())
  }
})
