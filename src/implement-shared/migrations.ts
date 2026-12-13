import {
  APP_STATE_STORE,
  COMPLETIONS_BY_COMPLETED_AT_INDEX,
  COMPLETIONS_STORE,
  INDEXED_DB_VERSION,
  META_STORE,
  type SchemaMetaRecord,
} from './schema.ts'

/**
 * Ordered, forward-only IndexedDB migrations.
 *
 * Rules:
 * - Never rewrite a shipped migration; append a new version and bump
 *   `INDEXED_DB_VERSION` in `schema.ts`.
 * - Migrations run inside the native `versionchange` transaction, so a thrown
 *   error aborts the upgrade and leaves the previous database intact.
 * - Migrations must not use `await`; the transaction stays open only while
 *   synchronous work and IDB requests are in flight.
 */

export interface MigrationContext {
  db: IDBDatabase
  transaction: IDBTransaction
  oldVersion: number
  newVersion: number
}

export interface Migration {
  readonly version: number
  readonly description: string
  migrate(context: MigrationContext): void
}

export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    description: 'Create the app-state snapshot and completion-log stores.',
    migrate({ db }): void {
      if (!db.objectStoreNames.contains(APP_STATE_STORE)) {
        db.createObjectStore(APP_STATE_STORE, { keyPath: 'key' })
      }
      if (!db.objectStoreNames.contains(COMPLETIONS_STORE)) {
        db.createObjectStore(COMPLETIONS_STORE, { keyPath: 'id' })
      }
    },
  },
  {
    version: 2,
    description:
      'Add schema metadata and the chronological completion index.',
    migrate({ db, transaction, newVersion }): void {
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: 'key' })
      }

      const completions = transaction.objectStore(COMPLETIONS_STORE)
      if (!completions.indexNames.contains(COMPLETIONS_BY_COMPLETED_AT_INDEX)) {
        completions.createIndex(
          COMPLETIONS_BY_COMPLETED_AT_INDEX,
          'completedAt',
          { unique: false },
        )
      }

      const meta: SchemaMetaRecord = {
        key: 'schema',
        version: newVersion,
        migratedAt: Date.now(),
      }
      transaction.objectStore(META_STORE).put(meta)
    },
  },
]

export function getMigrationVersions(): number[] {
  return MIGRATIONS.map((migration) => migration.version)
}

/**
 * Apply every migration newer than `oldVersion`, up to `newVersion`.
 * A version gap is a programming error and aborts the upgrade.
 */
export function runMigrations(context: MigrationContext): number[] {
  const applied: number[] = []
  let expected = 1

  for (const migration of MIGRATIONS) {
    if (migration.version !== expected) {
      throw new Error(
        `IndexedDB migration catalog gap: expected version ${String(expected)}, ` +
          `found ${String(migration.version)}`,
      )
    }
    expected += 1
  }

  if (expected - 1 !== INDEXED_DB_VERSION) {
    throw new Error(
      `IndexedDB migration catalog ends at ${String(expected - 1)} but ` +
        `INDEXED_DB_VERSION is ${String(INDEXED_DB_VERSION)}`,
    )
  }

  for (const migration of MIGRATIONS) {
    if (migration.version <= context.oldVersion) continue
    if (migration.version > context.newVersion) break
    migration.migrate(context)
    applied.push(migration.version)
  }

  return applied
}
