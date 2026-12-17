import { test, expect } from '@playwright/test'

// UI-level regression test for the OTP sign-in screen.
// Network responses are stubbed inside the test only; the app ships no mocks.
test.describe('Login OTP flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/api/auth/login/**', (route) => {
      const url = route.request().url()
      if (url.includes('/verify')) {
        return route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'Invalid or expired OTP.' }),
        })
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, message: 'OTP sent successfully!' }),
      })
    })
  })

  test('validates email, shows masked target, accepts pasted code, surfaces errors', async ({ page }) => {
    await page.goto('/login')
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await page.getByRole('tab', { name: 'Email' }).click()
    await page.getByLabel('Email address').fill('bad')
    await page.getByRole('button', { name: /Send OTP/ }).click()
    await expect(page.getByRole('alert')).toContainText('valid email')

    await page.getByLabel('Email address').fill('resident@example.com')
    await page.getByRole('button', { name: /Send OTP/ }).click()
    await expect(page.getByText('re••••••@example.com')).toBeVisible()

    await page.locator('.nahom-otp-cell').first().evaluate((el) => {
      const dt = new DataTransfer()
      dt.setData('text', '123456')
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }))
    })
    await page.getByRole('button', { name: /Verify & Continue/ }).click()
    await expect(page.getByRole('alert')).toContainText('Invalid or expired OTP')
    await expect(page.getByRole('button', { name: /Resend OTP in/ })).toBeDisabled()
  })
})
