import { useId } from 'react'
import { usePreferences } from '../PreferencesContext'
import type { MotionPreference, ThemePreference } from '../preferences'
import {
  SegmentedControl,
  type SegmentedControlOption,
} from './SegmentedControl'

const THEME_OPTIONS: readonly SegmentedControlOption<ThemePreference>[] = [
  { value: 'system', label: 'System', description: 'Follow the device setting.' },
  { value: 'calm-light', label: 'Calm light', description: 'Warm, low-glare daylight.' },
  { value: 'calm-dark', label: 'Calm dark', description: 'Dimmed for evening use.' },
  {
    value: 'high-contrast',
    label: 'High contrast',
    description: 'Maximum text and border contrast.',
  },
]

const MOTION_OPTIONS: readonly SegmentedControlOption<MotionPreference>[] = [
  { value: 'system', label: 'System', description: 'Follow the device setting.' },
  { value: 'reduce', label: 'Reduced', description: 'Minimize animation and transitions.' },
  { value: 'full', label: 'Full', description: 'Use the full motion design.' },
]

export interface ShellPreferencesProps {
  className?: string
  heading?: string
}

/**
 * Theme and motion preferences with accessible radio groups. Mount inside
 * `<PreferencesProvider>`; changes persist and apply immediately.
 */
export function ShellPreferences({
  className = '',
  heading = 'Appearance and motion',
}: ShellPreferencesProps) {
  const headingId = useId()
  const controlId = useId()
  const {
    themePreference,
    setThemePreference,
    motionPreference,
    setMotionPreference,
  } = usePreferences()

  return (
    <section
      className={['er-preferences', className].filter(Boolean).join(' ')}
      aria-labelledby={headingId}
    >
      <h2 className="er-preferences__heading" id={headingId}>
        {heading}
      </h2>
      <SegmentedControl
        name={`${controlId}-theme`}
        legend="Color theme"
        options={THEME_OPTIONS}
        value={themePreference}
        onChange={setThemePreference}
      />
      <SegmentedControl
        name={`${controlId}-motion`}
        legend="Motion"
        options={MOTION_OPTIONS}
        value={motionPreference}
        onChange={setMotionPreference}
      />
    </section>
  )
}
