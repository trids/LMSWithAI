import { randomBytes } from 'node:crypto'
import express from 'express'
import { authRequestHeaders, roleDashboards, signInError, signInUrl, validateSignIn } from '../../lms-frontend/src/data/auth.js'
import { sessionLifetime } from './authStore.js'

const unavailable = 'Sign-in is temporarily unavailable. Please try again.'
const signInRequired = 'Sign in to view your dashboard.'
const roleDenied = 'This dashboard is restricted to its assigned user type.'

export function mountAuthRoutes(app, { store, publicOrigins, secure, frontendIndex }) {
  const cookieName = secure ? '__Host-lms-session' : 'lms-session'
  const cookie = { httpOnly: true, secure, sameSite: 'lax', path: '/' }
  let activeSignIns = 0

  function sessionToken(req) {
    const entry = req.get('Cookie')?.split(';').map((pair) => pair.trim())
      .find((pair) => pair.startsWith(cookieName + '='))
    const token = entry?.slice(cookieName.length + 1)
    return /^[A-Za-z0-9_-]{43}$/.test(token ?? '') ? token : null
  }

  function sameOrigin(req, res, next) {
    res.set('Cache-Control', 'no-store')
    if (!publicOrigins.includes(req.get('Origin')) || req.get('X-LMS-Request') !== authRequestHeaders['X-LMS-Request']) {
      return res.status(403).json({ message: 'This request must come from the LMS sign-in page.' })
    }
    next()
  }

  app.post('/api/v1/auth/sign-in', sameOrigin, express.json({ limit: '4kb' }), async (req, res) => {
    const { email, password, role, errors } = validateSignIn(req.body)
    if (Object.keys(errors).length) return res.status(401).json({ message: signInError })
    if (activeSignIns >= 4) return res.set('Retry-After', '2').status(429).json({ message: 'Sign-in is busy. Please try again shortly.' })
    activeSignIns++
    try {
      const token = randomBytes(32).toString('base64url')
      const session = await store.signIn({ email, password, role }, token, sessionToken(req))
      if (!session) return res.status(401).json({ message: signInError })
      res.cookie(cookieName, token, { ...cookie, maxAge: sessionLifetime * 1000 })
      return res.json({ role: session.role })
    } catch {
      return res.status(503).json({ message: unavailable })
    } finally {
      activeSignIns--
    }
  })

  app.post('/api/v1/auth/sign-out', sameOrigin, async (req, res) => {
    try {
      await store.signOut(sessionToken(req))
      res.clearCookie(cookieName, cookie).status(204).end()
    } catch {
      res.status(503).json({ message: 'Could not sign out. Please try again.' })
    }
  })

  async function dashboard(req, res, next, role, document) {
    res.set('Cache-Control', 'no-store')
    try {
      const session = await store.getSession(sessionToken(req))
      if (!session) {
        return document ? res.redirect(303, signInUrl) : res.status(401).json({ message: signInRequired })
      }
      if (session.role !== role) {
        return document
          ? res.redirect(303, roleDashboards[session.role].path)
          : res.status(403).json({ message: roleDenied, role: session.role })
      }
      if (document) return res.sendFile(frontendIndex, (error) => { if (error) next(error) })
      return res.json({ title: roleDashboards[role].title, message: 'Dashboard creation in progress.' })
    } catch {
      return res.status(503).json({ message: 'Could not load the dashboard. Please try again.' })
    }
  }

  for (const [role, { path }] of Object.entries(roleDashboards)) {
    app.get('/api/v1/dashboards/' + role, (req, res, next) => dashboard(req, res, next, role, false))
    app.get(path, (req, res, next) => dashboard(req, res, next, role, true))
  }

  app.use('/api/v1/auth', (error, _req, res, next) => {
    if (res.headersSent) return next(error)
    const invalid = error.status >= 400 && error.status < 500
    return res.status(invalid ? 401 : 503).json({ message: invalid ? signInError : unavailable })
  })
}
