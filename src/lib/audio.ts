/**
 * Browser-compatible transition chimes (synthesized locally, no network).
 * Gracefully no-ops when Web Audio is unavailable or blocked.
 */

let audioContext: AudioContext | null = null
let unlocked = false

export function isAudioSupported(): boolean {
  return typeof window !== 'undefined' && 'AudioContext' in window
}

/** Call from a user gesture to satisfy autoplay policies. */
export async function unlockAudio(): Promise<boolean> {
  if (!isAudioSupported()) return false
  try {
    audioContext ??= new AudioContext()
    if (audioContext.state === 'suspended') {
      await audioContext.resume()
    }
    unlocked = audioContext.state === 'running'
    return unlocked
  } catch {
    return false
  }
}

function playTone(
  frequency: number,
  startAt: number,
  duration: number,
  gain = 0.12,
): void {
  if (!audioContext || !unlocked) return
  const osc = audioContext.createOscillator()
  const gainNode = audioContext.createGain()
  osc.type = 'sine'
  osc.frequency.value = frequency
  gainNode.gain.setValueAtTime(0, startAt)
  gainNode.gain.linearRampToValueAtTime(gain, startAt + 0.02)
  gainNode.gain.exponentialRampToValueAtTime(0.001, startAt + duration)
  osc.connect(gainNode)
  gainNode.connect(audioContext.destination)
  osc.start(startAt)
  osc.stop(startAt + duration + 0.05)
}

export type ChimeKind = 'focusStart' | 'focusEnd' | 'breakEnd'

export function playTransitionChime(kind: ChimeKind): void {
  if (!audioContext || !unlocked) return
  const now = audioContext.currentTime
  switch (kind) {
    case 'focusStart':
      playTone(523.25, now, 0.35)
      playTone(659.25, now + 0.12, 0.4)
      break
    case 'focusEnd':
      playTone(392, now, 0.45)
      playTone(329.63, now + 0.15, 0.5)
      break
    case 'breakEnd':
      playTone(440, now, 0.3)
      break
  }
}