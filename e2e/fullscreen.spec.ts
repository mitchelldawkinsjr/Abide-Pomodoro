import { test, expect } from '@playwright/test'

test.describe('M3 integrated experience', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await page.evaluate(() => {
      localStorage.clear()
    })
    await page.reload()
  })

  test('immersive view, settings, task persistence, and session restore', async ({ page }) => {
    test.setTimeout(90_000)

    await expect(page.getByTestId('focus-experience')).toBeVisible()
    await page.getByTestId('toggle-settings').click()
    await expect(page.getByTestId('sound-enabled')).toBeVisible()

    await page.getByPlaceholder('What are you focusing on?').fill('Prayer list')
    await page.getByRole('button', { name: 'Add' }).click()
    await expect(page.getByText('Prayer list')).toBeVisible()

    await page.waitForFunction(() => localStorage.getItem('abide.appState') !== null)
    await page.evaluate(() => {
      const key = 'abide.appState'
      const raw = localStorage.getItem(key)
      if (!raw) throw new Error('missing state')
      const state = JSON.parse(raw) as {
        settings: { durations: { focusMinutes: number } }
      }
      state.settings.durations.focusMinutes = 0.05
      localStorage.setItem(key, JSON.stringify(state))
    })
    await page.reload()

    await page.getByTestId('enter-immersive').click()
    await expect(page.getByTestId('fullscreen-view')).toBeVisible()

    await page.getByTestId('timer-primary-action').click()
    await expect(page.getByTestId('timer-phase')).toHaveText('Ready')
    await page.getByTestId('timer-primary-action').click()
    await expect(page.getByTestId('timer-phase')).toHaveText('Focus')

    await page.reload()
    await expect(page.getByTestId('timer-phase')).toHaveText('Focus')
    await expect(page.getByText('Prayer list')).toBeVisible()

    await page.getByTestId('enter-immersive').click()
    await expect(page.getByTestId('fullscreen-view')).toBeVisible()
    await page.getByTestId('exit-immersive').click()
    await expect(page.getByTestId('fullscreen-view')).toBeHidden({ timeout: 5000 })
  })

  test('registers service worker and serves offline after cache', async ({ page, context }) => {
    test.setTimeout(90_000)
    await page.goto('/')
    await page.reload()
    await page.waitForFunction(
      `async () => {
        if (!('serviceWorker' in navigator)) return false
        const reg = await navigator.serviceWorker.getRegistration('/')
        return Boolean(reg && reg.active)
      }`,
    )
    await page.reload()

    const manifest = await page.evaluate(async () => {
      const res = await fetch('/manifest.webmanifest')
      return res.json() as Promise<{ display: string; name: string }>
    })
    expect(manifest.display).toBe('standalone')

    await context.setOffline(true)
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Your Pomodoro journey' })).toBeVisible({
      timeout: 15_000,
    })
    await expect(page.getByTestId('install-guide')).toBeVisible()
  })
})
