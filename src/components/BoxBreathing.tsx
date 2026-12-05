import { Button } from '@/components/Button'
import {
  BREATHING_PHASE_LABELS,
  perimeterPosition,
  phaseCountdownSeconds,
} from '@/lib/breathingEngine'
import { DEFAULT_BREATHING, type BreathingRuntimeState } from '@/lib/contracts'

export type BoxBreathingProps = {
  breathing: BreathingRuntimeState
  nowMs: number
  onSkip?: () => void
  reducedMotion?: boolean
}

const BOX_SIZE = 160

export function BoxBreathing({
  breathing,
  nowMs,
  onSkip,
  reducedMotion = false,
}: BoxBreathingProps) {
  if (breathing.skipped || !breathing.isActive) {
    return null
  }

  const countdown = phaseCountdownSeconds(breathing, nowMs)
  const label = BREATHING_PHASE_LABELS[breathing.phase]
  const t = reducedMotion
    ? 0
    : perimeterPosition(breathing, DEFAULT_BREATHING, nowMs)
  const side = Math.floor(t * 4) % 4
  const sideT = (t * 4) % 1
  const pad = 12
  const max = BOX_SIZE - pad
  let cx = pad
  let cy = pad
  if (side === 0) {
    cx = pad + sideT * (max - pad)
    cy = pad
  } else if (side === 1) {
    cx = max
    cy = pad + sideT * (max - pad)
  } else if (side === 2) {
    cx = max - sideT * (max - pad)
    cy = max
  } else {
    cx = pad
    cy = max - sideT * (max - pad)
  }

  return (
    <section
      className="flex w-full max-w-lg flex-col items-center gap-4 rounded-[var(--radius-abide)] border border-abide-sage/25 bg-white/50 p-6"
      aria-labelledby="breathing-heading"
      data-testid="box-breathing"
    >
      <div className="w-full text-center">
        <h2
          id="breathing-heading"
          className="font-[family-name:var(--font-abide-serif)] text-lg font-semibold text-abide-forest"
        >
          Guided breathing
        </h2>
        <p className="mt-1 text-sm text-abide-moss">
          Round {breathing.round} of {DEFAULT_BREATHING.rounds}
        </p>
      </div>

      <div className="relative" style={{ width: BOX_SIZE, height: BOX_SIZE }}>
        <svg width={BOX_SIZE} height={BOX_SIZE} className="text-abide-sage">
          <rect
            x={pad}
            y={pad}
            width={max - pad}
            height={max - pad}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            rx={8}
          />
          <circle
            cx={cx}
            cy={cy}
            r={reducedMotion ? 6 : 8}
            className="fill-abide-gold"
            data-testid="breathing-indicator"
          />
        </svg>
        <p
          className="absolute inset-0 flex flex-col items-center justify-center text-center"
          aria-live="polite"
        >
          <span className="text-sm font-medium text-abide-moss">{label}</span>
          <span
            className="font-[family-name:var(--font-abide-serif)] text-3xl tabular-nums text-abide-forest"
            data-testid="breathing-countdown"
          >
            {countdown}
          </span>
        </p>
      </div>

      {onSkip && (
        <Button type="button" variant="ghost" onClick={onSkip} data-testid="breathing-skip">
          Skip breathing
        </Button>
      )}
    </section>
  )
}