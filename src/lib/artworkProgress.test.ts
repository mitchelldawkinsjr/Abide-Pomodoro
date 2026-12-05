import { describe, expect, it } from 'vitest'
import {
  applyArtworkOnCompletion,
  commitPendingSegments,
  discardUnearnedProgress,
  resetAfterFullReveal,
  visibleSegmentCount,
} from '@/lib/artworkProgress'
import { getArtworkById } from '@/data/artworkCatalog'

const asset = getArtworkById('nature-1')

describe('artworkProgress', () => {
  it('reveals four segments across four completed focus journeys', () => {
    let progress = { artworkId: 'nature-1', earnedSegments: 0, pendingSegments: 0 }
    for (let i = 0; i < 4; i++) {
      progress = applyArtworkOnCompletion(progress, 'focus', asset)
      expect(progress.pendingSegments).toBe(1)
      progress = applyArtworkOnCompletion(progress, 'shortBreak', asset)
    }
    expect(progress.earnedSegments).toBe(4)
    expect(visibleSegmentCount(progress, asset)).toBe(4)
  })

  it('discards pending segments on skip without crediting false progress', () => {
    let progress = { artworkId: 'nature-1', earnedSegments: 1, pendingSegments: 1 }
    progress = discardUnearnedProgress(progress)
    expect(progress).toEqual({ artworkId: 'nature-1', earnedSegments: 1, pendingSegments: 0 })
  })

  it('restores persisted earned segments and clears pending on commit', () => {
    const progress = commitPendingSegments(
      { artworkId: 'nature-1', earnedSegments: 2, pendingSegments: 1 },
      asset,
    )
    expect(progress).toEqual({ artworkId: 'nature-1', earnedSegments: 3, pendingSegments: 0 })
  })

  it('resets after a full reveal when a new journey starts', () => {
    const progress = resetAfterFullReveal(
      { artworkId: 'nature-1', earnedSegments: 4, pendingSegments: 0 },
      asset,
    )
    expect(progress.earnedSegments).toBe(0)
  })
})