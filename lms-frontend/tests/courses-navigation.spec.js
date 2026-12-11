import { expect, test } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'

test.beforeEach(async ({ page }) => {
  await page.route('https://jsonplaceholder.typicode.com/users', (route) => route.fulfill({ json: [] }))
})

for (const width of [901, 1440]) {
  test(`mouse previews stack technologies and reaches the details panel at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/')
    const courses = page.getByRole('button', { name: 'Courses', exact: true })
    await courses.hover()
    await expect(courses).toHaveAttribute('aria-expanded', 'true')

    await page.getByRole('button', { name: 'MEAN Stack' }).hover()
    const mean = page.getByRole('region', { name: 'MEAN Stack technologies' })
    await expect(mean.getByRole('listitem')).toHaveText(['MongoDB', 'Express.js', 'Angular', 'Node.js'])
    await mean.hover()
    await expect(mean).toBeVisible()
    await expect(courses).toHaveAttribute('aria-expanded', 'true')

    await page.getByRole('button', { name: 'MERN Stack' }).hover()
    const mern = page.getByRole('region', { name: 'MERN Stack technologies' })
    await expect(mern.getByRole('listitem')).toHaveText(['MongoDB', 'Express.js', 'React', 'Node.js'])
    await expect(mean).toHaveCount(0)
    await page.getByRole('button', { name: 'Full Stack', exact: true }).hover()
    const full = page.getByRole('region', { name: 'Full Stack technologies' })
    await expect(full).toContainText('Placeholder')
    await expect(full).toContainText('pending confirmation')

    const layout = await full.evaluate(async (panel) => {
      await document.fonts.ready
      const submenu = panel.closest('#courses-submenu').getBoundingClientRect()
      const root = document.documentElement
      return {
        pageFits: root.scrollWidth === root.clientWidth,
        menuFits: submenu.left >= 0 && submenu.right <= root.clientWidth && submenu.bottom <= root.clientHeight,
      }
    })
    expect(layout).toEqual({ pageFits: true, menuFits: true })
    await page.keyboard.press('Escape')
    await expect(courses).toHaveAttribute('aria-expanded', 'false')
    await page.mouse.move(10, 400)
    await courses.hover()
    await expect(courses).toHaveAttribute('aria-expanded', 'true')
    await page.mouse.move(10, 400)
    await expect(courses).toHaveAttribute('aria-expanded', 'false')
  })
}

test('keyboard focus opens Courses, Space or Enter reveals details, and Escape restores focus', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: 'Main navigation' })
  const courses = nav.getByRole('button', { name: 'Courses', exact: true })
  await nav.getByRole('link', { name: 'Home', exact: true }).focus()
  await page.keyboard.press('Tab')
  await expect(courses).toBeFocused()
  await expect(courses).toHaveAttribute('aria-expanded', 'true')

  await page.keyboard.press('Tab')
  const mean = page.getByRole('button', { name: 'MEAN Stack' })
  await expect(mean).toBeFocused()
  expect(await mean.evaluate((button) => getComputedStyle(button).outlineStyle)).toBe('solid')
  await page.keyboard.press('Space')
  await expect(mean).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('region', { name: 'MEAN Stack technologies' })).toContainText('Angular')
  await page.keyboard.press('Tab')
  const mern = page.getByRole('button', { name: 'MERN Stack' })
  await expect(mern).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(mern).toHaveAttribute('aria-expanded', 'true')
  await expect(mean).toHaveAttribute('aria-expanded', 'false')

  const { violations } = await new AxeBuilder({ page })
    .include('header')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }))).toEqual([])

  await page.keyboard.press('Escape')
  await expect(courses).toBeFocused()
  await expect(courses).toHaveAttribute('aria-expanded', 'false')
  await page.keyboard.press('Tab')
  await expect(nav.getByRole('link', { name: 'Registration' })).toBeFocused()
})

test.describe('touch disclosures', () => {
  test.use({ hasTouch: true, isMobile: true, reducedMotion: 'reduce' })
  for (const [width, height] of [[320, 640], [768, 380], [1024, 768]]) {
    test(`tap toggles the submenu and stack details at ${width} by ${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.goto('/')
      if (width <= 900) await page.getByRole('button', { name: 'Menu', exact: true }).tap()
      const courses = page.getByRole('button', { name: 'Courses', exact: true })
      await courses.tap()
      await expect(courses).toHaveAttribute('aria-expanded', 'true')
      const mean = page.getByRole('button', { name: 'MEAN Stack' })
      await mean.tap()
      await expect(mean).toHaveAttribute('aria-expanded', 'true')
      await expect(page.getByRole('region', { name: 'MEAN Stack technologies' })).toContainText('Angular')
      await mean.tap()
      await expect(mean).toHaveAttribute('aria-expanded', 'false')

      const full = page.getByRole('button', { name: 'Full Stack', exact: true })
      await full.tap()
      await expect(full).toHaveAttribute('aria-expanded', 'true')
      const placeholder = page.getByRole('region', { name: 'Full Stack technologies' })
      await expect(placeholder).toContainText('pending confirmation')
      const catalog = page.getByRole('link', { name: 'View course catalog' })
      await catalog.scrollIntoViewIfNeeded()
      await expect(catalog).toBeInViewport()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)

      await courses.tap()
      await expect(courses).toHaveAttribute('aria-expanded', 'false')
      await courses.tap()
      await expect(full).toHaveAttribute('aria-expanded', 'false')
      await catalog.tap()
      await expect(page).toHaveURL(/#courses$/)
    })
  }
})
