import { isAudioSupported, playTransitionChime, unlockAudio } from '@/lib/audio'
import { describe, expect, it, vi } from 'vitest'

describe('audio', () => {
  it('reports support in jsdom when AudioContext exists', () => {
    expect(typeof isAudioSupported()).toBe('boolean')
  })

  it('gracefully skips chimes when not unlocked', () => {
    expect(() => { playTransitionChime('focusStart'); }).not.toThrow()
  })

  it('unlock returns false when AudioContext fails', async () => {
    const Original = globalThis.AudioContext
    globalThis.AudioContext = vi.fn(() => {
      throw new Error('blocked')
    }) as unknown as typeof AudioContext
    await expect(unlockAudio()).resolves.toBe(false)
    globalThis.AudioContext = Original
  })
})