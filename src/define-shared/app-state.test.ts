import { describe, expect, it } from 'vitest'

import {
  DEFAULT_DURATIONS,
  IDLE_TIMER_SESSION,
  type TimerAction,
  type TimerPhase,
  type TimerSessionState,
} from '@/lib/contracts'
import { reduceTimer } from '@/lib/pomodoroState'

import { TIMER_PHASE_IDS, validateTimerState } from './timer'

describe('application timer states', () => {
  it('accepts every state reduceTimer produces', () => {
    const durations = { ...DEFAULT_DURATIONS, focusSessionsPerJourney: 2 }
    const seen = new Set<TimerPhase>()
    let timer: TimerSessionState = IDLE_TIMER_SESSION
    let now = 1_750_000_000_000

    const accept = () => {
      seen.add(timer.phase)
      expect(validateTimerState(timer)).toEqual({ ok: true, value: timer })
      // JSON round trip: the shape that comes back from persistence.
      const stored: unknown = JSON.parse(JSON.stringify(timer))
      expect(validateTimerState(stored)).toEqual({ ok: true, value: timer })
    }
    const apply = (action: TimerAction) => {
      now = action === 'tick' ? (timer.deadlineAt ?? now) : now + 1
      timer = reduceTimer(timer, action, now, durations).timer
      accept()
    }

    accept()
    // idle, ready, focus, paused, focus, shortBreak, paused, then skip to ready
    for (const action of ['start', 'start', 'pause', 'resume', 'tick', 'pause', 'skip'] as const) {
      apply(action)
    }
    // Second focus completes the journey: longBreak, paused, longBreak, ready, idle
    for (const action of ['start', 'tick', 'pause', 'resume', 'tick', 'reset'] as const) {
      apply(action)
    }
    expect([...seen].sort()).toEqual([...TIMER_PHASE_IDS].sort())
  })
})
