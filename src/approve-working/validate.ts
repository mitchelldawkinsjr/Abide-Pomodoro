import { WORKING_BRAND_APPROVAL } from './approval.ts'
import type {
  ApprovalValidationIssue,
  ApprovalValidationOptions,
  WorkingBrandApproval,
} from './types.ts'

/** The three decisions that must be present and approved. */
export const REQUIRED_DECISION_IDS: readonly string[] = [
  'working-name',
  'visual-direction',
  'mvp-scope',
]

/** Palette tokens the initial visual direction must define in `src/index.css`. */
export const REQUIRED_PALETTE_TOKENS: readonly string[] = [
  '--color-abide-forest',
  '--color-abide-moss',
  '--color-abide-sage',
  '--color-abide-mist',
  '--color-abide-cream',
  '--color-abide-gold',
  '--color-abide-ink',
]

/** Typography tokens the initial visual direction must define. */
export const REQUIRED_TYPOGRAPHY_TOKENS: readonly string[] = [
  '--font-abide-serif',
  '--font-abide-sans',
]

/** Shape tokens the initial visual direction must define. */
export const REQUIRED_SHAPE_TOKENS: readonly string[] = [
  '--radius-abide',
  '--shadow-abide-soft',
]

/** Capabilities the V1 MVP must include. */
export const REQUIRED_IN_SCOPE_IDS: readonly string[] = [
  'timer',
  'tasks',
  'scripture',
  'breathing',
  'artwork',
  'settings',
  'persistence',
  'offline-install',
  'responsive-shell',
]

/** Work the V1 MVP must explicitly defer. */
export const REQUIRED_OUT_OF_SCOPE_IDS: readonly string[] = [
  'accounts-sync',
  'backend-service',
  'analytics',
  'os-notifications',
  'social-sharing',
  'extra-translations',
  'public-brand-assets',
]

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const APPROVAL_PERMALINK =
  /^https:\/\/github\.com\/mitchelldawkinsjr\/Abide-Pomodoro\/(issues|pull)\/\d+#(issuecomment|pullrequestreview)-\d+$/
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/
const MILESTONES = new Set(['M0', 'M1', 'M2', 'M3', 'M4', 'post-v1'])
const DECISION_KEYS = new Set(['workingName', 'visualDirection', 'mvpScope'])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isUnknownArray(value: unknown): value is unknown[] {
  return Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !ISO_DATE.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  )
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function cssTokenIsDefined(css: string, token: string): boolean {
  return new RegExp(`${escapeRegExp(token)}\\s*:`).test(css)
}

function findCssHex(css: string, token: string): string | null {
  const match = new RegExp(
    `${escapeRegExp(token)}\\s*:\\s*(#[0-9a-fA-F]{6})`,
  ).exec(css)
  return match?.[1] ?? null
}

/**
 * Validate an owner working-brand approval record.
 *
 * The check is deliberately strict: public branding must still be unfinalized,
 * all three decisions must be present, the visual direction must agree with the
 * shared CSS design tokens, and the MVP scope must cover the required
 * capabilities without overlapping its own out-of-scope list.
 */
