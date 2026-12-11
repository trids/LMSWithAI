import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { roleDashboards, signInError } from '../src/data/auth.js'

const password = 'a fixture sign-in passphrase'

test.beforeEach(async ({ page }) => {
  await page.route('https://jsonplaceholder.typicode.com/users', (route) => route.fulfill({ json: [] }))
})

test('sign-in dialog keeps and restores keyboard focus, and Register opens the registration section', async ({ page }) => {
  await page.goto('/')
  const trigger = page.getByRole('button', { name: 'Sign in' })
  await trigger.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Sign in' })
  const email = dialog.getByLabel('Email')
  await expect(email).toBeFocused()
  await expect(dialog.getByLabel('Password')).toHaveAttribute('type', 'password')
  await expect(dialog.getByLabel('User Type').locator('option')).toHaveText(['Choose a user type', 'Student', 'Faculty', 'Admin'])
  await page.keyboard.press('Shift+Tab')
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(dialog.getByRole('link', { name: 'Register' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()
  await trigger.click()
  await dialog.getByRole('button', { name: 'Close' }).click()
  await expect(trigger).toBeFocused()
  await trigger.click()
  await dialog.getByRole('link', { name: 'Register' }).click()
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(/#registration$/)
  await expect(page.locator('#registration')).toBeFocused()
})

test('validates fields, announces loading, and shows the same sign-in failure on retry', async ({ page }) => {
  let calls = 0
  let finish
  const pending = new Promise((resolve) => { finish = resolve })
  await page.route('**/api/v1/auth/sign-in', async (route) => {
    if (++calls === 1) await pending
    return route.fulfill({ status: 401, json: { message: signInError } })
  })
  await page.goto('/?signin=1')
  const dialog = page.getByRole('dialog', { name: 'Sign in' })
  await dialog.getByRole('button', { name: 'Sign in' }).click()
  const email = dialog.getByLabel('Email')
  await expect(email).toBeFocused()
  await expect(email).toHaveAccessibleDescription('Enter a valid email address.')
  expect(calls).toBe(0)
  await email.fill('student@example.test')
  await dialog.getByLabel('Password').fill(password)
  await dialog.getByLabel('User Type').selectOption('faculty')
  await dialog.getByRole('button', { name: 'Sign in' }).click()
  try {
    await expect(dialog.getByRole('status')).toHaveText('Signing in…')
    await expect(dialog.getByRole('button', { name: 'Signing in…' })).toBeDisabled()
    await dialog.getByRole('form').dispatchEvent('submit')
    await expect.poll(() => calls).toBe(1)
  } finally {
    finish()
  }
  await expect(dialog.getByRole('status')).toHaveText(signInError)
  await dialog.getByLabel('User Type').selectOption('student')
  await dialog.getByRole('button', { name: 'Sign in' }).click()
  await expect.poll(() => calls).toBe(2)
  await expect(dialog.getByRole('status')).toHaveText(signInError)
})

for (const [index, [role, dashboard]] of Object.entries(roleDashboards).entries()) {
  const width = [320, 768, 1440][index]
  test(`sign-in routes to the ${role} dashboard and signs out at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 720 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    // Supply the SPA shell here so these browser tests can run without the backend.
    await page.route(/\/dashboard\/(student|faculty|admin)$/, async (route) => {
      const response = await route.fetch({ url: new URL('/', route.request().url()).href })
      await route.fulfill({ response })
    })
    let activeRole = null
    await page.route('**/api/v1/auth/sign-in', (route) => {
      const { role: requestedRole } = route.request().postDataJSON()
      activeRole = requestedRole
      return route.fulfill({ json: { role: activeRole } })
    })
    await page.route('**/api/v1/auth/sign-out', (route) => {
      activeRole = null
      return route.fulfill({ status: 204 })
    })
    await page.route('**/api/v1/dashboards/*', (route) => {
      const requested = new URL(route.request().url()).pathname.split('/').at(-1)
      if (!activeRole) return route.fulfill({ status: 401, json: {} })
      if (requested !== activeRole) return route.fulfill({ status: 403, json: { role: activeRole } })
      return route.fulfill({ json: { title: dashboard.title, message: 'Dashboard creation in progress.' } })
    })

    await page.goto(dashboard.path)
    const dialog = page.getByRole('dialog', { name: 'Sign in' })
    await expect(dialog).toBeVisible()
    const bounds = await dialog.boundingBox()
    expect(bounds.x).toBeGreaterThanOrEqual(0)
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width)
    if (width === 320) {
      const { violations } = await new AxeBuilder({ page }).include('.signin-dialog').analyze()
      expect(violations).toEqual([])
    }
    await dialog.getByLabel('Email').fill(role + '@example.test')
    await dialog.getByLabel('Password').fill(password)
    await dialog.getByLabel('User Type').selectOption(role)
    await dialog.getByRole('button', { name: 'Sign in' }).click()
    const heading = page.getByRole('heading', { name: dashboard.title })
    await expect(heading).toBeFocused()
    await expect(page).toHaveURL(new RegExp(dashboard.path + '$'))
    await expect(page.getByText('Dashboard creation in progress.')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)

    const other = Object.values(roleDashboards).find((item) => item !== dashboard)
    await page.goto(other.path)
    await expect(heading).toBeFocused()
    await expect(page).toHaveURL(new RegExp(dashboard.path + '$'))
    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(dialog).toBeVisible()
    expect(activeRole).toBeNull()
  })
}
