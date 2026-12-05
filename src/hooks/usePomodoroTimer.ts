import {
  type PersistedAppState,
  type SettingsState,
  type TimerAction,
  type TimerCompletionEvent,
  type TimerPhase,
  type TimerSessionState,
} from '@/lib/contracts'
import {
  applyArtworkOnCompletion,
  discardUnearnedProgress,
  resetAfterFullReveal,
  syncArtworkId,
} from '@/lib/artworkProgress'
import { getArtworkById } from '@/data/artworkCatalog'
import {
  getRemainingMs,
  reconcileTimerAfterLoad,
  reduceTimer,
} from '@/lib/pomodoroState'
import { applyCompletionEvents } from '@/lib/sessionTracker'
import {
  STORAGE_KEY,
  createLocalStorageAdapter,
  type StorageAdapter,
} from '@/lib/storage'
import { useCallback, useEffect, useRef, useState } from 'react'

export type PomodoroStore = PersistedAppState

type PersistUpdater = PomodoroStore | ((prev: PomodoroStore) => PomodoroStore)

function resolvePersist(prev: PomodoroStore, next: PersistUpdater): PomodoroStore {
  return typeof next === 'function' ? next(prev) : next
}

function reconcileStoreState(base: PomodoroStore, now: number): PomodoroStore {
  const { timer, completions } = reconcileTimerAfterLoad(
    base.timer,
    now,
    base.settings.durations,
    base.tasks.activeTaskId,
  )
  let tasks = base.tasks
  let artwork = base.artwork
  if (completions.length > 0) {
    tasks = applyCompletionEvents(tasks, completions)
    for (const event of completions) {
      artwork = applyArtworkOnCompletion(
        artwork,
        event.kind,
        getArtworkById(artwork.artworkId),
      )
    }
  }
  return { ...base, timer, tasks, artwork }
}

function loadInitialState(adapter: StorageAdapter): PomodoroStore {
  const result = adapter.read()
  const base = result.ok ? result.data : result.recovered
  const state = reconcileStoreState(base, Date.now())
  adapter.write(state)
  return state
}

function applyArtworkForTransition(
  artwork: PersistedAppState['artwork'],
  settings: SettingsState,
  action: TimerAction,
  completions: TimerCompletionEvent[],
): PersistedAppState['artwork'] {
  let next = syncArtworkId(artwork, settings.selectedArtworkId)
  const asset = getArtworkById(next.artworkId)
  for (const event of completions) {
    next = applyArtworkOnCompletion(next, event.kind, asset)
  }
  if (action === 'skip' || action === 'reset') {
    next = discardUnearnedProgress(next)
  }
  return next
}

function maybeResetArtworkForNewJourney(
  artwork: PersistedAppState['artwork'],
  action: TimerAction,
  timer: TimerSessionState,
  prevPhase: TimerPhase,
): PersistedAppState['artwork'] {
  if (action !== 'start' || prevPhase !== 'ready' || timer.phase !== 'focus') {
    return artwork
  }
  const asset = getArtworkById(artwork.artworkId)
  return resetAfterFullReveal(artwork, asset)
}

export function usePomodoroTimer(adapter = createLocalStorageAdapter()) {
  const [state, setState] = useState<PomodoroStore>(() => loadInitialState(adapter))
  const [nowMs, setNowMs] = useState(() => Date.now())
  const stateRef = useRef(state)

  const persist = useCallback(
    (next: PersistUpdater) => {
      const resolved = resolvePersist(stateRef.current, next)
      stateRef.current = resolved
      setState(resolved)
      setNowMs(Date.now())
      adapter.write(resolved)
    },
    [adapter],
  )

  const persistRef = useRef(persist)

  useEffect(() => {
    persistRef.current = persist
  }, [persist])

  const dispatch = useCallback(
    (action: TimerAction) => {
      persist((current) => {
        const prevPhase = current.timer.phase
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
        let artwork = applyArtworkForTransition(
          current.artwork,
          current.settings,
          action,
          completions,
        )
        artwork = maybeResetArtworkForNewJourney(artwork, action, timer, prevPhase)
        return { ...current, timer, tasks, artwork }
      })
    },
    [persist],
  )

  useEffect(() => {
    const reconcileFromExternal = () => {
      const result = adapter.read()
      if (!result.ok && result.error === 'missing') return
      const base = result.ok ? result.data : result.recovered
      const reconciled = reconcileStoreState(base, Date.now())
      persist((prev) => {
        if (JSON.stringify(prev) === JSON.stringify(reconciled)) return prev
        return reconciled
      })
    }

    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return
      reconcileFromExternal()
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        reconcileFromExternal()
      }
    }

    window.addEventListener('storage', onStorage)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('storage', onStorage)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [adapter, persist])

  useEffect(() => {
    const id = window.setInterval(() => {
      const current = stateRef.current
      const phase = current.timer.phase
      const now = Date.now()
      setNowMs(now)
      if (phase !== 'focus' && phase !== 'shortBreak' && phase !== 'longBreak') {
        return
      }
      persistRef.current((prev) => {
        const { timer, completions } = reduceTimer(
          prev.timer,
          'tick',
          now,
          prev.settings.durations,
          prev.tasks.activeTaskId,
        )
        const tasks =
          completions.length > 0
            ? applyCompletionEvents(prev.tasks, completions)
            : prev.tasks
        const artwork = applyArtworkForTransition(
          prev.artwork,
          prev.settings,
          'tick',
          completions,
        )
        if (
          timer === prev.timer &&
          completions.length === 0 &&
          tasks === prev.tasks &&
          artwork === prev.artwork
        ) {
          return prev
        }
        return { ...prev, timer, tasks, artwork }
      })
    }, 250)
    return () => { window.clearInterval(id); }
  }, [])

  const updateTasks = useCallback(
    (tasks: PomodoroStore['tasks']) => {
      persist((prev) => ({ ...prev, tasks }))
    },
    [persist],
  )

  const updateSettings = useCallback(
    (settings: SettingsState) => {
      persist((prev) => ({
        ...prev,
        settings,
        artwork: syncArtworkId(prev.artwork, settings.selectedArtworkId),
      }))
    },
    [persist],
  )

  const updateScripture = useCallback(
    (lastPassageId: string | null) => {
      persist((prev) => {
        if (prev.scripture.lastPassageId === lastPassageId) return prev
        return { ...prev, scripture: { lastPassageId } }
      })
    },
    [persist],
  )

  const updateTimer = useCallback(
    (timer: TimerSessionState) => {
      persist((prev) => ({ ...prev, timer }))
    },
    [persist],
  )

  const remainingMs = getRemainingMs(state.timer, nowMs)

  return {
    state,
    timer: state.timer,
    tasks: state.tasks,
    settings: state.settings,
    scripture: state.scripture,
    artwork: state.artwork,
    remainingMs,
    dispatch,
    updateTasks,
    updateSettings,
    updateScripture,
    updateTimer,
  }
}