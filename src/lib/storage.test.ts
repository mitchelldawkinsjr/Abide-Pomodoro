import { describe, expect, it, beforeEach } from 'vitest'
import { STORAGE_KEY, createLocalStorageAdapter, createDefaultState } from './storage'
import type { PersistedAppState } from './contracts'

function createMemoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear() {
      map.clear()
    },
    getItem(key: string) {
      return map.get(key) ?? null
    },
    key(index: number) {
      return [...map.keys()][index] ?? null
    },
    removeItem(key: string) {
      map.delete(key)
    },
    setItem(key: string, value: string) {
      map.set(key, value)
    },
  }
}

describe('createLocalStorageAdapter', () => {
  let memory: Storage
  let adapter: ReturnType<typeof createLocalStorageAdapter>

  beforeEach(() => {
    memory = createMemoryStorage()
    adapter = createLocalStorageAdapter(memory)
  })

  it('returns default state when storage is empty', () => {
    const result = adapter.read()
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toBe('missing')
      expect(result.recovered.timer.phase).toBe('idle')
    }
  })

  it('round-trips valid persisted state', () => {
    const state = createDefaultState()
    state.timer.phase = 'ready'
    state.timer.sessionId = 'sess-1'
    adapter.write(state)

    const result = adapter.read()
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data.timer.phase).toBe('ready')
      expect(result.data.timer.sessionId).toBe('sess-1')
    }
  })

  it('recovers from invalid JSON', () => {
    memory.setItem(STORAGE_KEY, '{not-json')
    const result = adapter.read()
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toBe('parse')
    }
    const repaired = memory.getItem(STORAGE_KEY)
    expect(repaired).not.toBeNull()
    if (repaired !== null) {
      const parsed = JSON.parse(repaired) as { version: number }
      expect(parsed.version).toBe(1)
    }
  })

  it('recovers from schema validation failure', () => {
    memory.setItem(STORAGE_KEY, JSON.stringify({ version: 99 }))
    const result = adapter.read()
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toBe('validation')
    }
  })

  it('clears storage', () => {
    adapter.write(createDefaultState())
    adapter.clear()
    expect(memory.getItem(STORAGE_KEY)).toBeNull()
  })

  it('persists active timer deadline for session recovery', () => {
    const state: PersistedAppState = createDefaultState()
    state.timer = {
      phase: 'focus',
      deadlineAt: Date.now() + 25 * 60 * 1000,
      pausedFromPhase: null,
      sessionId: 'active-1',
      completedFocusInJourney: 2,
      creditedCompletions: [],
    }
    adapter.write(state)
    const read = adapter.read()
    expect(read.ok).toBe(true)
    if (read.ok) {
      expect(read.data.timer.deadlineAt).toBe(state.timer.deadlineAt)
    }
  })
})