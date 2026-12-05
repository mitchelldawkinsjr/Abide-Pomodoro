import type { ArtworkAsset } from '@/lib/contracts'

export const ARTWORK_CATALOG: ArtworkAsset[] = [
  {
    id: 'nature-1',
    title: 'Morning over still waters',
    segmentCount: 4,
  },
  {
    id: 'nature-2',
    title: 'Cedar meadow path',
    segmentCount: 4,
  },
]

export function getArtworkById(id: string): ArtworkAsset {
  return ARTWORK_CATALOG.find((a) => a.id === id) ?? ARTWORK_CATALOG[0]!
}