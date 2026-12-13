/**
 * Small `matchMedia` bindings shared by the shell preference provider.
 * Uses `useSyncExternalStore` so OS changes update React without stale state.
 */

import { useSyncExternalStore } from 'react'
import { PREFERS_DARK_QUERY, PREFERS_REDUCED_MOTION_QUERY } from './preferences'

function getMediaQueryList(query: string): MediaQueryList | null {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return null
  }
  return window.matchMedia(query)
}

function subscribeToMediaQuery(query: string): (onChange: () => void) => () => void {
  return (onChange) => {
    const mediaQueryList = getMediaQueryList(query)
    if (!mediaQueryList) {
      return () => undefined
    }
    mediaQueryList.addEventListener('change', onChange)
    return () => {
      mediaQueryList.removeEventListener('change', onChange)
    }
  }
}

function getMediaQuerySnapshot(query: string): boolean {
  return getMediaQueryList(query)?.matches ?? false
}

const subscribePrefersDark = subscribeToMediaQuery(PREFERS_DARK_QUERY)
const subscribePrefersReducedMotion = subscribeToMediaQuery(PREFERS_REDUCED_MOTION_QUERY)

function getPrefersDarkSnapshot(): boolean {
  return getMediaQuerySnapshot(PREFERS_DARK_QUERY)
}

function getPrefersReducedMotionSnapshot(): boolean {
  return getMediaQuerySnapshot(PREFERS_REDUCED_MOTION_QUERY)
}

function getServerSnapshot(): boolean {
  return false
}

/** True when the operating system requests a dark color scheme. */
export function useSystemPrefersDark(): boolean {
  return useSyncExternalStore(subscribePrefersDark, getPrefersDarkSnapshot, getServerSnapshot)
}

/** True when the operating system requests reduced motion. */
export function useSystemPrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribePrefersReducedMotion,
    getPrefersReducedMotionSnapshot,
    getServerSnapshot,
  )
}
