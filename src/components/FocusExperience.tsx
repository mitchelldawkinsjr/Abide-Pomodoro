import { ArtworkReveal } from '@/components/ArtworkReveal'
import { BoxBreathing } from '@/components/BoxBreathing'
import { Button } from '@/components/Button'
import { FullscreenView } from '@/components/FullscreenView'
import { InstallGuide } from '@/components/InstallGuide'
import { ScriptureDisplay } from '@/components/ScriptureDisplay'
import { SettingsPanel } from '@/components/Settings'
import { TaskList } from '@/components/TaskList'
import { Timer } from '@/components/Timer'
import { useBreakTimer } from '@/hooks/useBreakTimer'
import { useFullscreenMode } from '@/hooks/useFullscreenMode'
import { primeAudioFromGesture, usePhaseChimes } from '@/hooks/usePhaseChimes'
import { useWakeLock } from '@/hooks/useWakeLock'
import { usePomodoroTimer } from '@/hooks/usePomodoroTimer'
import type { ScripturePassage, SettingsState, TimerAction } from '@/lib/contracts'
import { getRemainingMs } from '@/lib/pomodoroState'
import { hashString, scriptureForTimerPhase } from '@/lib/scriptureSelection'
import { getActiveTask } from '@/lib/taskManager'
import { useCallback, useEffect, useRef, useState } from 'react'

export function FocusExperience() {
  const {
    timer,
    tasks,
    settings,
    scripture,
    artwork,
    dispatch: rawDispatch,
    updateTasks,
    updateSettings,
    updateScripture,
  } = usePomodoroTimer()

  const {
    rootRef,
    immersiveActive,
    fallbackActive,
    enterImmersive,
    exitImmersive,
    supported: fullscreenSupported,
  } = useFullscreenMode()

  const [reminderDismissed, setReminderDismissed] = useState(false)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [displayedPassage, setDisplayedPassage] = useState<ScripturePassage | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)

  useWakeLock(settings.wakeLockEnabled, timer.phase)
  usePhaseChimes(settings.soundEnabled, timer.phase)

  const activeTask = getActiveTask(tasks)
  const isImmersive = immersiveActive || fallbackActive

  const dispatch = useCallback(
    (action: TimerAction) => {
      void primeAudioFromGesture()
      if (action === 'start' && (timer.phase === 'idle' || timer.phase === 'ready')) {
        setSettingsOpen(false)
        void enterImmersive()
      }
      rawDispatch(action)
    },
    [rawDispatch, enterImmersive, timer.phase],
  )

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReducedMotion(mq.matches)
    const onChange = () => { setReducedMotion(mq.matches); }
    mq.addEventListener('change', onChange)
    return () => { mq.removeEventListener('change', onChange); }
  }, [])

  useEffect(() => {
    const id = window.setInterval(() => { setNowMs(Date.now()); }, 250)
    return () => { window.clearInterval(id); }
  }, [])

  const showTaskReminder =
    Boolean(activeTask) &&
    timer.phase === 'ready' &&
    timer.completedFocusInJourney > 0 &&
    !reminderDismissed

  const scriptureKey = `${timer.phase}:${timer.sessionId}:${String(timer.completedFocusInJourney)}`
  const resolvedScriptureKeyRef = useRef<string | null>(null)

  useEffect(() => {
    if (resolvedScriptureKeyRef.current === scriptureKey) {
      return
    }
    resolvedScriptureKeyRef.current = scriptureKey

    const result = scriptureForTimerPhase(
      timer.phase,
      scripture.lastPassageId,
      hashString(scriptureKey),
    )
    if (!result) {
      setDisplayedPassage(null)
      return
    }
    setDisplayedPassage(result.passage)
    updateScripture(result.passage.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- scriptureKey gates rotation
  }, [scriptureKey, updateScripture, timer.phase])

  const { breathing, onBreak, skipBreathing } = useBreakTimer(timer, nowMs, {
    breathingEnabled: settings.breathingEnabled,
  })

  const showBreathing =
    settings.breathingEnabled && onBreak && breathing.isActive && !breathing.skipped

  const timerProps = {
    timer,
    settings,
    tasks,
    remainingMs: getRemainingMs(timer, nowMs),
    dispatch,
    showTaskReminder,
    onDismissReminder: () => { setReminderDismissed(true); },
  }

  const rootClass = [
    'flex min-h-full w-full flex-col',
    isImmersive ? 'immersive-active bg-abide-ink text-abide-cream' : '',
    fallbackActive ? 'fixed inset-0 z-40 min-h-dvh overflow-auto' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div ref={rootRef} className={rootClass} data-testid="focus-experience">
      {isImmersive ? (
        <>
          <FullscreenView
            timerProps={timerProps}
            passage={displayedPassage}
            artwork={artwork}
            reducedMotion={reducedMotion}
            breathing={breathing}
            showBreathing={showBreathing}
            onSkipBreathing={skipBreathing}
            nowMs={nowMs}
            onExitImmersive={() => { void exitImmersive(); }}
            onOpenSettings={() => { setSettingsOpen(true); }}
          />
          {settingsOpen && (
            <SettingsOverlay
              settings={settings}
              onChange={updateSettings}
              onClose={() => { setSettingsOpen(false); }}
            />
          )}
        </>
      ) : (
        <section className="flex flex-1 flex-col items-center gap-8">
          <header className="text-center">
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-abide-gold">
              Faith-centered focus
            </p>
            <h1 className="mt-2 font-[family-name:var(--font-abide-serif)] text-3xl font-semibold text-abide-forest sm:text-4xl">
              Your Pomodoro journey
            </h1>
            {activeTask && (
              <p className="mt-2 text-sm text-abide-moss" data-testid="active-task-chip">
                Focusing on: <span className="font-medium text-abide-forest">{activeTask.title}</span>
              </p>
            )}
          </header>

          <InstallGuide />

          {displayedPassage && <ScriptureDisplay passage={displayedPassage} />}

          <ArtworkReveal progress={artwork} reducedMotion={reducedMotion} />

          <Timer {...timerProps} />

          <div className="flex flex-wrap justify-center gap-2">
            <Button
              type="button"
              variant="secondary"
              data-testid="enter-immersive"
              onClick={() => {
                setSettingsOpen(false)
                void enterImmersive()
              }}
            >
              {fullscreenSupported ? 'Enter immersive fullscreen' : 'Enter immersive view'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => { setSettingsOpen((o) => !o); }}
              data-testid="toggle-settings"
            >
              {settingsOpen ? 'Hide settings' : 'Settings'}
            </Button>
          </div>

          {showBreathing && (
            <BoxBreathing
              breathing={breathing}
              nowMs={nowMs}
              onSkip={skipBreathing}
              reducedMotion={reducedMotion}
            />
          )}

          {settingsOpen && <SettingsPanel settings={settings} onChange={updateSettings} />}

          <TaskList tasks={tasks} onChange={updateTasks} timerPhase={timer.phase} />
        </section>
      )}
    </div>
  )
}

function SettingsOverlay({
  settings,
  onChange,
  onClose,
}: {
  settings: SettingsState
  onChange: (s: SettingsState) => void
  onClose: () => void
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-abide-ink/60 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-heading"
    >
      <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto">
        <div className="mb-2 flex justify-end">
          <Button type="button" variant="ghost" className="text-abide-cream" onClick={onClose}>
            Close
          </Button>
        </div>
        <SettingsPanel settings={settings} onChange={onChange} />
      </div>
    </div>
  )
}