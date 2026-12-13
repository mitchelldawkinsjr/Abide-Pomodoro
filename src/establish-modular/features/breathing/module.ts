import type { FeatureModule } from '../../types.ts'

/**
 * Breathing feature: box-breathing engine synced to break-timer state.
 */
export const breathingModule = {
  id: 'breathing',
  title: 'Guided breathing',
  owner: 'M2',
  description:
    'Owns the four-phase box-breathing engine, round tracking, and the breathing component. Phase deadlines sync to the break timer through shared contracts.',
  directory: 'src/features/breathing',
  entry: 'src/features/breathing/index.ts',
  currentPaths: [
    'src/lib/breathingEngine.ts',
    'src/components/BoxBreathing.tsx',
    'src/hooks/useBreakTimer.ts',
  ],
  dependsOn: ['timer'],
  usesShared: ['contracts', 'shared-ui', 'design-tokens'],
} as const satisfies FeatureModule
