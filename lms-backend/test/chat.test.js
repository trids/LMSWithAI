import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import { createApp } from '../src/app.js'
import { createChatAnswer, createOpenAiSelector } from '../src/chatAnswer.js'
import { ChatError, createKnowledgeReader } from '../src/chatKnowledge.js'
import { createLocalEvidenceSelector } from '../src/chatLocalAnswer.js'

const origin = 'http://127.0.0.1:5173'
const sources = [
  { id: 'prd', document: 'Test PRD.pdf', page: 2, text: 'Students can enroll after sign-in. Free course access starts immediately.' },
  { id: 'brd', document: 'Test BRD.txt', page: null, text: 'All enrollments require review before access starts.' },
]

async function openChat(context, answer) {
  const server = createApp({ chat: { answer, publicOrigins: [origin] } }).listen(0, '127.0.0.1')
  await once(server, 'listening')
  context.after(() => new Promise((resolve) => server.close(resolve)))
  return (body, headers = {}) => fetch('http://127.0.0.1:' + server.address().port + '/api/v1/chat', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json', 'X-LMS-Chat': '1', ...headers },
    body,
  })
}

test('validates size, JSON, content type and origin before answering', async (context) => {
  const request = await openChat(context, () => assert.fail('Invalid chat request reached the model'))
  for (const data of [{}, { question: ' ' }, { question: 'a'.repeat(501) }, { question: 'a\0' }]) {
    const response = await request(JSON.stringify(data))
    assert.equal(response.status, 400)
    assert.equal(response.headers.get('cache-control'), 'no-store')
  }
  assert.equal((await request('{')).status, 400)
  assert.equal((await request(JSON.stringify({ question: 'x'.repeat(5000) }))).status, 413)
  assert.equal((await request('hello', { 'Content-Type': 'text/plain' })).status, 415)
  assert.equal((await request('{}', { Origin: 'https://other.example.test' })).status, 403)
})

test('returns exact evidence with verified citations, flags conflicts, and uses the required fallback', async (context) => {
  const enrollment = { sourceId: 'prd', quote: 'Free course access starts immediately.' }
  const approval = { sourceId: 'brd', quote: sources[1].text }
  const selections = {
    'What does the PRD say about free courses?': { status: 'answer', excerpts: [enrollment] },
    'Do both documents agree about access?': { status: 'conflict', excerpts: [enrollment, approval] },
    'What is tomorrow’s weather?': { status: 'unsupported', excerpts: [] },
    'Can I download a course as a video?': { status: 'unsupported', excerpts: [] },
    'What is the enrollment fee?': { status: 'answer', excerpts: [{ sourceId: 'prd', quote: 'The fee is 25 dollars.' }] },
  }
  const answer = createChatAnswer({
    readKnowledge: async () => sources,
    selectEvidence: async (question) => selections[question],
  })
  const request = await openChat(context, answer)
  async function ask(question) {
    return request(JSON.stringify({ question }))
  }

  const supported = await ask('What does the PRD say about free courses?')
  assert.equal(supported.status, 200)
  assert.deepEqual((await supported.json()).sources, [{ document: 'Test PRD.pdf', page: 2, quote: enrollment.quote }])
  const conflict = await ask('Do both documents agree about access?')
  assert.equal(conflict.status, 200)
  const result = await conflict.json()
  assert.match(result.message, /conflicting information/)
  assert.deepEqual(result.sources.map(({ document }) => document), ['Test PRD.pdf', 'Test BRD.txt'])
  for (const question of ['What is tomorrow’s weather?', 'Can I download a course as a video?']) {
    assert.deepEqual(await (await ask(question)).json(), { message: "I don't know that as of now.", sources: [] })
  }
  const fabricated = await ask('What is the enrollment fee?')
  assert.equal(fabricated.status, 502)
  assert.doesNotMatch(JSON.stringify(await fabricated.json()), /25 dollars/)
})

test('reports missing documents, MCP and provider errors safely', async (context) => {
  const errors = [
    new ChatError(503, 'The approved LMS documents are unavailable.'),
    new ChatError(503, 'The LMS knowledge service is temporarily unavailable.'),
    new Error('private provider diagnostic'),
  ]
  const request = await openChat(context, () => { throw errors.shift() })
  const payload = JSON.stringify({ question: 'Which courses can I take?' })
  for (const expected of [503, 503, 502]) {
    const response = await request(payload)
    assert.equal(response.status, expected)
    assert.doesNotMatch(JSON.stringify(await response.json()), /private provider diagnostic/)
  }
})