export function validateWorkingBrandApproval(
  value: unknown,
  options: ApprovalValidationOptions = {},
): ApprovalValidationIssue[] {
  const issues: ApprovalValidationIssue[] = []
  const add = (code: string, message: string): void => {
    issues.push({ code, message })
  }

  if (!isRecord(value)) {
    add('record-invalid', 'Approval record must be an object.')
    return issues
  }

  if (value.schemaVersion !== 1) {
    add('schema-version', 'Approval record schemaVersion must be 1.')
  }
  if (value.status !== 'approved') {
    add('approval-status', 'Approval record status must be "approved".')
  }

  const approval = isRecord(value.approval) ? value.approval : null
  if (!approval) {
    add('approval-missing', 'Owner sign-off block is required.')
  } else {
    if (!isNonEmptyString(approval.approvedBy)) {
      add('approval-owner', 'Owner sign-off must name the approver.')
    }
    if (!isIsoDate(approval.approvedAt)) {
      add('approval-date', 'Owner sign-off must include a valid YYYY-MM-DD date.')
    }
    // The link proves where to look, not who wrote it: a person still checks the author.
    if (
      typeof approval.approvedVia !== 'string' ||
      !APPROVAL_PERMALINK.test(approval.approvedVia)
    ) {
      add('approval-provenance', 'Owner sign-off must link the issue or PR comment that gave it.')
    }
    if (!isNonEmptyString(approval.recordedBy)) {
      add('approval-recorder', 'Owner sign-off must record who transcribed it.')
    }
  }

  const publicBranding = isRecord(value.publicBranding)
    ? value.publicBranding
    : null
  if (!publicBranding) {
    add('public-branding-gate-missing', 'Public branding gate is required.')
  } else {
    if (publicBranding.finalized !== false) {
      add(
        'public-branding-finalized-before-approval',
        'Public branding must remain unfinalized at this working-brand gate.',
      )
    }
    if (publicBranding.finalizationRequires !== 'separate-owner-signoff') {
      add(
        'public-branding-gate-missing',
        'Public branding must require a separate owner sign-off.',
      )
    }
    if (!isNonEmptyString(publicBranding.note)) {
      add('public-branding-note-missing', 'Public branding gate needs a note.')
    }
  }

  const decisions = isRecord(value.decisions) ? value.decisions : null
  if (!decisions) {
    add('decisions-missing', 'The three brand decisions are required.')
  } else {
    for (const key of Object.keys(decisions)) {
      if (!DECISION_KEYS.has(key)) {
        add(
          `decision-unexpected:${key}`,
          `Unexpected decision block "${key}"; this gate approves exactly working-name, visual-direction, and mvp-scope.`,
        )
      }
    }
    validateWorkingName(decisions, add)
    validateVisualDirection(decisions, options, add)
    validateMvpScope(decisions, add)
  }

  return issues
}

function validateWorkingName(
  decisions: Record<string, unknown>,
  add: (code: string, message: string) => void,
): void {
  const workingName = isRecord(decisions.workingName)
    ? decisions.workingName
    : null
  if (!workingName) {
    add('decision-missing:working-name', 'Working product name decision is missing.')
    return
  }
  if (workingName.id !== 'working-name') {
    add('decision-id:workingName', 'Working product name decision has the wrong id.')
  }
  if (workingName.name !== 'Abide') {
    add('working-name', 'Approved working product name must be "Abide".')
  }
  if (workingName.tagline !== 'Focus with purpose. Rest in His presence.') {
    add('working-tagline', 'Approved tagline does not match the shipped tagline.')
  }
  if (!isNonEmptyString(workingName.usage)) {
    add('working-name-usage', 'Working product name needs usage guidance.')
  }
  if (!isNonEmptyString(workingName.rationale)) {
    add('working-name-rationale', 'Working product name needs a rationale.')
  }
}

