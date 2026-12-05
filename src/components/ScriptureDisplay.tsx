import { SCRIPTURE_ATTRIBUTION } from '@/data/scriptureAttribution'
import type { ScripturePassage } from '@/lib/contracts'

export type ScriptureDisplayProps = {
  passage: ScripturePassage
  className?: string
}

export function ScriptureDisplay({ passage, className = '' }: ScriptureDisplayProps) {
  return (
    <blockquote
      className={[
        'flex w-full max-w-lg min-h-[11rem] flex-col justify-center rounded-[var(--radius-abide)] border border-abide-sage/20 bg-white/60 p-6 text-center shadow-[var(--shadow-abide-soft)] sm:min-h-[10rem]',
        className,
      ].join(' ')}
      cite={passage.reference}
      data-testid="scripture-display"
    >
      <p className="text-balance font-[family-name:var(--font-abide-serif)] text-lg leading-relaxed text-abide-forest">
        &ldquo;{passage.text}&rdquo;
      </p>
      <footer className="mt-4 text-sm text-abide-moss">
        <cite className="font-[family-name:var(--font-abide-serif)] font-medium not-italic text-abide-forest">
          {passage.reference}
        </cite>
        <span className="mx-2" aria-hidden>
          ·
        </span>
        <span>{SCRIPTURE_ATTRIBUTION.label}</span>
      </footer>
    </blockquote>
  )
}