import {
  STORAGE_SCHEMA_VERSION,
  type PersistedAppState,
  type TimerCompletionEvent,
  type TimerCompletionKind,
} from '../lib/contracts.ts'
import { runMigrations } from './migrations.ts'
import {
  APP_STATE_RECORD_KEY,
  APP_STATE_STORE,
  COMPLETIONS_STORE,
  INDEXED_DB_NAME,
  INDEXED_DB_VERSION,
  META_STORE,
  UNREADABLE_STATE_RECORD_KEY,
  type StoredAppStateRecord,
} from './schema.ts'
import {
  cloneState,
  createDefaultState,
  normalizeState,
  validatePersistedState,
} from './validation.ts'

export {
  APP_STATE_RECORD_KEY,
  APP_STATE_STORE,
  COMPLETIONS_BY_COMPLETED_AT_INDEX,
  COMPLETIONS_STORE,
  INDEXED_DB_NAME,
  INDEXED_DB_VERSION,
  META_STORE,
} from './schema.ts'
export {
  createDefaultState,
  normalizeState,
  validatePersistedState,
} from './validation.ts'

export type IndexedDbFailureCode =
  | 'unavailable'
  | 'blocked'
  | 'quota'
  | 'aborted'
  | 'version'
  | 'invalid'
  /** A stored record exists that this adapter never read; `read()` first. */
  | 'conflict'

export type IndexedDbReadError =
  | 'missing'
  | 'parse'
  | 'validation'
  | 'unavailable'
  | 'blocked'
  | 'aborted'
  | 'version'

export interface IndexedDbAdapterOptions {
  /**
   * IndexedDB implementation. Defaults to `globalThis.indexedDB`; pass `null`
   * to exercise the unavailable-storage path, or a fake in tests.
   */
  factory?: IDBFactory | null
  databaseName?: string
  /** How long `open()` may wait before reporting a blocked upgrade. */
  openTimeoutMs?: number
}

export type IndexedDbReadResult =
  | { ok: true; data: PersistedAppState; persistent: true }
  | {
      ok: false
      error: IndexedDbReadError
      recovered: PersistedAppState
      persistent: boolean
    }

export type IndexedDbWriteResult =
  | { ok: true; persistent: true }
  | {
      ok: false
      error: IndexedDbFailureCode
      recoveredInMemory: boolean
    }

export interface CompletionRecord {
  /** `${sessionId}:${kind}` — the idempotency key. */
  id: string
  kind: TimerCompletionKind
  sessionId: string
  taskId: string | null
  completedAt: number
}

/**
 * Pure, synchronous reducer supplied by the owning workstream. The adapter
 * persists the returned state and the completion record in one transaction.
 */
export type CompletionMutation = (
  state: PersistedAppState,
  event: TimerCompletionEvent,
) => PersistedAppState

export interface CompletionCommitInput {
  event: TimerCompletionEvent
  apply: CompletionMutation
}

export type CompletionCommitError =
  | IndexedDbFailureCode
  | 'mutation'
  | 'validation'

export type CompletionCommitResult =
  | {
      status: 'committed'
      state: PersistedAppState
      completion: CompletionRecord
    }
  | {
      status: 'duplicate'
      state: PersistedAppState
      completion: CompletionRecord
    }
  | { status: 'missing'; state: PersistedAppState }
  | {
      status: 'error'
      error: CompletionCommitError
      state: PersistedAppState
      message?: string
    }

export type CompletionListResult =
  | { ok: true; completions: CompletionRecord[] }
  | {
      ok: false
      error: IndexedDbFailureCode
      completions: CompletionRecord[]
    }

export interface IndexedDbPersistenceAdapter {
  read(): Promise<IndexedDbReadResult>
  write(state: PersistedAppState): Promise<IndexedDbWriteResult>
  clear(): Promise<IndexedDbWriteResult>
  /** Atomically apply a completion event and append its idempotency record. */
  commitCompletion(
    input: CompletionCommitInput,
  ): Promise<CompletionCommitResult>
  listCompletions(): Promise<CompletionListResult>
  /** Drop the cached connection so the next operation retries the open. */
  recover(): void
  close(): void
  status(): { connected: boolean; pendingInMemory: boolean }
}

