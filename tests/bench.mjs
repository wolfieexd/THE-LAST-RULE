import { create, step } from '../src/sim.js'
import { alive } from '../src/combat.js'
import assert from 'node:assert/strict'
let n = Number(process.argv[2]) || 40,
  t = [],
  first = [],
  kinds = {},
  wins = new Set(),
  stats = {},
  timed = 0
for (let i = 1; i <= n; i++) {
  const g = create(Math.imul(i, 2654435761) >>> 0, 0)
  let started = false
  while (g.winner < 0 && g.t < 60 * 220) {
    step(g)
    if (!started && (g.stats.grabs || g.stats.punches)) {
      first.push(g.t / 60)
      started = true
    }
  }
  if (g.winner < 0) timed++
  else assert.equal(alive(g).length, 1)
  wins.add(g.winner)
  t.push(g.t / 60)
  for (let k of new Set(g.history)) kinds[k] = (kinds[k] || 0) + 1
  for (let [k, v] of Object.entries(g.stats)) stats[k] = (stats[k] || 0) + v
}
const sample = (a) =>
  [Math.min(...a), a.reduce((x, y) => x + y) / n, Math.max(...a)].map((x) => +x.toFixed(2))
console.log({
  n,
  timed,
  times: sample(t),
  within: t.filter((x) => x >= 90 && x <= 150).length,
  first: sample(first),
  kinds,
  winners: wins.size,
  stats,
})
