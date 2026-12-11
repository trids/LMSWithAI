import { defineConfig } from '@playwright/test'

const port = Number(process.env.LMS_TEST_PORT ?? 5173)
const url = 'http://127.0.0.1:' + port
const server = process.env.LMS_TEST_PREVIEW === '1' ? 'preview' : 'dev'

export default defineConfig({
  testDir: './tests',
  use: {
    baseURL: url,
    channel: process.env.LMS_TEST_BROWSER || undefined,
  },
  webServer: {
    command: 'npm run ' + server + ' -- --host 127.0.0.1 --port ' + port + ' --strictPort',
    url,
    reuseExistingServer: server === 'dev' && !process.env.CI && !process.env.LMS_TEST_PORT,
  },
})
