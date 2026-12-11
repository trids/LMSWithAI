import { lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { git, requireGitRoot, root } from './git.mjs'

function install() {
  requireGitRoot()
  const current = git(['config', '--get', 'core.hooksPath'])
  if (current.status === 0) {
    throw new Error('core.hooksPath is already configured. Keep it and integrate the commands in quality/README.md.')
  }
  if (current.status !== 1) throw new Error('Could not read the active Git hook configuration.')

  const location = git(['rev-parse', '--git-path', 'hooks'])
  if (location.status !== 0) throw new Error('Could not resolve the default Git hooks directory.')
  const hooksDirectory = resolve(root, location.stdout.toString('utf8').trim())
  const missing = []
  for (const name of ['pre-commit', 'pre-push']) {
    const target = join(hooksDirectory, name)
    const source = readFileSync(new URL('hooks/' + name, import.meta.url), 'utf8').replace(/\r\n/gu, '\n')
    let currentHook
    try {
      currentHook = lstatSync(target)
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
    if (!currentHook) {
      missing.push({ target, source })
    } else if (!currentHook.isFile() || readFileSync(target, 'utf8') !== source) {
      throw new Error('Existing hook preserved: ' + target + '. Integrate the checks as described in quality/README.md.')
    }
  }
  mkdirSync(hooksDirectory, { recursive: true })
  for (const { target, source } of missing) writeFileSync(target, source, { flag: 'wx', mode: 0o755 })
  console.log('Quality hooks are installed in ' + hooksDirectory)
}

try {
  install()
} catch (error) {
  console.error('Could not install quality hooks. ' + error.message)
  process.exitCode = 1
}
