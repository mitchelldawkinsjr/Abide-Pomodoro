import type { ButtonHTMLAttributes, ReactNode } from 'react'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  children: ReactNode
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'er-btn--primary',
  secondary: 'er-btn--secondary',
  ghost: 'er-btn--ghost',
  danger: 'er-btn--danger',
}

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'er-btn--sm',
  md: 'er-btn--md',
  lg: 'er-btn--lg',
}

/**
 * Accessible base button. Defaults to `type="button"` so it is safe inside
 * forms, keeps a 44px minimum target, and exposes a visible focus ring from
 * the shared tokens.
 */
export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={['er-btn', variantClasses[variant], sizeClasses[size], className]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </button>
  )
}
