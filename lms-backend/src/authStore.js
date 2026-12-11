import { createHash } from 'node:crypto'
import { dummyPasswordHash, matchesPassword } from './password.js'

export const sessionLifetime = 8 * 60 * 60

function tokenHash(token) {
  return token ? createHash('sha256').update(token).digest('hex') : null
}

export function authStore(pool) {
  return {
    async signIn({ email, password, role }, token, oldToken) {
      const { rows: [account] } = await pool.query(
        `SELECT id, authorized_role, password_hash FROM public.registrations
         WHERE lower(btrim(email)) = $1 AND authorized_role IS NOT NULL AND user_type = authorized_role`,
        [email],
      )
      const matches = await matchesPassword(password, account?.password_hash ?? dummyPasswordHash)
      if (!account || !matches || account.authorized_role !== role) return null

      const { rows: [session] } = await pool.query(
        `WITH account AS (
           SELECT id, authorized_role FROM public.registrations
           WHERE id = $1 AND authorized_role = $2 AND user_type = $2 AND password_hash = $3 FOR SHARE
         ), removed AS (
           DELETE FROM public.lms_sessions
           WHERE expires_at <= now() OR (token_hash = $4 AND EXISTS (SELECT FROM account))
         )
         INSERT INTO public.lms_sessions (registration_id, role, token_hash, expires_at)
         SELECT id, authorized_role, $5, now() + $6 * interval '1 second' FROM account
         RETURNING role`,
        [account.id, account.authorized_role, account.password_hash, tokenHash(oldToken), tokenHash(token), sessionLifetime],
      )
      return session ?? null
    },

    async getSession(token) {
      if (!token) return null
      const { rows } = await pool.query(
        `SELECT s.role FROM public.lms_sessions s
         JOIN public.registrations r ON r.id = s.registration_id AND r.authorized_role = s.role
           AND r.user_type = s.role
         WHERE s.token_hash = $1 AND s.expires_at > now()`,
        [tokenHash(token)],
      )
      return rows[0] ?? null
    },

    async signOut(token) {
      if (token) await pool.query('DELETE FROM public.lms_sessions WHERE token_hash = $1', [tokenHash(token)])
    },
  }
}
