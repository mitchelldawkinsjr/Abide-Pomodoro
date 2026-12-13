/**
 * Shared timer contracts (SEOS M0 / workstream C).
 *
 * This module is the framework-free, dependency-free source of truth for the
 * six timer states the product exposes: idle, ready, focus, short break,
 * long break, and paused. It covers:
 *
 * - stable phase ids and descriptors,
 * - deadline representation and arithmetic,
 * - the legal transition matrix,
 * - transition events,
 * - completion events with explicit completion reasons,
 * - runtime validation for persisted/queued values.
 *
 * Feature workstreams implement against these types. Do not invent a second
 * timer vocabulary. The application `TimerPhase` union in
 * `src/lib/contracts.ts` uses the same ids, and `COMPLETION_REASON_BY_PHASE`
 * maps contract reasons onto the application's `TimerCompletionKind` values.
 */

/** Stable machine identifier for this contract family. */
export const TIMER_CONTRACT_ID = 'abide.timer' as const

/** Increment only for breaking changes to the shapes below. */
export const TIMER_CONTRACT_VERSION = 1 as const

/**
 * Every timer state, in lifecycle order. `shortBreak` / `longBreak` are the
 * machine ids for the human labels "Short break" / "Long break".
 */
export const TIMER_PHASE_IDS = [
  'idle',
  'ready',
  'focus',
  'shortBreak',
  'longBreak',
  'paused',
] as const

export type TimerPhaseId = (typeof TIMER_PHASE_IDS)[number]

/** Phases that own a countdown and can produce a completion. */
export const RUNNING_PHASE_IDS = ['focus', 'shortBreak', 'longBreak'] as const

export type RunningPhaseId = (typeof RUNNING_PHASE_IDS)[number]

/** Phases with no interval in progress. */
export const RESTING_PHASE_IDS = ['idle', 'ready'] as const

export type RestingPhaseId = (typeof RESTING_PHASE_IDS)[number]

/** Why a phase changed. `deadline-reached` is the only completion-producing cause. */
export const TIMER_TRANSITION_CAUSES = [
  'start',
  'pause',
  'resume',
  'reset',
  'skip',
  'deadline-reached',
] as const

export type TimerTransitionCause = (typeof TIMER_TRANSITION_CAUSES)[number]

/**
 * Completion reasons are deliberately separate from transition causes so that
 * a completion can never be inferred from `skip` or `reset`. Skipping or
 * resetting a focus interval must never credit a focus session.
 */
export const TIMER_COMPLETION_REASONS = [
  'focus-elapsed',
  'short-break-elapsed',
  'long-break-elapsed',
] as const

export type TimerCompletionReason = (typeof TIMER_COMPLETION_REASONS)[number]

export const COMPLETION_REASON_BY_PHASE: Readonly<
  Record<RunningPhaseId, TimerCompletionReason>
> = {
  focus: 'focus-elapsed',
  shortBreak: 'short-break-elapsed',
  longBreak: 'long-break-elapsed',
}

export interface TimerPhaseDescriptor {
  /** Stable phase id used in state, events, and persistence. */
  readonly id: TimerPhaseId
  /** Human-facing label; not a persistence key. */
  readonly label: string
  readonly category: 'resting' | 'running' | 'paused'
  /** Only running phases carry a scheduled deadline. */
  readonly requiresDeadline: boolean
  /** Running and paused phases must carry a non-empty session id. */
  readonly requiresSessionId: boolean
  /** True only for phases that tick down toward a deadline. */
  readonly countsDown: boolean
  /** Set for running phases; null for idle, ready, and paused. */
  readonly completionReason: TimerCompletionReason | null
}

export const TIMER_PHASES: Readonly<Record<TimerPhaseId, TimerPhaseDescriptor>> = {
  idle: {
    id: 'idle',
    label: 'Idle',
    category: 'resting',
    requiresDeadline: false,
    requiresSessionId: false,
    countsDown: false,
    completionReason: null,
  },
  ready: {
    id: 'ready',
    label: 'Ready',
    category: 'resting',
    requiresDeadline: false,
    requiresSessionId: false,
    countsDown: false,
    completionReason: null,
  },
  focus: {
    id: 'focus',
    label: 'Focus',
    category: 'running',
    requiresDeadline: true,
    requiresSessionId: true,
    countsDown: true,
    completionReason: 'focus-elapsed',
  },
  shortBreak: {
    id: 'shortBreak',
    label: 'Short break',
    category: 'running',
    requiresDeadline: true,
    requiresSessionId: true,
    countsDown: true,
    completionReason: 'short-break-elapsed',
  },
  longBreak: {
    id: 'longBreak',
    label: 'Long break',
    category: 'running',
    requiresDeadline: true,
    requiresSessionId: true,
    countsDown: true,
    completionReason: 'long-break-elapsed',
  },
  paused: {
    id: 'paused',
    label: 'Paused',
    category: 'paused',
    requiresDeadline: false,
    requiresSessionId: true,
    countsDown: false,
    completionReason: null,
  },
}

