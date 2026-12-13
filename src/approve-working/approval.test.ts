import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  REQUIRED_IN_SCOPE_IDS,
  REQUIRED_OUT_OF_SCOPE_IDS,
  REQUIRED_PALETTE_TOKENS,
  REQUIRED_SHAPE_TOKENS,
  REQUIRED_TYPOGRAPHY_TOKENS,
  WORKING_BRAND_APPROVAL,
  assertWorkingBrandApproved,
  canFinalizePublicBranding,
  validateWorkingBrandApproval,
} from './index'

const { signoff } = JSON.parse(
  readFileSync(
    resolve(process.cwd(), 'tests/fixtures/approve-working/cases.json'),
    'utf8',
  ),
) as { signoff: Record<string, string> }

const designTokensCss = readFileSync(
  resolve(process.cwd(), 'src/index.css'),
  'utf8',
)

interface MutableScopeItem {
  id: string
  label: string
  milestone: string
}

interface MutableApproval {
  status: string
  publicBranding: { finalized: boolean }
  decisions: {
    workingName: { name: string; tagline: string }
    visualDirection?: {
      palette: Array<{ token: string; hex: string }>
    }
    mvpScope: {
      inScope: MutableScopeItem[]
      outOfScope: MutableScopeItem[]
    }
  }
}

function cloneApproval(): MutableApproval {
  return structuredClone({
    ...WORKING_BRAND_APPROVAL,
    status: 'approved',
    approval: signoff,
  }) as unknown as MutableApproval
}

function issueCodes(value: unknown): string[] {
  return validateWorkingBrandApproval(value, { designTokensCss }).map(
    (issue) => issue.code,
  )
}

describe('working brand approval', () => {
  it('proposes the working name and shipped tagline', () => {
    expect(WORKING_BRAND_APPROVAL.decisions.workingName.name).toBe('Abide')
    expect(WORKING_BRAND_APPROVAL.decisions.workingName.tagline).toBe(
      'Focus with purpose. Rest in His presence.',
    )
  })

  it('contains exactly the three required decisions', () => {
    expect(WORKING_BRAND_APPROVAL.schemaVersion).toBe(1)
    expect(WORKING_BRAND_APPROVAL.status).toBe('draft')
    const ids = Object.values(WORKING_BRAND_APPROVAL.decisions).map(
      (decision) => decision.id,
    )
    expect(ids).toEqual(['working-name', 'visual-direction', 'mvp-scope'])
  })

  it('is refused until the owner signs off, and passes once they do', () => {
    expect(issueCodes(WORKING_BRAND_APPROVAL)).toEqual([
      'approval-status',
      'approval-missing',
    ])
    expect(() => {
      assertWorkingBrandApproved()
    }).toThrow('approval-status')
    expect(issueCodes(cloneApproval())).toEqual([])
  })

  it('keeps the visual direction aligned with the shared CSS tokens', () => {
    const { palette, typography, shape } =
      WORKING_BRAND_APPROVAL.decisions.visualDirection

    for (const token of REQUIRED_PALETTE_TOKENS) {
      const entry = palette.find((candidate) => candidate.token === token)
      expect(entry, token).toBeDefined()
      if (!entry) throw new Error(`missing palette token ${token}`)
      expect(designTokensCss).toContain(`${token}: ${entry.hex}`)
    }
    for (const token of REQUIRED_TYPOGRAPHY_TOKENS) {
      expect(typography.some((entry) => entry.token === token), token).toBe(true)
      expect(designTokensCss).toContain(`${token}:`)
    }
    expect(designTokensCss).toContain(`${shape.radiusToken}:`)
    expect(designTokensCss).toContain(`${shape.shadowToken}:`)
    expect(REQUIRED_SHAPE_TOKENS).toContain(shape.radiusToken)
    expect(REQUIRED_SHAPE_TOKENS).toContain(shape.shadowToken)
  })

  it('covers the V1 capabilities and defers post-V1 work without overlap', () => {
    const { inScope, outOfScope } = WORKING_BRAND_APPROVAL.decisions.mvpScope
    const inIds = inScope.map((item) => item.id)
    const outIds = outOfScope.map((item) => item.id)

    for (const id of REQUIRED_IN_SCOPE_IDS) {
      expect(inIds, id).toContain(id)
    }
    for (const id of REQUIRED_OUT_OF_SCOPE_IDS) {
      expect(outIds, id).toContain(id)
    }
    for (const id of inIds) {
      expect(outIds, id).not.toContain(id)
    }
    for (const item of inScope) {
      expect(item.milestone, item.id).not.toBe('post-v1')
    }
    for (const item of outOfScope) {
      expect(item.milestone, item.id).toBe('post-v1')
    }
  })

  it('does not finalize public branding at this gate', () => {
    expect(WORKING_BRAND_APPROVAL.publicBranding.finalized).toBe(false)
    expect(WORKING_BRAND_APPROVAL.publicBranding.finalizationRequires).toBe(
      'separate-owner-signoff',
    )
    expect(canFinalizePublicBranding()).toBe(false)

    const finalized = {
      ...WORKING_BRAND_APPROVAL,
      status: 'approved' as const,
      publicBranding: {
        ...WORKING_BRAND_APPROVAL.publicBranding,
        finalized: true,
      },
    }
    expect(canFinalizePublicBranding(finalized)).toBe(true)
  })

  it('rejects a draft approval and premature public branding', () => {
    const draft = cloneApproval()
    draft.status = 'draft'
    expect(issueCodes(draft)).toContain('approval-status')

    const premature = cloneApproval()
    premature.publicBranding.finalized = true
    expect(issueCodes(premature)).toContain(
      'public-branding-finalized-before-approval',
    )
  })

  it('refuses an "approved" record that cites no owner comment', () => {
    const uncited = {
      ...WORKING_BRAND_APPROVAL,
      status: 'approved',
      approval: {
        approvedBy: '@mitchelldawkinsjr',
        approvedAt: '2026-12-13',
        approvedVia: 'SEOS M0 milestone brief (hub issue #1, work thread #9)',
        recordedBy: 'SEOS workstream H',
      },
    }
    expect(issueCodes(uncited)).toContain('approval-provenance')
    expect(() => {
      assertWorkingBrandApproved(uncited)
    }).toThrow('approval-provenance')
  })

  it('rejects an unexpected decision block', () => {
    const extra = cloneApproval() as unknown as {
      decisions: Record<string, unknown>
    }
    extra.decisions.extraDecision = {
      id: 'extra',
      note: 'Not approved by this gate',
    }
    expect(issueCodes(extra)).toContain('decision-unexpected:extraDecision')
  })

  it('rejects a missing decision, palette drift, and scope overlap', () => {
    const missing = cloneApproval()
    delete missing.decisions.visualDirection
    expect(issueCodes(missing)).toContain('decision-missing:visual-direction')

    const drift = cloneApproval()
    const visual = drift.decisions.visualDirection
    if (!visual) throw new Error('expected visual direction in clone')
    visual.palette[0].hex = '#000000'
    expect(issueCodes(drift)).toContain(
      'palette-token-mismatch:--color-abide-forest',
    )

    const overlap = cloneApproval()
    overlap.decisions.mvpScope.inScope.push({
      id: 'accounts-sync',
      label: 'Accounts and sync',
      milestone: 'M3',
    })
    expect(issueCodes(overlap)).toContain('scope-overlap:accounts-sync')
  })
})
