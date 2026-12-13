/**
 * Shared SEOS V1 contracts — single source of truth for M1–M3.
 * Feature workstreams must implement against these types; do not redefine.
 */

/** Workstream ownership for persistence and UI boundaries. */
export const FEATURE_OWNERS = {
  timer: 'M1',
  tasks: 'M1',
  scripture: 'M2',
  breathing: 'M2',
  artwork: 'M2',
  settings: 'M3',
  shell: 'M0',
} as const

export type FeatureOwner = (typeof FEATURE_OWNERS)[keyof typeof FEATURE_OWNERS]

// --- Timer (authoritative state; M1 implements machine) ---

export type TimerPhase =
  | 'idle'
  | 'ready'
  | 'focus'
  | 'shortBreak'
  | 'longBreak'
  | 'paused'

export type TimerAction =
  | 'start'
  | 'pause'
  | 'resume'
  | 'reset'
  | 'skip'
  | 'tick'

export type TimerCompletionKind = 'focus' | 'shortBreak' | 'longBreak'

/** Interval phases that can run a countdown (not idle/ready/paused). */
export type RunningTimerPhase = 'focus' | 'shortBreak' | 'longBreak'

/** Persisted active session (deadline-based countdown). */
export interface TimerSessionState {
  phase: TimerPhase
  /** Wall-clock ms when the current interval ends (null when idle/ready/paused). */
  deadlineAt: number | null
  /** When phase is `paused`, the interval to resume after pause. */
  pausedFromPhase: RunningTimerPhase | null
  /** Frozen time left; present only while `paused`. */
  pausedRemainingMs?: number
  /** Monotonic session id to prevent duplicate completion credit. */
  sessionId: string
  /** Focus sessions completed in the current journey (0–4). M1 owns transitions. */
  completedFocusInJourney: number
  /** Idempotency: completion events already emitted for this sessionId. */
  creditedCompletions: TimerCompletionKind[]
}

export interface TimerCompletionEvent {
  kind: TimerCompletionKind
  sessionId: string
  completedAt: number
  /** Task active when focus completed; M1 sets when applicable. */
  taskId: string | null
}

// --- Tasks (M1) ---

export interface Task {
  id: string
  title: string
  estimatedFocusSessions: number | null
  completedFocusSessions: number
  isDone: boolean
  createdAt: number
  updatedAt: number
}

export interface TaskState {
  tasks: Task[]
  activeTaskId: string | null
}

// --- Settings (M3 configures UI; defaults defined here) ---

export interface TimerDurations {
  focusMinutes: number
  shortBreakMinutes: number
  longBreakMinutes: number
  focusSessionsPerJourney: number
}

export interface SettingsState {
  durations: TimerDurations
  soundEnabled: boolean
  breathingEnabled: boolean
  selectedArtworkId: string
  wakeLockEnabled: boolean
}

export const DEFAULT_DURATIONS: TimerDurations = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  focusSessionsPerJourney: 4,
}

export const DEFAULT_SETTINGS: SettingsState = {
  durations: DEFAULT_DURATIONS,
  soundEnabled: true,
  breathingEnabled: true,
  selectedArtworkId: 'nature-1',
  wakeLockEnabled: false,
}

// --- Scripture (M2) ---

export type ScriptureTheme =
  | 'focus'
  | 'peace'
  | 'trust'
  | 'strength'
  | 'diligence'
  | 'rest'

export interface ScripturePassage {
  id: string
  reference: string
  text: string
  theme: ScriptureTheme
  translation: 'WEB'
}

export interface ScripturePresentationContext {
  moment: 'preFocus' | 'break'
  lastPassageId: string | null
}

// --- Breathing (M2; synced to break timer) ---

export type BreathingPhase = 'inhale' | 'holdIn' | 'exhale' | 'holdOut'

export interface BreathingConfig {
  phaseSeconds: number
  rounds: number
}

export const DEFAULT_BREATHING: BreathingConfig = {
  phaseSeconds: 4,
  rounds: 4,
}

export interface BreathingRuntimeState {
  phase: BreathingPhase
  round: number
  phaseEndsAt: number | null
  isActive: boolean
  skipped: boolean
}

// --- Artwork progress (M2; driven by focus completions) ---

export interface ArtworkAsset {
  id: string
  title: string
  /** 0–1 permanent reveal from completed focus sessions in current journey. */
  segmentCount: number
}

export interface ArtworkProgressState {
  artworkId: string
  /** Earned segments (0–segmentCount); permanent until journey reset after full reveal. */
  earnedSegments: number
  /** Segments earned this journey but not yet committed (lost on skip/reset). */
  pendingSegments: number
}

// --- Persistence envelope ---

export const STORAGE_SCHEMA_VERSION = 1 as const

export interface PersistedAppState {
  version: typeof STORAGE_SCHEMA_VERSION
  timer: TimerSessionState
  tasks: TaskState
  settings: SettingsState
  scripture: { lastPassageId: string | null }
  artwork: ArtworkProgressState
}

export const IDLE_TIMER_SESSION: TimerSessionState = {
  phase: 'idle',
  deadlineAt: null,
  pausedFromPhase: null,
  sessionId: '',
  completedFocusInJourney: 0,
  creditedCompletions: [],
}

export const DEFAULT_PERSISTED_STATE: PersistedAppState = {
  version: STORAGE_SCHEMA_VERSION,
  timer: IDLE_TIMER_SESSION,
  tasks: { tasks: [], activeTaskId: null },
  settings: DEFAULT_SETTINGS,
  scripture: { lastPassageId: null },
  artwork: {
    artworkId: DEFAULT_SETTINGS.selectedArtworkId,
    earnedSegments: 0,
    pendingSegments: 0,
  },
}

/**
 * Give a persisted paused timer its frozen remaining time.
 * Older paused states only stored a wall-clock deadline: keep what is left of it,
 * or restart the full interval if it passed, so unworked time is never credited.
 */
export function normalizePausedTimer(
  timer: TimerSessionState,
  storedRemainingMs: unknown,
  durations: TimerDurations,
  now: number = Date.now(),
): TimerSessionState {
  if (timer.phase !== 'paused' || timer.pausedFromPhase === null) return timer
  if (
    typeof storedRemainingMs === 'number' &&
    Number.isFinite(storedRemainingMs) &&
    storedRemainingMs >= 0
  ) {
    return { ...timer, deadlineAt: null, pausedRemainingMs: storedRemainingMs }
  }
  const left = (timer.deadlineAt ?? 0) - now
  return {
    ...timer,
    deadlineAt: null,
    pausedRemainingMs: left > 0 ? left : durations[`${timer.pausedFromPhase}Minutes`] * 60_000,
  }
}

/** Phase transitions M1 must honor (documentation contract). */
export const TIMER_PHASE_TRANSITIONS: Record<
  TimerPhase,
  readonly TimerAction[]
> = {
  idle: ['start'],
  ready: ['start', 'reset'],
  focus: ['pause', 'reset', 'skip', 'tick'],
  shortBreak: ['pause', 'reset', 'skip', 'tick'],
  longBreak: ['pause', 'reset', 'skip', 'tick'],
  paused: ['resume', 'reset', 'skip'],
}