// --- Deadlines -------------------------------------------------------------

/**
 * A deadline is either absent (`idle`/`ready`/`paused`) or an absolute wall-clock
 * millisecond timestamp. Absolute timestamps survive reloads, background tabs,
 * and clock drift better than interval tick counters.
 */
export type TimerDeadline =
  | { readonly kind: 'none' }
  | { readonly kind: 'scheduled'; readonly epochMs: number }

export const NO_DEADLINE: TimerDeadline = { kind: 'none' }

export function scheduledDeadline(epochMs: number): TimerDeadline {
  return { kind: 'scheduled', epochMs }
}

/** Remaining ms, clamped at zero. `null` when no deadline is scheduled. */
export function remainingMsAt(deadline: TimerDeadline, nowMs: number): number | null {
  if (deadline.kind === 'none') return null
  return Math.max(0, deadline.epochMs - nowMs)
}

export function isDeadlineReached(deadline: TimerDeadline, nowMs: number): boolean {
  return deadline.kind === 'scheduled' && nowMs >= deadline.epochMs
}

// --- Transitions -----------------------------------------------------------

type TimerTransitionTable = Readonly<
  Record<
    TimerPhaseId,
    Readonly<Partial<Record<TimerTransitionCause, readonly TimerPhaseId[]>>>
  >
>

/**
 * Legal transitions. `reset` is intentionally available from every phase so a
 * reset is always safe, including a redundant reset from `idle`.
 *
 * `paused` can resume to any running phase; the persisted state's
 * `pausedFromPhaseId` selects which one. `skip` from `paused` follows the same
 * rule as skipping the paused interval.
 */
export const TIMER_TRANSITIONS: TimerTransitionTable = {
  idle: {
    start: ['ready'],
    reset: ['idle'],
  },
  ready: {
    start: ['focus'],
    reset: ['idle'],
  },
  focus: {
    pause: ['paused'],
    skip: ['shortBreak'],
    reset: ['idle'],
    'deadline-reached': ['shortBreak', 'longBreak'],
  },
  shortBreak: {
    pause: ['paused'],
    skip: ['ready'],
    reset: ['idle'],
    'deadline-reached': ['ready'],
  },
  longBreak: {
    pause: ['paused'],
    skip: ['ready'],
    reset: ['idle'],
    'deadline-reached': ['ready'],
  },
  paused: {
    resume: ['focus', 'shortBreak', 'longBreak'],
    skip: ['shortBreak', 'ready'],
    reset: ['idle'],
  },
}

export function transitionTargets(
  from: TimerPhaseId,
  cause: TimerTransitionCause,
): readonly TimerPhaseId[] {
  return TIMER_TRANSITIONS[from][cause] ?? []
}

export function canTransition(
  from: TimerPhaseId,
  cause: TimerTransitionCause,
  to: TimerPhaseId,
): boolean {
  return transitionTargets(from, cause).includes(to)
}

export function allowedCauses(from: TimerPhaseId): readonly TimerTransitionCause[] {
  const rules = TIMER_TRANSITIONS[from]
  return TIMER_TRANSITION_CAUSES.filter((cause) => rules[cause] !== undefined)
}

export function completionReasonForPhase(phase: RunningPhaseId): TimerCompletionReason {
  return COMPLETION_REASON_BY_PHASE[phase]
}

export function completedPhaseForReason(reason: TimerCompletionReason): RunningPhaseId {
  switch (reason) {
    case 'focus-elapsed':
      return 'focus'
    case 'short-break-elapsed':
      return 'shortBreak'
    case 'long-break-elapsed':
      return 'longBreak'
  }
}

// --- State and event shapes ------------------------------------------------