const DEFAULT_OPEN_TIMEOUT_MS = 5_000

export class StorageFailure extends Error {
  readonly code: IndexedDbFailureCode
  readonly originalError: unknown

  constructor(
    code: IndexedDbFailureCode,
    message: string,
    originalError?: unknown,
  ) {
    super(message)
    this.name = 'StorageFailure'
    this.code = code
    this.originalError = originalError
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readErrorName(error: unknown): string {
  if (!isRecord(error)) return ''
  return typeof error.name === 'string' ? error.name : ''
}

export function toStorageFailure(error: unknown): StorageFailure {
  if (error instanceof StorageFailure) return error

  const name = readErrorName(error)
  const suffix = name === '' ? '' : ` (${name})`

  if (name === 'QuotaExceededError') {
    return new StorageFailure(
      'quota',
      `IndexedDB quota exceeded${suffix}`,
      error,
    )
  }
  if (name === 'VersionError') {
    return new StorageFailure(
      'version',
      `IndexedDB schema version mismatch${suffix}`,
      error,
    )
  }
  if (name === 'AbortError') {
    return new StorageFailure('aborted', `IndexedDB transaction aborted${suffix}`, error)
  }
  if (name === 'InvalidStateError' || name === 'NotFoundError') {
    return new StorageFailure('unavailable', `IndexedDB is unusable${suffix}`, error)
  }
  return new StorageFailure(
    'unavailable',
    `IndexedDB operation failed${suffix}`,
    error,
  )
}

function toReadError(code: IndexedDbFailureCode): IndexedDbReadError {
  if (
    code === 'blocked' ||
    code === 'aborted' ||
    code === 'version'
  ) {
    return code
  }
  return 'unavailable'
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => {
      resolve(request.result)
    }
    request.onerror = () => {
      reject(toStorageFailure(request.error))
    }
  })
}

function transactionToPromise(transaction: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => {
      resolve()
    }
    transaction.onerror = () => {
      reject(toStorageFailure(transaction.error))
    }
    transaction.onabort = () => {
      reject(toStorageFailure(transaction.error))
    }
  })
}

function abortTransaction(transaction: IDBTransaction): void {
  try {
    transaction.abort()
  } catch {
    // Already completed; nothing to roll back.
  }
}

function openDatabase(
  factory: IDBFactory,
  databaseName: string,
  version: number,
  openTimeoutMs: number,
  onVersionChange: (db: IDBDatabase) => void,
): Promise<IDBDatabase> {
  return new Promise<IDBDatabase>((resolve, reject) => {
    let settled = false
    let timeoutId: ReturnType<typeof setTimeout> | null = null

    const clearTimer = (): void => {
      if (timeoutId !== null) {
        clearTimeout(timeoutId)
        timeoutId = null
      }
    }

    const fail = (error: unknown): void => {
      if (settled) return
      settled = true
      clearTimer()
      reject(toStorageFailure(error))
    }

    timeoutId = setTimeout(() => {
      if (settled) return
      settled = true
      reject(
        new StorageFailure(
          'blocked',
          `IndexedDB open did not finish within ${String(openTimeoutMs)}ms`,
        ),
      )
    }, openTimeoutMs)

    let request: IDBOpenDBRequest
    try {
      request = factory.open(databaseName, version)
    } catch (error) {
      fail(error)
      return
    }

    request.onupgradeneeded = (event) => {
      const target = event.target
      if (target === null) {
        throw new StorageFailure('version', 'Missing IndexedDB upgrade request')
      }
      const openRequest = target as IDBOpenDBRequest
      const transaction = openRequest.transaction
      if (transaction === null) {
        throw new StorageFailure(
          'version',
          'Missing IndexedDB upgrade transaction',
        )
      }
      runMigrations({
        db: openRequest.result,
        transaction,
        oldVersion: event.oldVersion,
        newVersion: event.newVersion ?? version,
      })
    }

    request.onblocked = () => undefined

    request.onsuccess = () => {
      clearTimer()
      const db = request.result
      if (settled) {
        // The open timed out while another tab held the old version.
        db.close()
        return
      }
      settled = true
      db.onversionchange = () => {
        onVersionChange(db)
      }
      resolve(db)
    }

    request.onerror = () => {
      fail(request.error)
    }
  })
}

