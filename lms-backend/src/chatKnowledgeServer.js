import { readFile } from 'node:fs/promises'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { approvedDocuments } from './chatKnowledgeConfig.js'

const server = new McpServer({ name: 'lms-approved-knowledge', version: '1.0.0' })

for (const { name, path, type, uri } of await approvedDocuments()) {
  server.registerResource(name, uri, { mimeType: type }, async () => {
    const file = await readFile(path)
    if (file.length > 2 * 1024 * 1024) throw new Error('Knowledge file exceeds the configured limit')
    const content = type === 'application/pdf'
      ? { blob: file.toString('base64') }
      : { text: file.toString('utf8') }
    return { contents: [{ uri, mimeType: type, ...content }] }
  })
}

await server.connect(new StdioServerTransport())
