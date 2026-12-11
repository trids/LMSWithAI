import { expect, test } from '@playwright/test'

const endpoint = '**/api/v1/registrations'
const examplePassword = 't'
const courseNames = [
  'Introduction to Web Development', 'React Fundamentals', 'Node.js and Express Essentials',
  'Full-Stack Application Development', 'MEAN Stack', 'MERN Stack',
]

test.beforeEach(async ({ page }) => {
  await page.route('https://jsonplaceholder.typicode.com/users', (route) => route.fulfill({ json: [] }))
})

for (const width of [320, 768, 1440]) {
  test(`registration fields and the course options fit at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 })
    await page.goto('/#registration')
    const form = page.getByRole('form', { name: 'Start learning.' })
    await expect(form.getByLabel('Name', { exact: true })).toHaveAttribute('required', '')
    await expect(form.getByLabel('Email', { exact: true })).toHaveAttribute('type', 'email')
    const password = form.getByLabel('Password', { exact: true })
    await expect(password).toHaveAttribute('type', 'password')
    await expect(password).toHaveAttribute('required', '')
    await expect(password).toHaveAccessibleDescription('Use up to 128 characters.')
    const userType = form.getByLabel('User Type', { exact: true })
    await expect(userType).toHaveAttribute('required', '')
    await expect(userType.locator('option')).toHaveText(['Choose a user type', 'Student', 'Faculty', 'Admin'])
    await expect(form.getByLabel('Course', { exact: true }).locator('option')).toHaveText(['Choose a course', ...courseNames])
    await expect(form.getByLabel('Location (optional)')).toBeVisible()
    await expect(form.getByLabel('Remark (optional)')).toHaveAttribute('maxlength', '500')
    await form.getByLabel('Email', { exact: true }).focus()
    await page.keyboard.press('Tab')
    await expect(password).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(userType).toBeFocused()
    const allFit = await form.evaluate((element) => [...element.querySelectorAll('input, select, textarea, button')].every((control) => {
      const { left, right } = control.getBoundingClientRect()
      return left >= 0 && right <= document.documentElement.clientWidth
    }))
    expect(allFit).toBe(true)
  })
}

test('blocks missing and invalid input before sending a request', async ({ page }) => {
  let requests = 0
  await page.route(endpoint, (route) => {
    requests += 1
    return route.abort()
  })
  await page.goto('/#registration')
  const form = page.getByRole('form', { name: 'Start learning.' })
  const submit = form.getByRole('button', { name: 'Submit registration' })
  await submit.click()
  await expect(form.locator('[aria-invalid="true"]')).toHaveCount(5)
  await expect(form.getByLabel('Name', { exact: true })).toBeFocused()
  await form.getByLabel('Name', { exact: true }).fill('Example Learner')
  await form.getByLabel('Email', { exact: true }).fill('not-an-email')
  await form.getByLabel('Course', { exact: true }).selectOption('mean')
  await submit.click()
  await expect(form.getByText('Enter an email address like name@example.com.')).toBeVisible()
  await form.getByLabel('Email', { exact: true }).fill('learner@example.com')
  const password = form.getByLabel('Password', { exact: true })
  await form.getByLabel('User Type', { exact: true }).selectOption('student')
  await submit.click()
  await expect(password).toBeFocused()
  await expect(password).toHaveAccessibleDescription(/Enter a password/)
  expect(requests).toBe(0)
})

test('preserves failed submissions, retries with the same key, and prevents concurrent posts', async ({ page }) => {
  const requests = []
  let finish
  const loading = new Promise((resolve) => { finish = resolve })
  await page.route(endpoint, async (route) => {
    const request = route.request()
    const { password, ...values } = request.postDataJSON()
    requests.push({ key: request.headers()['idempotency-key'], values, passwordMatches: password === examplePassword })
    if (requests.length === 1) return route.fulfill({ status: 503, json: { message: 'Unavailable' } })
    await loading
    return route.fulfill({ status: 201, json: { registrationId: '42' } })
  })
  await page.goto('/')
  await page.getByRole('link', { name: 'Select React Fundamentals for registration' }).click()
  const form = page.getByRole('form', { name: 'Start learning.' })
  const name = form.getByLabel('Name', { exact: true })
  const email = form.getByLabel('Email', { exact: true })
  const password = form.getByLabel('Password', { exact: true })
  const userType = form.getByLabel('User Type', { exact: true })
  const course = form.getByLabel('Course', { exact: true })
  const location = form.getByLabel('Location (optional)')
  const remark = form.getByLabel('Remark (optional)')
  const submit = form.getByRole('button', { name: 'Submit registration' })
  const status = form.getByRole('status')
  await expect(course).toHaveValue('react-fundamentals')
  await name.fill('Example Learner')
  await email.fill('learner@example.com')
  await password.fill(examplePassword)
  await userType.selectOption('faculty')
  await location.fill('Pune')
  await remark.fill('Evening classes')
  await submit.click()
  await expect(status).toHaveText('Could not submit your registration. Your details are still here. Please try again.')
  for (const [field, value] of [
    [name, 'Example Learner'], [email, 'learner@example.com'], [userType, 'faculty'],
    [course, 'react-fundamentals'], [location, 'Pune'], [remark, 'Evening classes'],
  ]) {
    await expect(field).toHaveValue(value)
  }
  expect(await password.inputValue() === examplePassword).toBe(true)
  await submit.click()
  try {
    await expect(form.getByRole('button', { name: 'Submitting…' })).toBeDisabled()
    await expect(status).toHaveText('Submitting registration…')
    await form.dispatchEvent('submit')
    await expect.poll(() => requests.length).toBe(2)
  } finally {
    finish()
  }
  await expect(status).toHaveText('Registration submitted. Your reference is 42.')
  expect(requests[0]).toEqual(requests[1])
  expect(requests[0].values).toMatchObject({ requestedUserType: 'faculty', remark: 'Evening classes' })
  expect(requests[0].passwordMatches).toBe(true)
  expect(requests).toHaveLength(2)
  await expect(name).toHaveValue('')
  await expect(password).toHaveValue('')
  await expect(userType).toHaveValue('')
  await expect(remark).toHaveValue('')
})

test('displays server validation beside the field and keeps its entered value', async ({ page }) => {
  await page.route(endpoint, (route) => route.fulfill({
    status: 422,
    json: { errors: { email: 'Correct your email address.' } },
  }))
  await page.goto('/#registration')
  const form = page.getByRole('form', { name: 'Start learning.' })
  await form.getByLabel('Name', { exact: true }).fill('Example Learner')
  const email = form.getByLabel('Email', { exact: true })
  await email.fill('learner@example.com')
  await form.getByLabel('Password', { exact: true }).fill(examplePassword)
  await form.getByLabel('User Type', { exact: true }).selectOption('admin')
  await form.getByLabel('Course', { exact: true }).selectOption('mern')
  await form.getByRole('button', { name: 'Submit registration' }).click()
  await expect(email).toHaveAccessibleDescription('Correct your email address.')
  await expect(email).toHaveValue('learner@example.com')
  await expect(email).toBeFocused()
})
