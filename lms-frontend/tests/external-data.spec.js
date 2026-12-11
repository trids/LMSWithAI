import { expect, test } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'

const usersUrl = 'https://jsonplaceholder.typicode.com/users'
const sampleUsers = [
  {
    id: 1,
    name: 'Avery Example',
    username: 'avery.test',
    email: 'avery@example.com',
    phone: '555-0101',
    company: { name: 'Example Studio', catchPhrase: 'Excluded from the table' },
  },
  {
    id: 2,
    name: 'Morgan Example',
    username: 'morgan.test',
    email: 'morgan@example.com',
    phone: '555-0102',
    company: { name: 'Demo Workshop' },
  },
]

for (const width of [320, 701, 768, 1440]) {
  test(`maps sample users to an accessible table at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.route(usersUrl, (route) => route.fulfill({ json: sampleUsers }))
    await page.goto('/')

    const menu = page.getByRole('button', { name: 'Menu', exact: true })
    const compact = width <= 900
    if (compact) await menu.press('Enter')
    const nav = page.getByRole('navigation', { name: 'Main navigation' })
    const items = nav.locator(':scope > a, :scope > .courses-navigation > button')
    await expect(items).toHaveText(['Home', /^Courses/, 'Registration', 'External Data', 'Trending Topics', 'Contact Us'])
    const externalDataLink = nav.getByRole('link', { name: 'External Data', exact: true })
    if (compact) {
      await externalDataLink.press('Enter')
      await expect(menu).toHaveAttribute('aria-expanded', 'false')
    } else {
      await externalDataLink.click()
    }
    await expect(page).toHaveURL(/#external-data$/)

    const section = page.getByRole('region', { name: 'External Data', exact: true })
    const table = section.getByRole('table', { name: 'Sample users from JSONPlaceholder' })
    await expect(section.getByRole('status')).toHaveText('Showing 2 sample users.')
    await expect(table.getByRole('rowheader', { name: sampleUsers[0].name })).toBeInViewport()
    await expect(table.getByRole('columnheader')).toHaveText(['Name', 'Username', 'Email', 'Phone', 'Company'])
    const rows = table.locator('tbody tr')
    await expect(rows).toHaveCount(2)
    for (const [index, user] of sampleUsers.entries()) {
      await expect(rows.nth(index).locator('th, td')).toHaveText([
        user.name, user.username, user.email, user.phone, user.company.name,
      ])
    }

    const scrollArea = section.getByRole('region', { name: 'Sample user table scroll area' })
    const overflow = await scrollArea.evaluate(async (element) => {
      await document.fonts.ready
      const root = document.documentElement
      return { table: element.scrollWidth - element.clientWidth, page: root.scrollWidth - root.clientWidth }
    })
    expect(overflow.page).toBe(0)
    if (width < 1000) {
      expect(overflow.table).toBeGreaterThan(0)
      await scrollArea.focus()
      await page.keyboard.press('ArrowRight')
      await expect.poll(() => scrollArea.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0)
    } else {
      expect(overflow.table).toBe(0)
    }

    const { violations } = await new AxeBuilder({ page })
      .include('#external-data')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(violations.map(({ id }) => id)).toEqual([])
  })
}

test('announces loading, recovers from a failed request, and preserves keyboard focus', async ({ page }) => {
  let resolveFailure
  const failure = new Promise((resolve) => { resolveFailure = resolve })
  let shouldSucceed = false
  await page.route(usersUrl, async (route) => {
    if (shouldSucceed) return route.fulfill({ json: sampleUsers })
    await failure
    return route.fulfill({ status: 503 })
  })

  await page.goto('/#external-data')
  const section = page.getByRole('region', { name: 'External Data', exact: true })
  const status = section.getByRole('status')
  try {
    await expect(status).toHaveText('Loading sample users…')
    await expect(section.getByRole('table')).toHaveCount(0)
  } finally {
    resolveFailure()
  }

  await expect(status).toHaveText('Could not load sample users. Check your connection and try again.')
  shouldSucceed = true
  await section.getByRole('button', { name: 'Retry' }).press('Enter')
  await expect(status).toHaveText('Showing 2 sample users.')
  await expect(status).toBeFocused()
  await expect(section.getByRole('table')).toBeVisible()
})

test('shows the empty state when the API returns an empty array', async ({ page }) => {
  await page.route(usersUrl, (route) => route.fulfill({ json: [] }))
  await page.goto('/#external-data')
  const section = page.getByRole('region', { name: 'External Data', exact: true })
  await expect(section.getByRole('status')).toHaveText('The external API returned no sample users.')
  await expect(section.getByRole('table')).toHaveCount(0)
  await expect(section.getByRole('button', { name: 'Retry' })).toHaveCount(0)
})
