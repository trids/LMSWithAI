import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { createApp } from '../src/app.js'
import { createPool, registrationStore } from '../src/db.js'
import { matchesPassword } from '../src/password.js'

const password = ' a test passphrase with spaces '
const valid = {
  name: 'Example Learner', email: 'learner@example.com', course: 'mean', location: 'Pune',
  password, requestedUserType: 'student', remark: null,
}
const requestId = '080ecc07-bd9d-4e65-a3d9-fc82c74ba06e'

async function openApi(context, saveRegistration) {
  const server = createApp({ saveRegistration }).listen(0, '127.0.0.1')
  await once(server, 'listening')
  context.after(() => new Promise((resolve) => server.close(resolve)))
  return `http://127.0.0.1:${server.address().port}/api/v1/registrations`
}

function submit(url, values, key = requestId) {
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify(values),
  })
}

test('invalid fields are reported and never reach the registration store', async (context) => {
  const url = await openApi(context, () => assert.fail('Invalid registration reached the database'))
  const invalid = [
    { input: { ...valid, name: ' ', email: 'wrong', course: 'unknown', location: 7 }, fields: ['name', 'email', 'course', 'location'] },
    { input: {}, fields: ['name', 'email', 'password', 'requestedUserType', 'course'] },
    { input: { ...valid, email: 'user@domain' }, fields: ['email'] },
    { input: { ...valid, password: '', requestedUserType: 'owner', remark: 'x'.repeat(501) },
      fields: ['password', 'requestedUserType', 'remark'] },
    { input: { ...valid, password: 'x'.repeat(129), requestedUserType: ['admin'], remark: 4 },
      fields: ['password', 'requestedUserType', 'remark'] },
    { input: { ...valid, password: 'long enough\0 but invalid', remark: 'invalid\0remark' }, fields: ['password', 'remark'] },
    { input: { ...valid, password: ' '.repeat(15) }, fields: ['password'] },
  ]
  for (const { input, fields } of invalid) {
    const response = await submit(url, input)
    assert.equal(response.status, 422)
    assert.deepEqual(Object.keys((await response.json()).errors), fields)
  }
})

test('normalizes text and keeps supported user types as requests without granting privileges', async (context) => {
  const calls = []
  const url = await openApi(context, (values, key) => {
    calls.push({ values, key })
    return { id: String(calls.length), created: true }
  })
  for (const [course, requestedUserType] of [['mean', 'student'], ['mern', 'faculty'], ['full-stack', 'admin']]) {
    const response = await submit(url, {
      ...valid, name: ' Example Learner ', course, location: '  ', requestedUserType,
      remark: '  Please send course dates.  ', role: 'admin', isAdmin: true,
    })
    assert.equal(response.status, 201)
    assert.deepEqual(await response.json(), { registrationId: String(calls.length) })
    assert.equal(response.headers.has('set-cookie'), false)
    const { values: { password: receivedPassword, ...fields }, key } = calls.at(-1)
    assert.ok(receivedPassword === password, 'Password whitespace is preserved')
    const { password: _password, ...expected } = valid
    assert.deepEqual(fields, { ...expected, course, location: null, requestedUserType, remark: 'Please send course dates.' })
    assert.equal(key, requestId)
  }
})

test('returns the prior reference on a matching replay and rejects a reused reference for different data', async (context) => {
  const url = await openApi(context, ({ course }) => ({ id: course === 'mean' ? '9' : undefined, created: false }))
  const replay = await submit(url, valid)
  assert.equal(replay.status, 200)
  assert.deepEqual(await replay.json(), { registrationId: '9' })
  assert.equal((await submit(url, { ...valid, course: 'mern' })).status, 409)
})

test('reports database downtime without returning internal error details', async (context) => {
  const url = await openApi(context, () => { throw new Error('internal connection details') })
  const response = await submit(url, valid)
  assert.equal(response.status, 503)
  assert.deepEqual(await response.json(), { message: 'Registration is temporarily unavailable. Please try again shortly.' })
})

