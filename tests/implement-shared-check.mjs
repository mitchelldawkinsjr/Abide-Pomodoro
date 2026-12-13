import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  COMPLETIONS_BY_COMPLETED_AT_INDEX,
  COMPLETIONS_STORE,
  INDEXED_DB_NAME,
  INDEXED_DB_VERSION,
  META_STORE,
  completionRecordId,
  createIndexedDbAdapter,
} from '../src/implement-shared/indexeddb.ts'
import { FakeIndexedDB } from './fixtures/implement-shared/fake-indexeddb.mjs'
import { seedVersion1Database } from './fixtures/implement-shared/seed-v1-database.mjs'
import {
  applyFocusCompletion,
  createCompletionEvent,
  createFocusState,
  createIdleState,
} from './fixtures/implement-shared/state-fixtures.mjs'

function createAdapter(factory, options = {}) {
  return createIndexedDbAdapter({
    factory,
    openTimeoutMs: 50,
    ...options,
  })
}

function storedStore(factory, storeName) {
  const database = factory.databases.get(INDEXED_DB_NAME)
  assert.ok(database, 'database should exist')
  const store = database.stores.get(storeName)
  assert.ok(store, `store ${storeName} should exist`)
  return store
}

test('read returns defaults when the database is empty', async (t) => {
  const factory = new FakeIndexedDB()
  const adapter = createAdapter(factory)
  t.after(() => adapter.close())

  const result = await adapter.read()

  assert.equal(result.ok, false)
  assert.equal(result.error, 'missing')
  assert.equal(result.recovered.timer.phase, 'idle')
  assert.equal(result.recovered.version, 1)
  assert.equal(adapter.status().pendingInMemory, false)
})

test('write and read round-trip the versioned app state', async (t) => {
  const factory = new FakeIndexedDB()
  const adapter = createAdapter(factory)
  t.after(() => adapter.close())

  const state = createFocusState()
  const write = await adapter.write(state)
  assert.deepEqual(write, { ok: true, persistent: true })

  const read = await adapter.read()
  assert.equal(read.ok, true)
  assert.deepEqual(read.data, state)
  assert.equal(read.persistent, true)
})

test('write refuses a payload that fails envelope validation', async (t) => {
  const factory = new FakeIndexedDB()
  const adapter = createAdapter(factory)
  t.after(() => adapter.close())

  const invalid = createIdleState()
  invalid.settings = null
  const result = await adapter.write(invalid)

  assert.equal(result.ok, false)
  assert.equal(result.error, 'invalid')
  assert.equal(result.recoveredInMemory, false)
})

test('corrupt persisted state is reported and repaired to defaults', async (t) => {
  const factory = new FakeIndexedDB()
  const adapter = createAdapter(factory)
  t.after(() => adapter.close())

  await adapter.write(createFocusState())
  storedStore(factory, 'appState').records.set('current', {
    key: 'current',
    state: { version: 1 },
  })

  const result = await adapter.read()
  assert.equal(result.ok, false)
  assert.equal(result.error, 'validation')
  assert.equal(result.recovered.timer.phase, 'idle')

  const repaired = await adapter.read()
  assert.equal(repaired.ok, true)
  assert.equal(repaired.data.version, 1)
  assert.equal(repaired.data.timer.phase, 'idle')
})

test('commitCompletion updates state and log together', async (t) => {
  const factory = new FakeIndexedDB()
  const adapter = createAdapter(factory)
  t.after(() => adapter.close())

  await adapter.write(createFocusState())
  const event = createCompletionEvent()

  const result = await adapter.commitCompletion({
    event,
    apply: applyFocusCompletion,
  })

  assert.equal(result.status, 'committed')
  assert.equal(result.completion.id, 'session-fixture:focus')
  assert.equal(result.state.timer.creditedCompletions[0], 'focus')
  assert.equal(result.state.tasks.tasks[0].completedFocusSessions, 1)
  assert.equal(result.state.artwork.pendingSegments, 1)

  const persisted = await adapter.read()
  assert.equal(persisted.ok, true)
  assert.equal(persisted.data.tasks.tasks[0].completedFocusSessions, 1)

  const log = await adapter.listCompletions()
  assert.equal(log.ok, true)
  assert.equal(log.completions.length, 1)
  assert.deepEqual(log.completions[0], {
    id: 'session-fixture:focus',
    kind: 'focus',
    sessionId: 'session-fixture',
    taskId: 'task-fixture',
    completedAt: 1_700_000_100_000,
  })
})

