import { Button } from '@/components/Button'
import { DEFAULT_DURATIONS } from '@/lib/contracts'
import { createLocalStorageAdapter } from '@/lib/storage'
import { useState } from 'react'

function initStorageStatus(): 'ready' | 'recovered' {
  const adapter = createLocalStorageAdapter()
  const result = adapter.read()
  if (!result.ok) {
    adapter.write(result.recovered)
    return 'recovered'
  }
  return 'ready'
}

export function HomePage() {
  const [storageStatus] = useState(initStorageStatus)

  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-8 text-center">
      <div
        className="w-full max-w-lg rounded-[var(--radius-abide)] border border-abide-sage/25 bg-white/60 p-8 shadow-[var(--shadow-abide-soft)] backdrop-blur-sm sm:p-10"
        aria-labelledby="welcome-heading"
      >
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-abide-gold">
          Faith-centered focus
        </p>
        <h1
          id="welcome-heading"
          className="mt-3 font-[family-name:var(--font-abide-serif)] text-3xl font-semibold text-abide-forest sm:text-4xl"
        >
          A quiet place to begin
        </h1>
        <p className="mt-4 text-base leading-relaxed text-abide-moss">
          Abide V1 will guide you through Pomodoro focus, Scripture, gentle breathing, and
          slowly revealed artwork. The shared contracts and local storage layer are ready for
          parallel timer and wellness features.
        </p>
        <dl className="mt-6 grid grid-cols-2 gap-3 text-left text-sm sm:grid-cols-4">
          <div className="rounded-lg bg-abide-mist/80 px-3 py-2">
            <dt className="text-abide-moss">Focus</dt>
            <dd className="font-semibold text-abide-forest">
              {DEFAULT_DURATIONS.focusMinutes}m
            </dd>
          </div>
          <div className="rounded-lg bg-abide-mist/80 px-3 py-2">
            <dt className="text-abide-moss">Short break</dt>
            <dd className="font-semibold text-abide-forest">
              {DEFAULT_DURATIONS.shortBreakMinutes}m
            </dd>
          </div>
          <div className="rounded-lg bg-abide-mist/80 px-3 py-2">
            <dt className="text-abide-moss">Long break</dt>
            <dd className="font-semibold text-abide-forest">
              {DEFAULT_DURATIONS.longBreakMinutes}m
            </dd>
          </div>
          <div className="rounded-lg bg-abide-mist/80 px-3 py-2">
            <dt className="text-abide-moss">Journey</dt>
            <dd className="font-semibold text-abide-forest">
              {DEFAULT_DURATIONS.focusSessionsPerJourney} sessions
            </dd>
          </div>
        </dl>
        <p className="mt-4 text-xs text-abide-moss/80" role="status">
          Local persistence: {storageStatus === 'recovered' ? 'initialized' : 'connected'}
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button variant="primary" disabled aria-disabled="true">
            Start focus (M1)
          </Button>
          <Button variant="secondary" disabled aria-disabled="true">
            Tasks (M1)
          </Button>
        </div>
      </div>
    </section>
  )
}