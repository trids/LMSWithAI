import { expect, test } from '@playwright/test'
import { courses, formatPrice } from '../src/data/courses.js'

test.beforeEach(async ({ page }) => {
  await page.route('https://jsonplaceholder.typicode.com/users', (route) => route.fulfill({ json: [] }))
})

for (const [width, height] of [[320, 640], [768, 900], [1440, 900]]) {
  test(`initial course and controls are in view at ${width}px without horizontal clipping`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await page.evaluate(() => document.fonts.ready)

    const slider = page.getByRole('region', { name: 'Example courses' })
    await expect(slider.getByRole('heading', { name: courses[0].name })).toBeInViewport()
    await expect(slider.getByRole('button', { name: 'Previous course' })).toBeInViewport({ ratio: 1 })
    await expect(slider.getByRole('button', { name: 'Next course' })).toBeInViewport({ ratio: 1 })
    await expect(slider.locator('.course-slider-position')).toHaveText(`1 / ${courses.length}`)

    const layout = await slider.evaluate((element) => {
      const { left, right } = element.getBoundingClientRect()
      const root = document.documentElement
      return { fits: left >= 0 && right <= root.clientWidth, overflow: root.scrollWidth - root.clientWidth }
    })
    expect(layout).toEqual({ fits: true, overflow: 0 })
  })
}

test('shows every catalog record, wraps in both directions, and preselects registration', async ({ page }) => {
  await page.goto('/')
  const slider = page.getByRole('region', { name: 'Example courses' })
  const previous = slider.getByRole('button', { name: 'Previous course' })
  const next = slider.getByRole('button', { name: 'Next course' })
  const position = slider.locator('.course-slider-position')

  for (const [index, course] of courses.entries()) {
    await expect(position).toHaveText(`${index + 1} / ${courses.length}`)
    const slide = slider.getByRole('group', { name: `${index + 1} of ${courses.length}`, exact: true })
    await expect(slide.getByRole('heading', { level: 3 })).toHaveText(course.name)
    await expect(slide.getByText(course.description, { exact: true })).toBeVisible()
    await expect(slide.getByText('Example price', { exact: true })).toBeVisible()
    await expect(slide.getByText(formatPrice(course), { exact: true })).toBeVisible()
    await expect(slide.getByRole('link', { name: `Register for ${course.name}` })).toBeVisible()
    await next.click()
  }
  await expect(position).toHaveText(`1 / ${courses.length}`)
  await expect(next).toBeFocused()
  await previous.click()
  await expect(position).toHaveText(`${courses.length} / ${courses.length}`)
  const course = courses.at(-1)
  await slider.getByRole('link', { name: `Register for ${course.name}` }).click()
  await expect(page).toHaveURL(/#registration$/)
  await expect(page.getByLabel('Course', { exact: true })).toHaveValue(course.id)
})

test('keyboard navigation shows focus, announces the slide, and skips inactive links', async ({ page }) => {
  await page.goto('/')
  const slider = page.getByRole('region', { name: 'Example courses' })
  const previous = slider.getByRole('button', { name: 'Previous course' })
  const next = slider.getByRole('button', { name: 'Next course' })
  await previous.focus()
  expect(await previous.evaluate((button) => getComputedStyle(button).outlineStyle)).toBe('solid')
  await page.keyboard.press('Tab')
  await expect(next).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(slider.getByRole('status')).toHaveText(`Course 2 of ${courses.length}. ${courses[1].name}.`)
  await page.keyboard.press('ArrowLeft')
  await expect(slider.getByRole('status')).toHaveText(`Course 1 of ${courses.length}. ${courses[0].name}.`)
  await page.keyboard.press('Space')
  await expect(next).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(slider.getByRole('link', { name: `Register for ${courses[1].name}` })).toBeFocused()
  await expect(slider.getByRole('link')).toHaveCount(1)
})

test.describe('touch swipes', () => {
  test.use({ hasTouch: true, isMobile: true, reducedMotion: 'reduce' })

  test('swipes left and right while preserving vertical touch scrolling', async ({ page, context }) => {
    await page.setViewportSize({ width: 320, height: 750 })
    await page.goto('/')
    const slider = page.getByRole('region', { name: 'Example courses' })
    const position = slider.locator('.course-slider-position')
    const slides = slider.locator('.course-slider-slides')
    await page.evaluate(() => document.fonts.ready)
    const bounds = await slides.boundingBox()
    const browser = await context.newCDPSession(page)

    async function swipe(x, y, dx, dy) {
      await browser.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
      for (const step of [0.25, 0.5, 0.75, 1]) {
        await browser.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: x + step * dx, y: y + step * dy }],
        })
      }
      await browser.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }

    const right = bounds.x + bounds.width * 0.75
    const left = bounds.x + bounds.width * 0.25
    const y = bounds.y + 42
    await swipe(right, y, left - right, 0)
    await expect(position).toHaveText(`2 / ${courses.length}`)
    await swipe(left, y, right - left, 0)
    await expect(position).toHaveText(`1 / ${courses.length}`)
    await swipe(right, y, 0, -85)
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
    await expect(position).toHaveText(`1 / ${courses.length}`)
  })
})