test('replayed completion never runs the mutation twice', async (t) => {
  const factory = new FakeIndexedDB()
  const adapter = createAdapter(factory)
  t.after(() => adapter.close())

  await adapter.write(createFocusState())
  const event = createCompletionEvent()
  let mutationCalls = 0
  const apply = (state, completion) => {
    mutationCalls += 1
    return applyFocusCompletion(state, completion)
  }

  const first = await adapter.commitCompletion({ event, apply })
  const second = await adapter.commitCompletion({ event, apply })

  assert.equal(first.status, 'committed')
  assert.equal(second.status, 'duplicate')
  assert.equal(mutationCalls, 1)

  const persisted = await adapter.read()
  assert.equal(persisted.ok, true)
  assert.equal(persisted.data.tasks.tasks[0].completedFocusSessions, 1)
  assert.equal(persisted.data.timer.creditedCompletions.length, 1)

  const log = await adapter.listCompletions()
  assert.equal(log.completions.length, 1)
})

test('a stale completion record blocks mutation without re-crediting', async (t) => {
  const factory = new FakeIndexedDB()
  const adapter = createAdapter(factory)
  t.after(() => adapter.close())

  await adapter.write(createFocusState())
  const event = createCompletionEvent()
  const stale = {
    id: completionRecordId(event),
    kind: event.kind,
    sessionId: event.sessionId,
    taskId: event.taskId,
    completedAt: event.completedAt,
  }
  storedStore(factory, COMPLETIONS_STORE).records.set(stale.id, stale)

  let mutationCalls = 0
  const result = await adapter.commitCompletion({
    event,
    apply: (state, completion) => {
      mutationCalls += 1
      return applyFocusCompletion(state, completion)
    },
  })

  assert.equal(result.status, 'duplicate')
  assert.equal(mutationCalls, 0)

  const persisted = await adapter.read()
  assert.equal(persisted.ok, true)
  assert.equal(persisted.data.tasks.tasks[0].completedFocusSessions, 0)
})

test('a throwing mutation aborts and leaves state unchanged', async (t) => {
  const factory = new FakeIndexedDB()
  const adapter = createAdapter(factory)
  t.after(() => adapter.close())

  await adapter.write(createFocusState())
  const event = createCompletionEvent()
  let mutationCalls = 0

  const result = await adapter.commitCompletion({
    event,
    apply: () => {
      mutationCalls += 1
      throw new Error('mutation exploded')
    },
  })

  assert.equal(result.status, 'error')
  assert.equal(result.error, 'mutation')
  assert.equal(mutationCalls, 1)

  const persisted = await adapter.read()
  assert.equal(persisted.ok, true)
  assert.equal(persisted.data.tasks.tasks[0].completedFocusSessions, 0)
  assert.deepEqual(persisted.data.timer.creditedCompletions, [])

  const log = await adapter.listCompletions()
  assert.equal(log.completions.length, 0)
})

test('a storage failure mid-transaction rolls back the state write', async (t) => {
  const factory = new FakeIndexedDB()
  const adapter = createAdapter(factory)
  t.after(() => adapter.close())

  await adapter.write(createFocusState())
  const event = createCompletionEvent()
  factory.failNextPut(COMPLETIONS_STORE, 1)

  const result = await adapter.commitCompletion({
    event,
    apply: applyFocusCompletion,
  })

  assert.equal(result.status, 'error')
  assert.equal(result.error, 'quota')

  const persisted = await adapter.read()
  assert.equal(persisted.ok, true)
  assert.equal(persisted.data.tasks.tasks[0].completedFocusSessions, 0)
  assert.deepEqual(persisted.data.timer.creditedCompletions, [])

  const log = await adapter.listCompletions()
  assert.equal(log.completions.length, 0)
})

