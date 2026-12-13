import { spawnSync } from 'node:child_process'
import { expect, it } from 'vitest'

// The checks use node:test; this runs them under `npm test`, which CI executes.
it('passes tests/implement-shared-check.mjs', () => {
  const run = spawnSync(process.execPath, ['tests/implement-shared-check.mjs'], {
    encoding: 'utf8',
  })
  expect(run.status, run.stdout + run.stderr).toBe(0)
}, 30_000)
