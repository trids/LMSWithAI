import { normalizeExcerpt } from './chatKnowledge.js'

const headingPattern = /^(?:\d{1,2}\.\s+|#{1,6}\s+)(.+)$/u
const requirementPattern = /^(FR-\d+)\s*\/\s*(?:Must|Should)\s+([^:]+):\s*(.+)$/u
const columnHeadings = new Set(['Component', 'Course name', 'Role', 'ID / priority'])

function sections(source) {
  const result = []
  let section = { title: '', lines: [] }
  for (const line of source.lines ?? [{ text: source.text }]) {
    if (/^(?:LMS PRODUCT REQUIREMENTS|Page \d+)\s*(?:\||$)/u.test(line.text)) continue
    const title = line.text.match(headingPattern)
    const requirement = line.text.match(requirementPattern)
    if (title || requirement) {
      if (section.lines.length) result.push(section)
      section = { title: (title?.[1] ?? requirement[2]).trim(), lines: [] }
      if (requirement) section.lines.push({ text: requirement[2] + ': ' + requirement[3], paragraph: true })
    } else section.lines.push(line)
  }
  if (section.lines.length) result.push(section)
  return result
}

function displayBlocks(title, lines) {
  const blocks = []
  for (const { text, paragraph } of lines) {
    const cells = text.split('\t').map(normalizeExcerpt)
    const [label, ...values] = cells
    if (values.length && columnHeadings.has(label)) continue
    if (values.length) {
      blocks.push({ label, text: values.join(' ') })
    } else if (/^[•*-]\s/u.test(text)) {
      blocks.push({ text: normalizeExcerpt(text.slice(2)), bullet: true })
    } else {
      const previous = blocks.at(-1)
      const content = label.startsWith(title + ': ') ? label.slice(title.length + 2) : label
      if (previous && !paragraph) previous.text += ' ' + content
      else blocks.push({ text: content })
    }
  }
  return blocks.filter(({ text }) => text)
}

export function buildChatPassages(sources) {
  const passages = []
  for (const source of sources) {
    for (const { title, lines } of sections(source)) {
      let batch = []
      let length = 0
      function addPassage() {
        if (!batch.length) return
        const quote = normalizeExcerpt(batch.map(({ text }) => text).join(' '))
        if (source.text.includes(quote)) {
          passages.push({
            sourceId: source.id, document: source.document, title, quote, blocks: displayBlocks(title, batch),
          })
        }
        batch = []
        length = 0
      }
      for (const line of lines) {
        const segments = line.text.match(/.{1,700}(?:\s+|$)|.{1,700}/gu) ?? []
        for (const text of segments) {
          if (length + text.length > 750) addPassage()
          batch.push({ text: text.trim(), paragraph: line.paragraph })
          length += text.length + 1
        }
      }
      addPassage()
    }
  }
  return passages
}
