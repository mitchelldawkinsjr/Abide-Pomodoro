/**
 * Versioned data contracts (milestone M0).
 *
 * These are the persisted/imported document shapes shared between feature
 * workstreams. Unlike the in-memory types in `src/lib/contracts.ts`, every
 * top-level document carries an explicit `schemaVersion` so readers can
 * reject or migrate data written by a different build.
 *
 * Rules:
 * - `schemaVersion` lives on the top-level document only, never on array items.
 * - Field names, required fields, and value bounds are mirrored in
 *   `src/define-versioned/schemas/*.schema.json` and guarded by
 *   `src/define-versioned/contracts.test.ts`.
 * - Do not widen a contract by adding optional fields silently; bump the
 *   version and document the migration in `docs/contracts/DEFINE-VERSIONED.md`.
 */

/** Current version for every contract in this module. */
export const SCHEMA_VERSION = 1 as const

/** Stable identifiers used by persistence, migrations, and fixtures. */
export type ContractId =
  | 'settings'
  | 'tasks'
  | 'completedSessions'
  | 'scriptureEntries'
  | 'breathingPreferences'
  | 'artworkManifest'
  | 'artworkJourneyProgress'

/** Every versioned document has an integer schema version. */
export interface VersionedDocument {
  schemaVersion: number
}

// --- Settings -------------------------------------------------------------

export interface DurationPreferences {
  /** Length of a focus interval in minutes (at least 1). */
  focusMinutes: number
  /** Length of a short break in minutes (at least 1). */
  shortBreakMinutes: number
  /** Length of a long break in minutes (at least 1). */
  longBreakMinutes: number
  /** Focus sessions completed before a long break (at least 1). */
  focusSessionsPerJourney: number
}

export interface SettingsContract extends VersionedDocument {
  schemaVersion: typeof SCHEMA_VERSION
  durations: DurationPreferences
  soundEnabled: boolean
  breathingEnabled: boolean
  /** Artwork id that must exist in the artwork manifest. */
  selectedArtworkId: string
  wakeLockEnabled: boolean
}

// --- Tasks ----------------------------------------------------------------

export interface TaskEntry {
  /** Stable task id (`task-*` today; any `[A-Za-z0-9_-]` id within 64 chars). */
  id: string
  /** Display title; may be blank or long, as the task list allows. */
  title: string
  /** Planned focus sessions, or null when the user did not estimate. */
  estimatedFocusSessions: number | null
  /** Credited focus completions (never decreased while the task exists). */
  completedFocusSessions: number
  isDone: boolean
  /** Epoch milliseconds. */
  createdAt: number
  /** Epoch milliseconds; can precede `createdAt` after a clock change. */
  updatedAt: number
}

export interface TasksContract extends VersionedDocument {
  schemaVersion: typeof SCHEMA_VERSION
  tasks: TaskEntry[]
  /** Must reference an id present in `tasks`, or be null. */
  activeTaskId: string | null
}

// --- Completed sessions ---------------------------------------------------

/** Interval kinds that can be recorded as completed. */
export type SessionKind = 'focus' | 'shortBreak' | 'longBreak'

/** How the interval ended; only `completed` earns focus credit and artwork. */
export type SessionOutcome = 'completed' | 'skipped' | 'reset'

export interface CompletedSession {
  /** Timer session id, shared by a focus and its break; `(id, kind)` is unique. */
  id: string
  kind: SessionKind
  outcome: SessionOutcome
  /** Epoch milliseconds when the interval started. */
  startedAt: number
  /** Epoch milliseconds when the interval ended; must be >= `startedAt`. */
  endedAt: number
  /** Planned interval length in seconds. */
  plannedSeconds: number
  /** Actual seconds elapsed; must be <= `plannedSeconds`. */
  elapsedSeconds: number
  /** Focus task credited for this session, if any. */
  taskId: string | null
  /** Artwork that received a segment, if any. */
  artworkId: string | null
}

export interface CompletedSessionsContract extends VersionedDocument {
  schemaVersion: typeof SCHEMA_VERSION
  /** Stored newest-first; readers must not rely on array order for identity. */
  sessions: CompletedSession[]
}

// --- Scripture entries ----------------------------------------------------

export const SCRIPTURE_THEMES = [
  'focus',
  'peace',
  'trust',
  'strength',
  'diligence',
  'rest',
] as const

export type ScriptureTheme = (typeof SCRIPTURE_THEMES)[number]

export interface ScriptureEntry {
  /** Slug id, e.g. `col-3-23`. */
  id: string
  /** Human reference, e.g. `Colossians 3:23`. */
  reference: string
  /** Full quoted passage text bundled offline. */
  text: string
  theme: ScriptureTheme
  /** Only public-domain WEB is bundled in V1. */
  translation: 'WEB'
}

export interface ScriptureEntriesContract extends VersionedDocument {
  schemaVersion: typeof SCHEMA_VERSION
  entries: ScriptureEntry[]
}

// --- Breathing preferences ------------------------------------------------

export interface BreathingPreferencesContract extends VersionedDocument {
  schemaVersion: typeof SCHEMA_VERSION
  /** Seconds per box-breathing phase (2–30). */
  phaseSeconds: number
  /** Rounds per break (1–20). */
  rounds: number
}

// --- Artwork manifest -----------------------------------------------------

export interface ArtworkManifestEntry {
  /** Artwork id referenced by settings and journey progress. */
  id: string
  title: string
  /** Number of reveal segments (1–12). */
  segmentCount: number
  /**
   * Repo-relative source for the artwork: the TSX component in V1, or an SVG
   * file if the artwork later moves to a static asset.
   */
  sourcePath: string
  /** Provenance note shown in docs and settings, e.g. `Original artwork (MIT)`. */
  credit: string
}

export interface ArtworkManifestContract extends VersionedDocument {
  schemaVersion: typeof SCHEMA_VERSION
  /** Semantic version of the bundled artwork set, e.g. `1.0.0`. */
  manifestVersion: string
  artworks: ArtworkManifestEntry[]
}

// --- Artwork journey progress --------------------------------------------

export interface ArtworkJourneyProgressContract extends VersionedDocument {
  schemaVersion: typeof SCHEMA_VERSION
  /** Must match an artwork id in the manifest. */
  artworkId: string
  /** Permanent segments earned in the current journey (0–64). */
  earnedSegments: number
  /** Segments earned this journey but not yet committed (0–64). */
  pendingSegments: number
}

// --- Contract document map ------------------------------------------------

/** Maps a contract id to its top-level document type. */
export interface ContractDocuments {
  settings: SettingsContract
  tasks: TasksContract
  completedSessions: CompletedSessionsContract
  scriptureEntries: ScriptureEntriesContract
  breathingPreferences: BreathingPreferencesContract
  artworkManifest: ArtworkManifestContract
  artworkJourneyProgress: ArtworkJourneyProgressContract
}

export type ContractDocument<K extends ContractId> = ContractDocuments[K]
