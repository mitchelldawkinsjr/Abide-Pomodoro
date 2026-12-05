import { describe, expect, it } from 'vitest'
import { DEFAULT_BREATHING } from '@/lib/contracts'
import {
  createInitialBreathing,
  pauseBreathing,
  resumeBreathing,
  reconcileBreathingAfterWake,
  startBreathing,
  tickBreathing,
} from '@/lib/breathingEngine'

describe('breathingEngine', () => {
  it('runs four-second phases across four rounds', () => {
    const t0 = 1_000_000
    let state = startBreathing(t0, DEFAULT_BREATHING)
    expect(state.phase).toBe('inhale')
    expect(state.round).toBe(1)

  const phaseMs = DEFAULT_BREATHING.phaseSeconds * 1000
    for (let round = 1; round <= DEFAULT_BREATHING.rounds; round++) {
      for (let phase = 0; phase < 4; phase++) {
        const at = t0 + ((round - 1) * 4 + phase) * phaseMs + phaseMs
        state = tickBreathing(state, at, DEFAULT_BREATHING)
      }
    }
    expect(state.isActive).toBe(false)
  })

  it('pauses and resumes with remaining phase time', () => {
    const t0 = 2_000_000
    let state = startBreathing(t0, DEFAULT_BREATHING)
    state = pauseBreathing(state, t0 + 1000)
    expect(state.isActive).toBe(false)
    state = resumeBreathing(state, t0 + 5000)
    expect(state.isActive).toBe(true)
    expect(state.phaseEndsAt).toBe(t0 + 5000 + 3000)
  })

  it('reconciles phases after simulated suspension', () => {
    const t0 = 3_000_000
    const started = startBreathing(t0, DEFAULT_BREATHING)
    const woke = reconcileBreathingAfterWake(started, t0 + 10_000, DEFAULT_BREATHING)
    expect(woke.phase).not.toBe('inhale')
    expect(createInitialBreathing().isActive).toBe(false)
  })
})