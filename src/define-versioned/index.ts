/**
 * Public entry point for the M0 versioned data contracts.
 *
 * Consumers should import from `@/define-versioned` rather than reaching into
 * individual modules, so a future contract version bump is a single change.
 */

export type {
  ArtworkJourneyProgressContract,
  ArtworkManifestContract,
  ArtworkManifestEntry,
  BreathingPreferencesContract,
  CompletedSession,
  CompletedSessionsContract,
  ContractDocument,
  ContractDocuments,
  ContractId,
  DurationPreferences,
  ScriptureEntriesContract,
  ScriptureEntry,
  ScriptureTheme,
  SessionKind,
  SessionOutcome,
  SettingsContract,
  TaskEntry,
  TasksContract,
  VersionedDocument,
} from './types'
export { SCHEMA_VERSION, SCRIPTURE_THEMES } from './types'

export {
  CONTRACT_IDS,
  CONTRACT_VERSIONS,
  contractSchemaFile,
  contractSchemaPath,
  isCurrentContractVersion,
} from './versions'

export type { ContractDefinition } from './registry'
export { CONTRACT_REGISTRY } from './registry'

export type { IssueCode, ValidationIssue, ValidationResult } from './validate'
export {
  parseArtworkJourneyProgress,
  parseArtworkManifest,
  parseBreathingPreferences,
  parseCompletedSessions,
  parseContract,
  parseScriptureEntries,
  parseSettings,
  parseTasks,
} from './validate'

export {
  DEFAULT_ARTWORK_JOURNEY_PROGRESS,
  DEFAULT_ARTWORK_MANIFEST,
  DEFAULT_BREATHING_PREFERENCES,
  DEFAULT_SETTINGS,
  EMPTY_COMPLETED_SESSIONS,
  EMPTY_TASKS,
} from './defaults'
