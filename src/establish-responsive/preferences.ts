/**
 * Theme and motion preference logic for the responsive shell.
 *
 * Kept free of React and DOM globals at module scope so it can be unit tested
 * and reused by the provider. The provider applies the resolved values to
 * `document.documentElement` as `data-theme` and `data-motion`.
 */

import {
  isThemeId,
  THEME_COLOR_SCHEMES,
  THEME_IDS,
  type ThemeId,
} from './tokens'

export const THEME_STORAGE_KEY = 'abide.shell.theme'
export const MOTION_STORAGE_KEY = 'abide.shell.motion'

export const PREFERS_DARK_QUERY = '(prefers-color-scheme: dark)'
export const PREFERS_REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

/** A theme choice that may follow the operating system. */
export type ThemePreference = 'system' | ThemeId

/** An app-level motion choice that may follow the operating system. */
export type MotionPreference = 'system' | 'reduce' | 'full'

/** The concrete motion behavior after the system preference is resolved. */
export type ResolvedMotion = 'reduce' | 'full'

export const THEME_PREFERENCES = ['system', ...THEME_IDS] as const
export const MOTION_PREFERENCES = ['system', 'reduce', 'full'] as const

/**
 * Minimal storage surface, structurally compatible with `window.localStorage`.
 * Optional so tests and privacy modes can pass `null`.
 */
export interface PreferenceStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'system' || isThemeId(value)
}

export function isMotionPreference(value: unknown): value is MotionPreference {
  return typeof value === 'string' && MOTION_PREFERENCES.some((preference) => preference === value)
}

/** Resolves a theme preference against the OS `prefers-color-scheme` value. */
export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): ThemeId {
  if (preference === 'system') {
    return systemPrefersDark ? 'calm-dark' : 'calm-light'
  }
  return preference
}

/** Resolves a motion preference against the OS `prefers-reduced-motion` value. */
export function resolveMotion(
  preference: MotionPreference,
  systemPrefersReduced: boolean,
): ResolvedMotion {
  if (preference === 'system') {
    return systemPrefersReduced ? 'reduce' : 'full'
  }
  return preference
}

function readPreference<T extends string>(
  storage: PreferenceStorage | null,
  key: string,
  isPreference: (value: unknown) => value is T,
  fallback: T,
): T {
  if (!storage) return fallback
  try {
    const stored = storage.getItem(key)
    return isPreference(stored) ? stored : fallback
  } catch {
    return fallback
  }
}

function writePreference(
  storage: PreferenceStorage | null,
  key: string,
  value: string,
): void {
  if (!storage) return
  try {
    storage.setItem(key, value)
  } catch {
    // Storage may be blocked (private mode/quota); the in-memory preference
    // still applies for this session.
  }
}

export function readThemePreference(
  storage: PreferenceStorage | null,
  fallback: ThemePreference = 'system',
): ThemePreference {
  return readPreference(storage, THEME_STORAGE_KEY, isThemePreference, fallback)
}

export function readMotionPreference(storage: PreferenceStorage | null): MotionPreference {
  return readPreference(storage, MOTION_STORAGE_KEY, isMotionPreference, 'system')
}

export function writeThemePreference(
  storage: PreferenceStorage | null,
  preference: ThemePreference,
): void {
  writePreference(storage, THEME_STORAGE_KEY, preference)
}

export function writeMotionPreference(
  storage: PreferenceStorage | null,
  preference: MotionPreference,
): void {
  writePreference(storage, MOTION_STORAGE_KEY, preference)
}

/** Applies resolved preferences to the document root (or a test element). */
export function applyPreferences(
  root: HTMLElement,
  theme: ThemeId,
  motion: ResolvedMotion,
): void {
  root.dataset.theme = theme
  root.dataset.motion = motion
  root.style.colorScheme = THEME_COLOR_SCHEMES[theme]
}

/** Returns `window.localStorage` when available, or `null` when blocked. */
export function getBrowserStorage(): PreferenceStorage | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage
  } catch {
    return null
  }
}
