import type { FeatureModule } from '../../types.ts'

/**
 * Timer feature: phase machine, deadline handling, and completion events.
 * Emits `TimerCompletionEvent`s; it does not credit tasks or artwork itself.
 */
export const timerModule = {
  id: 'timer',
  title: 'Pomodoro timer',
  owner: 'M1',
  description:
    'Owns idle/ready/focus/break/paused transitions, deadline recovery, and completion events. Other features react to completion events through shared contracts rather than timer internals.',
  directory: 'src/features/timer',
  entry: 'src/features/timer/index.ts',
  currentPaths: [
    'src/hooks/usePomodoroTimer.ts',
    'src/hooks/useBreakTimer.ts',
    'src/components/Timer.tsx',
    'src/lib/pomodoroState.ts',
  ],
  dependsOn: [],
  usesShared: ['contracts', 'shared-ui', 'storage', 'design-tokens'],
} as const satisfies FeatureModule