type DecodedState =
  | { kind: 'ok'; state: PersistedAppState }
  | { kind: 'missing' }
  | { kind: 'parse' }
  | { kind: 'validation' }
  | { kind: 'version' }

function decodeStoredState(record: unknown): DecodedState {
  if (record === undefined || record === null) return { kind: 'missing' }

  let candidate: unknown = record
  if (isRecord(record) && 'state' in record) {
    candidate = record.state
  }

  if (typeof candidate === 'string') {
    try {
      candidate = JSON.parse(candidate) as unknown
    } catch {
      return { kind: 'parse' }
    }
  }

  // Written by a newer build: not corrupt, and must not be replaced.
  if (
    isRecord(candidate) &&
    typeof candidate.version === 'number' &&
    candidate.version > STORAGE_SCHEMA_VERSION
  ) {
    return { kind: 'version' }
  }

  const state = validatePersistedState(candidate)
  return state === null ? { kind: 'validation' } : { kind: 'ok', state }
}

function isCompletionKind(value: unknown): value is TimerCompletionKind {
  return value === 'focus' || value === 'shortBreak' || value === 'longBreak'
}

function isCompletionRecord(value: unknown): value is CompletionRecord {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    isCompletionKind(value.kind) &&
    typeof value.sessionId === 'string' &&
    (value.taskId === null || typeof value.taskId === 'string') &&
    typeof value.completedAt === 'number'
  )
}

export function completionRecordId(
  event: Pick<TimerCompletionEvent, 'kind' | 'sessionId'>,
): string {
  return `${event.sessionId}:${event.kind}`
}

function validateCompletionEvent(event: TimerCompletionEvent): string | null {
  if (!isCompletionKind(event.kind)) return 'Unknown completion kind'
  if (event.sessionId.trim() === '') return 'Completion sessionId is empty'
  if (!Number.isFinite(event.completedAt)) {
    return 'Completion completedAt must be a finite timestamp'
  }
  if (event.taskId !== null && typeof event.taskId !== 'string') {
    return 'Completion taskId must be a string or null'
  }
  return null
}

async function readDecodedState(db: IDBDatabase): Promise<DecodedState> {
  const transaction = db.transaction(APP_STATE_STORE, 'readonly')
  const done = transactionToPromise(transaction)
  try {
    const request = transaction
      .objectStore(APP_STATE_STORE)
      .get(APP_STATE_RECORD_KEY)
    const record = await requestToPromise<unknown>(request)
    await done
    return decodeStoredState(record)
  } catch (error) {
    done.catch(() => undefined)
    abortTransaction(transaction)
    throw error
  }
}

/**
 * The only full-state replacement. It inspects the stored record in the same
 * transaction: a newer version is never replaced, an existing record is only
 * replaced by an adapter that has loaded it, and an unreadable one is copied
 * to `meta` first.
 */
