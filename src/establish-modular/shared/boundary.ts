import type {
  SharedBoundary,
  SharedComponentBoundary,
} from '../types.ts'

/**
 * The shared component boundary.
 *
 * A component belongs here only when it is (a) used by two or more features,
 * (b) free of feature-specific state and contracts beyond props, and (c) owned
 * by the foundation workstream. Feature-local components stay inside their
 * feature directory. Features import this boundary via
 * `@/establish-modular/shared`, never the legacy `@/components/*` paths.
 */
export const SHARED_COMPONENTS: readonly SharedComponentBoundary[] = [
  {
    id: 'button',
    exportName: 'Button',
    source: 'src/components/Button.tsx',
    consumerImport: '@/establish-modular/shared',
    owner: 'M0',
    purpose:
      'Accessible primary/secondary/ghost action control with design-token styling and focus rings.',
  },
]

/**
 * Cross-cutting boundaries feature modules may consume without owning.
 * `consumerImport` is the only allowed specifier; deep imports into a
 * boundary's source are rejected by the import convention checks.
 */
export const SHARED_BOUNDARIES: readonly SharedBoundary[] = [
  {
    id: 'contracts',
    label: 'Shared data contracts',
    consumerImport: '@/lib/contracts',
    sourcePaths: [
      'src/lib/contracts.ts',
      'src/define-versioned/defaults.ts',
      'src/define-versioned/index.ts',
      'src/define-versioned/registry.ts',
      'src/define-versioned/types.ts',
      'src/define-versioned/validate.ts',
      'src/define-versioned/versions.ts',
    ],
    owner: 'M0',
    description:
      'Single source of truth for timer, task, settings, Scripture, breathing, artwork, and persistence types. Changes are additive and reviewed by every affected workstream.',
  },
  {
    id: 'shared-ui',
    label: 'Shared UI primitives',
    consumerImport: '@/establish-modular/shared',
    sourcePaths: [
      'src/establish-modular/shared/index.ts',
      'src/components/Button.tsx',
    ],
    owner: 'M0',
    description:
      'Barrel for promoted UI primitives. Features import the barrel so the underlying file can move without cross-feature edits.',
  },
  {
    id: 'storage',
    label: 'Persistence adapter',
    consumerImport: '@/lib/storage',
    sourcePaths: [
      'src/lib/storage.ts',
      'src/implement-shared/index.ts',
      'src/implement-shared/indexeddb.ts',
      'src/implement-shared/migrations.ts',
      'src/implement-shared/schema.ts',
      'src/implement-shared/validation.ts',
    ],
    owner: 'M0',
    description:
      'Versioned, recoverable persistence adapter. Today it wraps localStorage; the IndexedDB adapter is a separate M0 workstream and keeps this boundary contract.',
  },
  {
    id: 'platform',
    label: 'PWA and device integration',
    consumerImport: '@/establish-modular/platform',
    sourcePaths: [
      'src/establish-modular/platform/index.ts',
      'src/components/InstallGuide.tsx',
      'src/components/ServiceWorkerUpdate.tsx',
      'src/hooks/useFullscreenMode.ts',
      'src/hooks/usePhaseChimes.ts',
      'src/hooks/useWakeLock.ts',
      'src/lib/audio.ts',
      'src/lib/fullscreen.ts',
      'src/lib/serviceWorkerRegistration.ts',
      'src/lib/wakeLock.ts',
    ],
    owner: 'M3',
    description:
      'PWA installation and updates, wake lock, audio chimes, and fullscreen. No feature state.',
  },
  {
    id: 'design-tokens',
    label: 'Design tokens',
    consumerImport: null,
    sourcePaths: ['src/index.css'],
    owner: 'M0',
    description:
      'Global typography, spacing, color-theme, radius, and motion tokens exposed as CSS custom properties and Tailwind theme variables.',
  },
]

const BOUNDARY_ID_SET: ReadonlySet<string> = new Set(
  SHARED_BOUNDARIES.map((boundary) => boundary.id),
)

/** Narrow an arbitrary string to a registered shared boundary id. */
export function isSharedBoundaryId(value: string): boolean {
  return BOUNDARY_ID_SET.has(value)
}
