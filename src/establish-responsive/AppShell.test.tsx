import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppShell } from './AppShell'

afterEach(() => {
  cleanup()
})

describe('AppShell', () => {
  it('provides skip navigation, landmarks, and a focusable main target', () => {
    render(
      <AppShell
        brand={<a href="/">Abide</a>}
        nav={<a href="/tasks">Tasks</a>}
        footer="Footer content"
      >
        <h1>Focus</h1>
      </AppShell>,
    )

    const skipLink = screen.getByRole('link', { name: 'Skip to main content' })
    expect(skipLink).toHaveAttribute('href', '#main-content')

    const main = screen.getByRole('main')
    expect(main).toHaveAttribute('id', 'main-content')
    expect(main).toHaveAttribute('tabindex', '-1')

    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeInTheDocument()
    expect(screen.getByRole('contentinfo')).toHaveTextContent('Footer content')
    expect(screen.getByRole('heading', { level: 1, name: 'Focus' })).toBeInTheDocument()

    const focusable = document.querySelectorAll('a[href], button')
    expect(focusable[0]).toBe(skipLink)
  })

  it('omits optional landmarks and honors custom ids and labels', () => {
    render(
      <AppShell mainId="custom-main" skipLinkLabel="Jump to content">
        <p>Content</p>
      </AppShell>,
    )

    expect(screen.getByRole('link', { name: 'Jump to content' })).toHaveAttribute(
      'href',
      '#custom-main',
    )
    expect(screen.getByRole('main')).toHaveAttribute('id', 'custom-main')
    expect(screen.queryByRole('banner')).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument()
  })

  it('scrolls a keyboard-focused nav link fully into view', () => {
    const scrollIntoView = vi.fn()
    render(
      <AppShell nav={<a href="/settings">Settings</a>}>
        <p>Content</p>
      </AppShell>,
    )
    const link = screen.getByRole('link', { name: 'Settings' })
    link.scrollIntoView = scrollIntoView
    link.matches = (selector: string) => selector === ':focus-visible' // jsdom never matches it

    link.focus()

    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' })
  })

  it('labels navigation with a caller-provided name', () => {
    render(
      <AppShell nav={<a href="/settings">Settings</a>} navLabel="Settings sections">
        <p>Content</p>
      </AppShell>,
    )

    expect(screen.getByRole('navigation', { name: 'Settings sections' })).toBeInTheDocument()
  })
})
