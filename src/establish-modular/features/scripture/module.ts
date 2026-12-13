import type { FeatureModule } from '../../types.ts'

/**
 * Scripture feature: bundled passages, attribution, and display presentation.
 * Selection is derived from the current timer phase and last shown passage.
 */
export const scriptureModule = {
  id: 'scripture',
  title: 'Scripture',
  owner: 'M2',
  description:
    'Owns the offline World English Bible passage bundle, attribution, deterministic selection, and the Scripture display component. Avoids immediate repeats via the persisted last passage id.',
  directory: 'src/features/scripture',
  entry: 'src/features/scripture/index.ts',
  currentPaths: [
    'src/lib/scriptureSelection.ts',
    'src/components/ScriptureDisplay.tsx',
    'src/data/scripturePassages.ts',
    'src/data/scriptureAttribution.ts',
  ],
  dependsOn: [],
  usesShared: ['contracts', 'shared-ui', 'design-tokens'],
} as const satisfies FeatureModule
