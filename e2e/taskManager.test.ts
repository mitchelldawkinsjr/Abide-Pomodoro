import { test, expect } from '@playwright/test'

test.describe('Task list', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await page.evaluate(() => {
      localStorage.clear()
    })
    await page.reload()
  })

  test('creates, selects, and persists tasks', async ({ page }) => {
    await page.getByPlaceholder('What are you focusing on?').fill('Study Ephesians')
    await page.getByRole('button', { name: 'Add' }).click()
    await expect(page.getByText('Study Ephesians')).toBeVisible()

    await page.getByRole('button', { name: 'Select' }).click()
    await expect(page.getByRole('button', { name: 'Active' })).toBeVisible()
    await expect(page.getByText('Active task: Study Ephesians')).toBeVisible()

    await page.reload()
    await expect(page.getByRole('listitem').getByText('Study Ephesians')).toBeVisible()
    await expect(page.getByText('Active task: Study Ephesians')).toBeVisible()
  })
})
