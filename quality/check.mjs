import { spawnSync } from 'node:child_process'
import { createServer } from 'node:net'
import { root } from './git.mjs'
import { checkStaged } from './staged.mjs'

function npm(label, args, env = process.env) {
  console.log('\n' + label)
  const windows = process.platform === 'win32'
  // All npm arguments below are fixed. Browser and test settings travel through env.
  const command = windows ? 'cmd.exe' : 'npm'
  const parameters = windows ? ['/d', '/s', '/c', ['npm.cmd', ...args].join(' ')] : args
  const result = spawnSync(command, parameters, { cwd: root, env, stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(label + ' failed with ' + (result.status ?? result.signal) + '.')
}

async function availablePort() {
  const probe = createServer()
  return new Promise((resolve, reject) => {
    probe.once('error', reject)
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address()
      probe.close((error) => { if (error) reject(error); else resolve(port) })
    })
  })
}

async function verify() {
  const testEnv = {
    ...process.env,
    LMS_AUTH_DB_TEST: '0',
    LMS_REGISTRATION_DB_TEST: '0',
    LMS_DASHBOARD_DB_TEST: '0',
    LMS_CHAT_MCP_TEST: '0',
  }
  npm('Backend tests', ['--prefix', 'lms-backend', 'test'], testEnv)
  npm('Frontend production build', ['--prefix', 'lms-frontend', 'run', 'build'])
  npm('Frontend browser tests', ['--prefix', 'lms-frontend', 'test', '--', '--workers=4'], {
    ...testEnv, LMS_TEST_PORT: String(await availablePort()), LMS_TEST_PREVIEW: '1',
  })
}

const mode = process.argv[2] ?? 'full'
try {
  if (mode === 'staged') {
    if (!checkStaged()) throw new Error('Staged lint or syntax checks failed.')
  } else if (mode === 'full' || mode === 'verify') {
    if (mode === 'full') npm('Workspace lint and markup checks', ['--prefix', 'lms-frontend', 'run', 'quality'])
    await verify()
  } else {
    throw new Error('Usage: node quality/check.mjs [staged|verify|full]')
  }
  console.log('\nQuality checks passed (' + mode + ').')
} catch (error) {
  console.error('\nQuality checks failed (' + mode + '). ' + error.message)
  process.exitCode = 1
}
