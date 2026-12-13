import {
  DEFAULT_PERSISTED_STATE,
  STORAGE_SCHEMA_VERSION,
  normalizePausedTimer,
  type PersistedAppState,
} from './contracts'

export const STORAGE_KEY = 'abide.appState'

export type StorageReadResult =
  | { ok: true; data: PersistedAppState }
  | { ok: false; error: 'missing' | 'parse' | 'validation'; recovered: PersistedAppState }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isTimerPhase(value: unknown): value is PersistedAppState['timer']['phase'] {
  return (
    value === 'idle' ||
    value === 'ready' ||
    value === 'focus' ||
    value === 'shortBreak' ||
    value === 'longBreak' ||
    value === 'paused'
  )
}

function validatePersistedState(raw: unknown): PersistedAppState | null {
  if (!isRecord(raw)) return null
  if (raw.version !== STORAGE_SCHEMA_VERSION) return null

  const timer = raw.timer
  if (
    !isRecord(timer) ||
    !isTimerPhase(timer.phase) ||
    (timer.deadlineAt !== null && typeof timer.deadlineAt !== 'number') ||
    typeof timer.sessionId !== 'string' ||
    typeof timer.completedFocusInJourney !== 'number' ||
    !Array.isArray(timer.creditedCompletions)
  ) {
    return null
  }

  const pausedFromRaw = timer.pausedFromPhase
  if (
    pausedFromRaw !== undefined &&
    pausedFromRaw !== null &&
    pausedFromRaw !== 'focus' &&
    pausedFromRaw !== 'shortBreak' &&
    pausedFromRaw !== 'longBreak'
  ) {
    return null
  }

  const tasks = raw.tasks
  if (
    !isRecord(tasks) ||
    !Array.isArray(tasks.tasks) ||
    (tasks.activeTaskId !== null && typeof tasks.activeTaskId !== 'string')
  ) {
    return null
  }

  const settings = raw.settings
  const durations = isRecord(settings) ? settings.durations : null
  if (
    !isRecord(settings) ||
    !isRecord(durations) ||
    typeof durations.focusMinutes !== 'number' ||
    typeof durations.shortBreakMinutes !== 'number' ||
    typeof durations.longBreakMinutes !== 'number' ||
    typeof durations.focusSessionsPerJourney !== 'number' ||
    typeof settings.soundEnabled !== 'boolean' ||
    typeof settings.breathingEnabled !== 'boolean' ||
    typeof settings.selectedArtworkId !== 'string' ||
    typeof settings.wakeLockEnabled !== 'boolean'
  ) {
    return null
  }

  const scripture = raw.scripture
  if (
    !isRecord(scripture) ||
    (scripture.lastPassageId !== null && typeof scripture.lastPassageId !== 'string')
  ) {
    return null
  }

  const artwork = raw.artwork
  if (
    !isRecord(artwork) ||
    typeof artwork.artworkId !== 'string' ||
    typeof artwork.earnedSegments !== 'number' ||
    typeof artwork.pendingSegments !== 'number'
  ) {
    return null
  }

  const credited = timer.creditedCompletions.filter(
    (c): c is PersistedAppState['timer']['creditedCompletions'][number] =>
      c === 'focus' || c === 'shortBreak' || c === 'longBreak',
  )

  return {
    version: STORAGE_SCHEMA_VERSION,
    timer: normalizePausedTimer(
      {
        phase: timer.phase,
        deadlineAt: timer.deadlineAt,
        pausedFromPhase:
          timer.pausedFromPhase === 'focus' ||
          timer.pausedFromPhase === 'shortBreak' ||
          timer.pausedFromPhase === 'longBreak'
            ? timer.pausedFromPhase
            : null,
        sessionId: timer.sessionId,
        completedFocusInJourney: timer.completedFocusInJourney,
        creditedCompletions: credited,
      },
      timer.pausedRemainingMs,
      {
        focusMinutes: durations.focusMinutes,
        shortBreakMinutes: durations.shortBreakMinutes,
        longBreakMinutes: durations.longBreakMinutes,
        focusSessionsPerJourney: durations.focusSessionsPerJourney,
      },
    ),
    tasks: {
      tasks: tasks.tasks as PersistedAppState['tasks']['tasks'],
      activeTaskId: tasks.activeTaskId,
    },
    settings: {
      durations: {
        focusMinutes: durations.focusMinutes,
        shortBreakMinutes: durations.shortBreakMinutes,
        longBreakMinutes: durations.longBreakMinutes,
        focusSessionsPerJourney: durations.focusSessionsPerJourney,
      },
      soundEnabled: settings.soundEnabled,
      breathingEnabled: settings.breathingEnabled,
      selectedArtworkId: settings.selectedArtworkId,
      wakeLockEnabled: settings.wakeLockEnabled,
    },
    scripture: {
      lastPassageId: scripture.lastPassageId,
    },
    artwork: {
      artworkId: artwork.artworkId,
      earnedSegments: artwork.earnedSegments,
      pendingSegments: artwork.pendingSegments,
    },
  }
}

export function createDefaultState(): PersistedAppState {
  return structuredClone(DEFAULT_PERSISTED_STATE)
}

export interface StorageAdapter {
  read(): StorageReadResult
  write(state: PersistedAppState): void
  clear(): void
}

export function createLocalStorageAdapter(
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = localStorage,
): StorageAdapter {
  return {
    read(): StorageReadResult {
      const raw = storage.getItem(STORAGE_KEY)
      if (raw === null) {
        const recovered = createDefaultState()
        return { ok: false, error: 'missing', recovered }
      }

      let parsed: unknown
      try {
        parsed = JSON.parse(raw) as unknown
      } catch {
        const recovered = createDefaultState()
        storage.setItem(STORAGE_KEY, JSON.stringify(recovered))
        return { ok: false, error: 'parse', recovered }
      }

      const validated = validatePersistedState(parsed)
      if (validated === null) {
        const recovered = createDefaultState()
        storage.setItem(STORAGE_KEY, JSON.stringify(recovered))
        return { ok: false, error: 'validation', recovered }
      }

      return { ok: true, data: validated }
    },

    write(state: PersistedAppState): void {
      const payload: PersistedAppState = {
        ...state,
        version: STORAGE_SCHEMA_VERSION,
      }
      storage.setItem(STORAGE_KEY, JSON.stringify(payload))
    },

    clear(): void {
      storage.removeItem(STORAGE_KEY)
    },
  }
}