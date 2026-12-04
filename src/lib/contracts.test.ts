import { describe, expect, it } from 'vitest'
import {
  DEFAULT_BREATHING,
  DEFAULT_DURATIONS,
  DEFAULT_SETTINGS,
  FEATURE_OWNERS,
  TIMER_PHASE_TRANSITIONS,
} from './contracts'

describe('contracts', () => {
  it('exposes default timer durations per product spec', () => {
    expect(DEFAULT_DURATIONS.focusMinutes).toBe(25)
    expect(DEFAULT_DURATIONS.shortBreakMinutes).toBe(5)
    expect(DEFAULT_DURATIONS.longBreakMinutes).toBe(15)
    expect(DEFAULT_DURATIONS.focusSessionsPerJourney).toBe(4)
  })

  it('defines breathing defaults (4×4 phases, 4 rounds)', () => {
    expect(DEFAULT_BREATHING.phaseSeconds).toBe(4)
    expect(DEFAULT_BREATHING.rounds).toBe(4)
  })

  it('maps feature ownership for parallel M1/M2 work', () => {
    expect(FEATURE_OWNERS.timer).toBe('M1')
    expect(FEATURE_OWNERS.scripture).toBe('M2')
    expect(FEATURE_OWNERS.settings).toBe('M3')
  })

  it('documents timer actions per phase for M1', () => {
    expect(TIMER_PHASE_TRANSITIONS.focus).toContain('pause')
    expect(TIMER_PHASE_TRANSITIONS.paused).toContain('resume')
    expect(TIMER_PHASE_TRANSITIONS.idle).toEqual(['start'])
  })

  it('provides settings defaults aligned with artwork id', () => {
    expect(DEFAULT_SETTINGS.selectedArtworkId).toBe('nature-1')
  })
})