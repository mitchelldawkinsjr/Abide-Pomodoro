import { Button } from '@/components/Button'
import { useEffect, useState } from 'react'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function detectPlatform(): 'ios' | 'android' | 'desktop' {
  const ua = navigator.userAgent.toLowerCase()
  if (/iphone|ipad|ipod/.test(ua)) return 'ios'
  if (/android/.test(ua)) return 'android'
  return 'desktop'
}

export function InstallGuide() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(() => {
    if (typeof window === 'undefined') return false
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      ('standalone' in navigator &&
        Boolean((navigator as Navigator & { standalone?: boolean }).standalone))
    return standalone
  })
  const [dismissed, setDismissed] = useState(false)
  const platform = detectPlatform()

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault()
      setDeferred(e as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    return () => { window.removeEventListener('beforeinstallprompt', onBeforeInstall); }
  }, [])

  if (installed || dismissed) return null

  const handleInstall = async () => {
    if (!deferred) return
    await deferred.prompt()
    const choice = await deferred.userChoice
    if (choice.outcome === 'accepted') setInstalled(true)
    setDeferred(null)
  }

  return (
    <aside
      className="w-full max-w-lg rounded-[var(--radius-abide)] border border-abide-gold/40 bg-abide-cream/90 p-4 text-sm text-abide-moss"
      data-testid="install-guide"
      aria-labelledby="install-heading"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="install-heading" className="font-semibold text-abide-forest">
            Install Abide
          </h2>
          {deferred ? (
            <p className="mt-1">
              Add Abide to your home screen for an offline-capable focus experience.
            </p>
          ) : platform === 'ios' ? (
            <p className="mt-1">
              In Safari, tap Share, then &ldquo;Add to Home Screen&rdquo; to install Abide.
            </p>
          ) : platform === 'android' ? (
            <p className="mt-1">
              In Chrome, open the menu and choose &ldquo;Install app&rdquo; or &ldquo;Add to Home
              screen&rdquo;.
            </p>
          ) : (
            <p className="mt-1">
              Use your browser&apos;s install or &ldquo;Add to dock&rdquo; action when offered, or
              pin this tab for quick access.
            </p>
          )}
        </div>
        <button
          type="button"
          className="shrink-0 text-xs text-abide-moss underline"
          onClick={() => { setDismissed(true); }}
          aria-label="Dismiss install help"
        >
          Dismiss
        </button>
      </div>
      {deferred && (
        <Button
          type="button"
          variant="primary"
          className="mt-3 w-full"
          onClick={() => { void handleInstall(); }}
        >
          Install now
        </Button>
      )}
    </aside>
  )
}