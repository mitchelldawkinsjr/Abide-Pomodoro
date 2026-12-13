/**
 * Types for the M0 working-brand approval record.
 *
 * This module is type-only so plain Node (native TypeScript type stripping)
 * can load the approval module and its check without a build step.
 */

/** SEOS milestone that owns a capability. */
export type MilestoneId = 'M0' | 'M1' | 'M2' | 'M3' | 'M4'

/** Work that is explicitly deferred beyond the V1 MVP. */
export type ScopeMilestone = MilestoneId | 'post-v1'

/** Stable ids for the three decisions this gate approves. */
export type ApprovalDecisionId = 'working-name' | 'visual-direction' | 'mvp-scope'

/** Draft records are not allowed to unblock public branding. */
export type ApprovalStatus = 'approved' | 'draft'

/** Who approved which gate, when, and how the approval was recorded. */
export interface ApprovalSignoff {
  /** Repository owner handle, for example `@mitchelldawkinsjr`. */
  readonly approvedBy: string
  /** Calendar date of the owner approval in ISO `YYYY-MM-DD` form. */
  readonly approvedAt: string
  /** Permalink to the owner's issue or PR comment that gave the approval. */
  readonly approvedVia: string
  /** Agent or workstream that transcribed the approval into this record. */
  readonly recordedBy: string
}

/**
 * Public branding is a separate, later gate. This record may only approve the
 * *working* name and visual direction.
 */
export interface PublicBrandingGate {
  /** Must be `false` until a separate owner sign-off finalizes public branding. */
  readonly finalized: boolean
  /** The only supported path to finalization. */
  readonly finalizationRequires: 'separate-owner-signoff'
  /** Plain-language reminder of what this gate does and does not approve. */
  readonly note: string
}

/** D1 — the working product name and its user-facing tagline. */
export interface WorkingNameDecision {
  readonly id: 'working-name'
  readonly name: string
  readonly tagline: string
  /** How the name may be used while branding is still provisional. */
  readonly usage: string
  readonly rationale: string
}

/** One design token and the palette role it plays. */
export interface PaletteEntry {
  readonly token: string
  readonly hex: string
  readonly role: string
}

/** One typography token and where it applies. */
export interface TypographyEntry {
  readonly token: string
  readonly role: string
}

/** Shared shape tokens used by cards, controls, and surfaces. */
export interface ShapeDirection {
  readonly radiusToken: string
  readonly shadowToken: string
}

/** Motion guidance, including the reduced-motion contract. */
export interface MotionDirection {
  readonly principle: string
  readonly reducedMotion: string
}

/** D2 — the initial visual direction implemented by the shared design tokens. */
export interface VisualDirectionDecision {
  readonly id: 'visual-direction'
  readonly title: string
  readonly summary: string
  readonly palette: readonly PaletteEntry[]
  readonly typography: readonly TypographyEntry[]
  readonly shape: ShapeDirection
  readonly motion: MotionDirection
  readonly imagery: string
  readonly accessibility: readonly string[]
}

/** One capability inside or outside the approved V1 MVP. */
export interface MvpScopeItem {
  readonly id: string
  readonly label: string
  readonly milestone: ScopeMilestone
}

/** D3 — the approved V1 MVP boundary. */
export interface MvpScopeDecision {
  readonly id: 'mvp-scope'
  readonly inScope: readonly MvpScopeItem[]
  readonly outOfScope: readonly MvpScopeItem[]
}

/** The complete owner approval record checked into the repository. */
export interface WorkingBrandApproval {
  readonly schemaVersion: 1
  readonly status: ApprovalStatus
  /** `null` until the owner signs off. */
  readonly approval: ApprovalSignoff | null
  readonly publicBranding: PublicBrandingGate
  readonly decisions: {
    readonly workingName: WorkingNameDecision
    readonly visualDirection: VisualDirectionDecision
    readonly mvpScope: MvpScopeDecision
  }
}

/** A problem found while validating an approval record. */
export interface ApprovalValidationIssue {
  /** Stable machine code used by tests and fixtures. */
  readonly code: string
  readonly message: string
}

/** Inputs the validator needs from the repository. */
export interface ApprovalValidationOptions {
  /** Contents of `src/index.css`; enables design-token agreement checks. */
  readonly designTokensCss?: string
}
