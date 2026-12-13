import { test, expect } from '@playwright/test'

const ARTIFACT_DIR = 'artifacts/issue-24'

const VIEWPORTS = [
  { name: 'phone-portrait', width: 390, height: 844 },
  { name: 'phone-landscape', width: 844, height: 390 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1280, height: 800 },
] as const

async function seedShortIntervals(page: import('@playwright/test').Page) {
  await page.waitForFunction(() => localStorage.getItem('abide.appState') !== null)
  await page.evaluate(() => {
    const raw = localStorage.getItem('abide.appState')
    if (!raw) throw new Error('missing state')
    const state = JSON.parse(raw) as {
      settings: { durations: { focusMinutes: number; shortBreakMinutes: number } }
    }
    state.settings.durations.focusMinutes = 0.02
    state.settings.durations.shortBreakMinutes = 0.5
    localStorage.setItem('abide.appState', JSON.stringify(state))
  })
  await page.reload()
}

test.describe('M4 V1 validation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await page.evaluate(() => {
      localStorage.clear()
    })
    await page.reload()
  })

  test('responsive layouts — review screenshots', async ({ page }) => {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await page.goto('/')
      await expect(page.getByTestId('focus-experience')).toBeVisible()
      await page.screenshot({
        path: `${ARTIFACT_DIR}/home-${vp.name}.png`,
        fullPage: true,
      })
    }
  })

  test('keyboard navigation and accessible timer announcements', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('toggle-settings').focus()
    await expect(page.getByTestId('toggle-settings')).toBeFocused()

    await expect(page.locator('[role="timer"][aria-live="polite"]')).toBeVisible()
    await page.getByTestId('toggle-settings').click()
    await expect(page.getByTestId('breathing-enabled')).toBeVisible()
    await page.getByTestId('breathing-enabled').focus()
    await expect(page.getByTestId('breathing-enabled')).toBeFocused()
  })

  test('reduced motion and optional breathing on break', async ({ page }) => {
    test.setTimeout(60_000)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await seedShortIntervals(page)
    await page.getByTestId('timer-primary-action').click()
    await expect(page.getByTestId('timer-phase')).toHaveText('Ready')
    await page.getByTestId('timer-primary-action').click()
    await expect(page.getByTestId('timer-phase')).toHaveText('Focus')

    await expect(page.getByTestId('timer-phase')).toHaveText('Short break', { timeout: 15_000 })
    await expect(page.getByTestId('box-breathing')).toBeVisible({ timeout: 10_000 })
    await page.screenshot({
      path: `${ARTIFACT_DIR}/break-breathing-reduced-motion.png`,
      fullPage: true,
    })
  })

  test('timer restoration after reload, visibility, and single completion credit', async ({
    page,
    context,
  }) => {
    test.setTimeout(90_000)
    await page.getByPlaceholder('What are you focusing on?').fill('Deep work')
    await page.getByRole('button', { name: 'Add' }).click()
    await page.getByRole('button', { name: 'Select' }).click()

    await page.getByTestId('toggle-settings').click()
    await page.getByLabel('Focus (min)').fill('1')
    await page.getByTestId('timer-primary-action').click()
    await expect(page.getByTestId('timer-phase')).toHaveText('Ready')
    await page.getByTestId('timer-primary-action').click()
    await expect(page.getByTestId('timer-phase')).toHaveText('Focus')

    await page.reload()
    await expect(page.getByTestId('timer-phase')).toHaveText('Focus')

    await page.evaluate(() => {
      const raw = localStorage.getItem('abide.appState')
      if (!raw) throw new Error('missing')
      const state = JSON.parse(raw) as { timer: { deadlineAt: number } }
      state.timer.deadlineAt = Date.now() - 2000
      localStorage.setItem('abide.appState', JSON.stringify(state))
    })
    await page.reload()
    await expect(page.getByTestId('timer-phase')).toHaveText('Short break', { timeout: 10_000 })

    const page2 = await context.newPage()
    await page2.goto('/')
    await expect(page2.getByTestId('timer-phase')).toHaveText('Short break')

    const sessions = await page.evaluate(() => {
      const raw = localStorage.getItem('abide.appState')
      const state = JSON.parse(raw ?? '{}') as {
        tasks: { tasks: { title: string; completedFocusSessions: number }[] }
      }
      const task = state.tasks.tasks.find((t) => t.title === 'Deep work')
      return task?.completedFocusSessions ?? 0
    })
    expect(sessions).toBe(1)
    await page2.close()
  })

  test('service worker update path remains available after load', async ({ page }) => {
    await page.goto('/')
    await page.reload()
    const hasSw = await page.evaluate(async () => {
      const sw = (
        navigator as unknown as {
          serviceWorker?: { getRegistration: (scope: string) => Promise<unknown> }
        }
      ).serviceWorker
      if (!sw) return false
      const reg = await sw.getRegistration('/')
      return Boolean(reg)
    })
    expect(hasSw).toBe(true)
  })
})
