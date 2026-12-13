import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  applyPreferences,
  getBrowserStorage,
  readMotionPreference,
  readThemePreference,
  resolveMotion,
  resolveTheme,
  writeMotionPreference,
  writeThemePreference,
  type MotionPreference,
  type PreferenceStorage,
  type ThemePreference,
} from './preferences'
import { PreferencesContext, type PreferencesContextValue } from './PreferencesContext'
import { useSystemPrefersDark, useSystemPrefersReducedMotion } from './useMediaQuery'

export interface PreferencesProviderProps {
  children: ReactNode
  /**
   * Storage override for tests or embedded usage. Pass `null` to disable
   * persistence; omitted uses `window.localStorage` when available.
   */
  storage?: PreferenceStorage | null
  /** Overrides any stored theme on every mount. */
  initialThemePreference?: ThemePreference
  /** Used only when no theme is stored; a stored user choice wins. */
  defaultThemePreference?: ThemePreference
  initialMotionPreference?: MotionPreference
  /** Element that receives `data-theme`/`data-motion`; defaults to `<html>`. */
  target?: HTMLElement | null
}

/**
 * Applies theme and motion preferences to the document root and persists the
 * user's choice. Mount once around the application shell.
 */
export function PreferencesProvider({
  children,
  storage,
  initialThemePreference,
  defaultThemePreference,
  initialMotionPreference,
  target,
}: PreferencesProviderProps) {
  const [preferenceStorage] = useState<PreferenceStorage | null>(() =>
    storage === undefined ? getBrowserStorage() : storage,
  )
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>(
    () =>
      initialThemePreference ??
      readThemePreference(
        storage === undefined ? getBrowserStorage() : storage,
        defaultThemePreference,
      ),
  )
  const [motionPreference, setMotionPreferenceState] = useState<MotionPreference>(
    () =>
      initialMotionPreference ??
      readMotionPreference(storage === undefined ? getBrowserStorage() : storage),
  )

  const systemPrefersDark = useSystemPrefersDark()
  const systemPrefersReducedMotion = useSystemPrefersReducedMotion()

  const resolvedTheme = resolveTheme(themePreference, systemPrefersDark)
  const resolvedMotion = resolveMotion(motionPreference, systemPrefersReducedMotion)

  const targetElement =
    target ?? (typeof document === 'undefined' ? null : document.documentElement)

  useEffect(() => {
    if (!targetElement) return
    applyPreferences(targetElement, resolvedTheme, resolvedMotion)
  }, [targetElement, resolvedTheme, resolvedMotion])

  const setThemePreference = useCallback(
    (preference: ThemePreference) => {
      setThemePreferenceState(preference)
      writeThemePreference(preferenceStorage, preference)
    },
    [preferenceStorage],
  )

  const setMotionPreference = useCallback(
    (preference: MotionPreference) => {
      setMotionPreferenceState(preference)
      writeMotionPreference(preferenceStorage, preference)
    },
    [preferenceStorage],
  )

  const value = useMemo<PreferencesContextValue>(
    () => ({
      themePreference,
      resolvedTheme,
      setThemePreference,
      motionPreference,
      resolvedMotion,
      setMotionPreference,
    }),
    [
      themePreference,
      resolvedTheme,
      setThemePreference,
      motionPreference,
      resolvedMotion,
      setMotionPreference,
    ],
  )

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}