function validateVisualDirection(
  decisions: Record<string, unknown>,
  options: ApprovalValidationOptions,
  add: (code: string, message: string) => void,
): void {
  const visual = isRecord(decisions.visualDirection)
    ? decisions.visualDirection
    : null
  if (!visual) {
    add(
      'decision-missing:visual-direction',
      'Initial visual direction decision is missing.',
    )
    return
  }
  if (visual.id !== 'visual-direction') {
    add('decision-id:visualDirection', 'Visual direction decision has the wrong id.')
  }
  if (!isNonEmptyString(visual.title)) {
    add('visual-direction-title', 'Visual direction needs a title.')
  }
  if (!isNonEmptyString(visual.summary)) {
    add('visual-direction-summary', 'Visual direction needs a summary.')
  }
  if (!isNonEmptyString(visual.imagery)) {
    add('visual-direction-imagery', 'Visual direction needs imagery guidance.')
  }

  const css = options.designTokensCss
  const palette = isUnknownArray(visual.palette) ? visual.palette : null
  if (!palette) {
    add('palette-missing', 'Visual direction palette is required.')
  } else {
    const tokens = new Set<string>()
    for (const entry of palette) {
      if (!isRecord(entry)) {
        add('palette-entry-invalid', 'Every palette entry must be an object.')
        continue
      }
      const token = entry.token
      const hex = entry.hex
      if (!isNonEmptyString(token) || !isNonEmptyString(hex)) {
        add('palette-entry-invalid', 'Palette entries need string token and hex values.')
        continue
      }
      if (tokens.has(token)) {
        add(`palette-duplicate:${token}`, `Duplicate palette token "${token}".`)
      }
      tokens.add(token)
      if (!HEX_COLOR.test(hex)) {
        add(`palette-hex-invalid:${token}`, `Palette token "${token}" needs a six-digit hex color.`)
      }
      if (css) {
        const cssHex = findCssHex(css, token)
        if (cssHex === null) {
          add(`design-token-missing:${token}`, `Design token "${token}" is missing from src/index.css.`)
        } else if (cssHex.toLowerCase() !== hex.toLowerCase()) {
          add(
            `palette-token-mismatch:${token}`,
            `Palette token "${token}" is ${hex} but src/index.css defines ${cssHex}.`,
          )
        }
      }
    }
    for (const token of REQUIRED_PALETTE_TOKENS) {
      if (!tokens.has(token)) {
        add(`palette-token-missing:${token}`, `Required palette token "${token}" is missing.`)
      }
    }
  }

  const typography = isUnknownArray(visual.typography) ? visual.typography : null
  if (!typography) {
    add('typography-missing', 'Visual direction typography is required.')
  } else {
    const tokens = new Set<string>()
    for (const entry of typography) {
      if (!isRecord(entry)) {
        add('typography-entry-invalid', 'Every typography entry must be an object.')
        continue
      }
      const token = entry.token
      if (!isNonEmptyString(token) || !isNonEmptyString(entry.role)) {
        add('typography-entry-invalid', 'Typography entries need string token and role values.')
        continue
      }
      if (tokens.has(token)) {
        add(`typography-duplicate:${token}`, `Duplicate typography token "${token}".`)
      }
      tokens.add(token)
      if (css && !cssTokenIsDefined(css, token)) {
        add(`design-token-missing:${token}`, `Design token "${token}" is missing from src/index.css.`)
      }
    }
    for (const token of REQUIRED_TYPOGRAPHY_TOKENS) {
      if (!tokens.has(token)) {
        add(`typography-token-missing:${token}`, `Required typography token "${token}" is missing.`)
      }
    }
  }

  const shape = isRecord(visual.shape) ? visual.shape : null
  if (!shape) {
    add('shape-missing', 'Visual direction shape tokens are required.')
  } else {
    for (const token of REQUIRED_SHAPE_TOKENS) {
      const declared = Object.values(shape).includes(token)
      if (!declared) {
        add(`shape-token-missing:${token}`, `Shape token "${token}" is not declared.`)
      }
      if (css && !cssTokenIsDefined(css, token)) {
        add(`design-token-missing:${token}`, `Design token "${token}" is missing from src/index.css.`)
      }
    }
  }

  const motion = isRecord(visual.motion) ? visual.motion : null
  if (!motion) {
    add('motion-missing', 'Visual direction motion guidance is required.')
  } else {
    if (!isNonEmptyString(motion.principle)) {
      add('motion-principle', 'Motion guidance needs a principle.')
    }
    if (!isNonEmptyString(motion.reducedMotion)) {
      add('motion-reduced', 'Motion guidance must cover prefers-reduced-motion.')
    }
  }

  const accessibility = isUnknownArray(visual.accessibility)
    ? visual.accessibility
    : null
  if (!accessibility || accessibility.length < 3) {
    add('accessibility-missing', 'Visual direction must record at least three accessibility rules.')
  } else {
    for (const rule of accessibility) {
      if (!isNonEmptyString(rule)) {
        add('accessibility-invalid', 'Accessibility rules must be non-empty strings.')
      }
    }
  }
}

interface ScopeValidation {
  readonly ids: readonly string[]
}

