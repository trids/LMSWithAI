import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from 'node:path'
import { git, requireGitRoot } from './git.mjs'

const requireFrontend = createRequire(new URL('../lms-frontend/package.json', import.meta.url))
const ignoredDirectories = new Set(['.git', '.chat-model', ...readFileSync(new URL('../.oxlintignore', import.meta.url), 'utf8')
  .trim().split(/\r?\n/u).map((line) => line.replace(/\/$/u, ''))])
const generatedReports = new Set(['codeReview.html', '.codex/agent/codeQuality.html'])
const lintConfigs = ['lms-frontend/.oxlintrc.json', 'stylelint.config.mjs']

function stagedBlob(path) {
  const result = git(['cat-file', 'blob', ':' + path])
  if (result.status !== 0) throw new Error('Could not read the staged file ' + path)
  return result.stdout
}

function runLinter(tool, args, files, snapshot) {
  if (!files.length) return true
  let manifest
  try {
    manifest = requireFrontend.resolve(tool + '/package.json')
  } catch {
    throw new Error('Install frontend development dependencies with npm ci --prefix lms-frontend.')
  }
  const { bin } = JSON.parse(readFileSync(manifest, 'utf8'))
  const cli = resolve(dirname(manifest), bin[tool])
  console.log(tool + ' on ' + files.length + ' staged file(s)')
  const result = spawnSync(process.execPath, [cli, ...args, '--', ...files], {
    cwd: snapshot,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  })
  if (result.error) throw result.error
  for (const output of [result.stdout, result.stderr]) {
    if (output.trim()) {
      console.log(output.trimEnd().replaceAll(snapshot + '/', '').replaceAll(snapshot + '\\', '')
        .replaceAll(snapshot.replaceAll('\\', '/') + '/', ''))
    }
  }
  return result.status === 0
}

export function checkStaged() {
  requireGitRoot()
  const whitespace = git(['diff', '--cached', '--check', '--no-ext-diff', '--no-textconv'])
  if (whitespace.status !== 0) {
    // Git also prints the offending source line, which may contain sensitive text.
    const diagnostics = whitespace.stdout.toString('utf8').split(/\r?\n/u)
      .filter((line) => !line.startsWith('+') && /:\d+:\s/u.test(line))
    diagnostics.forEach((line) => console.error(line))
    throw new Error('Staged whitespace check failed.')
  }
  const changed = git(['diff', '--cached', '--name-only', '--diff-filter=ACMR', '--no-ext-diff', '-z'])
  if (changed.status !== 0) throw new Error('Could not list staged files.')
  const files = changed.stdout.toString('utf8').split('\0').filter((path) => (
    ['.js', '.jsx', '.mjs', '.cjs', '.css', '.html', '.json'].includes(extname(path))
    && !generatedReports.has(path) && !path.split('/').some((part) => ignoredDirectories.has(part))
  ))
  if (!files.length) {
    console.log('Staged whitespace passed. No staged source files require linting.')
    return true
  }

  const tempRoot = resolve(tmpdir())
  const snapshot = mkdtempSync(join(tempRoot, 'lms-staged-'))
  try {
    for (const path of new Set([...files, ...lintConfigs.filter((name) => git(['cat-file', '-e', ':' + name]).status === 0)])) {
      const target = resolve(snapshot, path)
      const inside = relative(snapshot, target)
      if (!inside || inside.startsWith('..') || isAbsolute(inside)) throw new Error('Invalid staged path ' + path)
      mkdirSync(dirname(target), { recursive: true })
      writeFileSync(target, stagedBlob(path))
    }

    let jsonPassed = true
    for (const path of files.filter((file) => extname(file) === '.json')) {
      try {
        JSON.parse(readFileSync(join(snapshot, path), 'utf8').replace(/^\uFEFF/u, ''))
      } catch {
        console.error(path + ' contains invalid JSON.')
        jsonPassed = false
      }
    }
    const checks = [
      jsonPassed,
      runLinter('oxlint', ['--deny-warnings', '--jsx-a11y-plugin', '--format', 'unix'],
        files.filter((file) => ['.js', '.jsx', '.mjs', '.cjs'].includes(extname(file))), snapshot),
      runLinter('stylelint', ['--max-warnings', '0', '--formatter', 'unix'],
        files.filter((file) => extname(file) === '.css'), snapshot),
      runLinter('html-validate', ['--max-warnings', '0', '--formatter', 'text'],
        files.filter((file) => extname(file) === '.html'), snapshot),
    ]
    return checks.every(Boolean)
  } finally {
    if (dirname(resolve(snapshot)) === tempRoot && basename(snapshot).startsWith('lms-staged-')) {
      rmSync(snapshot, { recursive: true, force: true })
    }
  }
}