async function writeStateToDb(
  db: IDBDatabase,
  state: PersistedAppState,
  loaded: boolean,
): Promise<void> {
  const transaction = db.transaction(
    [APP_STATE_STORE, META_STORE],
    'readwrite',
  )
  const done = transactionToPromise(transaction)
  try {
    const stateStore = transaction.objectStore(APP_STATE_STORE)
    const existing = await requestToPromise<unknown>(
      stateStore.get(APP_STATE_RECORD_KEY),
    )
    const decoded = decodeStoredState(existing)
    if (decoded.kind === 'version') {
      throw new StorageFailure('version', 'Stored state is from a newer build')
    }
    if (decoded.kind !== 'missing') {
      if (!loaded) {
        throw new StorageFailure('conflict', 'Stored state has not been read')
      }
      if (decoded.kind !== 'ok') {
        const metaStore = transaction.objectStore(META_STORE)
        const backup = await requestToPromise(
          metaStore.get(UNREADABLE_STATE_RECORD_KEY) as IDBRequest<
            { records: unknown[] } | undefined
          >,
        )
        metaStore.put({
          key: UNREADABLE_STATE_RECORD_KEY,
          records: [...(backup?.records ?? []), existing],
        })
      }
    }
    const record: StoredAppStateRecord = {
      key: APP_STATE_RECORD_KEY,
      state: cloneState(state),
    }
    await requestToPromise(stateStore.put(record))
    await done
  } catch (error) {
    done.catch(() => undefined)
    abortTransaction(transaction)
    throw error
  }
}

async function clearDatabase(db: IDBDatabase): Promise<void> {
  // Keep `meta` so schema bookkeeping survives a user data reset, but drop the
  // copies of unreadable user data held there.
  const transaction = db.transaction(
    [APP_STATE_STORE, COMPLETIONS_STORE, META_STORE],
    'readwrite',
  )
  const done = transactionToPromise(transaction)
  try {
    await Promise.all([
      requestToPromise(transaction.objectStore(APP_STATE_STORE).clear()),
      requestToPromise(transaction.objectStore(COMPLETIONS_STORE).clear()),
      requestToPromise(
        transaction.objectStore(META_STORE).delete(UNREADABLE_STATE_RECORD_KEY),
      ),
    ])
    await done
  } catch (error) {
    done.catch(() => undefined)
    abortTransaction(transaction)
    throw error
  }
}

function resolveFactory(
  explicit: IDBFactory | null | undefined,
): IDBFactory | null {
  if (explicit !== undefined) return explicit
  if (typeof globalThis.indexedDB === 'undefined') return null
  return globalThis.indexedDB
}

export class IndexedDbAdapter implements IndexedDbPersistenceAdapter {
  private readonly factory: IDBFactory | null
  private readonly databaseName: string
  private readonly openTimeoutMs: number
  private db: IDBDatabase | null = null
  private dbPromise: Promise<IDBDatabase> | null = null
  private memoryState: PersistedAppState = createDefaultState()
  private memoryDirty = false
  private pendingClear = false
  /** True once a stored record may be replaced: we have read or written it. */
  private loaded = false

  constructor(options: IndexedDbAdapterOptions = {}) {
    this.factory = resolveFactory(options.factory)
    this.databaseName = options.databaseName ?? INDEXED_DB_NAME
    this.openTimeoutMs = options.openTimeoutMs ?? DEFAULT_OPEN_TIMEOUT_MS
  }

  private getDb(): Promise<IDBDatabase> {
    if (this.factory === null) {
      return Promise.reject(
        new StorageFailure('unavailable', 'IndexedDB is not available'),
      )
    }
    if (this.dbPromise === null) {
      const factory = this.factory
      this.dbPromise = openDatabase(
        factory,
        this.databaseName,
        INDEXED_DB_VERSION,
        this.openTimeoutMs,
        (db) => {
          db.close()
          if (this.db === db) this.db = null
          this.dbPromise = null
        },
      )
        .then((db) => {
          this.db = db
          return db
        })
        .catch((error: unknown) => {
          this.dbPromise = null
          throw toStorageFailure(error)
        })
    }
    return this.dbPromise
  }

