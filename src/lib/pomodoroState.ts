import {
  IDLE_TIMER_SESSION,
  TIMER_PHASE_TRANSITIONS,
  type RunningTimerPhase,
  type TimerAction,
  type TimerCompletionEvent,
  type TimerCompletionKind,
  type TimerDurations,
  type TimerPhase,
  type TimerSessionState,
} from './contracts'

export type TimerReduceResult = {
  timer: TimerSessionState
  completions: TimerCompletionEvent[]
}

export function createSessionId(): string {
  return `sess-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
}

export function canApplyAction(phase: TimerPhase, action: TimerAction): boolean {
  return TIMER_PHASE_TRANSITIONS[phase].includes(action)
}

export function durationMsForPhase(
  phase: RunningTimerPhase,
  durations: TimerDurations,
): number {
  switch (phase) {
    case 'focus':
      return durations.focusMinutes * 60_000
    case 'shortBreak':
      return durations.shortBreakMinutes * 60_000
    case 'longBreak':
      return durations.longBreakMinutes * 60_000
  }
}

export function getRunningPhase(timer: TimerSessionState): RunningTimerPhase | null {
  if (timer.phase === 'focus' || timer.phase === 'shortBreak' || timer.phase === 'longBreak') {
    return timer.phase
  }
  if (timer.phase === 'paused' && timer.pausedFromPhase) {
    return timer.pausedFromPhase
  }
  return null
}

/** Remaining ms until the current interval ends (0 when not counting). */
export function getRemainingMs(timer: TimerSessionState, now: number): number {
  if (timer.phase === 'paused') return timer.pausedRemainingMs ?? 0
  if (timer.deadlineAt === null) return 0
  return Math.max(0, timer.deadlineAt - now)
}

export function formatCountdown(remainingMs: number): string {
  const totalSec = Math.ceil(remainingMs / 1000)
  const minutes = Math.floor(totalSec / 60)
  const seconds = totalSec % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function phaseLabel(phase: TimerPhase): string {
  if (phase === 'paused') {
    return 'Paused'
  }
  switch (phase) {
    case 'idle':
      return 'Idle'
    case 'ready':
      return 'Ready'
    case 'focus':
      return 'Focus'
    case 'shortBreak':
      return 'Short break'
    case 'longBreak':
      return 'Long break'
  }
}

function idleTimer(): TimerSessionState {
  return { ...IDLE_TIMER_SESSION, creditedCompletions: [] }
}

function startInterval(
  phase: RunningTimerPhase,
  now: number,
  durations: TimerDurations,
  session: Pick<TimerSessionState, 'sessionId' | 'completedFocusInJourney' | 'creditedCompletions'>,
): TimerSessionState {
  return {
    phase,
    deadlineAt: now + durationMsForPhase(phase, durations),
    pausedFromPhase: null,
    sessionId: session.sessionId || createSessionId(),
    completedFocusInJourney: session.completedFocusInJourney,
    creditedCompletions: session.creditedCompletions,
  }
}

function maybeCreditCompletion(
  timer: TimerSessionState,
  kind: TimerCompletionKind,
  now: number,
  activeTaskId: string | null,
): { timer: TimerSessionState; event: TimerCompletionEvent | null } {
  if (timer.creditedCompletions.includes(kind)) {
    return { timer, event: null }
  }
  const event: TimerCompletionEvent = {
    kind,
    sessionId: timer.sessionId,
    completedAt: now,
    taskId: kind === 'focus' ? activeTaskId : null,
  }
  return {
    timer: {
      ...timer,
      creditedCompletions: [...timer.creditedCompletions, kind],
    },
    event,
  }
}

function afterFocusComplete(
  timer: TimerSessionState,
  now: number,
  durations: TimerDurations,
): TimerSessionState {
  const completed = timer.completedFocusInJourney + 1
  const isLongBreak = completed >= durations.focusSessionsPerJourney
  const nextPhase: RunningTimerPhase = isLongBreak ? 'longBreak' : 'shortBreak'
  return startInterval(nextPhase, now, durations, {
    sessionId: timer.sessionId,
    completedFocusInJourney: completed,
    creditedCompletions: timer.creditedCompletions,
  })
}

function afterBreakComplete(
  timer: TimerSessionState,
  breakKind: 'shortBreak' | 'longBreak',
  _now: number,
  durations: TimerDurations,
): TimerSessionState {
  const journeyDone =
    breakKind === 'longBreak' &&
    timer.completedFocusInJourney >= durations.focusSessionsPerJourney

  return {
    phase: 'ready',
    deadlineAt: null,
    pausedFromPhase: null,
    sessionId: timer.sessionId,
    completedFocusInJourney: journeyDone ? 0 : timer.completedFocusInJourney,
    creditedCompletions: journeyDone ? [] : timer.creditedCompletions,
  }
}

function skipRunningInterval(
  timer: TimerSessionState,
  running: RunningTimerPhase,
  now: number,
  durations: TimerDurations,
): TimerSessionState {
  if (running === 'focus') {
    return startInterval('shortBreak', now, durations, {
      sessionId: createSessionId(),
      completedFocusInJourney: timer.completedFocusInJourney,
      creditedCompletions: [],
    })
  }
  if (running === 'shortBreak') {
    return afterBreakComplete(timer, 'shortBreak', now, durations)
  }
  return afterBreakComplete(timer, 'longBreak', now, durations)
}

function completeIfExpired(
  timer: TimerSessionState,
  now: number,
  durations: TimerDurations,
  activeTaskId: string | null,
): TimerReduceResult {
  if (timer.deadlineAt === null || now < timer.deadlineAt) {
    return { timer, completions: [] }
  }

  const running = getRunningPhase(timer)
  if (!running) {
    return { timer, completions: [] }
  }

  const completions: TimerCompletionEvent[] = []
  let next = timer

  if (running === 'focus') {
    const credited = maybeCreditCompletion(next, 'focus', now, activeTaskId)
    next = credited.timer
    if (credited.event) completions.push(credited.event)
    next = afterFocusComplete(next, now, durations)
    return { timer: next, completions }
  }

  const breakKind = running === 'longBreak' ? 'longBreak' : 'shortBreak'
  const credited = maybeCreditCompletion(next, breakKind, now, activeTaskId)
  next = credited.timer
  if (credited.event) completions.push(credited.event)
  next = afterBreakComplete(next, breakKind, now, durations)
  return { timer: next, completions }
}

export function reduceTimer(
  timer: TimerSessionState,
  action: TimerAction,
  now: number,
  durations: TimerDurations,
  activeTaskId: string | null = null,
): TimerReduceResult {
  if (action !== 'tick' && !canApplyAction(timer.phase, action)) {
    return { timer, completions: [] }
  }

  if (action === 'tick') {
    if (timer.phase === 'paused' || timer.phase === 'idle' || timer.phase === 'ready') {
      return { timer, completions: [] }
    }
    return completeIfExpired(timer, now, durations, activeTaskId)
  }

  switch (action) {
    case 'start': {
      if (timer.phase === 'idle') {
        return {
          timer: {
            phase: 'ready',
            deadlineAt: null,
            pausedFromPhase: null,
            sessionId: createSessionId(),
            completedFocusInJourney: 0,
            creditedCompletions: [],
          },
          completions: [],
        }
      }
      if (timer.phase === 'ready') {
        return {
          timer: startInterval('focus', now, durations, {
            sessionId: createSessionId(),
            completedFocusInJourney: timer.completedFocusInJourney,
            creditedCompletions: [],
          }),
          completions: [],
        }
      }
      return { timer, completions: [] }
    }
    case 'pause': {
      const running = getRunningPhase(timer)
      if (!running || timer.deadlineAt === null) return { timer, completions: [] }
      return {
        timer: {
          ...timer,
          phase: 'paused',
          pausedFromPhase: running,
          deadlineAt: null,
          pausedRemainingMs: Math.max(0, timer.deadlineAt - now),
        },
        completions: [],
      }
    }
    case 'resume': {
      const { pausedRemainingMs, ...rest } = timer
      if (timer.phase !== 'paused' || !timer.pausedFromPhase || pausedRemainingMs === undefined) {
        return { timer, completions: [] }
      }
      return {
        timer: {
          ...rest,
          phase: timer.pausedFromPhase,
          pausedFromPhase: null,
          deadlineAt: now + pausedRemainingMs,
        },
        completions: [],
      }
    }
    case 'reset':
      return { timer: idleTimer(), completions: [] }
    case 'skip': {
      const running = getRunningPhase(timer)
      if (!running) return { timer, completions: [] }
      return {
        timer: skipRunningInterval(timer, running, now, durations),
        completions: [],
      }
    }
    default:
      return { timer, completions: [] }
  }
}

/** Reconcile timer after reload: apply elapsed time while backgrounded. */
export function reconcileTimerAfterLoad(
  timer: TimerSessionState,
  now: number,
  durations: TimerDurations,
  activeTaskId: string | null,
): TimerReduceResult {
  let current = timer
  const allCompletions: TimerCompletionEvent[] = []
  for (let i = 0; i < 8; i++) {
    const step = completeIfExpired(current, now, durations, activeTaskId)
    current = step.timer
    allCompletions.push(...step.completions)
    if (step.completions.length === 0) break
  }
  return { timer: current, completions: allCompletions }
}