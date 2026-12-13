import { describe, expect, it } from 'vitest'

import type { TimerCompletionKind, TimerPhase } from '@/lib/contracts'

import {
  COMPLETION_REASON_BY_PHASE,
  TIMER_COMPLETION_REASONS,
  TIMER_PHASE_IDS,
  TIMER_PHASES,
  TIMER_TRANSITION_CAUSES,
  canTransition,
  completedPhaseForReason,
  completionReasonForPhase,
  createIdleTimerState,
  isDeadlineReached,
  isTimerPhaseId,
  remainingMsAt,
  transitionTargets,
  validateTimerCompletion,
  validateTimerState,
  validateTimerTransitionEvent,
} from './timer'

/** Compile-time proof that the contract covers every application phase. */
const APPLICATION_PHASES = {
  idle: true,
  ready: true,
  focus: true,
  shortBreak: true,
  longBreak: true,
  paused: true,
} satisfies Record<TimerPhase, true>

/** Compile-time proof that reasons cover every application completion kind. */
const APPLICATION_COMPLETION_KINDS = {
  focus: true,
  shortBreak: true,
  longBreak: true,
} satisfies Record<TimerCompletionKind, true>

const FOCUS_STATE = {
  phaseId: 'focus',
  deadline: { kind: 'scheduled', epochMs: 1_750_001_500_000 },
  pausedFromPhaseId: null,
  pausedRemainingMs: null,
  sessionId: 'sess-test',
  completedFocusInJourney: 1,
  creditedCompletions: [],
} as const

const FOCUS_COMPLETION = {
  type: 'timer/completion',
  reason: 'focus-elapsed',
  completedPhaseId: 'focus',
  sessionId: 'sess-test',
  completedAt: 1_750_001_500_000,
  deadline: { kind: 'scheduled', epochMs: 1_750_001_500_000 },
  taskId: 'task-test',
} as const

const FOCUS_TO_BREAK = {
  type: 'timer/transition',
  cause: 'deadline-reached',
  fromPhaseId: 'focus',
  toPhaseId: 'shortBreak',
  at: 1_750_001_500_000,
  sessionId: 'sess-test',
  fromDeadline: { kind: 'scheduled', epochMs: 1_750_001_500_000 },
  toDeadline: { kind: 'scheduled', epochMs: 1_750_001_800_000 },
  completion: FOCUS_COMPLETION,
} as const

function pathsOf(result: { ok: boolean; errors?: readonly { path: string }[] }): string[] {
  return result.ok ? [] : (result.errors ?? []).map((error) => error.path)
}

