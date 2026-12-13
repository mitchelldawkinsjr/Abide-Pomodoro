import { execFileSync } from 'node:child_process'
import { it } from 'vitest'

// CI runs `npm run test` but not the checker itself; this makes a failing check fail CI.
it('passes tests/establish-modular-check.mjs', () => {
  execFileSync(process.execPath, ['tests/establish-modular-check.mjs'], { stdio: 'pipe' })
})
