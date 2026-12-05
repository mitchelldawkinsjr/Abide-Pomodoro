import type { ArtworkAsset, ArtworkProgressState, TimerCompletionKind } from '@/lib/contracts'
import { getArtworkById } from '@/data/artworkCatalog'

export function applyArtworkOnCompletion(
  progress: ArtworkProgressState,
  kind: TimerCompletionKind,
  asset: ArtworkAsset,
): ArtworkProgressState {
  if (kind === 'focus') {
    const room = asset.segmentCount - progress.earnedSegments - progress.pendingSegments
    if (room <= 0) return progress
    return { ...progress, pendingSegments: progress.pendingSegments + 1 }
  }
  if (kind === 'shortBreak' || kind === 'longBreak') {
    return commitPendingSegments(progress, asset)
  }
  return progress
}

export function commitPendingSegments(
  progress: ArtworkProgressState,
  asset: ArtworkAsset,
): ArtworkProgressState {
  const earned = Math.min(
    asset.segmentCount,
    progress.earnedSegments + progress.pendingSegments,
  )
  return { ...progress, earnedSegments: earned, pendingSegments: 0 }
}

export function discardUnearnedProgress(progress: ArtworkProgressState): ArtworkProgressState {
  if (progress.pendingSegments === 0) return progress
  return { ...progress, pendingSegments: 0 }
}

/** After a full journey reveal, start fresh segments for the same artwork. */
export function resetAfterFullReveal(
  progress: ArtworkProgressState,
  asset: ArtworkAsset,
): ArtworkProgressState {
  if (progress.earnedSegments < asset.segmentCount) return progress
  return { ...progress, earnedSegments: 0, pendingSegments: 0 }
}

export function syncArtworkId(
  progress: ArtworkProgressState,
  selectedArtworkId: string,
): ArtworkProgressState {
  if (progress.artworkId === selectedArtworkId) return progress
  return {
    artworkId: selectedArtworkId,
    earnedSegments: 0,
    pendingSegments: 0,
  }
}

export function visibleSegmentCount(
  progress: ArtworkProgressState,
  asset: ArtworkAsset,
): number {
  return Math.min(asset.segmentCount, progress.earnedSegments + progress.pendingSegments)
}

export function resolveArtworkAsset(artworkId: string): ArtworkAsset {
  return getArtworkById(artworkId)
}