describe('shared timer contracts', () => {
  it('declares exactly the six required phases, matching the application union', () => {
    expect([...TIMER_PHASE_IDS].sort()).toEqual(Object.keys(APPLICATION_PHASES).sort())
    expect(TIMER_PHASE_IDS).toEqual([
      'idle',
      'ready',
      'focus',
      'shortBreak',
      'longBreak',
      'paused',
    ])
  })

  it('describes deadlines and session requirements per phase', () => {
    for (const phaseId of TIMER_PHASE_IDS) {
      const descriptor = TIMER_PHASES[phaseId]
      expect(descriptor.id).toBe(phaseId)
      if (descriptor.category === 'running') {
        expect(descriptor.requiresDeadline).toBe(true)
        expect(descriptor.requiresSessionId).toBe(true)
        expect(descriptor.countsDown).toBe(true)
        expect(descriptor.completionReason).not.toBeNull()
      } else {
        expect(descriptor.countsDown).toBe(false)
      }
    }
    expect(TIMER_PHASES.paused.requiresDeadline).toBe(false)
    expect(TIMER_PHASES.paused.completionReason).toBeNull()
    expect(TIMER_PHASES.idle.requiresDeadline).toBe(false)
    expect(TIMER_PHASES.ready.requiresDeadline).toBe(false)
  })

  it('maps every completion reason onto an application completion kind', () => {
    for (const kind of Object.keys(APPLICATION_COMPLETION_KINDS)) {
      expect(COMPLETION_REASON_BY_PHASE[kind as TimerCompletionKind]).toBeDefined()
    }
    for (const reason of TIMER_COMPLETION_REASONS) {
      const phase = completedPhaseForReason(reason)
      expect(completionReasonForPhase(phase)).toBe(reason)
    }
    expect(new Set(TIMER_COMPLETION_REASONS).size).toBe(TIMER_COMPLETION_REASONS.length)
  })

  it('governs idle -> ready -> focus and break -> ready', () => {
    expect(canTransition('idle', 'start', 'ready')).toBe(true)
    expect(canTransition('ready', 'start', 'focus')).toBe(true)
    expect(canTransition('focus', 'deadline-reached', 'shortBreak')).toBe(true)
    expect(canTransition('focus', 'deadline-reached', 'longBreak')).toBe(true)
    expect(canTransition('shortBreak', 'deadline-reached', 'ready')).toBe(true)
    expect(canTransition('longBreak', 'deadline-reached', 'ready')).toBe(true)
  })

  it('supports pause/resume and safe reset from every phase', () => {
    for (const phaseId of ['focus', 'shortBreak', 'longBreak'] as const) {
      expect(canTransition(phaseId, 'pause', 'paused')).toBe(true)
    }
    for (const phaseId of TIMER_PHASE_IDS) {
      expect(canTransition(phaseId, 'reset', 'idle')).toBe(true)
    }
    expect(transitionTargets('paused', 'resume')).toEqual([
      'focus',
      'shortBreak',
      'longBreak',
    ])
  })

  it('rejects illegal transitions', () => {
    expect(canTransition('idle', 'start', 'focus')).toBe(false)
    expect(canTransition('focus', 'resume', 'paused')).toBe(false)
    expect(canTransition('focus', 'deadline-reached', 'focus')).toBe(false)
    expect(canTransition('ready', 'skip', 'ready')).toBe(false)
  })

  it('never treats skip or reset as a completion cause', () => {
    expect(TIMER_TRANSITION_CAUSES).not.toContain('tick')
    expect(TIMER_COMPLETION_REASONS).not.toContain('skip')
    expect(TIMER_COMPLETION_REASONS).not.toContain('reset')
  })

  it('computes deadlines from absolute timestamps', () => {
    expect(remainingMsAt({ kind: 'none' }, 1_000)).toBeNull()
    expect(remainingMsAt({ kind: 'scheduled', epochMs: 5_000 }, 1_000)).toBe(4_000)
    expect(remainingMsAt({ kind: 'scheduled', epochMs: 500 }, 1_000)).toBe(0)
    expect(isDeadlineReached({ kind: 'scheduled', epochMs: 1_000 }, 1_000)).toBe(true)
    expect(isDeadlineReached({ kind: 'scheduled', epochMs: 1_000 }, 999)).toBe(false)
    expect(isDeadlineReached({ kind: 'none' }, 1_000)).toBe(false)
  })

  it('accepts states for all six phases and the idle factory', () => {
    expect(validateTimerState(createIdleTimerState()).ok).toBe(true)
    expect(validateTimerState(FOCUS_STATE).ok).toBe(true)
    expect(
      validateTimerState({
        ...FOCUS_STATE,
        phaseId: 'paused',
        deadline: { kind: 'none' },
        pausedFromPhaseId: 'focus',
        pausedRemainingMs: 60_000,
      }).ok,
    ).toBe(true)
    expect(
      validateTimerState({
        ...FOCUS_STATE,
        phaseId: 'ready',
        deadline: { kind: 'none' },
      }).ok,
    ).toBe(true)
    expect(isTimerPhaseId('shortBreak')).toBe(true)
    expect(isTimerPhaseId('short-break')).toBe(false)
  })

  it('rejects states whose deadline contradicts their phase', () => {
    expect(pathsOf(validateTimerState({ ...FOCUS_STATE, deadline: { kind: 'none' } }))).toContain(
      'deadline',
    )
    expect(
      pathsOf(
        validateTimerState({
          ...FOCUS_STATE,
          phaseId: 'idle',
          deadline: { kind: 'scheduled', epochMs: 1_000 },
        }),
      ),
    ).toContain('deadline')
  })

  it('rejects a paused state without an origin and a running state with one', () => {
    expect(
      pathsOf(
        validateTimerState({
          ...FOCUS_STATE,
          phaseId: 'paused',
          pausedFromPhaseId: null,
        }),
      ),
    ).toContain('pausedFromPhaseId')
    expect(
      pathsOf(validateTimerState({ ...FOCUS_STATE, pausedFromPhaseId: 'focus' })),
    ).toContain('pausedFromPhaseId')
  })

  it('rejects non-idempotent or unknown completion credit', () => {
    expect(
      pathsOf(
        validateTimerState({
          ...FOCUS_STATE,
          creditedCompletions: ['focus-elapsed', 'focus-elapsed'],
        }),
      ),
    ).toContain('creditedCompletions[1]')
    expect(
      pathsOf(validateTimerState({ ...FOCUS_STATE, creditedCompletions: ['skip'] })),
    ).toContain('creditedCompletions[0]')
  })

  it('validates completion events and their reasons', () => {
    expect(validateTimerCompletion(FOCUS_COMPLETION).ok).toBe(true)
    expect(
      pathsOf(
        validateTimerCompletion({
          ...FOCUS_COMPLETION,
          reason: 'short-break-elapsed',
        }),
      ),
    ).toContain('reason')
    expect(
      pathsOf(validateTimerCompletion({ ...FOCUS_COMPLETION, completedAt: 1 })),
    ).toContain('completedAt')
    expect(
      pathsOf(
        validateTimerCompletion({
          ...FOCUS_COMPLETION,
          deadline: { kind: 'none' },
        }),
      ),
    ).toContain('deadline')
  })

  it('validates transition events and their completion coupling', () => {
    expect(validateTimerTransitionEvent(FOCUS_TO_BREAK).ok).toBe(true)
    expect(
      pathsOf(validateTimerTransitionEvent({ ...FOCUS_TO_BREAK, completion: null })),
    ).toContain('completion')
    expect(
      pathsOf(
        validateTimerTransitionEvent({
          ...FOCUS_TO_BREAK,
          cause: 'pause',
          toPhaseId: 'paused',
        }),
      ),
    ).toContain('completion')
    expect(pathsOf(validateTimerTransitionEvent({ ...FOCUS_TO_BREAK, cause: 'tick' }))).toContain(
      'cause',
    )
  })
})
