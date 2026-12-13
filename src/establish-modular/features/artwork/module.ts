import type { FeatureModule } from '../../types.ts'

/**
 * Artwork feature: progressive reveal driven by completed focus sessions.
 */
export const artworkModule = {
  id: 'artwork',
  title: 'Progressive artwork',
  owner: 'M2',
  description:
    'Owns the artwork catalog, earned/pending segment accounting, and the reveal components. Progress advances from focus completion events; skip and reset discard pending segments.',
  directory: 'src/features/artwork',
  entry: 'src/features/artwork/index.ts',
  currentPaths: [
    'src/lib/artworkProgress.ts',
    'src/components/ArtworkReveal.tsx',
    'src/components/artwork/CedarMeadowArt.tsx',
    'src/components/artwork/MorningWatersArt.tsx',
    'src/data/artworkCatalog.ts',
  ],
  dependsOn: [],
  usesShared: ['contracts', 'shared-ui', 'design-tokens'],
} as const satisfies FeatureModule