test('rejects malformed JSON and invalid submission references', async (context) => {
  const url = await openApi(context, () => assert.fail('Invalid request reached the database'))
  const malformed = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{',
  })
  assert.equal(malformed.status, 400)
  assert.deepEqual(await malformed.json(), { message: 'Send valid registration data as JSON.' })
  assert.equal((await submit(url, valid, 'not-a-uuid')).status, 400)
})

test('PostgreSQL preserves legacy rows and stores salted hashes for new requests', {
  skip: process.env.LMS_REGISTRATION_DB_TEST !== '1',
}, async (context) => {
  const pool = createPool()
  context.after(() => pool.end())
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('CREATE TEMP TABLE registrations (LIKE public.registrations INCLUDING ALL) ON COMMIT DROP')
    await client.query(`ALTER TABLE pg_temp.registrations
      DROP COLUMN IF EXISTS password_hash, DROP COLUMN IF EXISTS user_type, DROP COLUMN IF EXISTS remark`)
    const legacyKey = randomUUID()
    const legacyFields = [legacyKey, valid.name, valid.email, valid.course, valid.location]
    const legacy = await client.query(`INSERT INTO pg_temp.registrations (request_id, name, email, course, location)
      VALUES ($1, $2, $3, $4, $5) RETURNING *`, legacyFields)

    const migration = await readFile(new URL('../migrations/002_registration_fields.sql', import.meta.url), 'utf8')
    const tempMigration = migration.replaceAll('public.registrations', 'pg_temp.registrations')
      .replace(/^BEGIN;/, '').replace(/COMMIT;\s*$/, '')
    await client.query(tempMigration)
    await client.query(tempMigration)
    const preserved = await client.query('SELECT * FROM pg_temp.registrations')
    assert.deepEqual(preserved.rows, [{ ...legacy.rows[0], password_hash: null, user_type: 'student', remark: null }])

    const url = await openApi(context, registrationStore({
      query: (sql, parameters) => client.query(sql.replaceAll('public.registrations', 'pg_temp.registrations'), parameters),
    }))
    const values = { ...valid, requestedUserType: 'admin', remark: 'Evening classes' }
    const created = await submit(url, values)
    assert.equal(created.status, 201)
    const { rows: [stored] } = await client.query('SELECT id::text, password_hash, user_type, remark FROM pg_temp.registrations WHERE request_id = $1', [requestId])
    assert.deepEqual(await created.json(), { registrationId: stored.id })
    assert.equal(created.headers.has('set-cookie'), false)
    assert.equal(stored.user_type, 'admin')
    assert.equal(stored.remark, values.remark)
    assert.ok(stored.password_hash !== password && await matchesPassword(password, stored.password_hash), 'Stored value is a verifiable hash')

    const replay = await submit(url, values)
    assert.equal(replay.status, 200)
    assert.deepEqual(await replay.json(), { registrationId: stored.id })
    assert.equal((await submit(url, { ...values, password: password.trim() })).status, 409)
    assert.equal((await submit(url, { ...values, requestedUserType: 'faculty' })).status, 409)
    assert.equal((await submit(url, { ...values, remark: '' })).status, 409)
    assert.equal((await submit(url, valid, legacyKey)).status, 409)

    const secondKey = randomUUID()
    assert.equal((await submit(url, valid, secondKey)).status, 201)
    const { rows: [second] } = await client.query('SELECT password_hash, remark FROM pg_temp.registrations WHERE request_id = $1', [secondKey])
    assert.ok(second.password_hash !== stored.password_hash, 'Identical passwords have different hashes')
    assert.equal(second.remark, null)

    const shortKey = randomUUID()
    const shortPassword = 't'
    assert.equal((await submit(url, { ...valid, password: shortPassword }, shortKey)).status, 201)
    const { rows: [short] } = await client.query('SELECT password_hash FROM pg_temp.registrations WHERE request_id = $1', [shortKey])
    assert.ok(await matchesPassword(shortPassword, short.password_hash), 'The one-character password is hashed')
    const count = await client.query('SELECT count(*)::int AS total FROM pg_temp.registrations')
    assert.equal(count.rows[0].total, 4)
  } finally {
    await client.query('ROLLBACK').finally(() => client.release())
  }
})
