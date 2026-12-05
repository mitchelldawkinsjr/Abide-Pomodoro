#!/usr/bin/env node
/**
 * Fails CI when production JS chunks exceed mobile-friendly limits.
 * Run after `npm run build`.
 */
import fs from 'node:fs'
import path from 'node:path'

const DIST_ASSETS = path.join(process.cwd(), 'dist', 'assets')
const MAX_JS_KB = 400
const MAX_CSS_KB = 80

function sizeKb(bytes) {
  return bytes / 1024
}

if (!fs.existsSync(DIST_ASSETS)) {
  console.error('check-bundle: run npm run build first (missing dist/assets)')
  process.exit(1)
}

const files = fs.readdirSync(DIST_ASSETS)
let failed = false

for (const file of files) {
  const full = path.join(DIST_ASSETS, file)
  const stat = fs.statSync(full)
  const kb = sizeKb(stat.size)
  if (file.endsWith('.js') && kb > MAX_JS_KB) {
    console.error(`JS chunk too large: ${file} (${kb.toFixed(1)} KiB > ${MAX_JS_KB} KiB)`)
    failed = true
  }
  if (file.endsWith('.css') && kb > MAX_CSS_KB) {
    console.error(`CSS too large: ${file} (${kb.toFixed(1)} KiB > ${MAX_CSS_KB} KiB)`)
    failed = true
  }
  if (file.endsWith('.js') || file.endsWith('.css')) {
    console.log(`${file}: ${kb.toFixed(1)} KiB`)
  }
}

if (failed) {
  process.exit(1)
}

console.log('Bundle size check passed.')