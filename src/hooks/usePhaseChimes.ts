import { playTransitionChime, unlockAudio } from '@/lib/audio'
import type { TimerPhase } from '@/lib/contracts'
import { useEffect, useRef } from 'react'

/** Plays bundled chimes on phase transitions when sound is enabled. */
export function usePhaseChimes(soundEnabled: boolean, phase: TimerPhase): void {
  const prevPhase = useRef<TimerPhase | null>(null)

  useEffect(() => {
    const prev = prevPhase.current
    prevPhase.current = phase
    if (!soundEnabled || prev === null || prev === phase) return

    if (phase === 'focus' && (prev === 'ready' || prev === 'idle')) {
      playTransitionChime('focusStart')
    } else if (
      (phase === 'shortBreak' || phase === 'longBreak') &&
      prev === 'focus'
    ) {
      playTransitionChime('focusEnd')
    } else if (
      phase === 'ready' &&
      (prev === 'shortBreak' || prev === 'longBreak')
    ) {
      playTransitionChime('breakEnd')
    }
  }, [phase, soundEnabled])
}

export async function primeAudioFromGesture(): Promise<void> {
  await unlockAudio()
}