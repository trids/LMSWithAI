import { lstat, readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { fileURLToPath } from 'node:url'

export const manifest = new URL('../chatbot.mcp.json', import.meta.url)
const root = new URL('../../', import.meta.url)
const types = new Map([
  ['.pdf', 'application/pdf'],
  ['.md', 'text/markdown'],
  ['.txt', 'text/plain'],
])

export async function approvedDocuments() {
  const { documents } = JSON.parse(await readFile(manifest, 'utf8'))
  if (!Array.isArray(documents) || documents.length < 1 || documents.length > 6
    || new Set(documents).size !== documents.length) {
    throw new Error('Invalid knowledge manifest')
  }

  return Promise.all(documents.map(async (name) => {
    if (typeof name !== 'string' || !/^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,119}$/u.test(name)) {
      throw new Error('Expected an approved root filename')
    }
    const type = types.get(extname(name).toLowerCase())
    if (!type) throw new Error('Unsupported knowledge file type')
    const path = fileURLToPath(new URL(encodeURIComponent(name), root))
    const stat = await lstat(path)
    if (!stat.isFile() || stat.size === 0 || stat.size > 2 * 1024 * 1024) {
      throw new Error('Invalid knowledge file')
    }
    return { name, path, type, uri: 'lms://knowledge/' + encodeURIComponent(name) }
  }))
}
