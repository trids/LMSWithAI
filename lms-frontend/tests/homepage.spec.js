import { expect, test } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'

test.beforeEach(async ({ page }) => {
  await page.route('https://jsonplaceholder.typicode.com/users', (route) => route.fulfill({ json: [] }))
})

for (const width of [320, 768, 1440]) {
  test(`fits the viewport at ${width}px and passes automated accessibility checks`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Welcome to LMS!' })).toBeVisible()

    const overflow = await page.evaluate(async () => {
      await document.fonts.ready
      const width = document.documentElement.clientWidth
      const clipped = [...document.querySelectorAll('main a, main button, main input, main select, main textarea')]
        .filter((control) => {
          const { left, right } = control.getBoundingClientRect()
          return left < 0 || right > width
        })
        .map((control) => control.id || control.textContent.trim())
      return { page: document.documentElement.scrollWidth - width, clipped }
    })
    expect(overflow).toEqual({ page: 0, clipped: [] })

    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }))).toEqual([])
  })
}

test('desktop links navigate within the same document and clear the fixed header', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.evaluate(() => { document.documentElement.dataset.navigationTest = 'same-document' })
  const nav = page.getByRole('navigation', { name: 'Main navigation' })
  await nav.getByRole('button', { name: 'Courses', exact: true }).hover()
  const destinations = [
    ['View course catalog', 'courses'],
    ['Registration', 'registration'],
    ['External Data', 'external-data'],
    ['Contact Us', 'contact'],
    ['Home', 'home'],
  ]
  for (const [label, id] of destinations) {
    await nav.getByRole('link', { name: label, exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`#${id}$`))
    await expect.poll(() => page.locator(`#${id}`).evaluate((section) => (
      Math.round(section.getBoundingClientRect().top)
    ))).toBe(58)
  }
  await expect(page.locator('html')).toHaveAttribute('data-navigation-test', 'same-document')
})

test('mobile navigation works by keyboard and closes with Escape or selection', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto('/')
  const menu = page.getByRole('button', { name: /menu|close/i })
  const skip = page.getByRole('link', { name: 'Skip to content' })
  await expect(menu).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(skip).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.locator('header').getByRole('link', { name: 'LMS home' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(menu).toBeFocused()
  expect(await menu.evaluate((button) => getComputedStyle(button).outlineStyle)).toBe('solid')
  await page.keyboard.press('Enter')
  await expect(menu).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Home', exact: true })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu).toBeFocused()
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
  await page.keyboard.press('Space')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  const courses = page.getByRole('button', { name: 'Courses', exact: true })
  await expect(courses).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Escape')
  await expect(courses).toBeFocused()
  await expect(courses).toHaveAttribute('aria-expanded', 'false')
  await expect(menu).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Enter')
  for (const stack of ['MEAN Stack', 'MERN Stack', 'Full Stack']) {
    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', { name: stack, exact: true })).toBeFocused()
  }
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'View course catalog' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#courses$/)
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('#courses')).toBeFocused()

  await skip.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toBeFocused()
})

test('a direct section link reaches its target on initial load', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto('/#registration')
  await page.evaluate(() => document.fonts.ready)
  await expect.poll(() => page.locator('#registration').evaluate((section) => (
    Math.round(section.getBoundingClientRect().top)
  ))).toBe(58)
})

test('the contact demo validates without sending data', async ({ page }) => {
  const writes = []
  page.on('request', (request) => {
    if (!['GET', 'HEAD'].includes(request.method())) writes.push(request.url())
  })
  await page.goto('/')
  await expect(page.locator('.course-price')).toHaveText([
    /Example priceINR\s999/, /Example priceINR\s1,499/, /Example priceINR\s1,799/, /Example priceINR\s2,999/,
  ])
  const contact = page.getByRole('form', { name: 'Ask a question.' })
  const send = contact.getByRole('button', { name: 'Try contact form' })
  await send.click()
  await expect(contact.locator('[aria-invalid="true"]')).toHaveCount(3)
  await contact.getByLabel('Full name').fill('Example Learner')
  await contact.getByLabel('Email address').fill('learner@example.com')
  await contact.getByLabel('Message').fill('   ')
  await send.click()
  await expect(contact.getByText('Enter your message.')).toBeVisible()
  await contact.getByLabel('Message').fill('How can I get started?')
  await send.click()
  await expect(contact.getByRole('status')).toHaveText('Demo contact form validated. No message was sent.')
  expect(writes).toEqual([])
})

