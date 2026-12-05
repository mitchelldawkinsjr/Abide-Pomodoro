import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { BoxBreathing } from '@/components/BoxBreathing'
import { startBreathing } from '@/lib/breathingEngine'

describe('BoxBreathing', () => {
  it('respects reduced-motion preference for perimeter animation', () => {
    const now = Date.now()
    const breathing = startBreathing(now)
    const view = render(
      <BoxBreathing breathing={breathing} nowMs={now} onSkip={vi.fn()} reducedMotion />,
    )
    const dot = view.getByTestId('breathing-indicator')
    expect(dot).toHaveAttribute('r', '6')
  })
})