export interface TimerContractState {
  readonly phaseId: TimerPhaseId
  readonly deadline: TimerDeadline
  /** Set only while `phaseId` is `paused`; the interval that will resume. */
  readonly pausedFromPhaseId: RunningPhaseId | null
  /** Frozen time left; a number only while `phaseId` is `paused`. */
  readonly pausedRemainingMs: number | null
  readonly sessionId: string
  readonly completedFocusInJourney: number
  /** Idempotency ledger: each reason may be credited at most once per session. */
  readonly creditedCompletions: readonly TimerCompletionReason[]
}

export interface TimerCompletion {
  readonly type: 'timer/completion'
  readonly reason: TimerCompletionReason
  readonly completedPhaseId: RunningPhaseId
  readonly sessionId: string
  readonly completedAt: number
  /** The scheduled deadline that elapsed. Always `kind: 'scheduled'`. */
  readonly deadline: TimerDeadline
  readonly taskId: string | null
}

export interface TimerTransitionEvent {
  readonly type: 'timer/transition'
  readonly cause: TimerTransitionCause
  readonly fromPhaseId: TimerPhaseId
  readonly toPhaseId: TimerPhaseId
  readonly at: number
  readonly sessionId: string
  readonly fromDeadline: TimerDeadline
  readonly toDeadline: TimerDeadline
  /** Present only when `cause` is `deadline-reached`. */
  readonly completion: TimerCompletion | null
}

export function createIdleTimerState(): TimerContractState {
  return {
    phaseId: 'idle',
    deadline: NO_DEADLINE,
    pausedFromPhaseId: null,
    pausedRemainingMs: null,
    sessionId: '',
    completedFocusInJourney: 0,
    creditedCompletions: [],
  }
}

// --- Runtime validation ----------------------------------------------------

export interface TimerContractViolation {
  /** Dot/bracket path of the offending field. Empty string = whole value. */
  readonly path: string
  readonly message: string
}

export type TimerStateValidation =
  | { readonly ok: true; readonly value: TimerContractState }
  | { readonly ok: false; readonly errors: readonly TimerContractViolation[] }

export type TimerCompletionValidation =
  | { readonly ok: true; readonly value: TimerCompletion }
  | { readonly ok: false; readonly errors: readonly TimerContractViolation[] }

export type TimerTransitionValidation =
  | { readonly ok: true; readonly value: TimerTransitionEvent }
  | { readonly ok: false; readonly errors: readonly TimerContractViolation[] }

type TimerContractFailure = {
  readonly ok: false
  readonly errors: readonly TimerContractViolation[]
}

function failure(path: string, message: string): TimerContractFailure {
  return { ok: false, errors: [{ path, message }] }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isNonNegativeInteger(value: unknown): value is number {
  return isFiniteNumber(value) && Number.isInteger(value) && value >= 0
}

function describeValue(value: unknown): string {
  if (typeof value === 'string') return `"${value}"`
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
    return String(value)
  }
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'array'
  return typeof value
}

/** Public guards let consumers narrow without importing the whole validator. */
export function isTimerPhaseId(value: unknown): value is TimerPhaseId {
  return typeof value === 'string' && TIMER_PHASE_IDS.some((phaseId) => phaseId === value)
}

export function isRunningPhaseId(value: unknown): value is RunningPhaseId {
  return typeof value === 'string' && RUNNING_PHASE_IDS.some((phaseId) => phaseId === value)
}

export function isTimerCompletionReason(value: unknown): value is TimerCompletionReason {
  return (
    typeof value === 'string' &&
    TIMER_COMPLETION_REASONS.some((reason) => reason === value)
  )
}

export function isTimerTransitionCause(value: unknown): value is TimerTransitionCause {
  return (
    typeof value === 'string' &&
    TIMER_TRANSITION_CAUSES.some((cause) => cause === value)
  )
}

function parseDeadline(
  value: unknown,
  path: string,
  errors: TimerContractViolation[],
): TimerDeadline | null {
  if (!isRecord(value)) {
    errors.push({ path, message: 'deadline must be an object' })
    return null
  }
  const kind = value['kind']
  if (kind === 'none') {
    if (value['epochMs'] !== undefined) {
      errors.push({
        path: `${path}.epochMs`,
        message: 'a deadline with kind "none" must not carry epochMs',
      })
    }
    return NO_DEADLINE
  }
  if (kind === 'scheduled') {
    const epochMs = value['epochMs']
    if (!isFiniteNumber(epochMs)) {
      errors.push({
        path: `${path}.epochMs`,
        message: 'a scheduled deadline requires a finite epochMs',
      })
      return null
    }
    return { kind: 'scheduled', epochMs }
  }
  errors.push({
    path: `${path}.kind`,
    message: `unknown deadline kind: ${describeValue(kind)}`,
  })
  return null
}

