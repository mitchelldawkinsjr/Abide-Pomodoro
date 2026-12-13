import { test, expect } from '@playwright/test'

test.describe('Pomodoro timer', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await page.evaluate(() => {
      localStorage.clear()
    })
    await page.reload()
  })

  test('full journey UI: begin, pause, resume, and complete focus via short durations', async ({
    page,
  }) => {
    test.setTimeout(60_000)
    await expect(page.getByRole('heading', { name: 'Your Pomodoro journey' })).toBeVisible()

    await page.waitForFunction(() => localStorage.getItem('abide.appState') !== null)
    await page.evaluate(() => {
      const key = 'abide.appState'
      const raw = localStorage.getItem(key)
      if (!raw) throw new Error('missing app state')
      const state = JSON.parse(raw) as {
        settings: { durations: { focusMinutes: number; shortBreakMinutes: number } }
      }
      state.settings.durations.focusMinutes = 0.05
      state.settings.durations.shortBreakMinutes = 0.05
      localStorage.setItem(key, JSON.stringify(state))
    })
    await page.reload()

    await page.getByTestId('timer-primary-action').click()
    await expect(page.getByTestId('timer-phase')).toHaveText('Ready')
    await page.getByTestId('timer-primary-action').click()

    await expect(page.getByTestId('timer-phase')).toHaveText('Focus')
    await expect(page.getByRole('timer')).toBeVisible()

    await page.getByRole('button', { name: 'Pause' }).click()
    await expect(page.getByTestId('timer-phase')).toHaveText('Paused')
    await page.getByRole('button', { name: 'Resume' }).click()

    await expect(page.getByTestId('timer-phase')).toHaveText('Short break', { timeout: 15_000 })
  })

  test('restores timer after reload', async ({ page }) => {
    test.setTimeout(60_000)
    await page.getByTestId('toggle-settings').click()
    await page.getByLabel('Focus (min)').fill('1')
    await page.getByTestId('timer-primary-action').click()
    await expect(page.getByTestId('timer-phase')).toHaveText('Ready')
    await page.getByTestId('timer-primary-action').click()
    await expect(page.getByTestId('timer-phase')).toHaveText('Focus')

    const timeBefore = await page.getByRole('timer').textContent()
    await page.reload()
    await expect(page.getByTestId('timer-phase')).toHaveText('Focus')
    const timeAfter = await page.getByRole('timer').textContent()
    expect(timeAfter).toBeTruthy()
    expect(timeBefore).toBeTruthy()
  })
})