function validateMvpScope(
  decisions: Record<string, unknown>,
  add: (code: string, message: string) => void,
): void {
  const mvp = isRecord(decisions.mvpScope) ? decisions.mvpScope : null
  if (!mvp) {
    add('decision-missing:mvp-scope', 'MVP scope decision is missing.')
    return
  }
  if (mvp.id !== 'mvp-scope') {
    add('decision-id:mvpScope', 'MVP scope decision has the wrong id.')
  }

  const inScope = validateScopeList(mvp.inScope, 'in-scope', add)
  const outOfScope = validateScopeList(mvp.outOfScope, 'out-of-scope', add)

  if (inScope) {
    for (const id of REQUIRED_IN_SCOPE_IDS) {
      if (!inScope.ids.includes(id)) {
        add(`mvp-in-scope-missing:${id}`, `V1 MVP must include "${id}".`)
      }
    }
  }
  if (outOfScope) {
    for (const id of REQUIRED_OUT_OF_SCOPE_IDS) {
      if (!outOfScope.ids.includes(id)) {
        add(`mvp-out-of-scope-missing:${id}`, `V1 MVP must explicitly defer "${id}".`)
      }
    }
  }
  if (inScope && outOfScope) {
    for (const id of inScope.ids) {
      if (outOfScope.ids.includes(id)) {
        add(`scope-overlap:${id}`, `"${id}" cannot be both in and out of V1 scope.`)
      }
    }
  }
}

function validateScopeList(
  value: unknown,
  label: 'in-scope' | 'out-of-scope',
  add: (code: string, message: string) => void,
): ScopeValidation | null {
  if (!isUnknownArray(value)) {
    add(`mvp-${label}-missing`, `MVP ${label} list is required.`)
    return null
  }

  const ids: string[] = []
  for (const item of value) {
    if (!isRecord(item)) {
      add(`scope-item-invalid:${label}`, `Every ${label} item must be an object.`)
      continue
    }
    const id = item.id
    const milestone = item.milestone
    if (!isNonEmptyString(id) || !isNonEmptyString(item.label)) {
      add(`scope-item-invalid:${label}`, `Every ${label} item needs string id and label.`)
      continue
    }
    if (ids.includes(id)) {
      add(`scope-duplicate:${id}`, `Duplicate ${label} id "${id}".`)
    }
    ids.push(id)
    if (!isNonEmptyString(milestone) || !MILESTONES.has(milestone)) {
      add(`scope-milestone:${id}`, `Scope item "${id}" has an unknown milestone.`)
    } else if (label === 'in-scope' && milestone === 'post-v1') {
      add(`scope-milestone:${id}`, `In-scope item "${id}" cannot target post-v1.`)
    } else if (label === 'out-of-scope' && milestone !== 'post-v1') {
      add(`scope-milestone:${id}`, `Out-of-scope item "${id}" must target post-v1.`)
    }
  }

  return {
    ids,
  }
}

/** True when the record passes every structural and scope gate. */
export function isWorkingBrandApprovalComplete(
  value: unknown,
  options: ApprovalValidationOptions = {},
): boolean {
  return validateWorkingBrandApproval(value, options).length === 0
}

/**
 * Throw when the owner approval record is incomplete, unapproved, or claims to
 * finalize public branding prematurely.
 */
export function assertWorkingBrandApproved(
  value: unknown = WORKING_BRAND_APPROVAL,
): asserts value is WorkingBrandApproval {
  const issues = validateWorkingBrandApproval(value)
  if (issues.length > 0) {
    const codes = issues.map((issue) => issue.code).join(', ')
    throw new Error(`Working brand approval is incomplete: ${codes}`)
  }
}

/**
 * Whether this record authorizes final public branding.
 *
 * It never does on its own: the working-brand gate records
 * `publicBranding.finalized: false`, and finalization requires a separate
 * owner sign-off.
 */
export function canFinalizePublicBranding(
  record: WorkingBrandApproval = WORKING_BRAND_APPROVAL,
): boolean {
  return record.publicBranding.finalized && record.status === 'approved'
}
