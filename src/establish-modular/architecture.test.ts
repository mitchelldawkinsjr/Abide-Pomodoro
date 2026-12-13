import { describe, expect, it } from 'vitest'
import { FEATURE_OWNERS } from '../lib/contracts.ts'
import {
  findDependencyCycles,
  scanImportSpecifiers,
  validateFeatureGraph,
} from './boundaries.ts'
import { FEATURE_MODULES } from './features/index.ts'
import { evaluateFeatureImport } from './import-conventions.ts'

describe('feature registry', () => {
  it('registers every expected feature exactly once', () => {
    const ids = FEATURE_MODULES.map((module) => module.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toEqual(
      expect.arrayContaining([
        'shell',
        'timer',
        'tasks',
        'scripture',
        'breathing',
        'artwork',
        'settings',
      ]),
    )
  })

  it('keeps module owners in sync with shared contracts', () => {
    for (const module of FEATURE_MODULES) {
      expect(module.owner).toBe(FEATURE_OWNERS[module.id])
    }
  })

  it('has an acyclic dependency graph', () => {
    expect(validateFeatureGraph(FEATURE_MODULES)).toEqual([])
    expect(findDependencyCycles(FEATURE_MODULES)).toEqual([])
  })
})

describe('import conventions', () => {
  it('allows shared boundaries and declared feature dependencies', () => {
    expect(evaluateFeatureImport('tasks', '@/lib/contracts').allowed).toBe(true)
    expect(
      evaluateFeatureImport('tasks', '@/establish-modular/shared').allowed,
    ).toBe(true)
    expect(evaluateFeatureImport('shell', '@/features/timer').allowed).toBe(true)
  })

  it('rejects undeclared and deep feature imports', () => {
    expect(
      evaluateFeatureImport('tasks', '@/features/artwork'),
    ).toMatchObject({ allowed: false, code: 'undeclared-feature' })
    expect(
      evaluateFeatureImport('shell', '@/features/timer/lib/state'),
    ).toMatchObject({ allowed: false, code: 'deep-feature-import' })
  })

  it('rejects legacy paths and relative escapes', () => {
    expect(
      evaluateFeatureImport('timer', '@/components/Timer'),
    ).toMatchObject({ allowed: false, code: 'legacy-path' })
    expect(
      evaluateFeatureImport('timer', '../../artwork/reveal.ts', {
        fromFile: 'src/features/timer/components/Timer.tsx',
      }),
    ).toMatchObject({ allowed: false, code: 'relative-escape' })
  })

  it('allows relative imports that stay inside the feature', () => {
    expect(
      evaluateFeatureImport('timer', './TimerParts.tsx', {
        fromFile: 'src/features/timer/components/Timer.tsx',
      }),
    ).toMatchObject({ allowed: true, code: 'relative-internal' })
  })
})

describe('import scanning', () => {
  it('finds static, side-effect, re-export, and dynamic imports', () => {
    const source = [
      "import { a } from './a'",
      "import './side.css'",
      "export { b } from '@/lib/contracts'",
      "const c = await import('./c')",
      "// import { commented } from './commented'",
      "/* import { blocked } from './blocked' */",
    ].join('\n')
    expect(scanImportSpecifiers(source).sort()).toEqual(
      ['./a', './c', './side.css', '@/lib/contracts'].sort(),
    )
  })

  it('finds multi-line imports and re-exports', () => {
    const source = "import {\n  x,\n} from './a'\nexport {\n  y,\n} from './b'"
    expect(scanImportSpecifiers(source)).toEqual(['./a', './b'])
  })
})