  /** Open the database, then flush work queued while it was unavailable. */
  private async ensureDb(): Promise<IDBDatabase> {
    const db = await this.getDb()
    if (this.pendingClear) {
      await clearDatabase(db)
      this.pendingClear = false
    }
    if (this.memoryDirty) {
      try {
        await writeStateToDb(db, this.memoryState, this.loaded)
        this.loaded = true
      } catch (error) {
        const { code } = toStorageFailure(error)
        // Refused snapshots are dropped so the stored record can be loaded.
        if (code !== 'conflict' && code !== 'version') throw error
      }
      this.memoryDirty = false
    }
    return db
  }

  async read(): Promise<IndexedDbReadResult> {
    try {
      const db = await this.ensureDb()
      const decoded = await readDecodedState(db)

      if (decoded.kind === 'ok') {
        this.memoryState = cloneState(decoded.state)
        this.memoryDirty = false
        this.loaded = true
        return { ok: true, data: decoded.state, persistent: true }
      }

      const recovered = createDefaultState()
      this.memoryState = cloneState(recovered)
      this.memoryDirty = false

      if (decoded.kind === 'version') {
        return { ok: false, error: 'version', recovered, persistent: false }
      }
      this.loaded = true

      if (decoded.kind !== 'missing') {
        // Repair corrupt payloads in place so the next read is clean.
        await this.write(recovered)
      }

      return {
        ok: false,
        error: decoded.kind,
        recovered,
        persistent: true,
      }
    } catch (error) {
      const failure = toStorageFailure(error)
      return {
        ok: false,
        error: toReadError(failure.code),
        recovered: cloneState(this.memoryState),
        persistent: false,
      }
    }
  }

  async write(state: PersistedAppState): Promise<IndexedDbWriteResult> {
    const normalized = normalizeState(state)
    if (normalized === null) {
      return {
        ok: false,
        error: 'invalid',
        recoveredInMemory: false,
      }
    }

    try {
      const db = await this.ensureDb()
      await writeStateToDb(db, normalized, this.loaded)
      this.loaded = true
      this.memoryState = cloneState(normalized)
      this.memoryDirty = false
      this.pendingClear = false
      return { ok: true, persistent: true }
    } catch (error) {
      const failure = toStorageFailure(error)
      if (failure.code === 'conflict' || failure.code === 'version') {
        return { ok: false, error: failure.code, recoveredInMemory: false }
      }
      // Keep the session usable even when the disk is unavailable; the next
      // successful open flushes this snapshot before serving reads.
      this.memoryState = cloneState(normalized)
      this.memoryDirty = true
      return {
        ok: false,
        error: failure.code,
        recoveredInMemory: true,
      }
    }
  }

  async clear(): Promise<IndexedDbWriteResult> {
    try {
      const db = await this.getDb()
      await clearDatabase(db)
      this.memoryState = createDefaultState()
      this.memoryDirty = false
      this.pendingClear = false
      return { ok: true, persistent: true }
    } catch (error) {
      const failure = toStorageFailure(error)
      this.memoryState = createDefaultState()
      this.memoryDirty = false
      // Remember the clear so the next successful open deletes stale records
      // instead of resurrecting them.
      this.pendingClear = true
      return {
        ok: false,
        error: failure.code,
        recoveredInMemory: true,
      }
    }
  }

