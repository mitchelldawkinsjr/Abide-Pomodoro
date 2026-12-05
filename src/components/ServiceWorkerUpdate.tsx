import { Button } from '@/components/Button'
import { activateWaitingWorker } from '@/lib/serviceWorkerRegistration'
import { useState } from 'react'

export function ServiceWorkerUpdate({
  registration,
  onApplied,
}: {
  registration: ServiceWorkerRegistration
  onApplied: () => void
}) {
  const [applying, setApplying] = useState(false)

  if (!registration.waiting) return null

  const apply = () => {
    setApplying(true)
    activateWaitingWorker(registration)
    navigator.serviceWorker.addEventListener(
      'controllerchange',
      () => {
        onApplied()
        window.location.reload()
      },
      { once: true },
    )
  }

  return (
    <aside
      className="fixed bottom-4 left-1/2 z-50 w-[min(100%,24rem)] -translate-x-1/2 rounded-[var(--radius-abide)] border border-abide-sage/30 bg-white p-4 shadow-[var(--shadow-abide-soft)]"
      data-testid="sw-update-banner"
      role="status"
    >
      <p className="text-sm text-abide-moss">A new version of Abide is ready.</p>
      <Button
        type="button"
        variant="primary"
        className="mt-3 w-full"
        disabled={applying}
        onClick={apply}
      >
        {applying ? 'Updating…' : 'Refresh to update'}
      </Button>
    </aside>
  )
}