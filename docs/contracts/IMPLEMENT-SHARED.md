# IndexedDB persistence adapter (workstream E)

Status: implemented in `src/implement-shared/`. This stream owns the physical
IndexedDB layer only. Domain state shapes remain owned by
`src/lib/contracts.ts`, and timer/task/artwork transition rules remain owned by
M1/M2. The adapter is intentionally synchronous-state-in, atomic-commit-out so
the caller supplies the pure completion reducer.

## Public entry points

```ts
import {
  createIndexedDbAdapter,
  type CompletionCommitInput,
  type IndexedDbReadResult,
  type PersistedAppState,
} from '@/implement-shared'

const adapter = createIndexedDbAdapter()

const loaded: IndexedDbReadResult = await adapter.read()
// `recovered` keeps the UI usable; it is not the user's saved data.
const state: PersistedAppState = loaded.ok ? loaded.data : loaded.recovered

const saved = await adapter.write(state)
if (!saved.ok && saved.error === 'conflict') {
  // A stored record exists that was never read: reload, do not retry the write.
  await adapter.read()
}

const result = await adapter.commitCompletion({
  event: { kind: 'focus', sessionId, taskId, completedAt },
  apply: (current, completion) =>
    // Compose M1/M2 reducers here; must return a new PersistedAppState.
    reduceCompletion(current, completion),
})
```

`src/implement-shared/index.ts` is the stable barrel. `src/implement-shared/indexeddb.ts`
also exports the same symbols for direct imports.

## Database schema

| Constant | Value | Purpose |
|---|---|---|
| `INDEXED_DB_NAME` | `abide-pomodoro` | Database name |
| `INDEXED_DB_VERSION` | `2` | Current physical schema |
| `APP_STATE_STORE` | `appState` | Singleton envelope keyed by `current` |
| `COMPLETIONS_STORE` | `completions` | Append-only completion log keyed by `id` |
| `META_STORE` | `meta` | Schema/migration bookkeeping |
| `COMPLETIONS_BY_COMPLETED_AT_INDEX` | `by-completed-at` | Chronological completion queries |

The app-state record is `{ key: 'current', state: PersistedAppState }`. Storing
the envelope inside a wrapper lets the physical schema evolve without changing
the contract version. `state.version` must be `STORAGE_SCHEMA_VERSION` (1).

## Migrations

`src/implement-shared/migrations.ts` owns a forward-only ordered catalog:

| Version | Change |
|---|---|
| 1 | Create `appState` and `completions` stores |
| 2 | Create `meta`; add `by-completed-at` index; record schema version |

Rules:

- Append a migration and bump `INDEXED_DB_VERSION`; never rewrite a shipped one.
- Migrations run inside the native `versionchange` transaction. A thrown error
  aborts the upgrade, so the previous database is left intact.
- Migrations are synchronous and must not `await`. Use IDB requests if data
  backfills are needed.
- `runMigrations` verifies the catalog is contiguous and ends at
  `INDEXED_DB_VERSION`.

## Atomic completion transaction

`commitCompletion({ event, apply })` performs one `readwrite` transaction over
`appState` and `completions`:

1. Read `appState/current` inside the transaction.
2. Derive the idempotency key `${sessionId}:${kind}` (exported as
   `completionRecordId`).
3. If a completion record already exists, return `status: 'duplicate'` without
   calling `apply`. This blocks replayed and stale/substituted evidence.
4. Otherwise call `apply(currentState, event)` exactly once. If it throws or
   returns an invalid envelope, abort the transaction and return `status:
   'error'`; no state or log write survives.
5. Write the next app state and the completion record together. A failure on
   either write aborts both.

Result variants:

| Status | Meaning |
|---|---|
| `committed` | State and log written; `state` is the new snapshot |
| `duplicate` | Log already contains `${sessionId}:${kind}`; `state` unchanged |
| `missing` | No app-state record exists yet; caller must `write()` first |
| `error` | `invalid`, `mutation`, `validation`, `quota`, `unavailable`, etc. |

The `apply` callback is the seam for domain ownership. The adapter does not
invent task, artwork, or timer rules; tests and the wiring stream compose the
existing M1/M2 reducers in that callback.

## Failure handling and recovery

All operations return typed results; expected storage failures do not throw.

| Failure | Behavior |
|---|---|
| Missing app state | `read()` returns `error: 'missing'` plus default `recovered` |
| Corrupt JSON/validation | `read()` returns `'parse'`/`'validation'`, copies the record to `meta`, repairs defaults in place, and returns `recovered` |
| Stored `state.version` newer than this build | `read()`, `write()` and `commitCompletion` return `'version'`; the record is left untouched |
| `write()` before any successful load, over an existing record | `error: 'conflict'`, `recoveredInMemory: false`; call `read()` and use its result |
| IndexedDB unavailable | `read()` returns `'unavailable'` and the last in-memory snapshot |
| `write()` unavailable | State is retained in memory; result is `recoveredInMemory: true` |
| Open blocked / timeout | `error: 'blocked'`; `recover()` or the next operation retries |
| Quota exceeded | Transaction aborts; `error: 'quota'` |
| Newer database version | `error: 'version'`; never silently downgrades |

After a failed write or clear, `status().pendingInMemory` is `true`. The next
successful open flushes the pending snapshot (or pending clear) before serving
the operation, so the session survives a temporary storage outage. `recover()`
drops the cached connection; `close()` releases it, and a `versionchange` from
another tab closes it automatically.

A snapshot queued before the adapter ever loaded is flushed only into an empty
store. If a record already exists (or is from a newer build), the queued
snapshot is dropped and the stored record is kept.

Copies of unreadable records accumulate in `meta` under
`unreadable-app-state` (`{ records: [...] }`) until `clear()`. `clear()` is an
explicit user reset and deletes stored data of any version.

## Integration notes

- Replace `createLocalStorageAdapter()` only after awaiting `read()`; the
  IndexedDB API is asynchronous, unlike the legacy adapter.
- Call `commitCompletion` from the timer tick that observes a completion. Pass
  the same M1/M2 composition currently used by `usePomodoroTimer` so task and
  artwork credit stay consistent.
- Open one adapter per browser context and reuse it. Multiple instances are
  safe at the database level because each commit is transactional.
- Existing `localStorage` state is not imported automatically (that adapter is
  owned by another stream). A one-time read/write handoff can be performed by
  the wiring stream without changing this module.

## Verification

Dependency-free checks use a fake IndexedDB fixture that supports upgrades,
indexes, and transaction rollback:

```bash
node tests/implement-shared-check.mjs
```

Coverage includes empty read, round-trip, invalid payload refusal, repair,
atomic commit, duplicate replay, stale evidence, throwing mutation, mid-commit
storage failure rollback, invalid events, v1→v2 migration, unavailable/blocked
recovery with memory flush, clear, retried clear, and explicit reconnect.

Repository regression commands:

```bash
npm run lint
npm test
npm run build
```