test('invalid completion events are refused before mutation runs', async (t) => {
  const factory = new FakeIndexedDB()
  const adapter = createAdapter(factory)
  t.after(() => adapter.close())

  await adapter.write(createFocusState())
  let mutationCalls = 0

  const result = await adapter.commitCompletion({
    event: { ...createCompletionEvent(), sessionId: '  ' },
    apply: (state, event) => {
      mutationCalls += 1
      return applyFocusCompletion(state, event)
    },
  })

  assert.equal(result.status, 'error')
  assert.equal(result.error, 'invalid')
  assert.equal(mutationCalls, 0)

  const log = await adapter.listCompletions()
  assert.equal(log.completions.length, 0)
})

test('a version-1 database migrates to the current schema in place', async (t) => {
  const factory = new FakeIndexedDB()
  const legacyState = createFocusState({ sessionId: 'legacy-session' })
  const legacyCompletion = {
    id: 'legacy-session:focus',
    kind: 'focus',
    sessionId: 'legacy-session',
    taskId: 'task-fixture',
    completedAt: 1_600_000_000_000,
  }
  await seedVersion1Database(factory, {
    state: legacyState,
    completions: [legacyCompletion],
  })

  const adapter = createAdapter(factory)
  t.after(() => adapter.close())

  const read = await adapter.read()
  assert.equal(read.ok, true)
  assert.deepEqual(read.data, legacyState)

  const database = factory.databases.get(INDEXED_DB_NAME)
  assert.ok(database, 'migrated database should exist')
  assert.equal(database.version, INDEXED_DB_VERSION)
  assert.equal(database.version, 2)

  const completions = storedStore(factory, COMPLETIONS_STORE)
  assert.equal(
    completions.indexes.has(COMPLETIONS_BY_COMPLETED_AT_INDEX),
    true,
  )

  const meta = storedStore(factory, META_STORE).records.get('schema')
  assert.equal(meta.version, INDEXED_DB_VERSION)

  const log = await adapter.listCompletions()
  assert.equal(log.ok, true)
  assert.equal(log.completions.length, 1)
  assert.equal(log.completions[0].id, legacyCompletion.id)
})

test('unavailable storage falls back to memory and flushes on recovery', async (t) => {
  const factory = new FakeIndexedDB()
  factory.failNextOpen(2)
  const adapter = createAdapter(factory)
  t.after(() => adapter.close())

  const firstRead = await adapter.read()
  assert.equal(firstRead.ok, false)
  assert.equal(firstRead.error, 'unavailable')
  assert.equal(firstRead.persistent, false)

  const state = createFocusState({ sessionId: 'offline-session' })
  const write = await adapter.write(state)
  assert.equal(write.ok, false)
  assert.equal(write.error, 'unavailable')
  assert.equal(write.recoveredInMemory, true)
  assert.equal(adapter.status().pendingInMemory, true)

  const recovered = await adapter.read()
  assert.equal(recovered.ok, true)
  assert.deepEqual(recovered.data, state)
  assert.equal(adapter.status().pendingInMemory, false)
  assert.equal(adapter.status().connected, true)
})

test('blocked opens time out and recover on the next operation', async (t) => {
  const factory = new FakeIndexedDB()
  factory.blockNextOpen()
  const adapter = createAdapter(factory, { openTimeoutMs: 10 })
  t.after(() => adapter.close())

  const blocked = await adapter.read()
  assert.equal(blocked.ok, false)
  assert.equal(blocked.error, 'blocked')
  assert.equal(blocked.persistent, false)

  adapter.recover()
  const retry = await adapter.read()
  assert.equal(retry.ok, false)
  assert.equal(retry.error, 'missing')
})

test('clear removes state and completion history', async (t) => {
  const factory = new FakeIndexedDB()
  const adapter = createAdapter(factory)
  t.after(() => adapter.close())

  await adapter.write(createFocusState())
  await adapter.commitCompletion({
    event: createCompletionEvent(),
    apply: applyFocusCompletion,
  })

  const cleared = await adapter.clear()
  assert.deepEqual(cleared, { ok: true, persistent: true })

  const read = await adapter.read()
  assert.equal(read.ok, false)
  assert.equal(read.error, 'missing')

  const log = await adapter.listCompletions()
  assert.equal(log.ok, true)
  assert.equal(log.completions.length, 0)
})

