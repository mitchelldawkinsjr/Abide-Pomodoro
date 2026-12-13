/**
 * IndexedDB schema constants shared by the adapter and its migration catalog.
 *
 * This module is the only place that knows physical database names. Feature
 * code should depend on the adapter API in `indexeddb.ts`, not on these values.
 */

export const INDEXED_DB_NAME = 'abide-pomodoro'

/**
 * Current physical schema version. Bump this when adding an entry to
 * `MIGRATIONS`; `runMigrations` refuses to skip versions.
 */
export const INDEXED_DB_VERSION = 2

/** Single-record store holding the versioned `PersistedAppState` envelope. */
export const APP_STATE_STORE = 'appState'

/** Append-only completion log used to make completion credit idempotent. */
export const COMPLETIONS_STORE = 'completions'

/** Bookkeeping for schema migrations and adapter metadata. */
export const META_STORE = 'meta'

/** Key of the singleton record in `APP_STATE_STORE`. */
export const APP_STATE_RECORD_KEY = 'current'

/** `META_STORE` key holding copies of records that could not be validated. */
export const UNREADABLE_STATE_RECORD_KEY = 'unreadable-app-state'

/** Added in schema v2 for chronological completion queries. */
export const COMPLETIONS_BY_COMPLETED_AT_INDEX = 'by-completed-at'

export interface StoredAppStateRecord {
  key: typeof APP_STATE_RECORD_KEY
  state: unknown
}

export interface SchemaMetaRecord {
  key: 'schema'
  version: number
  migratedAt: number
}
