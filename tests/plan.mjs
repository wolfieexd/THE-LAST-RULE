// Derive a replay from a separate headless simulation. Only ordinary input events reach the game.
import { create, step, near, left } from '../src/sim.js'
import { relative } from '../src/camera.js'
import { alive, dist, assistTarget } from '../src/combat.js'
export function runSolo(seed) {
  const g = create(seed, 1, 0),
    p = g.p[0],
    tape = []
  g.t = 0
  let yaw = 0
  while (p.hp && g.winner < 0 && g.t < 10000) {
    let zone = g.rule.zones[0],
      l = left(g)
    const q = near(p, alive(g).slice(1)),
      d = dist(p, q)
    const grab =
      (l < 3 || q.weapon === 'shield') && p.stamina >= 27 && p.cd < 10 && !q.immune && d < 2.1 && p.grip < 0
    const punch = !grab && p.stamina >= 15 && p.cd < 14 && d < 2.52 && p.grip < 0
    const dodge = p.held >= 0 || (d < 2.5 && (q.reach > 10 || q.atk > 11) && p.stamina > 34 && !p.dcd)
    let x = 0,
      z = 0
    if (!punch && !grab && dist(p, zone) > Math.max(0.52, zone.r * (l < 4 ? 0.16 : 0.38))) {
      x = zone.x - p.x
      z = zone.z - p.z
    }
    if (p.grip >= 0) {
      x = g.p[p.grip].x - zone.x
      z = g.p[p.grip].z - zone.z
    }
    if (punch || grab) {
      x = q.x - p.x
      z = q.z - p.z
    }
    // Follow a nearby opponent with the same Q/F controls as the browser.
    const desired = Math.atan2(p.x - q.x, p.z - q.z) - yaw
    const gap = Math.atan2(Math.sin(desired), Math.cos(desired))
    const turn = d < 4 && Math.abs(gap) > 0.35 ? Math.sign(gap) : 0
    yaw += turn * 2.4 * 0.25
    ;[x, z] = relative(x, z, -yaw)
    let m = Math.hypot(x, z) || 1
    x = Math.round(x / m) || 0
    z = Math.round(z / m) || 0
    tape.push([x, z, punch, grab, dodge, p.x, p.z, turn])
    const [mx, mz] = relative(x, z, yaw)
    for (let j = 0; j < 15; j++) {
      const aiming = punch || (grab && j === 0) || p.buffer || p.attempt || (dodge && j === 0 && !mx && !mz)
      let ax = aiming ? -Math.sin(yaw) : mx,
        az = aiming ? -Math.cos(yaw) : mz
      if (punch || (grab && j === 0)) {
        let v = assistTarget(g, p, ax, az, grab && j === 0)
        if (v) {
          let h = dist(v, p) || 1
          ax = (v.x - p.x) / h
          az = (v.z - p.z) / h
        }
      }
      step(g, [{ x: mx, z: mz, ax, az, light: punch, grab: grab && !j, dash: dodge && !j }])
    }
  }
  return { win: g.winner === 0, tape, time: g.t / 60, dmg: p.dmg, kills: p.kills, history: g.history }
}
