import { ArtworkReveal } from '@/components/ArtworkReveal'
import { BoxBreathing } from '@/components/BoxBreathing'
import { Button } from '@/components/Button'
import { ScriptureDisplay } from '@/components/ScriptureDisplay'
import { Timer } from '@/components/Timer'
import type { useBreakTimer } from '@/hooks/useBreakTimer'
import type { usePomodoroTimer } from '@/hooks/usePomodoroTimer'
import type { ArtworkProgressState, ScripturePassage } from '@/lib/contracts'

type TimerSlice = Pick<
  ReturnType<typeof usePomodoroTimer>,
  'timer' | 'settings' | 'tasks' | 'remainingMs' | 'dispatch'
> & {
  showTaskReminder?: boolean
  onDismissReminder?: () => void
}

export type FullscreenViewProps = {
  timerProps: TimerSlice
  passage: ScripturePassage | null
  artwork: ArtworkProgressState
  reducedMotion: boolean
  breathing: ReturnType<typeof useBreakTimer>['breathing']
  showBreathing: boolean
  onSkipBreathing: () => void
  nowMs: number
  onExitImmersive: () => void
  onOpenSettings: () => void
}

export function FullscreenView({
  timerProps,
  passage,
  artwork,
  reducedMotion,
  breathing,
  showBreathing,
  onSkipBreathing,
  nowMs,
  onExitImmersive,
  onOpenSettings,
}: FullscreenViewProps) {
  return (
    <div
      className="group/immersive relative flex min-h-full w-full flex-col landscape:flex-row landscape:items-stretch"
      data-testid="fullscreen-view"
    >
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden opacity-40 landscape:w-1/2"
        aria-hidden
      >
        <div className="h-full w-full scale-110">
          <ArtworkReveal progress={artwork} reducedMotion={reducedMotion} />
        </div>
      </div>

      <div className="relative z-10 flex flex-1 flex-col items-center justify-center gap-6 px-4 py-8 landscape:max-w-[50%] landscape:px-8">
        {passage && (
          <ScriptureDisplay
            passage={passage}
            className="max-w-xl border-white/30 bg-abide-ink/30 text-abide-cream backdrop-blur-md [&_cite]:text-abide-mist [&_footer]:text-abide-sage [&_p]:text-abide-cream"
          />
        )}

        <Timer {...timerProps} variant="immersive" />

        {showBreathing && (
          <BoxBreathing
            breathing={breathing}
            nowMs={nowMs}
            onSkip={onSkipBreathing}
            reducedMotion={reducedMotion}
          />
        )}
      </div>

      <div
        className="absolute bottom-0 left-0 right-0 z-20 flex flex-wrap items-center justify-center gap-2 bg-gradient-to-t from-abide-ink/80 to-transparent px-4 pb-6 pt-12 opacity-0 transition-opacity duration-300 focus-within:opacity-100 group-hover/immersive:opacity-100 landscape:left-auto landscape:right-0 landscape:top-0 landscape:h-full landscape:w-48 landscape:flex-col landscape:justify-end landscape:bg-gradient-to-l landscape:pb-8 landscape:pt-8"
        data-testid="immersive-controls"
      >
        <Button
          type="button"
          variant="secondary"
          onClick={onOpenSettings}
          data-testid="immersive-settings"
        >
          Settings
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="text-abide-cream hover:bg-white/10"
          onClick={onExitImmersive}
          data-testid="exit-immersive"
        >
          Exit immersive
        </Button>
      </div>
    </div>
  )
}