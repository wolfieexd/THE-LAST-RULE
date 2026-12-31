import { create, step } from '../src/sim.js'
import assert from 'node:assert/strict'
for (const tier of [0, 1, 2]) {
  const times = [],
    sets = {}
  let hits = 0,
    throws = 0,
    outs = 0
  for (let i = 1; i <= 20; i++) {
    const g = create(Math.imul(i, 2654435761) >>> 0, 0, tier)
    if (tier === 1) for (let p of g.p) if (p.i === 3 || p.i === 6) p.weapon = p.i === 3 ? 'club' : 'shield'
    while (g.t < 60 * 210 && g.winner < 0) step(g)
    assert.ok(g.winner >= 0)
    times.push(g.t / 60)
    hits += g.stats.punches
    throws += g.stats.shoves
    outs += g.stats.outs
    const id = g.p[g.winner].weapon
    sets[id] = (sets[id] || 0) + 1
  }
  console.log({
    tier,
    average: times.reduce((a, b) => a + b, 0) / 20,
    min: Math.min(...times),
    max: Math.max(...times),
    within: times.filter((t) => t >= 90 && t <= 150).length,
    sets,
    hits,
    throws,
    outs,
  })
}
