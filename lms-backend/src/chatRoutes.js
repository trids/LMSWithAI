import express from 'express'
import { ChatError } from './chatKnowledge.js'

const providerError = 'The chatbot could not answer right now. Please try again.'
const invalidQuestion = 'Enter a question of up to 500 characters.'

export function mountChatRoutes(app, { answer, publicOrigins }) {
  let activeRequests = 0
  const path = '/api/v1/chat'

  app.post(path, (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    if (!publicOrigins.includes(req.get('Origin')) || req.get('X-LMS-Chat') !== '1') {
      return res.status(403).json({ message: 'Send questions from the LMS chatbot.' })
    }
    if (!req.is('application/json')) return res.status(415).json({ message: 'Send the question as JSON.' })
    return next()
  }, express.json({ limit: '4kb' }), async (req, res) => {
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : ''
    if (!question || [...question].length > 500 || !question.isWellFormed() || question.includes('\0')) {
      return res.status(400).json({ message: invalidQuestion })
    }
    if (activeRequests >= 4) {
      return res.set('Retry-After', '2').status(429).json({ message: 'The chatbot is busy. Please try again shortly.' })
    }
    activeRequests += 1
    try {
      return res.json(await answer(question))
    } catch (error) {
      if (error instanceof ChatError) return res.status(error.status).json({ message: error.message })
      return res.status(502).json({ message: providerError })
    } finally {
      activeRequests -= 1
    }
  })

  app.use(path, (error, _req, res, next) => {
    if (res.headersSent) return next(error)
    res.set('Cache-Control', 'no-store')
    const status = [400, 413, 415].includes(error.status) ? error.status : 500
    return res.status(status).json({ message: status === 500 ? providerError : invalidQuestion })
  })
}
