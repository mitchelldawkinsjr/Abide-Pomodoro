/** Fullscreen API helpers with viewport-filling fallback when unsupported. */

export function isFullscreenSupported(): boolean {
  return typeof document !== 'undefined' && document.fullscreenEnabled === true
}

export function isFullscreenActive(): boolean {
  return typeof document !== 'undefined' && document.fullscreenElement != null
}

export async function enterFullscreen(element: HTMLElement): Promise<boolean> {
  if (!isFullscreenSupported()) {
    return false
  }
  try {
    await element.requestFullscreen()
    return true
  } catch {
    return false
  }
}

export async function exitFullscreen(): Promise<void> {
  if (!isFullscreenActive()) return
  try {
    await document.exitFullscreen()
  } catch {
    /* ignore */
  }
}

export async function toggleFullscreen(element: HTMLElement): Promise<boolean> {
  if (isFullscreenActive()) {
    await exitFullscreen()
    return false
  }
  return enterFullscreen(element)
}