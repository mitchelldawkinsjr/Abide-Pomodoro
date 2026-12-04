import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

export interface AppShellProps {
  children: ReactNode
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-gradient-to-b from-abide-cream via-abide-mist/30 to-abide-sage/20">
      <header className="border-b border-abide-sage/20 bg-abide-cream/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link to="/" className="group flex flex-col gap-0.5">
            <span className="font-[family-name:var(--font-abide-serif)] text-2xl font-semibold tracking-tight text-abide-forest group-hover:text-abide-moss">
              Abide
            </span>
            <span className="text-xs text-abide-moss/90 sm:text-sm">
              Focus with purpose. Rest in His presence.
            </span>
          </Link>
          <nav aria-label="Primary" className="flex items-center gap-2 text-sm">
            <span className="hidden rounded-full bg-abide-mist px-3 py-1 text-abide-forest sm:inline">
              M0 foundation
            </span>
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-8 sm:px-6 sm:py-12">
        {children}
      </main>

      <footer className="border-t border-abide-sage/15 py-6 text-center text-xs text-abide-moss">
        Scripture · Breathing · Artwork — coming in M2. Timer & tasks — M1.
      </footer>
    </div>
  )
}