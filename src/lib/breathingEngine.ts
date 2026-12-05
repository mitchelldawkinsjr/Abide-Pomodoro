import {
  DEFAULT_BREATHING,
  type BreathingConfig,
  type BreathingPhase,
  type BreathingRuntimeState,
} from '@/lib/contracts'

const PHASE_ORDER: BreathingPhase[] = ['inhale', 'holdIn', 'exhale', 'holdOut']

export const BREATHING_PHASE_LABELS: Record<BreathingPhase, string> = {
  inhale: 'Breathe in',
  holdIn: 'Hold',
  exhale: 'Breathe out',
  holdOut: 'Hold',
}

export function createInitialBreathing(): BreathingRuntimeState {
  return {
    phase: 'inhale',
    round: 1,
    phaseEndsAt: null,
    isActive: false,
    skipped: false,
  }
}

export function startBreathing(
  now: number,
  config: BreathingConfig = DEFAULT_BREATHING,
): BreathingRuntimeState {
  const ms = config.phaseSeconds * 1000
  return {
    phase: 'inhale',
    round: 1,
    phaseEndsAt: now + ms,
    isActive: true,
    skipped: false,
  }
}

export function skipBreathing(state: BreathingRuntimeState): BreathingRuntimeState {
  return { ...state, isActive: false, skipped: true, phaseEndsAt: null }
}

/** When paused, `phaseEndsAt` stores remaining ms for the current phase (not wall-clock). */
export function pauseBreathing(
  state: BreathingRuntimeState,
  now: number,
): BreathingRuntimeState {
  if (!state.isActive || state.phaseEndsAt === null) return state
  const remaining = Math.max(0, state.phaseEndsAt - now)
  return { ...state, isActive: false, phaseEndsAt: remaining }
}

export function resumeBreathing(
  state: BreathingRuntimeState,
  now: number,
): BreathingRuntimeState {
  if (state.skipped || state.phaseEndsAt === null) return state
  const remaining = state.isActive ? Math.max(0, state.phaseEndsAt - now) : state.phaseEndsAt
  return { ...state, isActive: true, phaseEndsAt: now + remaining }
}

function advancePhase(
  state: BreathingRuntimeState,
  now: number,
  config: BreathingConfig,
): BreathingRuntimeState {
  const idx = PHASE_ORDER.indexOf(state.phase)
  const nextIdx = idx + 1
  if (nextIdx >= PHASE_ORDER.length) {
    const nextRound = state.round + 1
    if (nextRound > config.rounds) {
      return { ...state, isActive: false, phaseEndsAt: null }
    }
    const ms = config.phaseSeconds * 1000
    return {
      phase: 'inhale',
      round: nextRound,
      phaseEndsAt: now + ms,
      isActive: true,
      skipped: false,
    }
  }
  const ms = config.phaseSeconds * 1000
  const nextPhase = PHASE_ORDER[nextIdx] ?? 'inhale'
  return {
    ...state,
    phase: nextPhase,
    phaseEndsAt: now + ms,
    isActive: true,
    skipped: false,
  }
}

export function tickBreathing(
  state: BreathingRuntimeState,
  now: number,
  config: BreathingConfig = DEFAULT_BREATHING,
): BreathingRuntimeState {
  if (!state.isActive || state.skipped || state.phaseEndsAt === null) {
    return state
  }
  if (now < state.phaseEndsAt) return state
  return advancePhase(state, now, config)
}

/** Cap breathing to break deadline — stop early when break ends sooner than full cycles. */
export function syncBreathingToBreakDeadline(
  state: BreathingRuntimeState,
  breakEndsAt: number | null,
  now: number,
): BreathingRuntimeState {
  if (!state.isActive || breakEndsAt === null) return state
  if (now >= breakEndsAt) {
    return { ...state, isActive: false, phaseEndsAt: null }
  }
  if (state.phaseEndsAt !== null && state.phaseEndsAt > breakEndsAt) {
    return { ...state, phaseEndsAt: breakEndsAt }
  }
  return state
}

export function reconcileBreathingAfterWake(
  state: BreathingRuntimeState,
  now: number,
  config: BreathingConfig = DEFAULT_BREATHING,
): BreathingRuntimeState {
  if (!state.isActive || state.phaseEndsAt === null) return state
  let current = state
  for (let i = 0; i < 20; i++) {
    if (current.phaseEndsAt === null || now < current.phaseEndsAt) break
    current = advancePhase(current, now, config)
    if (!current.isActive) break
  }
  return current
}

export function phaseCountdownSeconds(state: BreathingRuntimeState, now: number): number {
  if (state.phaseEndsAt === null) return 0
  return Math.max(0, Math.ceil((state.phaseEndsAt - now) / 1000))
}

/** Normalized position 0–1 along box perimeter for the moving indicator. */
export function perimeterPosition(
  state: BreathingRuntimeState,
  config: BreathingConfig,
  now: number,
): number {
  const phaseIdx = PHASE_ORDER.indexOf(state.phase)
  const phaseMs = config.phaseSeconds * 1000
  const elapsed =
    state.phaseEndsAt === null ? phaseMs : Math.min(phaseMs, Math.max(0, phaseMs - (state.phaseEndsAt - now)))
  const phaseProgress = phaseMs > 0 ? elapsed / phaseMs : 0
  const segmentsPerRound = PHASE_ORDER.length
  const totalSegments = config.rounds * segmentsPerRound
  const currentSegment = (state.round - 1) * segmentsPerRound + phaseIdx + phaseProgress
  return Math.min(1, currentSegment / totalSegments)
}