import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('../', import.meta.url))

export function git(args) {
  const result = spawnSync('git', args, { cwd: root, maxBuffer: 16 * 1024 * 1024 })
  if (result.error) throw new Error('Could not run Git. Ensure git is on PATH.', { cause: result.error })
  return result
}

export function requireGitRoot() {
  const result = git(['rev-parse', '--show-prefix'])
  if (result.status !== 0) throw new Error('This checkout has no Git metadata. Run the full check without Git.')
  if (result.stdout.toString('utf8').trim()) {
    throw new Error('The Git repository root must be the LMS workspace root.')
  }
}