function checkDeadlineForPhase(
  phaseId: TimerPhaseId,
  deadline: TimerDeadline,
  path: string,
  errors: TimerContractViolation[],
): void {
  const descriptor = TIMER_PHASES[phaseId]
  if (descriptor.requiresDeadline && deadline.kind !== 'scheduled') {
    errors.push({
      path,
      message: `phase "${phaseId}" requires a scheduled deadline`,
    })
  }
  if (!descriptor.requiresDeadline && deadline.kind !== 'none') {
    errors.push({
      path,
      message: `phase "${phaseId}" must not carry a deadline`,
    })
  }
}

function checkSessionIdForPhase(
  phaseId: TimerPhaseId,
  sessionId: string,
  path: string,
  errors: TimerContractViolation[],
): void {
  if (TIMER_PHASES[phaseId].requiresSessionId && sessionId.length === 0) {
    errors.push({
      path,
      message: `phase "${phaseId}" requires a non-empty sessionId`,
    })
  }
}

export function validateTimerState(input: unknown): TimerStateValidation {
  if (!isRecord(input)) {
    return failure('', 'timer state must be an object')
  }
  const errors: TimerContractViolation[] = []

  const phaseRaw = input['phaseId']
  let phaseId: TimerPhaseId | null = null
  if (!isTimerPhaseId(phaseRaw)) {
    errors.push({
      path: 'phaseId',
      message: `unknown phase id: ${describeValue(phaseRaw)}`,
    })
  } else {
    phaseId = phaseRaw
  }

  const deadline = parseDeadline(input['deadline'], 'deadline', errors)
  if (phaseId !== null && deadline !== null) {
    checkDeadlineForPhase(phaseId, deadline, 'deadline', errors)
  }

  const pausedFromRaw = input['pausedFromPhaseId']
  const pausedFromPhaseId = isRunningPhaseId(pausedFromRaw) ? pausedFromRaw : null
  if (pausedFromRaw !== null && pausedFromPhaseId === null) {
    errors.push({
      path: 'pausedFromPhaseId',
      message: 'pausedFromPhaseId must be null or a running phase id',
    })
  }
  if (phaseId === 'paused' && pausedFromPhaseId === null) {
    errors.push({
      path: 'pausedFromPhaseId',
      message: 'the paused phase requires pausedFromPhaseId',
    })
  }
  if (phaseId !== null && phaseId !== 'paused' && pausedFromRaw !== null) {
    errors.push({
      path: 'pausedFromPhaseId',
      message: `phase "${phaseId}" must not set pausedFromPhaseId`,
    })
  }

  const remainingRaw = input['pausedRemainingMs']
  const pausedRemainingMs =
    isFiniteNumber(remainingRaw) && remainingRaw >= 0 ? remainingRaw : null
  if (phaseId === 'paused' && pausedRemainingMs === null) {
    errors.push({
      path: 'pausedRemainingMs',
      message: 'the paused phase requires a non-negative pausedRemainingMs',
    })
  }
  if (phaseId !== null && phaseId !== 'paused' && remainingRaw !== null) {
    errors.push({
      path: 'pausedRemainingMs',
      message: `phase "${phaseId}" must not set pausedRemainingMs`,
    })
  }

  const sessionRaw = input['sessionId']
  const sessionId = typeof sessionRaw === 'string' ? sessionRaw : null
  if (sessionId === null) {
    errors.push({ path: 'sessionId', message: 'sessionId must be a string' })
  } else if (phaseId !== null) {
    checkSessionIdForPhase(phaseId, sessionId, 'sessionId', errors)
  }

  const journeyRaw = input['completedFocusInJourney']
  const completedFocusInJourney = isNonNegativeInteger(journeyRaw) ? journeyRaw : null
  if (completedFocusInJourney === null) {
    errors.push({
      path: 'completedFocusInJourney',
      message: 'completedFocusInJourney must be a non-negative integer',
    })
  }

  const creditedRaw = input['creditedCompletions']
  const creditedCompletions: TimerCompletionReason[] = []
  if (!Array.isArray(creditedRaw)) {
    errors.push({
      path: 'creditedCompletions',
      message: 'creditedCompletions must be an array',
    })
  } else {
    const seen = new Set<TimerCompletionReason>()
    creditedRaw.forEach((reason, index) => {
      const path = `creditedCompletions[${String(index)}]`
      if (!isTimerCompletionReason(reason)) {
        errors.push({
          path,
          message: `unknown completion reason: ${describeValue(reason)}`,
        })
        return
      }
      if (seen.has(reason)) {
        errors.push({ path, message: `duplicate completion reason: ${reason}` })
        return
      }
      seen.add(reason)
      creditedCompletions.push(reason)
    })
  }

  if (errors.length > 0) {
    return { ok: false, errors }
  }
  if (
    phaseId === null ||
    deadline === null ||
    sessionId === null ||
    completedFocusInJourney === null
  ) {
    return failure('', 'timer state is incomplete')
  }

  return {
    ok: true,
    value: {
      phaseId,
      deadline,
      pausedFromPhaseId,
      pausedRemainingMs,
      sessionId,
      completedFocusInJourney,
      creditedCompletions,
    },
  }
}

