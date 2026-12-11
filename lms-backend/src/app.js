import { randomUUID } from 'node:crypto'
import express from 'express'
import { validateRegistration } from '../../lms-frontend/src/data/registration.js'
import { mountAuthRoutes } from './authRoutes.js'
import { mountChatRoutes } from './chatRoutes.js'

const requestIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const unavailable = 'Registration is temporarily unavailable. Please try again shortly.'

export function createApp({ saveRegistration, getRegistrationReport, auth, chat, staticRoot }) {
  const app = express()
  app.disable('x-powered-by')
  if (auth) mountAuthRoutes(app, auth)
  if (chat) mountChatRoutes(app, chat)

  app.get('/api/v1/dashboard/registrations', async (_req, res) => {
    res.set('Cache-Control', 'no-store')
    try {
      const { total, byCourse, byLocation } = await getRegistrationReport()
      return res.json({ total, byCourse, byLocation })
    } catch {
      return res.status(503).json({ message: 'The registration dashboard is temporarily unavailable. Please try again shortly.' })
    }
  })

  app.post('/api/v1/registrations', express.json({ limit: '8kb' }), async (req, res) => {
    res.set('Cache-Control', 'no-store')
    if (!req.is('application/json')) return res.status(415).json({ message: 'Send registration data as JSON.' })

    const requestId = req.get('Idempotency-Key') ?? randomUUID()
    if (!requestIdPattern.test(requestId)) return res.status(400).json({ message: 'Invalid submission reference.' })

    const { values, errors } = validateRegistration(req.body)
    if (Object.keys(errors).length > 0) {
      return res.status(422).json({ message: 'Check the highlighted fields and try again.', errors })
    }

    try {
      const { id, created } = await saveRegistration(values, requestId)
      if (!id) return res.status(409).json({ message: 'This submission reference is already in use. Please submit again.' })
      return res.status(created ? 201 : 200).json({ registrationId: id })
    } catch {
      return res.status(503).json({ message: unavailable })
    }
  })

  if (staticRoot) {
    app.use(express.static(staticRoot))
    app.get(['/dashboard', '/trending-topics'], (_req, res) => res.sendFile('index.html', { root: staticRoot }))
  }

  app.use((error, _req, res, next) => {
    if (res.headersSent) return next(error)
    res.set('Cache-Control', 'no-store')
    if (error.status === 400) return res.status(400).json({ message: 'Send valid registration data as JSON.' })
    if (error.status === 413) return res.status(413).json({ message: 'The registration is too large.' })
    if (error.status === 415) return res.status(415).json({ message: 'Use JSON in a supported text encoding.' })
    if (error.status === 404) return res.status(404).json({ message: 'Page not found.' })
    return res.status(500).json({ message: unavailable })
  })

  return app
}
