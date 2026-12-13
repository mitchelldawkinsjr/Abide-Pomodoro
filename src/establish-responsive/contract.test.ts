import { execFileSync } from 'node:child_process'
import { describe, it } from 'vitest'

// `npm run test` is what CI runs; this makes the standalone contract check part of it.
describe('establish-responsive contract check', () => {
  it('passes', () => {
    execFileSync(process.execPath, ['tests/establish-responsive-check.mjs'], { stdio: 'inherit' })
  })
})
