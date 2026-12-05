import { isWakeLockSupported, requestWakeLock, type WakeLockHandle } from '@/lib/wakeLock'
import { useEffect, useRef } from 'react'

/** Holds screen awake during active focus/break intervals when enabled in settings. */
export function useWakeLock(
  enabled: boolean,
  timerPhase: string,
): { supported: boolean } {
  const handleRef = useRef<WakeLockHandle | null>(null)
  const supported = isWakeLockSupported()

  const activePhase =
    timerPhase === 'focus' ||
    timerPhase === 'shortBreak' ||
    timerPhase === 'longBreak'

  useEffect(() => {
    if (!enabled || !supported || !activePhase) {
      void handleRef.current?.release()
      handleRef.current = null
      return
    }

    const cancelledRef = { current: false }
    void (async () => {
      const lock = await requestWakeLock()
      if (cancelledRef.current) {
        if (lock) {
          await lock.release()
        }
        return
      }
      handleRef.current = lock
    })()

    const onVisibility = () => {
      if (document.visibilityState !== 'visible') return
      void (async () => {
        const lock = await requestWakeLock()
        handleRef.current = lock
      })()
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      cancelledRef.current = true
      document.removeEventListener('visibilitychange', onVisibility)
      void handleRef.current?.release()
      handleRef.current = null
    }
  }, [enabled, supported, activePhase, timerPhase])

  return { supported }
}