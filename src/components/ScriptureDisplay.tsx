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
        'w-full max-w-lg rounded-[var(--radius-abide)] border border-abide-sage/20 bg-white/60 p-6 text-center shadow-[var(--shadow-abide-soft)]',
        className,
      ].join(' ')}
      cite={passage.reference}
      data-testid="scripture-display"
    >
      <p className="font-[family-name:var(--font-abide-serif)] text-lg leading-relaxed text-abide-forest">
        &ldquo;{passage.text}&rdquo;
      </p>
      <footer className="mt-4 text-sm text-abide-moss">
        <cite className="font-medium not-italic text-abide-forest">{passage.reference}</cite>
        <span className="mx-2" aria-hidden>
          ·
        </span>
        <span>{SCRIPTURE_ATTRIBUTION.label}</span>
      </footer>
    </blockquote>
  )
}