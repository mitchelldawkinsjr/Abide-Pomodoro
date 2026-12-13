import { usePreferences } from './PreferencesContext'

/**
 * True when animation should be minimized. Combines the app-level motion
 * preference with the OS setting resolved by `PreferencesProvider`.
 */
export function useReducedMotion(): boolean {
  const { resolvedMotion } = usePreferences()
  return resolvedMotion === 'reduce'
}
