import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import { createApp } from '../src/app.js'
import { createPool } from '../src/db.js'
import { registrationReportStore } from '../src/registrationReport.js'

async function openDashboard(context, getRegistrationReport) {
  const server = createApp({ getRegistrationReport }).listen(0, '127.0.0.1')
  await once(server, 'listening')
  context.after(() => new Promise((resolve) => server.close(resolve)))
  return `http://127.0.0.1:${server.address().port}/api/v1/dashboard/registrations`
}

test('the public dashboard returns the aggregate response and no contact fields', async (context) => {
  const report = { total: 2, byCourse: [{ label: 'MERN Stack', count: 2 }], byLocation: [{ label: 'Pune', count: 2 }] }
  const url = await openDashboard(context, () => ({ ...report, email: 'hidden@example.com' }))
  const response = await fetch(url)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await response.json(), report)
})

test('database errors return a retryable dashboard response without connection details', async (context) => {
  const url = await openDashboard(context, () => { throw new Error('private connection details') })
  const response = await fetch(url)
  assert.equal(response.status, 503)
  assert.deepEqual(await response.json(), {
    message: 'The registration dashboard is temporarily unavailable. Please try again shortly.',
  })
})

test('PostgreSQL counts rows, preserves location variants, and handles ties and empty data', {
  skip: process.env.LMS_DASHBOARD_DB_TEST !== '1',
}, async (context) => {
  const pool = createPool()
  const client = await pool.connect()
  context.after(async () => {
    await client.query('ROLLBACK')
    client.release()
    await pool.end()
  })
  await client.query('BEGIN')
  await client.query('CREATE TEMP TABLE registrations (name text, course text, location text) ON COMMIT DROP')

  // Use the production aggregation against connection-local fixtures, leaving the public table untouched.
  const report = registrationReportStore({
    query: (sql) => client.query(sql.replace('public.registrations', 'pg_temp.registrations')),
  })
  assert.deepEqual(await report(), { total: 0, byCourse: [], byLocation: [] })

  const fixtures = [
    ['Learner A', 'mern', 'Pune'],
    ['Learner B', 'mern', 'Pune'],
    ['Learner C', 'mern', null],
    ['Learner D', 'react-fundamentals', ' pune '],
    ['Learner E', 'react-fundamentals', ' pune '],
    ['Learner F', 'react-fundamentals', ' \t '],
    ['Learner G', 'legacy-one', 'learner g'],
    ['Learner H', 'legacy-two', 'contact@example.com'],
  ]
  for (const fields of fixtures) {
    await client.query('INSERT INTO pg_temp.registrations (name, course, location) VALUES ($1, $2, $3)', fields)
  }
  assert.deepEqual(await report(), {
    total: fixtures.length,
    byCourse: [
      { label: 'MERN Stack', count: 3 },
      { label: 'React Fundamentals', count: 3 },
      { label: 'Unlisted course', count: 2 },
    ],
    byLocation: [
      { label: ' pune ', count: 2 },
      { label: 'Not specified', count: 2 },
      { label: 'Pune', count: 2 },
      { label: 'Withheld location', count: 2 },
    ],
  })
})
