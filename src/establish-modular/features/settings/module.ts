import type { FeatureModule } from '../../types.ts'

/**
 * Settings feature: user-configurable durations, sound, breathing, artwork,
 * and wake-lock preferences.
 */
export const settingsModule = {
  id: 'settings',
  title: 'Settings',
  owner: 'M3',
  description:
    'Owns the settings panel and preference editing. Reads and writes `SettingsState` through the shared contract and persistence boundary; it does not redefine duration defaults.',
  directory: 'src/features/settings',
  entry: 'src/features/settings/index.ts',
  currentPaths: ['src/components/Settings.tsx'],
  dependsOn: ['artwork'],
  usesShared: ['contracts', 'shared-ui', 'storage', 'design-tokens'],
} as const satisfies FeatureModule
