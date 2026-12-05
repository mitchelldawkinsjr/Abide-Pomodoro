import { Button } from '@/components/Button'
import {
  canApplyAction,
  formatCountdown,
  getRunningPhase,
  phaseLabel,
} from '@/lib/pomodoroState'
import type { usePomodoroTimer } from '@/hooks/usePomodoroTimer'
import { getActiveTask } from '@/lib/taskManager'

type TimerProps = Pick<
  ReturnType<typeof usePomodoroTimer>,
  'timer' | 'settings' | 'tasks' | 'remainingMs' | 'dispatch'
> & {
  showTaskReminder?: boolean
  onDismissReminder?: () => void
  variant?: 'card' | 'immersive'
}

function sessionIndicators(completed: number, total: number): boolean[] {
  return Array.from({ length: total }, (_, i) => i < completed)
}

export function Timer({
  timer,
  settings,
  tasks,
  remainingMs,
  dispatch,
  showTaskReminder,
  onDismissReminder,
  variant = 'card',
}: TimerProps) {
  const phase = timer.phase
  const activeTask = getActiveTask(tasks)
  const running = getRunningPhase(timer)
  const isCounting = running !== null && phase !== 'paused'
  const displayTime =
    phase === 'idle' || phase === 'ready'
      ? formatCountdown(settings.durations.focusMinutes * 60_000)
      : formatCountdown(remainingMs)

  const indicators = sessionIndicators(
    timer.completedFocusInJourney,
    settings.durations.focusSessionsPerJourney,
  )

  const primaryAction = (): { label: string; action: () => void } | null => {
    if (phase === 'idle' || phase === 'ready') {
      return { label: phase === 'idle' ? 'Begin journey' : 'Start focus', action: () => { dispatch('start'); } }
    }
    if (phase === 'paused') {
      return { label: 'Resume', action: () => { dispatch('resume'); } }
    }
    if (isCounting) {
      return { label: 'Pause', action: () => { dispatch('pause'); } }
    }
    return null
  }

  const primary = primaryAction()

  const immersive = variant === 'immersive'

  return (
    <section
      className={[
        'w-full max-w-lg backdrop-blur-sm',
        immersive
          ? 'max-w-3xl border-0 bg-transparent p-2 shadow-none'
          : 'rounded-[var(--radius-abide)] border border-abide-sage/25 bg-white/70 p-8 shadow-[var(--shadow-abide-soft)]',
      ].join(' ')}
      aria-labelledby="timer-heading"
    >
      <h2 id="timer-heading" className="sr-only">
        Pomodoro timer
      </h2>

      <p
        className={[
          'text-xs font-medium uppercase tracking-[0.2em]',
          immersive ? 'text-abide-gold/90' : 'text-abide-gold',
        ].join(' ')}
        data-testid="timer-phase"
      >
        {phaseLabel(phase)}
      </p>

      <p
        className={[
          'mt-4 font-[family-name:var(--font-abide-serif)] font-semibold tabular-nums',
          immersive
            ? 'text-7xl text-abide-cream sm:text-8xl md:text-9xl landscape:text-7xl'
            : 'text-6xl text-abide-forest',
        ].join(' ')}
        role="timer"
        aria-live="polite"
        aria-atomic="true"
      >
        {displayTime}
      </p>

      <div
        className="mt-4 flex justify-center gap-2"
        aria-label={`${String(timer.completedFocusInJourney)} of ${String(settings.durations.focusSessionsPerJourney)} focus sessions completed in this journey`}
      >
        {indicators.map((filled, i) => (
          <span
            key={i}
            className={[
              'h-2.5 w-2.5 rounded-full',
              filled ? 'bg-abide-forest' : 'bg-abide-mist border border-abide-sage/40',
            ].join(' ')}
            aria-hidden
          />
        ))}
      </div>

      {activeTask && (
        <p className="mt-4 text-sm text-abide-moss">
          Active task:{' '}
          <span className="font-medium text-abide-forest">{activeTask.title}</span>
        </p>
      )}

      {showTaskReminder && activeTask && phase === 'ready' && (
        <Button
          type="button"
          variant="secondary"
          className="mt-4 w-full"
          onClick={() => onDismissReminder?.()}
          data-testid="task-reminder-ack"
        >
          Continue with &ldquo;{activeTask.title}&rdquo;
        </Button>
      )}

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {primary && !(showTaskReminder && phase === 'ready') && (
          <Button
            type="button"
            variant="primary"
            onClick={primary.action}
            data-testid="timer-primary-action"
          >
            {primary.label}
          </Button>
        )}
        {canApplyAction(phase, 'skip') && (
          <Button type="button" variant="secondary" onClick={() => { dispatch('skip'); }}>
            Skip
          </Button>
        )}
        {canApplyAction(phase, 'reset') && phase !== 'idle' && (
          <Button type="button" variant="ghost" onClick={() => { dispatch('reset'); }}>
            Reset
          </Button>
        )}
      </div>
    </section>
  )
}
