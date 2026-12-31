import { create, step } from '../src/sim.js'
import { obstruction, dist, alive, barrierPoint } from '../src/combat.js'
let blocked = 0,
  example,
  stuck = 0,
  record = 0
for (let n = 1; n <= 24; n++) {
  const g = create(Math.imul(n, 2654435761) >>> 0, 0, n % 3),
    prev = g.p.map(() => ({ x: 0, z: 0, t: 0 }))
  while (g.winner < 0 && g.t < 14400) {
    step(g)
    for (const p of alive(g)) {
      const u = p.intent,
        mark = prev[p.i]
      if (!u || g.phase !== 'ACTIVE_ZONE') continue
      if (p.reach === 20) {
        const q = alive(g).find(
          (q) => q !== p && dist(p, q) < 2.4 && (q.x - p.x) * p.ax + (q.z - p.z) * p.az > 0.98 * dist(p, q),
        )
        if (q && obstruction(g, p, q)) {
          blocked++
          example ??= { seed: g.seed, t: g.t, i: p.i, target: q.i }
        }
      }
      if (
        p.safe ||
        p.stun ||
        p.held >= 0 ||
        p.grip >= 0 ||
        dist(p, mark) > 0.7 ||
        !g.walls.some((b) => b.hp && dist(p, barrierPoint(p, b)) < 1.9)
      ) {
        Object.assign(mark, { x: p.x, z: p.z, t: g.t })
        continue
      }
      const ticks = g.t - mark.t
      record = Math.max(ticks, record)
      if (ticks === 120) stuck++
    }
  }
}
console.log({ blocked, example, stuck, record })
