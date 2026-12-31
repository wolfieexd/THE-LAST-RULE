import { weapons } from '../src/progress.js'
import { runKits } from './release-weapons.mjs'
if (process.argv.includes('--short-windup')) weapons.club.wind = 14
await runKits('out/check-kits-' + weapons.club.wind + '.json', 100)
