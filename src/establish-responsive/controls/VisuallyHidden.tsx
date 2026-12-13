import type { ReactNode } from 'react'

export interface VisuallyHiddenProps {
  children: ReactNode
}

/** Hides content visually while leaving it available to assistive technology. */
export function VisuallyHidden({ children }: VisuallyHiddenProps) {
  return <span className="er-visually-hidden">{children}</span>
}
