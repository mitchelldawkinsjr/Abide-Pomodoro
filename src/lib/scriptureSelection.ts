import type {
  ScripturePassage,
  ScripturePresentationContext,
  ScriptureTheme,
} from '@/lib/contracts'
import { SCRIPTURE_PASSAGES } from '@/data/scripturePassages'

const THEME_FOR_MOMENT: Record<
  ScripturePresentationContext['moment'],
  readonly ScriptureTheme[]
> = {
  preFocus: ['focus', 'diligence', 'strength', 'trust'],
  break: ['peace', 'rest', 'trust', 'peace'],
}

export function passagesForThemes(themes: readonly ScriptureTheme[]): ScripturePassage[] {
  const set = new Set(themes)
  return SCRIPTURE_PASSAGES.filter((p) => set.has(p.theme))
}

function passageAtIndex(pool: ScripturePassage[], index: number): ScripturePassage {
  if (pool.length === 0) {
    throw new Error('Scripture pool is empty')
  }
  return pool[index % pool.length]
}

/** Deterministic shuffle seed from context for stable tests when seed is passed. */
export function hashString(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) | 0
  }
  return Math.abs(h)
}

export function selectScripturePassage(
  context: ScripturePresentationContext,
  options?: { seed?: number },
): ScripturePassage {
  const pool = passagesForThemes(THEME_FOR_MOMENT[context.moment])
  const seed =
    options?.seed ??
    hashString(`${context.moment}:${context.lastPassageId ?? 'none'}:${String(Date.now())}`)

  // Timer-bound seeds must stay stable for a phase key even after lastPassageId updates.
  if (options?.seed !== undefined) {
    return passageAtIndex(pool, seed)
  }

  const candidates = pool.filter((p) => p.id !== context.lastPassageId)
  const list = candidates.length > 0 ? candidates : pool
  return passageAtIndex(list, seed)
}

export function scriptureForTimerPhase(
  phase: string,
  lastPassageId: string | null,
  seed?: number,
): { passage: ScripturePassage; moment: ScripturePresentationContext['moment'] } | null {
  if (phase === 'ready') {
    return {
      moment: 'preFocus',
      passage: selectScripturePassage({ moment: 'preFocus', lastPassageId }, { seed }),
    }
  }
  if (phase === 'shortBreak' || phase === 'longBreak' || phase === 'paused') {
    const moment = phase === 'paused' ? 'break' : 'break'
    return {
      moment,
      passage: selectScripturePassage({ moment, lastPassageId }, { seed }),
    }
  }
  return null
}