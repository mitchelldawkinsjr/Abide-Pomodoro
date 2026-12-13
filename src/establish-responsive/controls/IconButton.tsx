import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { ButtonVariant } from './Button'

export interface IconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label'> {
  /** Required accessible name; icon buttons must never rely on glyphs alone. */
  label: string
  icon: ReactNode
  variant?: ButtonVariant
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'er-btn--primary',
  secondary: 'er-btn--secondary',
  ghost: 'er-btn--ghost',
  danger: 'er-btn--danger',
}

/** Square icon-only control with a required accessible label. */
export function IconButton({
  label,
  icon,
  variant = 'ghost',
  className = '',
  type = 'button',
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      className={['er-btn', 'er-btn--icon', variantClasses[variant], className]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      <span aria-hidden="true" className="er-btn__icon">
        {icon}
      </span>
    </button>
  )
}