test('path draws on entry and a keyboard selection updates the same SVG and all facts', async ({ page }) => {
  await page.goto('/')
  const panel = page.locator('.demo-panel')
  const path = panel.locator('.diagram-path')
  await expect(panel).toHaveAttribute('data-entered', 'false')
  const initial = await path.getAttribute('d')
  await path.evaluate((element) => { element.dataset.pathTest = 'same-element' })
  await panel.scrollIntoViewIfNeeded()
  await expect(panel).toHaveAttribute('data-entered', 'true')
  const drawing = await path.evaluate((element) => ({
    length: element.getTotalLength(),
    dash: parseFloat(element.style.strokeDasharray),
    duration: getComputedStyle(element).transitionDuration,
  }))
  expect(drawing.dash).toBeCloseTo(drawing.length, 2)
  expect(drawing.duration).toBe('2s')
  await expect.poll(() => path.evaluate((element) => parseFloat(getComputedStyle(element).strokeDashoffset))).toBe(0)

  const button = page.getByRole('button', { name: 'Interface', exact: true })
  await button.focus()
  await page.keyboard.press('Enter')
  await expect(button).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Foundations' })).toHaveAttribute('aria-pressed', 'false')
  await expect(path).not.toHaveAttribute('d', initial)
  await expect(path).toHaveAttribute('data-path-test', 'same-element')
  await expect(panel.locator('dd')).toHaveText(['Break down a UI', 'Manage state', 'Build a small app'])

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await panel.scrollIntoViewIfNeeded()
  await expect(page.locator('.demo-section')).toHaveAttribute('data-revealed', 'true')
  await expect(panel).toHaveAttribute('data-entered', 'true')
})

test('hero motion exceeds 100px in the first 700px, reverses, and fades the notebook', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  const notebook = page.locator('.travelling-notebook')
  const wordmark = page.locator('.hero .wordmark-letters')
  const y = () => wordmark.evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).m42)
  await expect(notebook).toBeVisible()
  const initialY = await y()
  const initialObject = await notebook.evaluate((element) => ({ left: element.style.left, top: element.style.top }))

  await page.evaluate(() => window.scrollTo({ top: 700, behavior: 'instant' }))
  await expect.poll(y).toBeGreaterThan(initialY + 100)
  const distance = await y() - initialY
  expect(distance).toBeCloseTo(132, 0)
  console.log(`Measured vertical wordmark travel at scrollY 700: ${distance.toFixed(1)}px`)
  await expect.poll(() => notebook.evaluate((element) => element.style.top)).not.toBe(initialObject.top)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1440)

  await page.evaluate(() => window.scrollTo({ top: 1600, behavior: 'instant' }))
  await expect(notebook).toHaveCSS('visibility', 'hidden')
  await expect(notebook).toHaveCSS('pointer-events', 'none')
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await expect.poll(y).toBe(initialY)
  await expect(notebook).toBeVisible()
  expect(await notebook.evaluate((element) => ({ left: element.style.left, top: element.style.top }))).toEqual(initialObject)
})

test('reduced motion hides the notebook and leaves the updated path visible', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('.travelling-notebook')).toHaveCSS('display', 'none')
  await expect(page.locator('.hero .wordmark')).toHaveCSS('animation-name', 'none')
  await page.getByRole('button', { name: 'Full stack', exact: true }).click()
  await expect(page.locator('.diagram-path')).toHaveCSS('stroke-dasharray', 'none')
  await expect(page.locator('.diagram-path')).toHaveCSS('transition-duration', '0s')
  await expect(page.locator('.demo-facts dd')).toHaveText(['Plan the data', 'Connect an API', 'Ship a web project'])
})
