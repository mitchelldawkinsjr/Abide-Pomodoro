import { describe, expect, it } from 'vitest'
import {
  applyPreferences,
  isMotionPreference,
  isThemePreference,
  MOTION_STORAGE_KEY,
  PREFERS_DARK_QUERY,
  PREFERS_REDUCED_MOTION_QUERY,
  readMotionPreference,
  readThemePreference,
  resolveMotion,
  resolveTheme,
  THEME_STORAGE_KEY,
  writeMotionPreference,
  writeThemePreference,
  type PreferenceStorage,
} from './preferences'

function createStorage(initial: Record<string, string> = {}): PreferenceStorage {
  const values = new Map(Object.entries(initial))
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value)
    },
  }
}

describe('theme resolution', () => {
  it('follows the operating system only for the system preference', () => {
    expect(resolveTheme('system', true)).toBe('calm-dark')
    expect(resolveTheme('system', false)).toBe('calm-light')
    expect(resolveTheme('high-contrast', true)).toBe('high-contrast')
    expect(resolveTheme('calm-light', true)).toBe('calm-light')
  })

  it('validates theme preferences', () => {
    expect(isThemePreference('system')).toBe(true)
    expect(isThemePreference('calm-dark')).toBe(true)
    expect(isThemePreference('dark')).toBe(false)
    expect(isThemePreference(null)).toBe(false)
  })

  it('exposes the media queries used by the provider', () => {
    expect(PREFERS_DARK_QUERY).toBe('(prefers-color-scheme: dark)')
    expect(PREFERS_REDUCED_MOTION_QUERY).toBe('(prefers-reduced-motion: reduce)')
  })
})

describe('motion resolution', () => {
  it('resolves system motion and honors explicit choices', () => {
    expect(resolveMotion('system', true)).toBe('reduce')
    expect(resolveMotion('system', false)).toBe('full')
    expect(resolveMotion('full', true)).toBe('full')
    expect(resolveMotion('reduce', false)).toBe('reduce')
  })

  it('validates motion preferences', () => {
    expect(isMotionPreference('system')).toBe(true)
    expect(isMotionPreference('reduce')).toBe(true)
    expect(isMotionPreference('full')).toBe(true)
    expect(isMotionPreference('none')).toBe(false)
  })
})

describe('preference persistence', () => {
  it('reads stored values and falls back for invalid data', () => {
    const storage = createStorage({
      [THEME_STORAGE_KEY]: 'calm-dark',
      [MOTION_STORAGE_KEY]: 'reduce',
    })
    expect(readThemePreference(storage)).toBe('calm-dark')
    expect(readMotionPreference(storage)).toBe('reduce')

    const invalid = createStorage({
      [THEME_STORAGE_KEY]: 'neon',
      [MOTION_STORAGE_KEY]: 'spin',
    })
    expect(readThemePreference(invalid)).toBe('system')
    expect(readMotionPreference(invalid)).toBe('system')
    expect(readThemePreference(null)).toBe('system')
    expect(readMotionPreference(null)).toBe('system')
  })

  it('writes preferences under the namespaced keys', () => {
    const storage = createStorage()
    writeThemePreference(storage, 'high-contrast')
    writeMotionPreference(storage, 'full')
    expect(storage.getItem(THEME_STORAGE_KEY)).toBe('high-contrast')
    expect(storage.getItem(MOTION_STORAGE_KEY)).toBe('full')
  })

  it('survives storage that throws (privacy modes and quota errors)', () => {
    const throwingStorage: PreferenceStorage = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }

    expect(readThemePreference(throwingStorage)).toBe('system')
    expect(readMotionPreference(throwingStorage)).toBe('system')
    expect(() => {
      writeThemePreference(throwingStorage, 'calm-dark')
      writeMotionPreference(throwingStorage, 'reduce')
    }).not.toThrow()
  })
})

describe('applyPreferences', () => {
  it('writes theme, motion, and native color-scheme to the target element', () => {
    const root = document.createElement('div')

    applyPreferences(root, 'calm-dark', 'reduce')
    expect(root.dataset.theme).toBe('calm-dark')
    expect(root.dataset.motion).toBe('reduce')
    expect(root.style.colorScheme).toBe('dark')

    applyPreferences(root, 'high-contrast', 'full')
    expect(root.dataset.theme).toBe('high-contrast')
    expect(root.dataset.motion).toBe('full')
    expect(root.style.colorScheme).toBe('light')
  })
})
