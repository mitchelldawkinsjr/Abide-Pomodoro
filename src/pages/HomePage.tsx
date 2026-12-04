import { SettingsPanel } from '@/components/Settings'
import { TaskList } from '@/components/TaskList'
import { Timer } from '@/components/Timer'
import { usePomodoroTimer } from '@/hooks/usePomodoroTimer'
import { getActiveTask } from '@/lib/taskManager'
import { useState } from 'react'

export function HomePage() {
  const { timer, tasks, settings, remainingMs, dispatch, updateTasks, updateSettings } =
    usePomodoroTimer()
  const [reminderDismissed, setReminderDismissed] = useState(false)
  const activeTask = getActiveTask(tasks)

  const showTaskReminder =
    Boolean(activeTask) &&
    timer.phase === 'ready' &&
    timer.completedFocusInJourney > 0 &&
    !reminderDismissed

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

      <Timer
        timer={timer}
        settings={settings}
        tasks={tasks}
        remainingMs={remainingMs}
        dispatch={dispatch}
        showTaskReminder={showTaskReminder}
        onDismissReminder={() => { setReminderDismissed(true); }}
      />

      <SettingsPanel settings={settings} onChange={updateSettings} />

      <TaskList tasks={tasks} onChange={updateTasks} timerPhase={timer.phase} />
    </section>
  )
}