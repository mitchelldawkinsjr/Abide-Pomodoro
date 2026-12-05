import { ARTWORK_CATALOG } from '@/data/artworkCatalog'
import type { SettingsState, TimerDurations } from '@/lib/contracts'
import { DEFAULT_DURATIONS } from '@/lib/contracts'

export interface SettingsPanelProps {
  settings: SettingsState
  onChange: (settings: SettingsState) => void
}

function DurationField({
  label,
  minutes,
  onMinutes,
}: {
  label: string
  minutes: number
  onMinutes: (n: number) => void
}) {
  return (
    <label className="flex flex-col gap-1 text-sm text-abide-moss">
      {label}
      <input
        type="number"
        min={1}
        max={120}
        value={minutes}
        onChange={(e) => {
          const n = parseInt(e.target.value, 10)
          if (Number.isFinite(n) && n > 0) onMinutes(n)
        }}
        className="rounded-lg border border-abide-sage/30 bg-abide-cream/50 px-3 py-2 text-abide-forest"
      />
    </label>
  )
}

export function SettingsPanel({ settings, onChange }: SettingsPanelProps) {
  const patchDurations = (patch: Partial<TimerDurations>) => {
    onChange({
      ...settings,
      durations: { ...settings.durations, ...patch },
    })
  }

  return (
    <section
      className="w-full max-w-lg rounded-[var(--radius-abide)] border border-abide-sage/25 bg-white/50 p-6"
      aria-labelledby="settings-heading"
    >
      <div className="flex items-center justify-between gap-4">
        <h2
          id="settings-heading"
          className="font-[family-name:var(--font-abide-serif)] text-xl font-semibold text-abide-forest"
        >
          Timer settings
        </h2>
        <button
          type="button"
          className="text-xs text-abide-moss underline hover:text-abide-forest"
          onClick={() => { onChange({ ...settings, durations: { ...DEFAULT_DURATIONS } }); }
          }
        >
          Reset defaults
        </button>
      </div>
      <M2Preferences settings={settings} onChange={onChange} />
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <DurationField
          label="Focus (min)"
          minutes={settings.durations.focusMinutes}
          onMinutes={(focusMinutes) => { patchDurations({ focusMinutes }); }}
        />
        <DurationField
          label="Short break"
          minutes={settings.durations.shortBreakMinutes}
          onMinutes={(shortBreakMinutes) => { patchDurations({ shortBreakMinutes }); }}
        />
        <DurationField
          label="Long break"
          minutes={settings.durations.longBreakMinutes}
          onMinutes={(longBreakMinutes) => { patchDurations({ longBreakMinutes }); }}
        />
        <DurationField
          label="Sessions / journey"
          minutes={settings.durations.focusSessionsPerJourney}
          onMinutes={(focusSessionsPerJourney) => { patchDurations({ focusSessionsPerJourney }); }
          }
        />
      </div>
    </section>
  )
}

function M2Preferences({
  settings,
  onChange,
}: {
  settings: SettingsState
  onChange: (s: SettingsState) => void
}) {
  const wakeSupported =
    typeof navigator !== 'undefined' && 'wakeLock' in navigator

  return (
    <div className="mt-4 space-y-3 border-t border-abide-sage/15 pt-4">
      <label className="flex items-center gap-2 text-sm text-abide-moss">
        <input
          type="checkbox"
          checked={settings.soundEnabled}
          onChange={(e) => { onChange({ ...settings, soundEnabled: e.target.checked }); }}
          data-testid="sound-enabled"
        />
        Transition chimes
      </label>
      <label className="flex items-center gap-2 text-sm text-abide-moss">
        <input
          type="checkbox"
          checked={settings.breathingEnabled}
          onChange={(e) => { onChange({ ...settings, breathingEnabled: e.target.checked }); }}
          data-testid="breathing-enabled"
        />
        Guided box breathing on breaks
      </label>
      {wakeSupported && (
        <label className="flex items-center gap-2 text-sm text-abide-moss">
          <input
            type="checkbox"
            checked={settings.wakeLockEnabled}
            onChange={(e) => { onChange({ ...settings, wakeLockEnabled: e.target.checked }); }}
            data-testid="wake-lock-enabled"
          />
          Keep screen awake during sessions
        </label>
      )}
      <label className="flex flex-col gap-1 text-sm text-abide-moss">
        Artwork
        <select
          value={settings.selectedArtworkId}
          onChange={(e) => { onChange({ ...settings, selectedArtworkId: e.target.value }); }}
          className="rounded-lg border border-abide-sage/30 bg-abide-cream/50 px-3 py-2 text-abide-forest"
          data-testid="artwork-select"
        >
          {ARTWORK_CATALOG.map((a) => (
            <option key={a.id} value={a.id}>
              {a.title}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}