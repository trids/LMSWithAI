import { expect, test } from '@playwright/test'
import { messages, translate } from '../src/i18n/locale.js'

const locales = [
  { code: 'bn', name: 'বাংলা', welcome: 'LMS-এ স্বাগতম!', contact: 'যোগাযোগ করুন', nameLabel: 'পুরো নাম',
    registrationError: 'আপনার নাম লিখুন।', contactError: 'আপনার বার্তা লিখুন।', font: 'Bengali' },
  { code: 'hi', name: 'हिन्दी', welcome: 'LMS में आपका स्वागत है!', contact: 'संपर्क करें', nameLabel: 'पूरा नाम',
    registrationError: 'अपना नाम दर्ज करें।', contactError: 'अपना संदेश दर्ज करें।', font: 'Devanagari' },
  { code: 'kn', name: 'ಕನ್ನಡ', welcome: 'LMS ಗೆ ಸ್ವಾಗತ!', contact: 'ನಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸಿ', nameLabel: 'ಪೂರ್ಣ ಹೆಸರು',
    registrationError: 'ನಿಮ್ಮ ಹೆಸರನ್ನು ನಮೂದಿಸಿ.', contactError: 'ನಿಮ್ಮ ಸಂದೇಶವನ್ನು ನಮೂದಿಸಿ.', font: 'Kannada' },
  { code: 'ta', name: 'தமிழ்', welcome: 'LMS தளத்திற்கு வரவேற்கிறோம்!', contact: 'எங்களைத் தொடர்புகொள்ளுங்கள்', nameLabel: 'முழுப் பெயர்',
    registrationError: 'உங்கள் பெயரை உள்ளிடுங்கள்.', contactError: 'உங்கள் செய்தியை உள்ளிடுங்கள்.', font: 'Tamil' },
]

const selector = (page) => page.locator('.nav-language select')

test.beforeEach(async ({ page }) => {
  await page.route('https://jsonplaceholder.typicode.com/users', (route) => route.fulfill({
    json: [{ id: 1, name: 'Sample User', username: 'sample', email: 'sample@example.com', phone: '123', company: { name: 'Sample Co.' } }],
  }))
})

for (const width of [320, 768, 1440]) {
  test(`changes all homepage languages at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.locator('h1')).toHaveText('Welcome to LMS!')
    const menu = page.locator('.menu-toggle')
    if (width < 900) await menu.click()
    await expect(selector(page)).toHaveAccessibleName('Language')
    await expect(selector(page)).toHaveValue('en')
    await expect(selector(page).locator('option')).toHaveText(['English', ...locales.map(({ name }) => name)])

    // Reach the selector from Contact Us using the normal tab order.
    const contactLink = page.locator('#primary-navigation a[href="#contact"]')
    await contactLink.focus()
    await page.keyboard.press('Tab')
    await expect(selector(page)).toBeFocused()
    expect(await selector(page).evaluate((element) => getComputedStyle(element).outlineStyle)).toBe('solid')

    const contactForm = page.locator('#contact form')
    const registrationForm = page.locator('#registration form')
    const contactName = contactForm.locator('[name="name"]')
    await contactName.fill('Sample User')
    await contactForm.getByRole('button', { name: 'Try contact form' }).click()
    await registrationForm.getByRole('button', { name: 'Submit registration' }).click()
    await expect(registrationForm.locator('#registration-name-error')).toHaveText('Enter your name.')
    await page.evaluate(() => { document.documentElement.dataset.languageTest = 'same-document' })

    for (const { code, welcome, contact, nameLabel, registrationError, contactError, font } of locales) {
      await selector(page).selectOption(code)
      await expect(page.locator('html')).toHaveAttribute('lang', code)
      await expect(page).toHaveTitle(welcome)
      await expect(page.locator('h1')).toHaveText(welcome)
      await expect(contactLink).toHaveText(contact)
      await expect(contactName).toHaveAccessibleName(nameLabel)
      await expect(contactName).toHaveValue('Sample User')
      await expect(contactForm.locator('#contact-message-error')).toHaveText(contactError)
      await expect(registrationForm.locator('#registration-name-error')).toHaveText(registrationError)
      await expect(page.locator('.course-slider-slide:not([inert]) h3')).toHaveText('Introduction to Web Development')
      await expect(page.locator('.course-slider-slide:not([inert]) strong')).toHaveText('INR 999')
      await expect(page.locator('.external-data-table tbody')).toContainText('Sample User')
      await expect(page.locator('#external-data-title')).toHaveText(translate(code, 'External Data'))
      await expect(page.locator('footer').getByRole('link', { name: translate(code, 'Dashboard') })).toBeVisible()

      const layout = await page.evaluate(async (fontFamily) => {
        await document.fonts.ready
        const root = document.documentElement
        const outsideViewport = [...document.querySelectorAll('header a, header button, header select, main a, main button, main input, main select, main textarea')]
          .filter((node) => {
            const { left, right, width } = node.getBoundingClientRect()
            return width > 0 && (left < 0 || right > root.clientWidth)
          }).map((node) => node.id || node.textContent.trim())

        return {
          overflow: root.scrollWidth - root.clientWidth,
          outsideViewport,
          scriptLoaded: [...document.fonts].some(({ family, status, unicodeRange }) =>
            family.includes(fontFamily) && status === 'loaded' && unicodeRange !== 'U+0-FF'),
        }
      }, `Noto Sans ${font} Variable`)
      expect(layout).toEqual({ overflow: 0, outsideViewport: [], scriptLoaded: true })
    }

    await expect(page.locator('html')).toHaveAttribute('data-language-test', 'same-document')
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('lang', 'ta')
    await expect(page.locator('h1')).toHaveText(locales.at(-1).welcome)
    if (width < 900) await menu.click()
    await expect(selector(page)).toHaveValue('ta')
    await selector(page).selectOption('en')
    await expect(page.locator('h1')).toHaveText('Welcome to LMS!')
  })
}

test('changes language using the keyboard and reopens the page with a valid preference', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 800 })
  await page.addInitScript(() => {
    if (!localStorage.getItem('lms.language')) localStorage.setItem('lms.language', 'unsupported')
  })
  await page.goto('/')
  await expect(selector(page)).toHaveValue('en')
  await selector(page).focus()
  await page.keyboard.press('ArrowDown')
  await expect(selector(page)).toHaveValue('bn')
  await expect(selector(page)).toBeFocused()
  await expect(page.locator('h1')).toHaveText(locales[0].welcome)
  await page.reload()
  await expect(page.locator('h1')).toHaveText(locales[0].welcome)
  await expect(page.locator('.menu-toggle')).toBeVisible()
})

test('catalogs cover every listed locale and preserve interpolation fields', () => {
  expect(new Set(messages.map(([source]) => source)).size).toBe(messages.length)
  const tokens = (message) => [...message.matchAll(/\{\w+\}/gu)].map(([token]) => token).sort()
  for (const [source, ...translations] of messages) {
    expect(translations, source).toHaveLength(locales.length)
    for (const value of translations) {
      expect(value.trim(), source).not.toBe('')
      expect(tokens(value), source).toEqual(tokens(source))
    }
  }
  expect(translate('ta', 'Missing entry {reference}', { reference: 'ABC' })).toBe('Missing entry ABC')
})
