import { expect, test } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'

const feedUrl = 'https://dev.to/api/articles?*'
const weeklyPosts = [
  { tag_list: ['react', 'javascript', 'beginners'] },
  { tag_list: ['react', 'css', 'css'] },
  { tag_list: ['react', 'javascript'] },
  { tag_list: ['typescript'] },
]

test.beforeEach(async ({ page }) => {
  await page.route('https://jsonplaceholder.typicode.com/users', (route) => route.fulfill({ json: [] }))
})

for (const width of [320, 768, 1440]) {
  test(`opens the ranked topic page and fits at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.route(feedUrl, (route) => route.fulfill({ json: weeklyPosts }))
    await page.goto('/')

    const nav = page.getByRole('navigation', { name: 'Main navigation' })
    if (width <= 900) await page.getByRole('button', { name: 'Menu', exact: true }).press('Enter')
    const link = nav.getByRole('link', { name: 'Trending Topics' })
    await link.press('Enter')
    await expect(page).toHaveURL(/\/trending-topics$/)
    await expect(page).toHaveTitle('Trending Topics | LMS')
    await expect(page.getByRole('heading', { level: 1, name: 'Trending Topics' })).toBeVisible()

    const feed = page.getByRole('region', { name: 'Explore the feed.' })
    await page.getByRole('link', { name: 'Browse topics' }).click()
    await expect(feed).toBeFocused()
    await expect(feed.getByRole('heading', { name: 'React', exact: true })).toBeVisible()
    await expect(feed.getByText('3 posts in the sample')).toBeVisible()
    await expect(feed.getByRole('link', { name: 'Explore React on DEV' })).toHaveAttribute('href', 'https://dev.to/t/react')
    await expect(feed.getByRole('listitem')).toHaveText([/JavaScript\s*2 posts/, /CSS\s*1 post/, /TypeScript\s*1 post/])
    await expect(feed.getByRole('status')).toHaveText('Showing 4 topics.')

    const dimensions = await page.evaluate(async () => {
      await document.fonts.ready
      const root = document.documentElement
      return [root.scrollWidth, root.clientWidth]
    })
    expect(dimensions[0]).toBe(dimensions[1])

    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }))).toEqual([])

    if (width <= 900) await page.getByRole('button', { name: 'Menu', exact: true }).press('Enter')
    await expect(link).toHaveAttribute('aria-current', 'page')
    await nav.getByRole('link', { name: 'Registration', exact: true }).press('Enter')
    await expect(page).toHaveURL(/\/#registration$/)
    await expect(page.getByRole('form', { name: 'Start learning.' })).toBeVisible()
  })
}

test('switches between date ranges and shows an empty result', async ({ page }) => {
  await page.route(feedUrl, (route) => {
    const params = new URL(route.request().url()).searchParams
    return route.fulfill({ json: params.get('top') === '30' ? [] : weeklyPosts })
  })
  await page.goto('/trending-topics')
  await expect(page.getByRole('status')).toHaveText('Showing 4 topics.')
  const monthly = page.getByRole('button', { name: 'Last 30 days' })
  await monthly.press('Enter')
  await expect(monthly).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('status')).toHaveText('No matching topics for this period. Try another date range.')
  await expect(page.getByRole('heading', { name: 'React', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Last 7 days' }).press('Enter')
  await expect(page.getByRole('status')).toHaveText('Showing 4 topics.')
})

test('reports a failed request and retries from the keyboard', async ({ page }) => {
  let releaseRequest
  const waitForLoading = new Promise((resolve) => { releaseRequest = resolve })
  let retrying = false
  await page.route(feedUrl, async (route) => {
    if (retrying) return route.fulfill({ json: weeklyPosts })
    await waitForLoading
    return route.fulfill({ status: 503 })
  })
  await page.goto('/trending-topics')
  const status = page.getByRole('status')
  try {
    await expect(status).toHaveText('Loading trending topics…')
  } finally {
    releaseRequest()
  }
  await expect(status).toHaveText('Could not load topics from DEV Community. Try again in a moment.')
  retrying = true
  await page.getByRole('button', { name: 'Retry' }).press('Enter')
  await expect(status).toHaveText('Showing 4 topics.')
  await expect(status).toBeFocused()
})
