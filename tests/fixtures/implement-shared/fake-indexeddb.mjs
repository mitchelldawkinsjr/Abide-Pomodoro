/**
 * Dependency-free, in-memory IndexedDB subset for the shared persistence
 * checks. It implements only the API used by `src/implement-shared/indexeddb.ts`:
 * open/upgrades, object stores, indexes, get/getAll/put/delete/clear, and
 * transaction commit/abort with rollback.
 *
 * It is a test double, not a browser replacement.
 */

class FakeDOMException extends Error {
  constructor(name, message) {
    super(message ?? name)
    this.name = name
  }
}

function dom(name, message) {
  return new FakeDOMException(name, message)
}

function cloneValue(value) {
  return value === undefined ? undefined : structuredClone(value)
}

function cloneStore(store) {
  return {
    keyPath: store.keyPath,
    records: new Map(
      [...store.records].map(([key, value]) => [key, cloneValue(value)]),
    ),
    indexes: new Map(
      [...store.indexes].map(([name, index]) => [name, { ...index }]),
    ),
  }
}

function cloneDatabaseData(data) {
  return {
    version: data.version,
    stores: new Map(
      [...data.stores].map(([name, store]) => [name, cloneStore(store)]),
    ),
  }
}

function emptyDatabaseData(version) {
  return { version, stores: new Map() }
}

function makeNameList(names) {
  const set = new Set(names)
  return {
    get length() {
      return set.size
    },
    contains(name) {
      return set.has(name)
    },
    item(index) {
      return names[index] ?? null
    },
    [Symbol.iterator]() {
      return names[Symbol.iterator]()
    },
  }
}

function keyForValue(store, value) {
  if (typeof store.keyPath !== 'string') {
    throw dom('InvalidAccessError', 'Fake IDB supports string keyPath only')
  }
  const key = value?.[store.keyPath]
  if (key === undefined) {
    throw dom('DataError', `Missing keyPath "${store.keyPath}"`)
  }
  return key
}

class FakeRequest {
  constructor() {
    this.result = undefined
    this.error = null
    this.readyState = 'pending'
    this.onsuccess = null
    this.onerror = null
    this.onupgradeneeded = null
    this.onblocked = null
    this.transaction = null
  }

  _succeed(result) {
    this.result = result
    this.readyState = 'done'
    this.onsuccess?.({ target: this })
  }

  _fail(error) {
    this.error = error
    this.readyState = 'done'
    this.onerror?.({ target: this })
  }
}

class FakeIndex {
  constructor(transaction, storeName, indexName) {
    this._transaction = transaction
    this._storeName = storeName
    this._indexName = indexName
  }

  getAll(query) {
    return this._transaction._request(() => {
      const store = this._transaction._records(this._storeName)
      const index = store.indexes.get(this._indexName)
      if (index === undefined) throw dom('NotFoundError', 'Missing index')
      const values = [...store.records.values()].filter((value) => {
        if (query === undefined) return true
        return value?.[index.keyPath] === query
      })
      return values.map(cloneValue)
    })
  }
}

class FakeObjectStore {
  constructor(transaction, name) {
    this._transaction = transaction
    this.name = name
    this.keyPath = transaction.db._data.stores.get(name).keyPath
  }

  get indexNames() {
    return makeNameList([
      ...this._transaction.db._data.stores.get(this.name).indexes.keys(),
    ])
  }

  createIndex(name, keyPath, options = {}) {
    const store = this._transaction._records(this.name)
    if (store.indexes.has(name)) {
      throw dom('ConstraintError', `Index "${name}" already exists`)
    }
    store.indexes.set(name, {
      name,
      keyPath,
      unique: options.unique === true,
    })
    return new FakeIndex(this._transaction, this.name, name)
  }

  index(name) {
    const store = this._transaction._records(this.name)
    if (!store.indexes.has(name)) {
      throw dom('NotFoundError', `Index "${name}" does not exist`)
    }
    return new FakeIndex(this._transaction, this.name, name)
  }

  get(key) {
    return this._transaction._request(() => {
      const store = this._transaction._records(this.name)
      const value = store.records.get(key)
      return value === undefined ? undefined : cloneValue(value)
    })
  }

  getAll() {
    return this._transaction._request(() => {
      const store = this._transaction._records(this.name)
      return [...store.records.values()].map(cloneValue)
    })
  }

