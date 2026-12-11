import pg from 'pg'
import { hashPassword, matchesPassword } from './password.js'

export function createPool() {
  if (!process.env.PGDATABASE || !process.env.PGUSER) {
    throw new Error('Set PGDATABASE and PGUSER before connecting to PostgreSQL.')
  }

  const pool = new pg.Pool({
    connectionTimeoutMillis: 3000,
    statement_timeout: 5000,
    max: 5,
  })
  pool.on('error', () => console.error('The registration database connection was interrupted.'))
  return pool
}

export function registrationStore(pool) {
  return async function saveRegistration({ name, email, course, location, password, requestedUserType, remark }, requestId) {
    const fields = [requestId, name, email, course, location, requestedUserType, remark]
    const passwordHash = await hashPassword(password)
    const inserted = await pool.query(
      `INSERT INTO public.registrations (request_id, name, email, course, location, user_type, remark, password_hash)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (request_id) DO NOTHING
       RETURNING id::text`,
      [...fields, passwordHash],
    )
    if (inserted.rowCount === 1) return { id: inserted.rows[0].id, created: true }

    const existing = await pool.query(
      `SELECT id::text, password_hash FROM public.registrations
       WHERE request_id = $1 AND name = $2 AND email = $3 AND course = $4
         AND location IS NOT DISTINCT FROM $5 AND user_type = $6
         AND remark IS NOT DISTINCT FROM $7`,
      fields,
    )
    const previous = existing.rows[0]
    const matches = previous && await matchesPassword(password, previous.password_hash)
    return { id: matches ? previous.id : undefined, created: false }
  }
}
