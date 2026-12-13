import {
  APP_STATE_RECORD_KEY,
  APP_STATE_STORE,
  COMPLETIONS_STORE,
  INDEXED_DB_NAME,
} from '../../../src/implement-shared/schema.ts'

/**
 * Seed a schema-v1 IndexedDB so the migration test starts from a real older
 * database rather than calling the migration functions directly.
 */
export function seedVersion1Database(factory, { state, completions = [] }) {
  return new Promise((resolve, reject) => {
    const request = factory.open(INDEXED_DB_NAME, 1)

    request.onupgradeneeded = () => {
      const db = request.result
      const transaction = request.transaction
      db.createObjectStore(APP_STATE_STORE, { keyPath: 'key' })
      db.createObjectStore(COMPLETIONS_STORE, { keyPath: 'id' })
      transaction
        .objectStore(APP_STATE_STORE)
        .put({ key: APP_STATE_RECORD_KEY, state })
      for (const completion of completions) {
        transaction.objectStore(COMPLETIONS_STORE).put(completion)
      }
    }

    request.onsuccess = () => {
      request.result.close()
      resolve()
    }
    request.onerror = () => {
      reject(request.error)
    }
  })
}
