import type { ContractId } from './types'
import { SCHEMA_VERSION } from './types'

/**
 * Supported version per contract. All contracts start at v1; each may move
 * independently once a breaking change is agreed and a migration is shipped.
 */
export const CONTRACT_VERSIONS = {
  settings: SCHEMA_VERSION,
  tasks: SCHEMA_VERSION,
  completedSessions: SCHEMA_VERSION,
  scriptureEntries: SCHEMA_VERSION,
  breathingPreferences: SCHEMA_VERSION,
  artworkManifest: SCHEMA_VERSION,
  artworkJourneyProgress: SCHEMA_VERSION,
} as const satisfies Record<ContractId, number>

/** Canonical iteration order for registries, docs, and fixture checks. */
export const CONTRACT_IDS = [
  'settings',
  'tasks',
  'completedSessions',
  'scriptureEntries',
  'breathingPreferences',
  'artworkManifest',
  'artworkJourneyProgress',
] as const satisfies readonly ContractId[]

/** File name of the published JSON Schema for a contract. */
export function contractSchemaFile(id: ContractId): string {
  return `${id
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .toLowerCase()}.schema.json`
}

/** Repo-relative path of the published JSON Schema for a contract. */
export function contractSchemaPath(id: ContractId): string {
  return `src/define-versioned/schemas/${contractSchemaFile(id)}`
}

export function isCurrentContractVersion(id: ContractId, version: number): boolean {
  return Number.isInteger(version) && version === CONTRACT_VERSIONS[id]
}
