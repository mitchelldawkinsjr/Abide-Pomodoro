import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { PreferencesProvider } from '../PreferencesProvider'
import type { PreferenceStorage } from '../preferences'
import { useReducedMotion } from '../useReducedMotion'
import { Button } from './Button'
import { IconButton } from './IconButton'
import { SegmentedControl } from './SegmentedControl'
import { ShellPreferences } from './ShellPreferences'

function createStorage(initial: Record<string, string> = {}): PreferenceStorage {
  const values = new Map(Object.entries(initial))
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value)
    },
  }
}

function MotionProbe() {
  const reduced = useReducedMotion()
  return <span data-testid="motion-state">{reduced ? 'reduced' : 'full'}</span>
}

afterEach(() => {
  cleanup()
  delete document.documentElement.dataset.theme
  delete document.documentElement.dataset.motion
  document.documentElement.style.colorScheme = ''
})

describe('Button', () => {
  it('defaults to a non-submitting button with token classes', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(
      <Button onClick={onClick} aria-pressed="true">
        Save
      </Button>,
    )

    const button = screen.getByRole('button', { name: 'Save' })
    expect(button).toHaveAttribute('type', 'button')
    expect(button).toHaveAttribute('aria-pressed', 'true')
    expect(button).toHaveClass('er-btn', 'er-btn--primary', 'er-btn--md')

    await user.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('supports variants, sizes, and disabled semantics', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(
      <Button variant="danger" size="lg" disabled onClick={onClick}>
        Delete
      </Button>,
    )

    const button = screen.getByRole('button', { name: 'Delete' })
    expect(button).toHaveClass('er-btn--danger', 'er-btn--lg')
    expect(button).toBeDisabled()

    await user.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })
})

describe('IconButton', () => {
  it('requires and exposes an accessible label while hiding the glyph', () => {
    render(
      <IconButton
        label="Close settings"
        icon={<svg data-testid="icon" aria-hidden="true" />}
      />,
    )

    const button = screen.getByRole('button', { name: 'Close settings' })
    expect(button).toHaveAttribute('type', 'button')
    expect(button).toHaveClass('er-btn--icon')

    const icon = screen.getByTestId('icon')
    expect(icon.parentElement).toHaveAttribute('aria-hidden', 'true')
  })
})

describe('SegmentedControl', () => {
  function Harness() {
    const [value, setValue] = useState<'alpha' | 'beta'>('alpha')
    return (
      <SegmentedControl
        name="example"
        legend="Example choice"
        value={value}
        onChange={setValue}
        options={[
          { value: 'alpha', label: 'Alpha', description: 'First option' },
          { value: 'beta', label: 'Beta', description: 'Second option' },
        ]}
      />
    )
  }

  it('renders native radios in a labelled group and updates on selection', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    const group = screen.getByRole('group', { name: 'Example choice' })
    expect(group.tagName).toBe('FIELDSET')

    const alpha = screen.getByRole('radio', { name: 'Alpha' })
    const beta = screen.getByRole('radio', { name: 'Beta' })
    expect(alpha).toBeChecked()
    expect(beta).not.toBeChecked()
    expect(alpha).toHaveAccessibleDescription('First option')

    await user.click(beta)
    expect(beta).toBeChecked()
    expect(alpha).not.toBeChecked()
  })

  it('can visually hide the legend without losing the group name', () => {
    render(
      <SegmentedControl
        name="hidden-legend"
        legend="Hidden label"
        hideLegend
        value="one"
        onChange={() => undefined}
        options={[{ value: 'one', label: 'One' }]}
      />,
    )

    expect(screen.getByRole('group', { name: 'Hidden label' })).toBeInTheDocument()
  })
})

describe('ShellPreferences with PreferencesProvider', () => {
  it('applies and persists theme and motion choices', async () => {
    const user = userEvent.setup()
    const storage = createStorage()

    render(
      <PreferencesProvider storage={storage}>
        <ShellPreferences />
        <MotionProbe />
      </PreferencesProvider>,
    )

    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe('calm-light')
    })
    expect(document.documentElement.dataset.motion).toBe('full')
    expect(screen.getByTestId('motion-state')).toHaveTextContent('full')

    await user.click(screen.getByRole('radio', { name: 'Calm dark' }))
    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe('calm-dark')
    })
    expect(storage.getItem('abide.shell.theme')).toBe('calm-dark')

    await user.click(screen.getByRole('radio', { name: 'Reduced' }))
    await waitFor(() => {
      expect(document.documentElement.dataset.motion).toBe('reduce')
    })
    expect(storage.getItem('abide.shell.motion')).toBe('reduce')
    expect(screen.getByTestId('motion-state')).toHaveTextContent('reduced')
  })

  it('restores persisted preferences on mount', async () => {
    const storage = createStorage({
      'abide.shell.theme': 'high-contrast',
      'abide.shell.motion': 'reduce',
    })

    render(
      <PreferencesProvider storage={storage}>
        <ShellPreferences heading="Display" />
      </PreferencesProvider>,
    )

    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe('high-contrast')
    })
    expect(document.documentElement.dataset.motion).toBe('reduce')
    expect(screen.getByRole('radio', { name: 'High contrast' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Reduced' })).toBeChecked()
    expect(screen.getByRole('heading', { name: 'Display' })).toBeInTheDocument()
  })

  it.each([
    ['nothing stored', {}, 'calm-dark'],
    ['a stored theme', { 'abide.shell.theme': 'high-contrast' }, 'high-contrast'],
    ['a stored system choice', { 'abide.shell.theme': 'system' }, 'calm-light'],
  ])('applies defaultThemePreference below the user choice: %s', async (_, stored, expected) => {
    render(
      <PreferencesProvider storage={createStorage(stored)} defaultThemePreference="calm-dark">
        <ShellPreferences />
      </PreferencesProvider>,
    )

    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe(expected)
    })
  })
})
