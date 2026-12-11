import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { roleDashboards, signInUrl } from './src/data/auth.js'

const backend = 'http://127.0.0.1:3001'
const protectedPaths = new Map(Object.entries(roleDashboards).map(([role, { path }]) => [path, role]))

function protectDashboardDocuments(server) {
  server.middlewares.use(async (req, res, next) => {
    const path = req.url.split('?')[0].replace(/\/$/, '')
    const role = protectedPaths.get(path)
    if (!role || !['GET', 'HEAD'].includes(req.method)) return next()
    res.setHeader('Cache-Control', 'no-store')

    try {
      const response = await fetch(backend + '/api/v1/dashboards/' + role, {
        headers: { Cookie: req.headers.cookie ?? '' },
        signal: AbortSignal.timeout(5000),
      })
      if (response.ok) {
        await response.body?.cancel()
        return next()
      }
      if (response.status === 401) {
        await response.body?.cancel()
        res.writeHead(303, { Location: signInUrl }).end()
        return
      }
      if (response.status === 403) {
        const { role: actualRole } = await response.json()
        if (Object.hasOwn(roleDashboards, actualRole)) {
          res.writeHead(303, { Location: roleDashboards[actualRole].path }).end()
          return
        }
      }
    } catch {
      // Bring-up or backend outages fail closed.
    }
    res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Could not load the dashboard. Please try again.')
  })
}

export default defineConfig({
  plugins: [react(), {
    name: 'protect-dashboard-documents',
    configureServer: protectDashboardDocuments,
    configurePreviewServer: protectDashboardDocuments,
  }],
  css: {
    preprocessorOptions: {
      scss: { quietDeps: true, silenceDeprecations: ['import'] },
    },
  },
  server: {
    proxy: { '/api': backend },
  },
})
