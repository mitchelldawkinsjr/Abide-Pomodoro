import {
  DEFAULT_PERSISTED_STATE,
  STORAGE_SCHEMA_VERSION,
  normalizePausedTimer,
  type PersistedAppState,
} from '../lib/contracts.ts'

/**
 * Validation for the version-1 persistence envelope.
 *
 * The IndexedDB adapter must not trust bytes written by older builds, other
 * tabs, or manual edits. This mirrors the checks in `src/lib/storage.ts` so
 * both backends reject the same payloads; `storage.ts` is owned by another
 * stream and does not export its guard, so the rules live here for this layer.
 */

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

function isRunningPhase(
  value: unknown,
): value is NonNullable<PersistedAppState['timer']['pausedFromPhase']> {
  return value === 'focus' || value === 'shortBreak' || value === 'longBreak'
}

/** Returns a normalized copy, or `null` when the payload is not usable. */
export function validatePersistedState(raw: unknown): PersistedAppState | null {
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
    !isRunningPhase(pausedFromRaw)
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
    (completion): completion is 'focus' | 'shortBreak' | 'longBreak' =>
      completion === 'focus' ||
      completion === 'shortBreak' ||
      completion === 'longBreak',
  )

  return {
    version: STORAGE_SCHEMA_VERSION,
    timer: normalizePausedTimer(
      {
        phase: timer.phase,
        deadlineAt: timer.deadlineAt,
        pausedFromPhase: isRunningPhase(timer.pausedFromPhase)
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

export function cloneState(state: PersistedAppState): PersistedAppState {
  return structuredClone(state)
}

/** Normalize a caller-supplied state and stamp the current envelope version. */
export function normalizeState(state: PersistedAppState): PersistedAppState | null {
  return validatePersistedState({
    ...state,
    version: STORAGE_SCHEMA_VERSION,
  })
}
