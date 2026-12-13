import type { ReactNode } from 'react'
import './shell.css'

export interface AppShellProps {
  children: ReactNode
  /** Brand area (typically a link home). Omit to hide the brand slot. */
  brand?: ReactNode
  /** Primary navigation links. Omit to hide the navigation landmark. */
  nav?: ReactNode
  /** Accessible name for the navigation landmark. */
  navLabel?: string
  /** Footer content. Omit to hide the footer landmark. */
  footer?: ReactNode
  /** First focusable control; visible only when focused. */
  skipLinkLabel?: string
  /** Must be unique if more than one shell is mounted. */
  mainId?: string
}

/**
 * Responsive application shell: skip link, sticky header, primary navigation,
 * main landmark, and footer. Layout, color, typography, spacing, focus, and
 * motion all come from the shared `--er-*` tokens.
 *
 * Mount inside `<PreferencesProvider>` to honor user theme/motion choices.
 */
export function AppShell({
  children,
  brand,
  nav,
  navLabel = 'Primary',
  footer,
  skipLinkLabel = 'Skip to main content',
  mainId = 'main-content',
}: AppShellProps) {
  return (
    <div className="er-shell">
      <a className="er-shell__skip-link" href={`#${mainId}`}>
        {skipLinkLabel}
      </a>

      {brand || nav ? (
        <header className="er-shell__header">
          <div className="er-shell__bar">
            {brand ? <div className="er-shell__brand">{brand}</div> : null}
            {nav ? (
              <nav
                className="er-shell__nav"
                aria-label={navLabel}
                // Browsers leave a partly visible link where it is, clipping its focus ring.
                // Keyboard focus only: scrolling on mouse-down could move the click target.
                onFocus={({ target }) => {
                  if (target.matches(':focus-visible')) {
                    target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
                  }
                }}
              >
                {nav}
              </nav>
            ) : null}
          </div>
        </header>
      ) : null}

      <main className="er-shell__main" id={mainId} tabIndex={-1}>
        {children}
      </main>

      {footer ? <footer className="er-shell__footer">{footer}</footer> : null}
    </div>
  )
}