test('calls the Responses API with structured output and no response storage', async () => {
  const response = createOpenAiSelector({
    apiKey: 'fixture-key',
    model: 'fixture-model',
    request: async (url, options) => {
      assert.equal(url, 'https://api.openai.com/v1/responses')
      const payload = JSON.parse(options.body)
      assert.equal(payload.store, false)
      assert.equal(payload.model, 'fixture-model')
      assert.equal(payload.text.format.type, 'json_schema')
      assert.deepEqual(JSON.parse(payload.input), { question: 'Is this an LMS?', sources })
      return Response.json({
        status: 'completed',
        output: [{ type: 'message', content: [{ type: 'output_text', text: '{"status":"unsupported","excerpts":[]}' }] }],
      })
    },
  })
  assert.deepEqual(await response('Is this an LMS?', sources), { status: 'unsupported', excerpts: [] })
})

test('local search presents differing evidence together without selecting one document', async () => {
  const docs = sources.map((source) => ({
    ...source,
    lines: [{ text: '9. Key flows and business rules' }, { text: source.text }],
  }))
  const embed = async (texts) => texts.map((text) => (
    /how do i enroll in a course|free course access starts|all enrollments require/iu.test(text) ? [1, 0] : [0, 1]
  ))
  const answer = createChatAnswer({
    readKnowledge: async () => docs,
    selectEvidence: createLocalEvidenceSelector({ embed }),
  })
  const result = await answer('How do I enroll in a course?')
  assert.match(result.message, /documents differ/)
  assert.deepEqual(result.sources.map(({ document }) => document), ['Test PRD.pdf', 'Test BRD.txt'])
})

test('answers LMS questions through the live MCP server without a model configured', {
  skip: process.env.LMS_CHAT_MCP_TEST !== '1',
}, async (context) => {
  const readKnowledge = createKnowledgeReader()
  const pages = await readKnowledge()
  assert.deepEqual(pages.map(({ document, page }) => [document, page]), [
    ['LMSprd.pdf', 1], ['LMSprd.pdf', 2], ['LMSprd.pdf', 3],
  ])
  const request = await openChat(context, createChatAnswer({ readKnowledge }))
  for (const [question, expectedPage, evidence] of [
    ['What stack does the LMS use?', 3, /Backend Node\.js with Express/u],
    ['what are the technology used', 3, /Frontend React.*Backend Node\.js with Express/u],
    ['How was this thing built?', 3, /React single-page application/u],
    ['What is behind the screen and the part that handles requests?', 3, /Node\.js with Express/u],
    ['Which courses are available?', 2, /Illustrative seed data only.*React Fundamentals INR 1,499/u],
    ['What courses do you have?', 2, /Illustrative seed data only/u],
    ['How do I enroll in a course?', 2, /a signed-in learner can enroll/u],
    ['Can I start learning before my payment clears?', 3, /paid courses grant access after a verified success event/u],
    ['How can I register?', 2, /Accounts: allow registration/u],
    ['What does the learner dashboard show?', 2, /Dashboard: show enrolled course names/u],
  ]) {
    const response = await request(JSON.stringify({ question }))
    assert.equal(response.status, 200)
    const { sources: [source] } = await response.json()
    assert.ok(source, 'Expected a PRD citation for: ' + question)
    assert.equal(source.document, 'LMSprd.pdf')
    assert.equal(source.page, expectedPage)
    assert.match(source.quote, evidence)
  }
  const technology = await request(JSON.stringify({ question: 'How was this thing built?' }))
  const { sources: [formatted] } = await technology.json()
  assert.equal(formatted.title, 'Technical approach')
  assert.deepEqual(formatted.blocks.map(({ label }) => label), ['Frontend', 'Backend', 'Data and media', 'Payments'])

  for (const question of [
    'What technologies does Amazon use?', 'Can I download course videos?',
    'Is the site built in Svelte?', 'Can I use PayPal to pay?',
  ]) {
    const unsupported = await request(JSON.stringify({ question }))
    assert.deepEqual(await unsupported.json(), { message: "I don't know that as of now.", sources: [] })
  }
})
