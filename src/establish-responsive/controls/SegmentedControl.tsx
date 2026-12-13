import { useId } from 'react'

export interface SegmentedControlOption<T extends string> {
  value: T
  label: string
  description?: string
}

export interface SegmentedControlProps<T extends string> {
  /** Radio group name; must be unique within the page. */
  name: string
  /** Group label; shown visibly unless `hideLegend` is set. */
  legend: string
  options: readonly SegmentedControlOption<T>[]
  value: T
  onChange: (value: T) => void
  hideLegend?: boolean
  disabled?: boolean
  className?: string
}

/**
 * Accessible segmented control built from native radio inputs. Native radios
 * provide arrow-key navigation and a single tab stop for free; the visible
 * label receives a token-driven focus ring.
 */
export function SegmentedControl<T extends string>({
  name,
  legend,
  options,
  value,
  onChange,
  hideLegend = false,
  disabled = false,
  className = '',
}: SegmentedControlProps<T>) {
  const baseId = useId()

  return (
    <fieldset className={['er-segmented', className].filter(Boolean).join(' ')}>
      <legend className={hideLegend ? 'er-visually-hidden' : 'er-segmented__legend'}>
        {legend}
      </legend>
      <div className="er-segmented__options">
        {options.map((option, index) => {
          const inputId = `${baseId}-option-${String(index)}`
          const descriptionId = option.description
            ? `${baseId}-description-${String(index)}`
            : undefined

          return (
            <div key={option.value} className="er-segmented__option">
              <input
                id={inputId}
                className="er-segmented__input"
                type="radio"
                name={name}
                value={option.value}
                checked={option.value === value}
                disabled={disabled}
                aria-describedby={descriptionId}
                onChange={() => {
                  onChange(option.value)
                }}
              />
              <label className="er-segmented__label" htmlFor={inputId}>
                {option.label}
              </label>
              {option.description ? (
                <span className="er-segmented__description" id={descriptionId}>
                  {option.description}
                </span>
              ) : null}
            </div>
          )
        })}
      </div>
    </fieldset>
  )
}