  async commitCompletion(
    input: CompletionCommitInput,
  ): Promise<CompletionCommitResult> {
    const invalidReason = validateCompletionEvent(input.event)
    if (invalidReason !== null) {
      return {
        status: 'error',
        error: 'invalid',
        state: cloneState(this.memoryState),
        message: invalidReason,
      }
    }

    const event = input.event
    const completion: CompletionRecord = {
      id: completionRecordId(event),
      kind: event.kind,
      sessionId: event.sessionId,
      taskId: event.taskId,
      completedAt: event.completedAt,
    }

    try {
      const db = await this.ensureDb()
      const transaction = db.transaction(
        [APP_STATE_STORE, COMPLETIONS_STORE],
        'readwrite',
      )
      const done = transactionToPromise(transaction)
      let outcome: CompletionCommitResult | null = null

      try {
        const stateStore = transaction.objectStore(APP_STATE_STORE)
        const completionStore = transaction.objectStore(COMPLETIONS_STORE)
        const stateRequest = stateStore.get(APP_STATE_RECORD_KEY)
        const decoded = decodeStoredState(
          await requestToPromise<unknown>(stateRequest),
        )

        if (decoded.kind === 'missing') {
          outcome = { status: 'missing', state: createDefaultState() }
        } else if (decoded.kind !== 'ok') {
          outcome = {
            status: 'error',
            error: decoded.kind === 'version' ? 'version' : 'validation',
            state: createDefaultState(),
            message: 'Stored app state could not be validated',
          }
        } else {
          const existing = await requestToPromise<unknown>(
            completionStore.get(completion.id),
          )
          if (isCompletionRecord(existing)) {
            outcome = {
              status: 'duplicate',
              state: cloneState(decoded.state),
              completion: existing,
            }
          } else {
            let nextState: PersistedAppState | null = null
            try {
              const applied = input.apply(cloneState(decoded.state), event)
              nextState = normalizeState(applied)
            } catch (error) {
              const failure = toStorageFailure(error)
              outcome = {
                status: 'error',
                error: 'mutation',
                state: cloneState(decoded.state),
                message: failure.message,
              }
            }

            if (nextState === null) {
              outcome = {
                status: 'error',
                error: 'mutation',
                state: cloneState(decoded.state),
                message: 'Completion mutation returned an invalid state',
              }
            } else {
              const record: StoredAppStateRecord = {
                key: APP_STATE_RECORD_KEY,
                state: nextState,
              }
              stateStore.put(record)
              completionStore.put(completion)
              outcome = {
                status: 'committed',
                state: nextState,
                completion,
              }
            }
          }
        }

        if (outcome.status === 'error') {
          // Mutation/validation failures must not half-apply.
          abortTransaction(transaction)
        }

        await done
      } catch (error) {
        done.catch(() => undefined)
        abortTransaction(transaction)
        if (outcome !== null && outcome.status === 'error') {
          return outcome
        }
        return {
          status: 'error',
          error: toStorageFailure(error).code,
          state: cloneState(this.memoryState),
        }
      }

      if (outcome.status === 'committed') {
        this.memoryState = cloneState(outcome.state)
        this.memoryDirty = false
      }
      return outcome
    } catch (error) {
      return {
        status: 'error',
        error: toStorageFailure(error).code,
        state: cloneState(this.memoryState),
      }
    }
  }

  async listCompletions(): Promise<CompletionListResult> {
    try {
      const db = await this.ensureDb()
      const transaction = db.transaction(COMPLETIONS_STORE, 'readonly')
      const done = transactionToPromise(transaction)
      try {
        const records = await requestToPromise<unknown[]>(
          transaction.objectStore(COMPLETIONS_STORE).getAll(),
        )
        await done
        const completions = records
          .filter(isCompletionRecord)
          .sort((a, b) => a.completedAt - b.completedAt)
        return { ok: true, completions }
      } catch (error) {
        done.catch(() => undefined)
        abortTransaction(transaction)
        throw error
      }
    } catch (error) {
      return {
        ok: false,
        error: toStorageFailure(error).code,
        completions: [],
      }
    }
  }

  recover(): void {
    if (this.db !== null) {
      this.db.close()
      this.db = null
    }
    this.dbPromise = null
  }

  close(): void {
    if (this.db !== null) {
      this.db.close()
      this.db = null
    }
    this.dbPromise = null
  }

  status(): { connected: boolean; pendingInMemory: boolean } {
    return {
      connected: this.db !== null,
      pendingInMemory: this.memoryDirty || this.pendingClear,
    }
  }
}

export function createIndexedDbAdapter(
  options: IndexedDbAdapterOptions = {},
): IndexedDbAdapter {
  return new IndexedDbAdapter(options)
}

export { STORAGE_SCHEMA_VERSION }
