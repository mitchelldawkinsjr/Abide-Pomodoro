import {
  type PersistedAppState,
  type SettingsState,
  type TimerAction,
  type TimerSessionState,
} from '@/lib/contracts'
import {
  getRemainingMs,
  reconcileTimerAfterLoad,
  reduceTimer,
} from '@/lib/pomodoroState'
import { applyCompletionEvents } from '@/lib/sessionTracker'
import { createLocalStorageAdapter, type StorageAdapter } from '@/lib/storage'
import { useCallback, useEffect, useRef, useState } from 'react'

export type PomodoroStore = PersistedAppState

function loadInitialState(adapter: StorageAdapter): PomodoroStore {
  const result = adapter.read()
  const base = result.ok ? result.data : result.recovered
  const now = Date.now()
  const { timer, completions } = reconcileTimerAfterLoad(
    base.timer,
    now,
    base.settings.durations,
    base.tasks.activeTaskId,
  )
  let tasks = base.tasks
  if (completions.length > 0) {
    tasks = applyCompletionEvents(tasks, completions)
  }
  const state: PomodoroStore = { ...base, timer, tasks }
  adapter.write(state)
  return state
}

export function usePomodoroTimer(adapter = createLocalStorageAdapter()) {
  const [state, setState] = useState<PomodoroStore>(() => loadInitialState(adapter))
  const [nowMs, setNowMs] = useState(() => Date.now())
  const stateRef = useRef(state)

  useEffect(() => {
    stateRef.current = state
  }, [state])

  const persist = useCallback(
    (next: PomodoroStore) => {
      stateRef.current = next
      setState(next)
      setNowMs(Date.now())
      adapter.write(next)
    },
    [adapter],
  )

  const dispatch = useCallback(
    (action: TimerAction) => {
      const current = stateRef.current
      const now = Date.now()
      const { timer, completions } = reduceTimer(
        current.timer,
        action,
        now,
        current.settings.durations,
        current.tasks.activeTaskId,
      )
      const tasks =
        completions.length > 0
          ? applyCompletionEvents(current.tasks, completions)
          : current.tasks
      persist({ ...current, timer, tasks })
    },
    [persist],
  )

  useEffect(() => {
    const id = window.setInterval(() => {
      const current = stateRef.current
      const phase = current.timer.phase
      const now = Date.now()
      if (phase !== 'focus' && phase !== 'shortBreak' && phase !== 'longBreak') {
        setNowMs(now)
        return
      }
      const { timer, completions } = reduceTimer(
        current.timer,
        'tick',
        now,
        current.settings.durations,
        current.tasks.activeTaskId,
      )
      setNowMs(now)
      if (timer === current.timer && completions.length === 0) {
        return
      }
      const tasks =
        completions.length > 0
          ? applyCompletionEvents(current.tasks, completions)
          : current.tasks
      persist({ ...current, timer, tasks })
    }, 250)
    return () => { window.clearInterval(id); }
  }, [persist])

  const updateTasks = useCallback(
    (tasks: PomodoroStore['tasks']) => {
      persist({ ...stateRef.current, tasks })
    },
    [persist],
  )

  const updateSettings = useCallback(
    (settings: SettingsState) => {
      persist({ ...stateRef.current, settings })
    },
    [persist],
  )

  const updateTimer = useCallback(
    (timer: TimerSessionState) => {
      persist({ ...stateRef.current, timer })
    },
    [persist],
  )

  const remainingMs = getRemainingMs(state.timer, nowMs)

  return {
    state,
    timer: state.timer,
    tasks: state.tasks,
    settings: state.settings,
    remainingMs,
    dispatch,
    updateTasks,
    updateSettings,
    updateTimer,
  }
}