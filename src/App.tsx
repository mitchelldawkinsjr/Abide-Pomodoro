import { AppShell } from '@/components/AppShell'
import { ServiceWorkerUpdate } from '@/components/ServiceWorkerUpdate'
import { HomePage } from '@/pages/HomePage'
import { registerServiceWorker } from '@/lib/serviceWorkerRegistration'
import { useEffect, useState } from 'react'
import { Route, Routes } from 'react-router-dom'

export default function App() {
  const [swRegistration, setSwRegistration] = useState<ServiceWorkerRegistration | null>(null)

  useEffect(() => {
    void registerServiceWorker((registration) => {
      setSwRegistration(registration)
    }).then((reg) => {
      if (reg) setSwRegistration(reg)
    })
  }, [])

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<HomePage />} />
      </Routes>
      {swRegistration && (
        <ServiceWorkerUpdate
          registration={swRegistration}
          onApplied={() => {
            setSwRegistration(null)
          }}
        />
      )}
    </AppShell>
  )
}
