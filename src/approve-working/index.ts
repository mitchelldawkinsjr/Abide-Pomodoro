/**
 * Public entry point for the M0 working-brand approval gate.
 *
 * Consumers should import from `@/approve-working` (or this file directly from
 * framework-free tooling) rather than reading the markdown contract.
 */
export type * from './types.ts'
export { WORKING_BRAND_APPROVAL } from './approval.ts'
export {
  REQUIRED_DECISION_IDS,
  REQUIRED_IN_SCOPE_IDS,
  REQUIRED_OUT_OF_SCOPE_IDS,
  REQUIRED_PALETTE_TOKENS,
  REQUIRED_SHAPE_TOKENS,
  REQUIRED_TYPOGRAPHY_TOKENS,
  assertWorkingBrandApproved,
  canFinalizePublicBranding,
  isWorkingBrandApprovalComplete,
  validateWorkingBrandApproval,
} from './validate.ts'
