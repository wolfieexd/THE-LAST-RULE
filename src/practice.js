import { create } from './sim.js'
import { combat, cue, dist, disarm } from './combat.js'

// A private drill uses the same movement, windups, hit cones, stamina and
// grab timers as a match. It never enters ranking, matchmaking or settlement.
export const lessons = [
  ['Move around', 'WASD to run. Cover two metres.'],
  ['Look around', 'Move your mouse or press Q / F to turn.'],
  ['Land a punch', 'Face your partner and left-click or press J.'],
  ['Grab and shove', 'Up close, right-click or press K. Aim with WASD until release.'],
  ['Dodge', 'Move and press Space to dash.'],
  ['Beat the siren', 'Stand in the yellow ring when the clock runs out.'],
]
export function practice(look, name) {
  const g = create(9, 2, 0)
  g.t = 60
  g.fx = []
  g.p.length = 2
  g.practice = { lesson: 0, angle: 0, until: 0 }
  Object.assign(g.p[0], { name: name || 'Guest', look: { ...look, weapon: 'fists' }, x: 0, z: 5 })
  Object.assign(g.p[1], { name: 'Partner', x: 0, z: 1, ax: 0, az: 1 })
  g.walls.forEach((b) => (b.hp = 0))
  Object.assign(g.rule, { lock: 0, open: Infinity, close: 0, end: Infinity })
  return g
}
export function drill(g, cmd, yaw) {
  const s = g.practice,
    [p, q] = g.p,
    zone = g.rule.zones[0]
  if (s.lesson >= lessons.length) return
  g.t++
  const d = dist(p, q) || 1,
    ax = (p.x - q.x) / d,
    az = (p.z - q.z) / d
  const walk = d > 1.58 && s.lesson < 5 ? 0.75 : 0
  const u = {
    x: cmd.x,
    z: cmd.z,
    ax: cmd.ax,
    az: cmd.az,
    light: s.lesson === 2 && cmd.light,
    grab: s.lesson === 3 && cmd.grab,
    dash: s.lesson === 4 && cmd.dash,
  }
  combat(g, [u, { ax, az, x: ax * walk, z: az * walk }])
  p.safe = dist(p, zone) <= zone.r
  const done = [
    p.step >= 2,
    Math.abs(yaw - s.angle) > 0.12,
    g.stats.punches,
    g.stats.shoves,
    p.dash,
    s.until <= g.t && p.safe,
  ]
  if (s.lesson === 5 && s.until <= g.t) {
    cue(g, 'siren', null, 'Siren')
    if (!p.safe) {
      s.until = g.t + 480
      g.rule.end = s.until
      return
    }
  }
  if (!done[s.lesson]) return
  s.lesson++
  s.angle = yaw
  if (s.lesson === 5) {
    disarm(q)
    Object.assign(zone, { x: 0, z: -3, r: 3.5 })
    p.safe = dist(p, zone) <= zone.r
    s.until = g.t + 480
    g.rule.end = s.until
  }
}