  put(value) {
    return this._transaction._request(() => {
      if (this._transaction.db._factory._shouldFailPut(this.name)) {
        throw dom('QuotaExceededError', 'Simulated quota failure')
      }
      const store = this._transaction._records(this.name)
      const key = keyForValue(store, value)
      store.records.set(key, cloneValue(value))
      return key
    })
  }

  delete(key) {
    return this._transaction._request(() => {
      const store = this._transaction._records(this.name)
      store.records.delete(key)
      return undefined
    })
  }

  clear() {
    return this._transaction._request(() => {
      if (this._transaction.db._factory._shouldFailClear(this.name)) {
        throw dom('QuotaExceededError', 'Simulated clear failure')
      }
      const store = this._transaction._records(this.name)
      store.records.clear()
      return undefined
    })
  }
}

class FakeTransaction {
  constructor(db, storeNames, mode) {
    this.db = db
    this.mode = mode
    this.error = null
    this.oncomplete = null
    this.onerror = null
    this.onabort = null
    this._storeNames = [...storeNames]
    this._overlays = new Map()
    this._pending = new Set()
    this._finished = false
    this._aborted = false
    this._finishScheduled = false
    this._afterFinish = null
    this._afterAbort = null
    this.objectStoreNames = makeNameList(this._storeNames)
  }

  objectStore(name) {
    if (!this.db._data.stores.has(name)) {
      throw dom('NotFoundError', `Object store "${name}" does not exist`)
    }
    if (!this._storeNames.includes(name) && this.mode !== 'versionchange') {
      throw dom('NotFoundError', `Object store "${name}" is not in scope`)
    }
    return new FakeObjectStore(this, name)
  }

  _records(name) {
    const existing = this._overlays.get(name)
    if (existing !== undefined) return existing
    const store = this.db._data.stores.get(name)
    if (store === undefined) {
      throw dom('NotFoundError', `Object store "${name}" does not exist`)
    }
    const overlay = cloneStore(store)
    this._overlays.set(name, overlay)
    return overlay
  }

  _request(operation) {
    const request = new FakeRequest()
    if (this._finished) {
      queueMicrotask(() => {
        request._fail(this.error ?? dom('AbortError', 'Transaction finished'))
      })
      return request
    }
    this._pending.add(request)
    queueMicrotask(() => {
      if (this._finished) {
        if (request.readyState === 'pending') {
          request._fail(this.error ?? dom('AbortError', 'Transaction finished'))
        }
        return
      }
      let result
      try {
        result = operation()
      } catch (error) {
        this._pending.delete(request)
        request._fail(error)
        this._abort(error)
        return
      }
      this._pending.delete(request)
      request._succeed(result)
      this._maybeFinish()
    })
    return request
  }

  _maybeFinish() {
    if (this._finished || this._aborted || this._finishScheduled) return
    if (this._pending.size > 0) return
    this._finishScheduled = true
    queueMicrotask(() => {
      this._finishScheduled = false
      if (this._finished || this._aborted) return
      if (this._pending.size > 0) return
      this._finish()
    })
  }

  _finish() {
    this._finished = true
    for (const [name, store] of this._overlays) {
      this.db._data.stores.set(name, store)
    }
    this._overlays.clear()
    this.oncomplete?.({ target: this })
    this._afterFinish?.()
  }

  abort() {
    this._abort(dom('AbortError', 'Transaction aborted'))
  }

  _abort(error) {
    if (this._finished || this._aborted) return
    this._aborted = true
    this._finished = true
    this.error = error
    this._overlays.clear()
    const pending = [...this._pending]
    this._pending.clear()
    for (const request of pending) {
      if (request.readyState === 'pending') {
        request.error = error
        request.readyState = 'done'
        request.onerror?.({ target: request })
      }
    }
    this.onerror?.({ target: this })
    this.onabort?.({ target: this })
    this._afterAbort?.(error)
  }
}

class FakeDatabase {
  constructor(factory, name, data) {
    this._factory = factory
    this.name = name
    this._data = data
    this._closed = false
    this.onversionchange = null
  }

  get version() {
    return this._data.version
  }

  get objectStoreNames() {
    return makeNameList([...this._data.stores.keys()])
  }

