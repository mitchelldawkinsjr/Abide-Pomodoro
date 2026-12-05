/** Register versioned service worker and surface waiting updates safely. */

export const SW_URL = '/sw.js'

export type SwUpdateCallback = (registration: ServiceWorkerRegistration) => void

export async function registerServiceWorker(
  onUpdate?: SwUpdateCallback,
): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null
  try {
    const registration = await navigator.serviceWorker.register(SW_URL, {
      scope: '/',
      updateViaCache: 'none',
    })

    if (registration.waiting && onUpdate) {
      onUpdate(registration)
    }

    registration.addEventListener('updatefound', () => {
      const installing = registration.installing
      if (!installing) return
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && registration.waiting && onUpdate) {
          onUpdate(registration)
        }
      })
    })

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      /* New worker took control after skipWaiting + reload */
    })

    return registration
  } catch {
    return null
  }
}

/** Apply pending worker without disrupting an active timer session in memory. */
export function activateWaitingWorker(registration: ServiceWorkerRegistration): void {
  const waiting = registration.waiting
  if (!waiting) return
  waiting.postMessage({ type: 'SKIP_WAITING' })
}