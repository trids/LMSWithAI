import { ChatError } from './chatKnowledge.js'
import { buildChatPassages } from './chatPassages.js'
import { embedChatTexts } from './chatSemanticModel.js'

// These are examples for semantic comparisons. Answers come from MCP passages.
const examples = [
  ['Technical approach', [
    'What are the technologies used to build this application?',
    'What tech stack is used to run this application?',
    'What powers this system under the hood?',
    'How is this software put together?',
    'What handles the interface, API, and storage?',
  ]],
  ['Course catalog and prices', [
    'What can I study here?',
    'What courses do you have?',
    'Show me the subjects and types of classes I can take.',
    'What are the example courses and how much do they cost?',
  ]],
  ['Catalog', ['How can I find a course by its name?', 'Can I search for a class by its title?']],
  ['Course details', ['What will a course listing tell me before I join?', 'Can I see what a course covers before enrolling?']],
  ['Accounts', [
    'How do I register for an account?',
    'How can I create a login?',
    'What if I forget my password and need to recover access?',
  ]],
  ['Enrollment', ['What steps do I follow to enroll in a course?', 'How can I join a class?']],
  ['Key flows and business rules', [
    'Can I start a free course immediately?',
    'Can I start without waiting if there is no charge?',
    'When can I start learning if my payment is still pending?',
    'Does a paid course unlock before my payment goes through?',
  ]],
  ['Learning', ['Can I track which lessons I have finished?', 'How do I mark a lesson complete?']],
  ['Dashboard', ['Where can I pick up from where I left off?', 'What will I find on the learner dashboard?']],
  ['Users and permissions', ['Who can use the system and what can they do?', 'What are the learner and administrator roles?']],
  ['Administration', ['Who can edit or publish course content?', 'How do admins manage or price courses?']],
  ['Scope and assumptions', ['What is included in the first release?', 'Can I attend live classes or receive a certificate?']],
  ['Contact Us', ['How can I contact the LMS team?', 'Can I send a message to support?']],
  ['Product overview', ['What is this platform for?', 'What does the learning management system do?']],
  ['', [
    'What is the weather forecast?',
    'What technology does a different company use for its website?',
    'How do I download course videos to watch offline?',
    'Can I use a specific payment service like PayPal?',
    'Can I study Python in this LMS?',
    'What are the dates and times of upcoming classes?',
    'What are the approved prices for launch?',
    'What is my current enrollment or payment status?',
  ]],
].flatMap(([title, questions]) => questions.map((question) => ({ title, question })))

const passagePrompt = 'Represent this sentence for searching relevant passages: '
const unsupported = { status: 'unsupported', excerpts: [] }

function similarity(left, right) {
  return left.reduce((score, value, index) => score + value * right[index], 0)
}

function hasEvidenceForNamedOption(question, sources) {
  // A specific yes-or-no question needs support for the option it names.
  const named = question.match(/^\s*(?:(?:does|do)\b.*?\buse|(?:is|are)\b.*?\b(?:built (?:with|on|in)|written in|powered by)|can\b.*?\bpay with)\s+(.+?)[?!.]*$/iu)?.[1]
  if (!named) return true
  const normalize = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  const knowledge = ' ' + normalize(sources.map(({ text }) => text).join(' ')) + ' '
  return named.split(/\s+(?:or|and)\s+/iu).some((option) => {
    const term = normalize(option).replace(/^(?:an?|the)\s+/u, '')
    return term && knowledge.includes(' ' + term + ' ')
  })
}

async function embedBatches(texts, embed) {
  const vectors = []
  for (let start = 0; start < texts.length; start += 16) {
    vectors.push(...await embed(texts.slice(start, start + 16)))
  }
  return vectors
}

export function createLocalEvidenceSelector({ embed = embedChatTexts } = {}) {
  const indexes = new WeakMap()
  async function buildIndex(sources) {
    const passages = buildChatPassages(sources)
    const vectors = await embedBatches([
      ...examples.map(({ question }) => question),
      ...passages.map(({ title, quote }) => title + '\n' + quote),
    ], embed)
    return {
      questions: examples.map((example, index) => ({ ...example, vector: vectors[index] })),
      passages: passages.map((passage, index) => ({ ...passage, vector: vectors[examples.length + index] })),
    }
  }

  return async (question, sources) => {
    try {
      if (!hasEvidenceForNamedOption(question, sources)) return unsupported
      if (!indexes.has(sources)) {
        indexes.set(sources, buildIndex(sources).catch((error) => {
          indexes.delete(sources)
          throw error
        }))
      }
      const index = await indexes.get(sources)
      const [questionVector, passageVector] = await embed([question, passagePrompt + question])
      const rankedQuestions = index.questions.map(({ title, vector }) => ({ title, score: similarity(questionVector, vector) }))
        .sort((left, right) => right.score - left.score)
      const best = rankedQuestions[0]
      if (!best.title && best.score >= 0.68) return unsupported

      const ranked = index.passages.map(({ vector, ...passage }) => ({
        ...passage, score: similarity(passageVector, vector),
      })).sort((left, right) => right.score - left.score)
      const intentPassage = ranked.find(({ title }) => title === best.title)
      const selected = best.title && best.score >= 0.66 && intentPassage?.score >= 0.45
        ? intentPassage
        : ranked.find(({ score }) => score >= 0.68)
      if (!selected) return unsupported

      const alternatives = ranked.filter(({ title, document, quote, score }) => (
        title === selected.title && document !== selected.document
        && quote !== selected.quote && score >= selected.score - 0.12
      )).slice(0, 3)
      return { status: alternatives.length ? 'ambiguous' : 'answer', excerpts: [selected, ...alternatives] }
    } catch {
      throw new ChatError(503, 'The local chatbot model is unavailable. Please try again later.')
    }
  }
}
