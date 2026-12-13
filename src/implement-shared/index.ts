/**
 * Shared persistence boundary for workstreams M1–M3.
 *
 * Import the adapter from here; import `PersistedAppState` and other domain
 * types from `src/lib/contracts.ts` (owned by the contracts stream).
 */

export {
  APP_STATE_RECORD_KEY,
  APP_STATE_STORE,
  COMPLETIONS_BY_COMPLETED_AT_INDEX,
  COMPLETIONS_STORE,
  INDEXED_DB_NAME,
  INDEXED_DB_VERSION,
  META_STORE,
  IndexedDbAdapter,
  StorageFailure,
  completionRecordId,
  createDefaultState,
  createIndexedDbAdapter,
  normalizeState,
  toStorageFailure,
  validatePersistedState,
  type CompletionCommitError,
  type CompletionCommitInput,
  type CompletionCommitResult,
  type CompletionListResult,
  type CompletionMutation,
  type CompletionRecord,
  type IndexedDbAdapterOptions,
  type IndexedDbFailureCode,
  type IndexedDbPersistenceAdapter,
  type IndexedDbReadError,
  type IndexedDbReadResult,
  type IndexedDbWriteResult,
} from './indexeddb.ts'

export {
  MIGRATIONS,
  getMigrationVersions,
  runMigrations,
  type Migration,
  type MigrationContext,
} from './migrations.ts'
