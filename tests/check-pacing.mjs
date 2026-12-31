import { catalog } from '../src/sim.js'
import { runSeeds } from './release-seeds.mjs'
// Only override the three base clocks inside this test process.
if (process.argv.includes('--short')) {
  catalog.yard.sec = 38
  catalog.crush.sec = 36
  catalog.final.sec = 26
}
await runSeeds('out/check-pacing-' + catalog.yard.sec + '.json')
