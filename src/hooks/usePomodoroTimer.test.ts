import { describe, expect, it, vi, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { usePomodoroTimer } from '@/hooks/usePomodoroTimer'
import type { StorageAdapter } from '@/lib/storage'
import { createDefaultState, createLocalStorageAdapter } from '@/lib/storage'

function createMemoryAdapter(): StorageAdapter {
  let data = createDefaultState()
  data.settings.durations.focusMinutes = 0.05
  data.settings.durations.shortBreakMinutes = 0.05
  return {
    read: () => ({ ok: true as const, data }),
    write: (state) => {
      data = state
    },
    clear: () => {
      data = createDefaultState()
    },
  }
}

describe('usePomodoroTimer', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('ticks focus to short break after resume when deadline elapses (fake timers)', () => {
    vi.useFakeTimers()
    const adapter = createMemoryAdapter()
    const { result } = renderHook(() => usePomodoroTimer(adapter))

    act(() => {
      result.current.dispatch('start')
      result.current.dispatch('start')
    })
    expect(result.current.timer.phase).toBe('focus')

    act(() => {
      vi.advanceTimersByTime(1000)
      result.current.dispatch('pause')
    })
    expect(result.current.timer.phase).toBe('paused')

    act(() => {
      vi.advanceTimersByTime(500)
      result.current.dispatch('resume')
    })
    expect(result.current.timer.phase).toBe('focus')

    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(['shortBreak', 'ready']).toContain(result.current.timer.phase)
  })

  it('ticks focus to short break after resume (real timers)', async () => {
    const backing = new Map<string, string>()
    const adapter = createLocalStorageAdapter({
      getItem: (k) => backing.get(k) ?? null,
      setItem: (k, v) => {
        backing.set(k, v)
      },
      removeItem: (k) => {
        backing.delete(k)
      },
    })
    const seeded = createDefaultState()
    seeded.settings.durations.focusMinutes = 0.05
    seeded.settings.durations.shortBreakMinutes = 0.05
    backing.set('abide.appState', JSON.stringify(seeded))
    const { result } = renderHook(() => usePomodoroTimer(adapter))

    act(() => {
      result.current.dispatch('start')
      result.current.dispatch('start')
    })
    await new Promise((r) => setTimeout(r, 200))
    act(() => {
      result.current.dispatch('pause')
    })
    await new Promise((r) => setTimeout(r, 200))
    act(() => {
      result.current.dispatch('resume')
    })
    await new Promise((r) => setTimeout(r, 4000))
    expect(['shortBreak', 'ready']).toContain(result.current.timer.phase)
  })
})