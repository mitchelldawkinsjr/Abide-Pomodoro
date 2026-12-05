/** Screen Wake Lock API with feature detection. */

export function isWakeLockSupported(): boolean {
  return typeof navigator !== 'undefined' && 'wakeLock' in navigator
}

export type WakeLockHandle = {
  release: () => Promise<void>
}

export async function requestWakeLock(): Promise<WakeLockHandle | null> {
  if (!isWakeLockSupported()) return null
  try {
    const sentinel = await navigator.wakeLock.request('screen')
    return {
      release: async () => {
        await sentinel.release()
      },
    }
  } catch {
    return null
  }
}