export function validateTimerCompletion(input: unknown): TimerCompletionValidation {
  if (!isRecord(input)) {
    return failure('', 'timer completion must be an object')
  }
  const errors: TimerContractViolation[] = []

  if (input['type'] !== 'timer/completion') {
    errors.push({
      path: 'type',
      message: 'type must be "timer/completion"',
    })
  }

  const reasonRaw = input['reason']
  const reason = isTimerCompletionReason(reasonRaw) ? reasonRaw : null
  if (reason === null) {
    errors.push({
      path: 'reason',
      message: `unknown completion reason: ${describeValue(reasonRaw)}`,
    })
  }

  const phaseRaw = input['completedPhaseId']
  const completedPhaseId = isRunningPhaseId(phaseRaw) ? phaseRaw : null
  if (completedPhaseId === null) {
    errors.push({
      path: 'completedPhaseId',
      message: `completion must name a running phase: ${describeValue(phaseRaw)}`,
    })
  }

  if (reason !== null && completedPhaseId !== null) {
    const expected = COMPLETION_REASON_BY_PHASE[completedPhaseId]
    if (reason !== expected) {
      errors.push({
        path: 'reason',
        message: `reason "${reason}" does not match completed phase "${completedPhaseId}"`,
      })
    }
  }

  const deadline = parseDeadline(input['deadline'], 'deadline', errors)
  if (deadline !== null && deadline.kind !== 'scheduled') {
    errors.push({
      path: 'deadline',
      message: 'a completion requires the elapsed scheduled deadline',
    })
  }

  const sessionRaw = input['sessionId']
  const sessionId = typeof sessionRaw === 'string' && sessionRaw.length > 0 ? sessionRaw : null
  if (sessionId === null) {
    errors.push({
      path: 'sessionId',
      message: 'completion requires a non-empty sessionId',
    })
  }

  const completedAtRaw = input['completedAt']
  const completedAt = isFiniteNumber(completedAtRaw) ? completedAtRaw : null
  if (completedAt === null) {
    errors.push({
      path: 'completedAt',
      message: 'completedAt must be a finite timestamp',
    })
  }

  if (
    deadline !== null &&
    deadline.kind === 'scheduled' &&
    completedAt !== null &&
    completedAt < deadline.epochMs
  ) {
    errors.push({
      path: 'completedAt',
      message: 'completedAt must not precede the elapsed deadline',
    })
  }

  const taskRaw = input['taskId']
  const taskId =
    taskRaw === null ? null : typeof taskRaw === 'string' ? taskRaw : undefined
  if (taskId === undefined) {
    errors.push({
      path: 'taskId',
      message: 'taskId must be a string or null',
    })
  }

  if (errors.length > 0) {
    return { ok: false, errors }
  }
  if (
    reason === null ||
    completedPhaseId === null ||
    deadline === null ||
    sessionId === null ||
    completedAt === null ||
    taskId === undefined
  ) {
    return failure('', 'timer completion is incomplete')
  }

  return {
    ok: true,
    value: {
      type: 'timer/completion',
      reason,
      completedPhaseId,
      sessionId,
      completedAt,
      deadline,
      taskId,
    },
  }
}

