import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Worker } from 'node:worker_threads'

const require = createRequire(import.meta.url)
const root = fileURLToPath(new URL('../..', import.meta.url))
const reportPath = join('.codex', 'agent', 'codeQuality.html')
const buildDirectories = readFileSync(join(root, '.oxlintignore'), 'utf8').trim().split(/\r?\n/)
  .map((directory) => directory.replace(/\/$/, ''))
const excludedDirectories = new Set(['.git', ...buildDirectories])
const generatedReports = new Set([reportPath, 'codeReview.html'])

function collectPageFiles(directory = '') {
  return readdirSync(join(root, directory), { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    if (entry.isDirectory() && !excludedDirectories.has(entry.name)) {
      return collectPageFiles(path)
    }
    if (entry.isFile() && !generatedReports.has(path) && ['.css', '.html'].includes(extname(path))) {
      return [path]
    }
    return []
  })
}

function runCli(entry, args) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(entry, {
      argv: args,
      stdout: true,
      stderr: true,
      env: { ...process.env, NO_COLOR: '1' },
    })
    let output = ''
    for (const stream of [worker.stdout, worker.stderr]) {
      stream.setEncoding('utf8')
      stream.on('data', (chunk) => { output += chunk })
    }
    worker.once('error', reject)
    worker.once('exit', (status) => resolve({ status, output }))
  })
}

function readOxlintResult() {
  const { version } = require('oxlint/package.json')
  const output = readFileSync(0, 'utf8').trim()
  const check = { name: 'JavaScript and JSX', tool: 'oxlint', version, scope: 'Workspace source, pages, scripts, and tests' }

  try {
    const { diagnostics, number_of_files: fileCount } = JSON.parse(output)
    if (!Array.isArray(diagnostics) || fileCount < 1) throw new Error('No JavaScript files checked.')
    const findings = diagnostics.map(({ filename, labels, severity, code, message }) => {
      const span = labels?.[0]?.span
      const location = span ? `${filename}:${span.line}:${span.column}` : (filename ?? 'Oxlint')
      return `${location} ${severity} ${code ?? ''} ${message}`
    })
    const passed = findings.length === 0
    return {
      ...check,
      scope: `${fileCount} files`,
      passed,
      status: passed ? 'Pass' : 'Fail',
      detail: passed ? 'No lint findings.' : findings.join('\n'),
    }
  } catch {
    return {
      ...check,
      passed: false,
      status: 'Error',
      detail: output || 'Oxlint returned no results. Run npm --prefix lms-frontend run quality.',
    }
  }
}

async function runCheck({ name, tool, args, scope, files }) {
  if (files?.length === 0) {
    return { name, scope, tool, version: '', passed: true, status: 'Skipped', detail: 'No matching files.' }
  }
  try {
    const manifestPath = require.resolve(`${tool}/package.json`)
    const { bin, version } = JSON.parse(readFileSync(manifestPath, 'utf8'))
    const result = await runCli(join(dirname(manifestPath), bin[tool]), [...args, ...(files ?? [])])
    const output = result.output.trim()
      .replaceAll(root, '').replaceAll(root.replaceAll('\\', '/'), '')
    const passed = result.status === 0
    const detail = output || (passed ? 'No lint findings.' : `Linter stopped with exit code ${result.status}.`)
    return { name, scope, tool, version, passed, status: passed ? 'Pass' : 'Fail', detail }
  } catch (error) {
    const detail = error.code === 'MODULE_NOT_FOUND'
      ? 'Install development dependencies with npm ci --prefix lms-frontend.'
      : error.message
    return { name, scope, tool, version: '', passed: false, status: 'Error', detail }
  }
}

function escapeHtml(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

const pageFiles = collectPageFiles().sort()
const cssFiles = pageFiles.filter((file) => extname(file) === '.css')
const htmlFiles = pageFiles.filter((file) => extname(file) === '.html')
process.chdir(root)
const oxlint = readOxlintResult()
const pageChecks = await Promise.all([
  {
    name: 'CSS',
    tool: 'stylelint',
    scope: `${cssFiles.length} stylesheets`,
    args: ['--max-warnings', '0', '--formatter', 'unix', '--'],
    files: cssFiles,
  },
  {
    name: 'HTML',
    tool: 'html-validate',
    scope: `${htmlFiles.length} HTML files`,
    args: ['--max-warnings', '0', '--formatter', 'text', '--'],
    files: htmlFiles,
  },
].map(runCheck))
const checks = [oxlint, ...pageChecks]

const passed = checks.every((check) => check.passed)
const timestamp = new Date().toISOString()
const results = checks.map(({ name, scope, tool, version, status, detail }) => `
      <section>
        <h2>${name} · ${status}</h2>
        <p>${scope} · ${tool} ${version}</p>
        <pre>${escapeHtml(detail)}</pre>
      </section>`).join('')

for (const { name, status, detail } of checks) console.log(`${status} ${name}\n${detail}`)

writeFileSync(join(root, reportPath), `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Code quality report</title>
    <style>
      body { margin: 0; background: #f1f5f9; color: #17212b; font: 1rem/1.5 system-ui, sans-serif; }
      main { box-sizing: border-box; max-width: 64rem; margin: 0 auto; padding: clamp(1rem, 4vw, 3rem); }
      section { margin-block: 1rem; padding: 1rem; border-radius: .5rem; background: #fff; }
      section h2 { margin-top: 0; }
      pre, code { overflow-wrap: anywhere; white-space: pre-wrap; }
    </style>
  </head>
  <body>
    <main>
      <h1>Code quality report</h1>
      <p><strong>${passed ? 'All lint checks passed' : 'Lint requires attention'}</strong></p>
      <p>Ran <time datetime="${timestamp}">${timestamp}</time> with <code>npm --prefix lms-frontend run quality</code>.</p>${results}
      <p>Additional checks for other file types are recorded in <a href="../../codeReview.html">codeReview.html</a> when applicable.</p>
    </main>
  </body>
</html>
`)

console.log('Updated .codex/agent/codeQuality.html')
process.exitCode = passed ? 0 : 1