  createObjectStore(name, options = {}) {
    if (this._data.stores.has(name)) {
      throw dom('ConstraintError', `Object store "${name}" already exists`)
    }
    const keyPath = options.keyPath ?? null
    this._data.stores.set(name, {
      keyPath,
      records: new Map(),
      indexes: new Map(),
    })
    return new FakeObjectStore(
      new FakeTransaction(this, [...this._data.stores.keys()], 'versionchange'),
      name,
    )
  }

  transaction(storeNames, mode = 'readonly') {
    const names = typeof storeNames === 'string' ? [storeNames] : [...storeNames]
    for (const name of names) {
      if (!this._data.stores.has(name)) {
        throw dom('NotFoundError', `Object store "${name}" does not exist`)
      }
    }
    return new FakeTransaction(this, names, mode)
  }

  close() {
    this._closed = true
    this._factory._connections.delete(this)
  }
}

export class FakeIndexedDB {
  constructor() {
    this.databases = new Map()
    this._connections = new Set()
    this._openFailures = 0
    this._blockNextOpen = false
    this._putFailures = new Map()
    this._clearFailures = new Map()
  }

  failNextOpen(times = 1) {
    this._openFailures += times
  }

  blockNextOpen() {
    this._blockNextOpen = true
  }

  failNextPut(storeName, times = 1) {
    this._putFailures.set(
      storeName,
      (this._putFailures.get(storeName) ?? 0) + times,
    )
  }

  failNextClear(storeName, times = 1) {
    this._clearFailures.set(
      storeName,
      (this._clearFailures.get(storeName) ?? 0) + times,
    )
  }

  clearFailures() {
    this._openFailures = 0
    this._blockNextOpen = false
    this._putFailures.clear()
    this._clearFailures.clear()
  }

  _shouldFailPut(storeName) {
    const remaining = this._putFailures.get(storeName) ?? 0
    if (remaining <= 0) return false
    this._putFailures.set(storeName, remaining - 1)
    return true
  }

  _shouldFailClear(storeName) {
    const remaining = this._clearFailures.get(storeName) ?? 0
    if (remaining <= 0) return false
    this._clearFailures.set(storeName, remaining - 1)
    return true
  }

  open(name, version) {
    const request = new FakeRequest()
    queueMicrotask(() => {
      this._open(request, name, version)
    })
    return request
  }

  _open(request, name, requestedVersion) {
    if (this._openFailures > 0) {
      this._openFailures -= 1
      request._fail(dom('InvalidStateError', 'Simulated open failure'))
      return
    }

    const existing = this.databases.get(name)
    const version = requestedVersion ?? existing?.version ?? 1

    if (existing !== undefined && version < existing.version) {
      request._fail(dom('VersionError', 'Requested version is behind stored data'))
      return
    }

    if (existing !== undefined && version === existing.version) {
      const connection = new FakeDatabase(this, name, existing)
      this._connections.add(connection)
      request.result = connection
      request.readyState = 'done'
      request.onsuccess?.({ target: request })
      return
    }

    if (this._blockNextOpen) {
      this._blockNextOpen = false
      request.onblocked?.({ target: request })
      return
    }

    if (existing !== undefined) {
      for (const connection of this._connections) {
        if (!connection._closed && connection.name === name) {
          connection.onversionchange?.({
            target: connection,
            oldVersion: existing.version,
            newVersion: version,
          })
        }
      }
    }

    const data =
      existing === undefined
        ? emptyDatabaseData(version)
        : cloneDatabaseData(existing)
    data.version = version
    const database = new FakeDatabase(this, name, data)
    const transaction = new FakeTransaction(
      database,
      [...data.stores.keys()],
      'versionchange',
    )
    transaction._afterFinish = () => {
      this.databases.set(name, data)
      this._connections.add(database)
      request.transaction = null
      request.result = database
      request.readyState = 'done'
      request.onsuccess?.({ target: request })
    }
    transaction._afterAbort = (error) => {
      request._fail(error)
    }

    request.transaction = transaction
    request.result = database
    try {
      request.onupgradeneeded?.({
        target: request,
        oldVersion: existing?.version ?? 0,
        newVersion: version,
      })
    } catch (error) {
      transaction._abort(error)
      return
    }
    transaction._maybeFinish()
  }
}

export function createFakeIndexedDb() {
  return new FakeIndexedDB()
}

export { FakeDOMException }
