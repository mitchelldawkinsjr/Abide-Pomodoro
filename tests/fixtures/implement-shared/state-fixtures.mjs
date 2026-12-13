/**
 * Canonical states and events for the shared IndexedDB checks.
 * Shapes mirror `PersistedAppState` (schema version 1) exactly so validation
 * exercises the real contract rather than looser ad-hoc objects.
 */

export function createIdleState(overrides = {}) {
  return {
    version: 1,
    timer: {
      phase: 'idle',
      deadlineAt: null,
      pausedFromPhase: null,
      sessionId: '',
      completedFocusInJourney: 0,
      creditedCompletions: [],
    },
    tasks: { tasks: [], activeTaskId: null },
    settings: {
      durations: {
        focusMinutes: 25,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
        focusSessionsPerJourney: 4,
      },
      soundEnabled: true,
      breathingEnabled: true,
      selectedArtworkId: 'nature-1',
      wakeLockEnabled: false,
    },
    scripture: { lastPassageId: null },
    artwork: {
      artworkId: 'nature-1',
      earnedSegments: 0,
      pendingSegments: 0,
    },
    ...overrides,
  }
}

export function createFocusState({
  sessionId = 'session-fixture',
  taskId = 'task-fixture',
  completedFocusInJourney = 1,
} = {}) {
  const state = createIdleState()
  const now = 1_700_000_000_000
  state.timer = {
    phase: 'focus',
    deadlineAt: now + 25 * 60 * 1000,
    pausedFromPhase: null,
    sessionId,
    completedFocusInJourney,
    creditedCompletions: [],
  }
  state.tasks = {
    activeTaskId: taskId,
    tasks: [
      {
        id: taskId,
        title: 'Draft the foundation',
        estimatedFocusSessions: 2,
        completedFocusSessions: 0,
        isDone: false,
        createdAt: now,
        updatedAt: now,
      },
    ],
  }
  return state
}

export function createCompletionEvent({
  kind = 'focus',
  sessionId = 'session-fixture',
  taskId = 'task-fixture',
  completedAt = 1_700_000_100_000,
} = {}) {
  return { kind, sessionId, taskId, completedAt }
}

/** Mirrors the M1/M2 composition: timer credit, task credit, artwork pending. */
export function applyFocusCompletion(state, event) {
  const next = structuredClone(state)
  next.timer.creditedCompletions = [
    ...next.timer.creditedCompletions,
    event.kind,
  ]
  if (event.kind === 'focus' && event.taskId !== null) {
    next.tasks.tasks = next.tasks.tasks.map((task) =>
      task.id === event.taskId
        ? {
            ...task,
            completedFocusSessions: task.completedFocusSessions + 1,
            updatedAt: event.completedAt,
          }
        : task,
    )
    next.artwork.pendingSegments += 1
  }
  return next
}
