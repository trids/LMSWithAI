import { readFile } from 'node:fs/promises'
import { createPool } from './db.js'

const pool = createPool()

try {
  for (const migration of ['001_registrations.sql', '002_registration_fields.sql', '003_auth_sessions.sql']) {
    const sql = await readFile(new URL('../migrations/' + migration, import.meta.url), 'utf8')
    await pool.query(sql)
  }
  console.log('LMS database migrations applied.')
} catch (error) {
  const hint = error.code === '28P01'
    ? 'Check the PostgreSQL login settings.'
    : 'Check the PostgreSQL connection, schema, and migration permissions.'
  console.error(`Could not prepare the registration table. ${hint}`)
  process.exitCode = 1
} finally {
  await pool.end()
}
