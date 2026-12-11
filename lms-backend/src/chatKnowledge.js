import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { approvedDocuments, manifest } from './chatKnowledgeConfig.js'

const maxTextLength = 60_000

export class ChatError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function normalizeExcerpt(text) {
  return text.replace(/\s+/gu, ' ').trim()
}

function pdfLines(items) {
  const lines = []
  let text = ''
  let baseline
  let previousBaseline
  let fontSize
  for (const item of items) {
    if (item.str) {
      if (!text) {
        baseline = item.transform[5]
        fontSize = Math.abs(item.transform[3])
      }
      text += item.str === ' ' && item.width > fontSize * 2 ? '\t' : item.str + ' '
    }
    if (item.hasEOL && text.trim()) {
      lines.push({ text: text.trim(), paragraph: previousBaseline - baseline > fontSize * 1.6 })
      previousBaseline = baseline
      text = ''
    }
  }
  if (text.trim()) lines.push({ text: text.trim(), paragraph: previousBaseline - baseline > fontSize * 1.6 })
  return lines
}

function textLines(text) {
  const lines = []
  let paragraph = false
  for (const line of text.split(/\r?\n/u)) {
    if (line.trim()) {
      lines.push({ text: line.trim(), paragraph })
      paragraph = false
    } else paragraph = true
  }
  return lines
}

async function pdfPages(blob) {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const task = getDocument({
    data: new Uint8Array(Buffer.from(blob, 'base64')),
    isEvalSupported: false,
    verbosity: 0,
  })
  try {
    const pdf = await task.promise
    if (pdf.numPages > 40) throw new Error('Knowledge PDF exceeds the page limit')
    const pages = []
    for (let page = 1; page <= pdf.numPages; page++) {
      const { items } = await (await pdf.getPage(page)).getTextContent()
      const lines = pdfLines(items)
      if (lines.length) pages.push({ page, lines })
    }
    return pages
  } finally {
    await task.destroy()
  }
}

export function createKnowledgeReader() {
  let pending
  async function read() {
    const documents = await approvedDocuments().catch(() => {
      throw new ChatError(503, 'The approved LMS documents are unavailable.')
    })
    const entry = new URL('./chatKnowledgeServer.js', import.meta.url)
    const allowedPaths = [
      entry,
      new URL('./chatKnowledgeConfig.js', import.meta.url),
      new URL('../package.json', import.meta.url),
      new URL('../node_modules/', import.meta.url),
      manifest,
    ].map((url) => fileURLToPath(url)).concat(documents.map(({ path }) => path))
    const [major, minor] = process.versions.node.split('.').map(Number)
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [
        major === 22 && minor < 13 ? '--experimental-permission' : '--permission',
        ...allowedPaths.map((path) => '--allow-fs-read=' + path),
        fileURLToPath(entry),
      ],
      stderr: 'ignore',
    })
    const client = new Client({ name: 'lms-chatbot', version: '1.0.0' })
    const options = { timeout: 6000, signal: AbortSignal.timeout(6000) }
    const resources = []
    try {
      await client.connect(transport, options)
      for (const { uri } of documents) {
        const { contents } = await client.readResource({ uri }, options)
        if (contents.length !== 1 || contents[0].uri !== uri) throw new Error('Unexpected MCP resource')
        resources.push(contents[0])
      }
    } catch {
      throw new ChatError(503, 'The LMS knowledge service is temporarily unavailable.')
    } finally {
      await transport.close().catch(() => {})
    }

    try {
      const sources = []
      for (const [index, resource] of resources.entries()) {
        const { name, type } = documents[index]
        if (resource.mimeType !== type) throw new Error('Unexpected knowledge file type')
        const pages = type === 'application/pdf'
          ? await pdfPages(resource.blob)
          : [{ page: null, lines: textLines(resource.text) }]
        if (!pages.some(({ lines }) => lines.length)) throw new Error('Knowledge document has no readable text')
        sources.push(...pages.map(({ page, lines }) => ({
          id: 'source-' + (index + 1) + (page ? '-page-' + page : ''),
          document: name, page, lines,
          text: normalizeExcerpt(lines.map(({ text }) => text).join(' ')),
        })))
      }
      if (sources.reduce((length, source) => length + source.text.length, 0) > maxTextLength) {
        throw new Error('Knowledge exceeds the text limit')
      }
      return sources
    } catch {
      throw new ChatError(503, 'The approved LMS documents could not be read.')
    }
  }

  return () => {
    pending ??= read().catch((error) => {
      pending = undefined
      throw error
    })
    return pending
  }
}
