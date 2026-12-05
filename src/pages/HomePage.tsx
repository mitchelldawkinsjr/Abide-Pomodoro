import { ArtworkReveal } from '@/components/ArtworkReveal'
import { BoxBreathing } from '@/components/BoxBreathing'
import { ScriptureDisplay } from '@/components/ScriptureDisplay'
import { SettingsPanel } from '@/components/Settings'
import { TaskList } from '@/components/TaskList'
import { Timer } from '@/components/Timer'
import { useBreakTimer } from '@/hooks/useBreakTimer'
import { usePomodoroTimer } from '@/hooks/usePomodoroTimer'
import { hashString, scriptureForTimerPhase } from '@/lib/scriptureSelection'
import { getActiveTask } from '@/lib/taskManager'
import { getRemainingMs } from '@/lib/pomodoroState'
import type { ScripturePassage } from '@/lib/contracts'
import { useEffect, useState } from 'react'

export function HomePage() {
  const {
    timer,
    tasks,
    settings,
    scripture,
    artwork,
    dispatch,
    updateTasks,
    updateSettings,
    updateScripture,
  } = usePomodoroTimer()
  const [reminderDismissed, setReminderDismissed] = useState(false)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [displayedPassage, setDisplayedPassage] = useState<ScripturePassage | null>(null)
  const activeTask = getActiveTask(tasks)

  const [reducedMotion, setReducedMotion] = useState(false)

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

  useEffect(() => {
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
    const passageId = result.passage.id
    const handle = window.setTimeout(() => {
      updateScripture(passageId)
    }, 0)
    return () => { window.clearTimeout(handle); }
    // scriptureKey gates rotation; lastPassageId read at transition only
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional
  }, [scriptureKey, updateScripture, timer.phase])

  const { breathing, onBreak, skipBreathing } = useBreakTimer(timer, nowMs, {
    breathingEnabled: settings.breathingEnabled,
  })

  const showBreathing =
    settings.breathingEnabled && onBreak && breathing.isActive && !breathing.skipped

  return (
    <section className="flex flex-1 flex-col items-center gap-8">
      <div className="text-center">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-abide-gold">
          Faith-centered focus
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-abide-serif)] text-3xl font-semibold text-abide-forest sm:text-4xl">
          Your Pomodoro journey
        </h1>
      </div>

      {displayedPassage && <ScriptureDisplay passage={displayedPassage} />}

      <ArtworkReveal progress={artwork} reducedMotion={reducedMotion} />

      <Timer
        timer={timer}
        settings={settings}
        tasks={tasks}
        remainingMs={getRemainingMs(timer, nowMs)}
        dispatch={dispatch}
        showTaskReminder={showTaskReminder}
        onDismissReminder={() => { setReminderDismissed(true); }}
      />

      {showBreathing && (
        <BoxBreathing
          breathing={breathing}
          nowMs={nowMs}
          onSkip={skipBreathing}
          reducedMotion={reducedMotion}
        />
      )}

      <SettingsPanel settings={settings} onChange={updateSettings} />

      <TaskList tasks={tasks} onChange={updateTasks} timerPhase={timer.phase} />
    </section>
  )
}