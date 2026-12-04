import { AppShell } from '@/components/AppShell'
import { HomePage } from '@/pages/HomePage'
import { Route, Routes } from 'react-router-dom'

export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<HomePage />} />
      </Routes>
    </AppShell>
  )
}