import { test, expect } from '@playwright/test'

test.describe('Abide M0 shell', () => {
  test('loads home page with tagline and default durations', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('link', { name: /Abide/i })).toBeVisible()
    await expect(page.getByText('Focus with purpose. Rest in His presence.')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'A quiet place to begin' })).toBeVisible()
    await expect(page.getByText('25m', { exact: true })).toBeVisible()
    await expect(page.getByText('5m', { exact: true })).toBeVisible()
  })

  test('capture M0 UI screenshots for issue evidence', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/')
    await page.screenshot({ path: 'artifacts/issue-18/home-desktop.png', fullPage: true })

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    await page.screenshot({ path: 'artifacts/issue-18/home-mobile.png', fullPage: true })
  })
})