test('a failed clear is retried before the next read', async (t) => {
  const factory = new FakeIndexedDB()
  const adapter = createAdapter(factory)
  t.after(() => adapter.close())

  await adapter.write(createFocusState())
  await adapter.commitCompletion({
    event: createCompletionEvent(),
    apply: applyFocusCompletion,
  })
  factory.failNextClear('appState', 1)

  const failed = await adapter.clear()
  assert.equal(failed.ok, false)
  assert.equal(failed.error, 'quota')
  assert.equal(failed.recoveredInMemory, true)
  assert.equal(adapter.status().pendingInMemory, true)

  const read = await adapter.read()
  assert.equal(read.ok, false)
  assert.equal(read.error, 'missing')
  assert.equal(adapter.status().pendingInMemory, false)

  const log = await adapter.listCompletions()
  assert.equal(log.completions.length, 0)
})

for (const failures of [1, 2]) {
  test(`F-001: seeded data survives read failure (${failures}), write(recovered) and flush`, async (t) => {
    const factory = new FakeIndexedDB()
    const seeder = createAdapter(factory)
    const seeded = createFocusState()
    await seeder.write(seeded)
    seeder.close()

    const adapter = createAdapter(factory)
    t.after(() => adapter.close())
    factory.failNextOpen(failures)

    const loaded = await adapter.read()
    assert.equal(loaded.ok, false)
    const write = await adapter.write(loaded.recovered)
    assert.equal(write.ok, false)
    assert.equal(write.error, failures === 1 ? 'conflict' : 'unavailable')

    const reloaded = await adapter.read()
    assert.equal(reloaded.ok, true)
    assert.deepEqual(reloaded.data, seeded)
    assert.equal(adapter.status().pendingInMemory, false)

    // A successful load lifts the refusal.
    assert.equal((await adapter.write(reloaded.data)).ok, true)
  })
}

for (const [label, encode] of [
  ['object', (state) => state],
  ['JSON string', (state) => JSON.stringify(state)],
]) {
  test(`F-002: newer-version ${label} record is byte-identical after read, write and commit`, async (t) => {
    const factory = new FakeIndexedDB()
    const adapter = createAdapter(factory)
    t.after(() => adapter.close())
    await adapter.write(createFocusState())

    const newer = {
      key: 'current',
      state: encode({ ...createFocusState(), version: 2 }),
    }
    const records = storedStore(factory, 'appState').records
    records.set('current', structuredClone(newer))

    const read = await adapter.read()
    assert.equal(read.error, 'version')
    assert.equal(read.persistent, false)

    assert.deepEqual(await adapter.write(read.recovered), {
      ok: false,
      error: 'version',
      recoveredInMemory: false,
    })

    let mutationCalls = 0
    const commit = await adapter.commitCompletion({
      event: createCompletionEvent(),
      apply: (state) => {
        mutationCalls += 1
        return state
      },
    })
    assert.equal(commit.error, 'version')
    assert.equal(mutationCalls, 0)
    assert.equal(
      JSON.stringify(storedStore(factory, 'appState').records.get('current')),
      JSON.stringify(newer),
    )
  })
}

test('F-002: corrupt records stay retrievable after repair, until clear()', async (t) => {
  const factory = new FakeIndexedDB()
  const adapter = createAdapter(factory)
  t.after(() => adapter.close())
  await adapter.write(createFocusState())
  const backup = () =>
    storedStore(factory, META_STORE).records.get('unreadable-app-state')

  const corrupt = [
    { key: 'current', state: { version: 1, tasks: 'first' } },
    { key: 'current', state: '{not json' },
  ]
  for (const record of corrupt) {
    storedStore(factory, 'appState').records.set('current', record)
    await adapter.read()
    assert.equal((await adapter.read()).ok, true)
  }
  assert.deepEqual(backup().records, corrupt)

  await adapter.clear()
  assert.equal(backup(), undefined)
})

test('explicit recover reopens after a failed connection', async (t) => {
  const factory = new FakeIndexedDB()
  factory.failNextOpen(1)
  const adapter = createAdapter(factory)
  t.after(() => adapter.close())

  const failed = await adapter.read()
  assert.equal(failed.ok, false)
  assert.equal(failed.error, 'unavailable')

  adapter.recover()
  const retry = await adapter.write(createIdleState())
  assert.equal(retry.ok, true)

  const read = await adapter.read()
  assert.equal(read.ok, true)
})
