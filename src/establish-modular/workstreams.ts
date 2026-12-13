import type { WorkstreamId, WorkstreamSummary } from './types.ts'

/**
 * Ownership map for the SEOS workstreams.
 *
 * The architecture document (`docs/contracts/ESTABLISH-MODULAR.md`) renders
 * this table for humans; the checker verifies feature ownership against
 * `FEATURE_OWNERS` in `src/lib/contracts.ts`.
 */
export const WORKSTREAMS = {
  M0: {
    id: 'M0',
    title: 'Foundation and shared architecture',
    owns: 'repository tooling, shared contracts, persistence adapter, app shell, design tokens, modular architecture',
  },
  M1: {
    id: 'M1',
    title: 'Timer and tasks',
    owns: 'timer state machine, task lifecycle, completion crediting',
  },
  M2: {
    id: 'M2',
    title: 'Scripture, breathing, artwork',
    owns: 'offline Scripture bundle, breathing runtime, artwork progression and reveal',
  },
  M3: {
    id: 'M3',
    title: 'Integrated PWA experience',
    owns: 'settings UI, cross-feature integration, PWA installation, wake lock, audio, fullscreen',
  },
  M4: {
    id: 'M4',
    title: 'Release validation',
    owns: 'release checklist, deployment, browser and device verification',
  },
} as const satisfies Record<WorkstreamId, WorkstreamSummary>