export function validateTimerTransitionEvent(
  input: unknown,
): TimerTransitionValidation {
  if (!isRecord(input)) {
    return failure('', 'timer transition must be an object')
  }
  const errors: TimerContractViolation[] = []

  if (input['type'] !== 'timer/transition') {
    errors.push({
      path: 'type',
      message: 'type must be "timer/transition"',
    })
  }

  const causeRaw = input['cause']
  const cause = isTimerTransitionCause(causeRaw) ? causeRaw : null
  if (cause === null) {
    errors.push({
      path: 'cause',
      message: `unknown transition cause: ${describeValue(causeRaw)}`,
    })
  }

  const fromRaw = input['fromPhaseId']
  const fromPhaseId = isTimerPhaseId(fromRaw) ? fromRaw : null
  if (fromPhaseId === null) {
    errors.push({
      path: 'fromPhaseId',
      message: `unknown phase id: ${describeValue(fromRaw)}`,
    })
  }

  const toRaw = input['toPhaseId']
  const toPhaseId = isTimerPhaseId(toRaw) ? toRaw : null
  if (toPhaseId === null) {
    errors.push({
      path: 'toPhaseId',
      message: `unknown phase id: ${describeValue(toRaw)}`,
    })
  }

  if (fromPhaseId !== null && toPhaseId !== null && cause !== null) {
    if (!canTransition(fromPhaseId, cause, toPhaseId)) {
      errors.push({
        path: 'toPhaseId',
        message: `"${fromPhaseId}" cannot transition to "${toPhaseId}" on "${cause}"`,
      })
    }
  }

  const atRaw = input['at']
  const at = isFiniteNumber(atRaw) ? atRaw : null
  if (at === null) {
    errors.push({ path: 'at', message: 'at must be a finite timestamp' })
  }

  const sessionRaw = input['sessionId']
  const sessionId = typeof sessionRaw === 'string' ? sessionRaw : null
  if (sessionId === null) {
    errors.push({ path: 'sessionId', message: 'sessionId must be a string' })
  } else {
    if (
      fromPhaseId !== null &&
      TIMER_PHASES[fromPhaseId].requiresSessionId &&
      sessionId.length === 0
    ) {
      errors.push({
        path: 'sessionId',
        message: `transition from "${fromPhaseId}" requires a non-empty sessionId`,
      })
    }
    if (
      toPhaseId !== null &&
      TIMER_PHASES[toPhaseId].requiresSessionId &&
      sessionId.length === 0
    ) {
      errors.push({
        path: 'sessionId',
        message: `transition to "${toPhaseId}" requires a non-empty sessionId`,
      })
    }
  }

  const fromDeadline = parseDeadline(input['fromDeadline'], 'fromDeadline', errors)
  if (fromPhaseId !== null && fromDeadline !== null) {
    checkDeadlineForPhase(fromPhaseId, fromDeadline, 'fromDeadline', errors)
  }

  const toDeadline = parseDeadline(input['toDeadline'], 'toDeadline', errors)
  if (toPhaseId !== null && toDeadline !== null) {
    checkDeadlineForPhase(toPhaseId, toDeadline, 'toDeadline', errors)
  }

  const completionRaw = input['completion']
  let completion: TimerCompletion | null = null
  if (completionRaw !== null) {
    const validated = validateTimerCompletion(completionRaw)
    if (validated.ok) {
      completion = validated.value
    } else {
      const first = validated.errors.at(0)
      errors.push({
        path: 'completion',
        message: first === undefined ? 'invalid completion' : first.message,
      })
    }
  }

  if (cause === 'deadline-reached') {
    if (completion === null) {
      errors.push({
        path: 'completion',
        message: 'deadline-reached transitions must include a completion',
      })
    } else if (fromPhaseId !== null && completion.completedPhaseId !== fromPhaseId) {
      errors.push({
        path: 'completion.completedPhaseId',
        message: `completion phase "${completion.completedPhaseId}" does not match "${fromPhaseId}"`,
      })
    }
  } else if (cause !== null && completion !== null) {
    errors.push({
      path: 'completion',
      message: `"${cause}" transitions must not include a completion`,
    })
  }

  if (errors.length > 0) {
    return { ok: false, errors }
  }
  if (
    cause === null ||
    fromPhaseId === null ||
    toPhaseId === null ||
    at === null ||
    sessionId === null ||
    fromDeadline === null ||
    toDeadline === null
  ) {
    return failure('', 'timer transition is incomplete')
  }

  return {
    ok: true,
    value: {
      type: 'timer/transition',
      cause,
      fromPhaseId,
      toPhaseId,
      at,
      sessionId,
      fromDeadline,
      toDeadline,
      completion,
    },
  }
}
