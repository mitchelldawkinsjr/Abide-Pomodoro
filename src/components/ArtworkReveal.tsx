import { getArtworkById } from '@/data/artworkCatalog'
import { CedarMeadowArt } from '@/components/artwork/CedarMeadowArt'
import { MorningWatersArt } from '@/components/artwork/MorningWatersArt'
import type { ArtworkProgressState } from '@/lib/contracts'
import { visibleSegmentCount } from '@/lib/artworkProgress'

export type ArtworkRevealProps = {
  progress: ArtworkProgressState
  reducedMotion?: boolean
}

export function ArtworkReveal({ progress, reducedMotion = false }: ArtworkRevealProps) {
  const asset = getArtworkById(progress.artworkId)
  const segments = visibleSegmentCount(progress, asset)
  const complete = segments >= asset.segmentCount

  return (
    <section
      className="w-full max-w-lg overflow-hidden rounded-[var(--radius-abide)] border border-abide-sage/25 bg-white/70 shadow-[var(--shadow-abide-soft)]"
      aria-labelledby="artwork-heading"
      data-testid="artwork-reveal"
    >
      <div className="px-6 pt-5">
        <h2
          id="artwork-heading"
          className="font-[family-name:var(--font-abide-serif)] text-lg font-semibold text-abide-forest"
        >
          {asset.title}
        </h2>
        <p className="text-sm text-abide-moss">
          {complete
            ? 'Journey complete — a full painting revealed.'
            : `${String(segments)} of ${String(asset.segmentCount)} segments revealed`}
        </p>
      </div>
      <div
        className={[
          'mx-4 mb-5 mt-3 aspect-[4/3] overflow-hidden rounded-lg bg-abide-mist/40',
          reducedMotion ? '' : 'transition-opacity duration-500',
        ].join(' ')}
      >
        {progress.artworkId === 'nature-2' ? (
          <CedarMeadowArt visibleSegments={segments} />
        ) : (
          <MorningWatersArt visibleSegments={segments} />
        )}
      </div>
    </section>
  )
}