import {
  enterFullscreen,
  exitFullscreen,
  isFullscreenActive,
  isFullscreenSupported,
  toggleFullscreen,
} from '@/lib/fullscreen'
import { useCallback, useEffect, useRef, useState } from 'react'

export function useFullscreenMode() {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const [nativeActive, setNativeActive] = useState(false)
  const [fallbackActive, setFallbackActive] = useState(false)
  const supported = isFullscreenSupported()

  useEffect(() => {
    const onChange = () => {
      setNativeActive(isFullscreenActive())
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => { document.removeEventListener('fullscreenchange', onChange); }
  }, [])

  const immersiveActive = nativeActive || fallbackActive

  const enterImmersive = useCallback(async () => {
    const el = rootRef.current
    if (!el) return
    if (supported) {
      const ok = await enterFullscreen(el)
      if (ok) {
        setFallbackActive(false)
        return
      }
    }
    setFallbackActive(true)
  }, [supported])

  const exitImmersive = useCallback(async () => {
    setFallbackActive(false)
    await exitFullscreen()
  }, [])

  const toggleImmersive = useCallback(async () => {
    const el = rootRef.current
    if (!el) return
    if (immersiveActive) {
      await exitImmersive()
      return
    }
  if (supported) {
      const ok = await toggleFullscreen(el)
      if (ok) {
        setFallbackActive(false)
        return
      }
    }
    setFallbackActive(true)
  }, [immersiveActive, exitImmersive, supported])

  return {
    rootRef,
    supported,
    immersiveActive,
    fallbackActive,
    enterImmersive,
    exitImmersive,
    toggleImmersive,
  }
}