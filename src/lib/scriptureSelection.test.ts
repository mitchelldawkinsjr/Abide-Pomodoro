import { describe, expect, it } from 'vitest'
import { SCRIPTURE_PASSAGES } from '@/data/scripturePassages'
import { selectScripturePassage } from '@/lib/scriptureSelection'

describe('scriptureSelection', () => {
  it('bundles at least 30 WEB passages', () => {
    expect(SCRIPTURE_PASSAGES.length).toBeGreaterThanOrEqual(30)
    expect(SCRIPTURE_PASSAGES.every((p) => p.translation === 'WEB')).toBe(true)
  })

  it('keeps the same passage for a fixed seed when lastPassageId updates', () => {
    const first = selectScripturePassage(
      { moment: 'preFocus', lastPassageId: null },
      { seed: 42 },
    )
    const second = selectScripturePassage(
      { moment: 'preFocus', lastPassageId: first.id },
      { seed: 42 },
    )
    expect(second.id).toBe(first.id)
  })

  it('does not immediately repeat the previous passage', () => {
    const first = selectScripturePassage(
      { moment: 'break', lastPassageId: null },
      { seed: 1 },
    )
    const second = selectScripturePassage(
      { moment: 'break', lastPassageId: first.id },
      { seed: 2 },
    )
    expect(second.id).not.toBe(first.id)
  })

  it('picks from theme pools for pre-focus and break moments', () => {
    const pre = selectScripturePassage({ moment: 'preFocus', lastPassageId: null }, { seed: 3 })
    const br = selectScripturePassage({ moment: 'break', lastPassageId: null }, { seed: 4 })
    expect(['focus', 'diligence', 'strength', 'trust']).toContain(pre.theme)
    expect(['peace', 'rest', 'trust']).toContain(br.theme)
  })
})