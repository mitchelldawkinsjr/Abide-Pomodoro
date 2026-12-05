import { describe, expect, it } from 'vitest'
import { IDLE_TIMER_SESSION, type TimerDurations } from './contracts'
import {
  createSessionId,
  formatCountdown,
  getRemainingMs,
  reconcileTimerAfterLoad,
  reduceTimer,
} from './pomodoroState'

const testDurations: TimerDurations = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  focusSessionsPerJourney: 4,
}

const fastDurations: TimerDurations = {
  focusMinutes: 0.05,
  shortBreakMinutes: 0.05,
  longBreakMinutes: 0.05,
  focusSessionsPerJourney: 4,
}

describe('pomodoroState', () => {
  it('creates unique session ids', () => {
    expect(createSessionId()).not.toBe(createSessionId())
  })

  it('formats countdown as mm:ss', () => {
    expect(formatCountdown(125_000)).toBe('02:05')
  })

  it('transitions idle → ready → focus on start', () => {
    let t = IDLE_TIMER_SESSION
    const t0 = 1_000_000
    let r = reduceTimer(t, 'start', t0, testDurations)
    t = r.timer
    expect(t.phase).toBe('ready')
    r = reduceTimer(t, 'start', t0, testDurations)
    t = r.timer
    expect(t.phase).toBe('focus')
    expect(t.deadlineAt).toBe(t0 + 25 * 60_000)
    expect(r.completions).toHaveLength(0)
  })

  it('pauses and resumes with preserved remaining time', () => {
    let t = IDLE_TIMER_SESSION
    const t0 = 0
    t = reduceTimer(t, 'start', t0, testDurations).timer
    t = reduceTimer(t, 'start', t0, testDurations).timer
    const mid = t0 + 5 * 60_000
    t = reduceTimer(t, 'pause', mid, testDurations).timer
    expect(t.phase).toBe('paused')
    expect(t.pausedFromPhase).toBe('focus')
    expect(getRemainingMs(t, mid)).toBe(20 * 60_000)

    const later = mid + 60_000
    t = reduceTimer(t, 'resume', later, testDurations).timer
    expect(t.phase).toBe('focus')
    expect(getRemainingMs(t, later)).toBe(20 * 60_000 - 60_000)
  })

  it('completes focus after pause and resume when deadline passes', () => {
    let t = IDLE_TIMER_SESSION
    const t0 = 1_000_000
    t = reduceTimer(t, 'start', t0, fastDurations).timer
    t = reduceTimer(t, 'start', t0, fastDurations).timer
    t = reduceTimer(t, 'pause', t0 + 1000, fastDurations).timer
    t = reduceTimer(t, 'resume', t0 + 2000, fastDurations).timer
    const end = t.deadlineAt ?? t0
    const r = reduceTimer(t, 'tick', end, fastDurations, null)
    expect(r.timer.phase).toBe('shortBreak')
  })

  it('credits focus once when interval completes', () => {
    let t = IDLE_TIMER_SESSION
    const t0 = 1000
    t = reduceTimer(t, 'start', t0, fastDurations).timer
    t = reduceTimer(t, 'start', t0, fastDurations).timer
    const sessionId = t.sessionId
    expect(t.deadlineAt).not.toBeNull()
    const end = t.deadlineAt ?? t0
    let r = reduceTimer(t, 'tick', end, fastDurations, 'task-1')
    expect(r.completions).toHaveLength(1)
    expect(r.completions[0]?.kind).toBe('focus')
    expect(r.completions[0]?.taskId).toBe('task-1')
    expect(r.completions[0]?.sessionId).toBe(sessionId)

    r = reduceTimer(r.timer, 'tick', end + 1, fastDurations, 'task-1')
    expect(r.completions).toHaveLength(0)
    expect(r.timer.creditedCompletions).toContain('focus')
  })

  it('does not credit focus when skipped', () => {
    let t = IDLE_TIMER_SESSION
    const t0 = 0
    t = reduceTimer(t, 'start', t0, fastDurations).timer
    t = reduceTimer(t, 'start', t0, fastDurations).timer
    const r = reduceTimer(t, 'skip', t0 + 100, fastDurations)
    expect(r.completions).toHaveLength(0)
    expect(r.timer.phase).toBe('shortBreak')
    expect(r.timer.completedFocusInJourney).toBe(0)
  })

  it('resets to idle without credit', () => {
    let t = IDLE_TIMER_SESSION
    t = reduceTimer(t, 'start', 0, testDurations).timer
    t = reduceTimer(t, 'start', 0, testDurations).timer
    const r = reduceTimer(t, 'reset', 100, testDurations)
    expect(r.timer.phase).toBe('idle')
    expect(r.completions).toHaveLength(0)
  })

  it('advances to long break after four focus completions', () => {
    let t = IDLE_TIMER_SESSION
    const now = 0
    t = reduceTimer(t, 'start', now, fastDurations).timer

    for (let i = 0; i < 4; i++) {
      t = reduceTimer(t, 'start', now, fastDurations).timer
      expect(t.deadlineAt).not.toBeNull()
      const focusEnd = t.deadlineAt ?? now
      const focusResult = reduceTimer(t, 'tick', focusEnd, fastDurations)
      t = focusResult.timer
      expect(focusResult.completions[0]?.kind).toBe('focus')
      if (i < 3) {
        expect(t.phase).toBe('shortBreak')
        expect(t.deadlineAt).not.toBeNull()
        const breakEnd = t.deadlineAt ?? now
        t = reduceTimer(t, 'tick', breakEnd, fastDurations).timer
        expect(t.phase).toBe('ready')
      }
    }
    expect(t.phase).toBe('longBreak')
    expect(t.completedFocusInJourney).toBe(4)
  })

  it('reconciles elapsed time after simulated reload', () => {
    let t = IDLE_TIMER_SESSION
    const t0 = 0
    t = reduceTimer(t, 'start', t0, fastDurations).timer
    t = reduceTimer(t, 'start', t0, fastDurations).timer
    expect(t.deadlineAt).not.toBeNull()
    const end = (t.deadlineAt ?? t0) + 1000
    const r = reconcileTimerAfterLoad(t, end, fastDurations, null)
    expect(r.completions).toHaveLength(1)
    expect(r.timer.phase).toBe('shortBreak')
  })
})