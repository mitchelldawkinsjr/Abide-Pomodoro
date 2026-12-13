/**
 * Public entry point for the responsive shell workstream (M0).
 *
 * Wiring stream: import the shell, provider, and preference controls from
 * here. `AppShell` imports its stylesheet, so no extra CSS import is needed.
 */

export { AppShell, type AppShellProps } from './AppShell'
export {
  PreferencesProvider,
  type PreferencesProviderProps,
} from './PreferencesProvider'
export {
  usePreferences,
  type PreferencesContextValue,
} from './PreferencesContext'
export { useReducedMotion } from './useReducedMotion'
export { Button, type ButtonProps, type ButtonSize, type ButtonVariant } from './controls/Button'
export { IconButton, type IconButtonProps } from './controls/IconButton'
export {
  SegmentedControl,
  type SegmentedControlOption,
  type SegmentedControlProps,
} from './controls/SegmentedControl'
export {
  ShellPreferences,
  type ShellPreferencesProps,
} from './controls/ShellPreferences'
export { VisuallyHidden, type VisuallyHiddenProps } from './controls/VisuallyHidden'
export * from './tokens'
export * from './preferences'
