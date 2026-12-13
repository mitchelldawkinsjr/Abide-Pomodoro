import { createContext, useContext } from 'react'
import type {
  MotionPreference,
  ResolvedMotion,
  ThemePreference,
} from './preferences'
import type { ThemeId } from './tokens'

export interface PreferencesContextValue {
  /** User choice, which may be `system`. */
  themePreference: ThemePreference
  /** Concrete theme currently applied to the document. */
  resolvedTheme: ThemeId
  setThemePreference: (preference: ThemePreference) => void
  /** User choice, which may be `system`. */
  motionPreference: MotionPreference
  /** Concrete motion behavior currently applied to the document. */
  resolvedMotion: ResolvedMotion
  setMotionPreference: (preference: MotionPreference) => void
}

export const PreferencesContext = createContext<PreferencesContextValue | null>(null)

/** Reads the shell preferences; throws outside `<PreferencesProvider>`. */
export function usePreferences(): PreferencesContextValue {
  const context = useContext(PreferencesContext)
  if (!context) {
    throw new Error('usePreferences must be used within <PreferencesProvider>')
  }
  return context
}
