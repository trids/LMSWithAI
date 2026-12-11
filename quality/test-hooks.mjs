import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { root } from './git.mjs'

function scratchRepository(context) {
  const temp = resolve(tmpdir())
  const parent = mkdtempSync(join(temp, 'lms-hook-test-'))
  context.after(() => {
    if (dirname(resolve(parent)) === temp && basename(parent).startsWith('lms-hook-test-')) {
      rmSync(parent, { recursive: true, force: true })
    }
  })
  const checkout = join(parent, 'LMS fixture')
  mkdirSync(checkout)
  const environment = { ...process.env }
  for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_COMMON_DIR', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY', 'GIT_ALTERNATE_OBJECT_DIRECTORIES']) {
    delete environment[key]
  }
  function command(executable, args, cwd = checkout) {
    const result = spawnSync(executable, args, { cwd, env: environment, encoding: 'utf8' })
    if (result.error) throw result.error
    return result
  }
  const git = (...args) => command('git', args)
  const node = (...args) => command(process.execPath, args)
  for (const args of [
    ['init', '--quiet', '--template='],
    ['config', 'user.name', 'Quality hook fixture'],
    ['config', 'user.email', 'quality-hook@example.test'],
    ['config', 'core.autocrlf', 'false'],
    ['config', 'commit.gpgsign', 'false'],
  ]) {
    const result = git(...args)
    assert.equal(result.status, 0, result.stderr)
  }
  cpSync(join(root, 'quality'), join(checkout, 'quality'), { recursive: true })
  cpSync(join(root, '.oxlintignore'), join(checkout, '.oxlintignore'))
  cpSync(join(root, 'stylelint.config.mjs'), join(checkout, 'stylelint.config.mjs'))
  return { checkout, parent, command, git, node }
}

test('pre-commit uses staged content and pre-push runs verification', (context) => {
  const { checkout, parent, command, git, node } = scratchRepository(context)
  const frontend = join(checkout, 'lms-frontend')
  mkdirSync(frontend)
  symlinkSync(join(root, 'lms-frontend', 'node_modules'), join(frontend, 'node_modules'),
    process.platform === 'win32' ? 'junction' : 'dir')
  cpSync(join(root, 'lms-frontend', '.oxlintrc.json'), join(frontend, '.oxlintrc.json'))
  assert.equal(git('add', '.oxlintignore', 'stylelint.config.mjs', 'lms-frontend/.oxlintrc.json').status, 0)
  for (let run = 0; run < 2; run++) {
    const installed = node('quality/install-hooks.mjs')
    assert.equal(installed.status, 0, installed.stderr)
  }

  const name = 'lms-frontend/staged example.js'
  const path = join(checkout, name)
  writeFileSync(join(frontend, 'sample.css'), 'body { color: #123456; }\n')
  writeFileSync(join(frontend, 'sample.html'),
    '<!DOCTYPE html>\n<html lang="en"><head><title>Fixture</title></head><body><main>Fixture</main></body></html>\n')
  writeFileSync(join(frontend, 'sample.json'), '{"enabled":true}\n')
  assert.equal(git('add', 'lms-frontend/sample.css', 'lms-frontend/sample.html', 'lms-frontend/sample.json').status, 0)
  const valid = 'export const valid = true\n'
  writeFileSync(path, 'export const valid = ;\n')
  assert.equal(git('add', '--', name).status, 0)
  writeFileSync(path, valid)
  const rejected = git('commit', '-m', 'Reject invalid staged code')
  assert.notEqual(rejected.status, 0)
  assert.match(rejected.stdout + rejected.stderr, /staged example\.js/u)
  assert.match(rejected.stdout + rejected.stderr, /Quality checks failed/u)

  assert.equal(git('add', '--', name).status, 0)
  writeFileSync(path, 'export const valid = ;\n')
  const accepted = git('commit', '-m', 'Accept valid staged code')
  assert.equal(accepted.status, 0, accepted.stdout + accepted.stderr)
  assert.equal(git('show', 'HEAD:' + name).stdout, valid)

  const whitespacePath = 'fixture-whitespace.txt'
  writeFileSync(join(checkout, whitespacePath), 'fixture:42: staged-content-sentinel \n')
  assert.equal(git('add', '--', whitespacePath).status, 0)
  const whitespace = node('quality/check.mjs', 'staged')
  assert.notEqual(whitespace.status, 0)
  assert.match(whitespace.stderr, /fixture-whitespace\.txt:1: trailing whitespace/u)
  assert.doesNotMatch(whitespace.stdout + whitespace.stderr, /staged-content-sentinel/u)

  const remote = join(parent, 'fixture-remote.git')
  assert.equal(command('git', ['init', '--bare', '--quiet', '--template=', remote]).status, 0)
  writeFileSync(join(checkout, 'quality', 'check.mjs'),
    "import { writeFileSync } from 'node:fs'\nwriteFileSync('quality-push-mode.txt', process.argv[2])\n")
  const push = git('push', '--dry-run', remote, 'HEAD:refs/heads/quality-fixture')
  assert.equal(push.status, 0, push.stderr)
  assert.equal(readFileSync(join(checkout, 'quality-push-mode.txt'), 'utf8'), 'verify')
  writeFileSync(join(checkout, 'quality', 'check.mjs'), 'process.exitCode = 1\n')
  const blockedPush = git('push', '--dry-run', remote, 'HEAD:refs/heads/quality-fixture')
  assert.notEqual(blockedPush.status, 0)
  assert.equal(git('ls-remote', '--heads', remote).stdout, '')
})

test('installer preserves an existing pre-commit hook', (context) => {
  const { checkout, git, node } = scratchRepository(context)
  const directory = join(checkout, '.git', 'hooks')
  mkdirSync(directory, { recursive: true })
  const path = join(directory, 'pre-commit')
  const original = "#!/bin/sh\nprintf ran > original-hook.txt\n"
  writeFileSync(path, original, { mode: 0o755 })
  const result = node('quality/install-hooks.mjs')
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /Existing hook preserved/u)
  assert.equal(readFileSync(path, 'utf8'), original)
  const commit = git('commit', '--allow-empty', '-m', 'Exercise the pre-existing hook')
  assert.equal(commit.status, 0, commit.stderr)
  assert.equal(readFileSync(join(checkout, 'original-hook.txt'), 'utf8'), 'ran')
})
