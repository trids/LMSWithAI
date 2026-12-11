import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test.beforeEach(async ({ page }) => {
  await page.route('https://jsonplaceholder.typicode.com/users', (route) => route.fulfill({ json: [] }))
})

for (const width of [320, 768, 1440]) {
  test(`chatbot stays fixed and fits the viewport at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 620 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    const launcher = page.getByRole('button', { name: 'Open LMS chatbot' })
    const initial = await launcher.boundingBox()
    await page.evaluate(() => window.scrollTo(0, 600))
    expect(await launcher.boundingBox()).toEqual(initial)
    await launcher.focus()
    await page.keyboard.press('Enter')
    const chat = page.getByRole('dialog', { name: 'LMS chatbot' })
    const input = chat.getByLabel('Your question')
    await expect(input).toBeFocused()
    await expect(chat.getByRole('log', { name: 'Chat messages' })).toBeVisible()
    const panel = await chat.boundingBox()
    const header = await page.locator('.site-header').boundingBox()
    expect(panel.x).toBeGreaterThanOrEqual(0)
    expect(panel.x + panel.width).toBeLessThanOrEqual(width)
    expect(panel.y).toBeGreaterThanOrEqual(header.height)
    expect(panel.y + panel.height).toBeLessThanOrEqual(620)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)

    if (width === 320) {
      const { violations } = await new AxeBuilder({ page }).include('.lms-chat').analyze()
      expect(violations).toEqual([])
    }

    await page.keyboard.press('Escape')
    await expect(chat).toBeHidden()
    await expect(launcher).toBeFocused()
    await launcher.click()
    await chat.getByRole('button', { name: 'Close chat window' }).click()
    await expect(launcher).toBeFocused()
  })
}

test('sends with Enter, retains a failed question, retries, and shows citations and fallback', async ({ page }) => {
  let finish
  const pending = new Promise((resolve) => { finish = resolve })
  const questions = []
  await page.route('**/api/v1/chat', async (route) => {
    const question = route.request().postDataJSON().question
    questions.push(question)
    if (questions.length === 1) {
      await pending
      return route.fulfill({ status: 503, json: { message: 'The approved LMS documents are unavailable.' } })
    }
    if (questions.length === 2) return route.fulfill({ json: {
      message: '',
      sources: [{
        document: 'LMSprd.pdf', page: 3, title: 'Technical approach',
        quote: 'Frontend React Backend Node.js with Express',
        blocks: [{ label: 'Frontend', text: 'React' }, { label: 'Backend', text: 'Node.js with Express' }],
      }],
    } })
    return route.fulfill({ json: { message: "I don't know that as of now.", sources: [] } })
  })

  await page.goto('/')
  await page.getByRole('button', { name: 'Open LMS chatbot' }).click()
  const chat = page.getByRole('dialog', { name: 'LMS chatbot' })
  const input = chat.getByLabel('Your question')
  const question = 'What does the LMS use for its backend?'
  await input.fill(question)
  await input.press('Enter')
  try {
    await expect(chat.getByRole('status')).toHaveText('Looking up your question…')
    await expect(chat.getByRole('button', { name: 'Send' })).toBeDisabled()
    await input.press('Enter')
    await expect.poll(() => questions.length).toBe(1)
  } finally {
    finish()
  }
  await expect(chat.getByRole('status')).toHaveText('The approved LMS documents are unavailable.')
  await expect(input).toHaveValue(question)
  await chat.getByRole('button', { name: 'Retry' }).click()
  await expect(chat.getByRole('log')).toContainText('LMSprd.pdf · Page 3')
  await expect(chat.getByRole('heading', { name: 'Technical approach' })).toBeVisible()
  await expect(chat.getByRole('log').locator('strong')).toHaveText(['Frontend', 'Backend'])
  await expect(input).toHaveValue('')
  expect(questions.slice(0, 2)).toEqual([question, question])

  await input.fill('What will the weather be tomorrow?')
  await chat.getByRole('button', { name: 'Send' }).click()
  await expect(chat.getByRole('log')).toContainText("I don't know that as of now.")
})
