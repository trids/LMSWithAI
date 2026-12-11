import { fileURLToPath } from 'node:url'
import { createApp } from './app.js'
import { authStore } from './authStore.js'
import { createChatAnswer, createOpenAiSelector } from './chatAnswer.js'
import { createKnowledgeReader } from './chatKnowledge.js'
import { createPool, registrationStore } from './db.js'
import { registrationReportStore } from './registrationReport.js'

const production = process.env.NODE_ENV === 'production'
const publicOrigin = process.env.LMS_PUBLIC_ORIGIN
if (production && (!publicOrigin?.startsWith('https://') || !URL.canParse(publicOrigin) || new URL(publicOrigin).origin !== publicOrigin)) {
  throw new Error('Set LMS_PUBLIC_ORIGIN to the public HTTPS origin before starting in production.')
}
const publicOrigins = publicOrigin ? [publicOrigin] : ['http://127.0.0.1:5173', 'http://localhost:5173']
const staticRoot = production ? fileURLToPath(new URL('../../lms-frontend/dist/', import.meta.url)) : undefined
const pool = createPool()
const port = Number(process.env.PORT ?? 3001)
const app = createApp({
  saveRegistration: registrationStore(pool),
  getRegistrationReport: registrationReportStore(pool),
  chat: {
    publicOrigins,
    answer: createChatAnswer({
      readKnowledge: createKnowledgeReader(),
      selectEvidence: createOpenAiSelector({
        apiKey: process.env.OPENAI_API_KEY?.trim(),
        model: process.env.LMS_CHAT_MODEL?.trim(),
      }),
    }),
  },
  auth: {
    store: authStore(pool),
    publicOrigins,
    secure: production,
    frontendIndex: fileURLToPath(new URL('../../lms-frontend/dist/index.html', import.meta.url)),
  },
  staticRoot,
})

const server = app.listen(port, '127.0.0.1', (error) => {
  if (!error) {
    console.log(`LMS backend listening on http://127.0.0.1:${port}`)
    return
  }
  console.error('The LMS backend could not start. Check that its port is available.')
  process.exitCode = 1
  void pool.end()
})

function shutdown() {
  server.close(() => { void pool.end() })
}

process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
