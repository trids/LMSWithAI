import { expect, test } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'

const api = '**/api/v1/dashboard/registrations'
const report = {
  total: 16,
  byCourse: [
    { label: 'MERN Stack', count: 6 },
    { label: 'React Fundamentals', count: 6 },
    { label: 'Introduction to Web Development', count: 4 },
  ],
  byLocation: [
    { label: 'Pune', count: 7 },
    { label: ' pune ', count: 7 },
    { label: 'Not specified', count: 2 },
  ],
}

for (const width of [320, 768, 1440]) {
  test(`footer navigation opens the dashboard and chart labels fit at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.route('https://jsonplaceholder.typicode.com/users', (route) => route.fulfill({ json: [] }))
    await page.route(api, (route) => route.fulfill({ json: report }))
    await page.goto('/')
    await page.getByRole('navigation', { name: 'Footer navigation' }).getByRole('link', { name: 'Dashboard' }).press('Enter')
    await expect(page).toHaveURL(/\/dashboard$/)
    await expect(page.getByRole('heading', { name: 'Registration dashboard.' })).toBeVisible()
    await expect(page.getByRole('status')).toHaveText('16 registrations loaded.')

    const course = page.getByRole('region', { name: 'Registrations by course', exact: true })
    const location = page.getByRole('region', { name: 'Registrations by location', exact: true })
    await expect(course.locator('.chart-leaders')).toHaveText('Tied for highest MERN Stack, React Fundamentals · 6 registrations each')
    await expect(location.getByRole('listitem')).toHaveText(['Pune7', /pune\s*7/, 'Not specified2'])
    await location.getByText('View location data table').press('Enter')
    const table = location.getByRole('table')
    await expect(table.getByRole('row')).toHaveCount(4)
    await expect(table.getByRole('row', { name: /Pune 7 Highest/, exact: false }).first()).toBeVisible()
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)

    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }))).toEqual([])
  })
}

test('paginates a long chart without rescaling and keeps its full data table', async ({ page }) => {
  const byLocation = [
    { label: 'A'.repeat(150), count: 10 },
    ...Array.from({ length: 9 }, (_, index) => ({ label: `Location ${index + 1}`, count: 1 })),
  ]
  await page.setViewportSize({ width: 320, height: 850 })
  await page.route(api, (route) => route.fulfill({ json: {
    total: 19, byCourse: [{ label: 'MERN Stack', count: 19 }], byLocation,
  } }))
  await page.goto('/dashboard')
  const chart = page.getByRole('region', { name: 'Registrations by location', exact: true })
  await expect(chart.getByRole('listitem')).toHaveCount(8)
  await chart.getByRole('button', { name: 'Next location chart page' }).press('Enter')
  await expect(chart.getByRole('status')).toHaveText('Page 2 of 2')
  await expect(chart.getByRole('listitem')).toHaveCount(2)
  const scale = await chart.locator('.chart-fill').first().evaluate((element) => element.style.getPropertyValue('--bar-size'))
  expect(scale).toBe('10%')
  await chart.getByText('View location data table').press('Enter')
  await expect(chart.getByRole('row')).toHaveCount(11)
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('announces loading, offers retry after a failure, and shows an empty result', async ({ page }) => {
  let release
  let failed = false
  const response = new Promise((resolve) => { release = resolve })
  await page.route(api, async (route) => {
    if (failed) return route.fulfill({ json: { total: 0, byCourse: [], byLocation: [] } })
    await response
    return route.fulfill({ status: 503, json: { message: 'Unavailable' } })
  })
  await page.goto('/dashboard')
  try {
    await expect(page.getByRole('status')).toHaveText('Loading registration counts…')
  } finally {
    release()
  }
  await expect(page.getByRole('status')).toHaveText('Could not load registration counts. Please try again.')
  failed = true
  await page.getByRole('button', { name: 'Retry' }).press('Enter')
  await expect(page.getByRole('status')).toContainText('No registrations yet.')
  await expect(page.getByText('0', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Registrations by course' })).toHaveCount(0)
})
