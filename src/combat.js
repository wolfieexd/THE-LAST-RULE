import { protectedPhase } from './gameplay.js'
import { weapons } from './progress.js'
export const TAU = Math.PI * 2,
  clamp = (x, l, h) => Math.max(l, Math.min(x, h)),
  dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const names = ['Echo', 'Flint', 'Halo', 'Nyx', 'Bolt', 'Vex', 'Ion', 'Kite']
export const colors = [0x10edee, 0xff5043, 0xf8b536, 0xa780ff, 0x8aea49, 0xff449a, 0x4885ff, 0xfff4d8]
export const alive = (g) => g.p.filter((p) => p.hp > 0)
export function fighter(i, bot, angle = (TAU * i) / 8) {
  let x = Math.sin(angle) * 10,
    z = Math.cos(angle) * 10
  return {
    i,
    bot,
    name: names[i],
    x,
    z,
    y: 0,
    vy: 0,
    vx: 0,
    vz: 0,
    kx: 0,
    kz: 0,
    ax: -Math.sin(angle),
    az: -Math.cos(angle),
    weapon: 'fists',
    active: 0,
    defenses: 0,
    rounds: 0,
    objectives: 0,
    writes: 0,
    defended: -300,
    brace: 0,
    hp: 100,
    stamina: 100,
    regen: 0,
    stun: 0,
    guard: 0,
    dash: 0,
    dcd: 0,
    cd: 0,
    atk: 0,
    hit: 0,
    land: 0,
    step: 0,
    kills: 0,
    dmg: 0,
    last: -1000,
    by: -1,
    safe: false,
    death: -1,
    killer: -1,
    taken: 0,
    checks: 0,
    serial: 0,
    grip: -1,
    held: -1,
    hold: 0,
    immune: 0,
    throwing: 0,
    reach: 0,
    buffer: 0,
    attempt: 0,
    bruises: 0,
    cause: '',
    edge: 0,
  }
}
export function cue(g, type, p, text = '', target = -1) {
  g.fx.push({ id: ++g.seq, t: g.t, type, i: p?.i ?? -1, target, text, x: p?.x || 0, z: p?.z || 0 })
  if (g.fx.length > 24) g.fx.shift()
  if (g.practice || !g.highlights) return
  if (
    type === 'shove' ||
    type === 'out' ||
    type === 'win' ||
    type === 'rewrite' ||
    type === 'escape' ||
    type === 'duel' ||
    type === 'edge'
  ) {
    const entry = {
      t: g.t,
      type,
      i: p?.i ?? -1,
      target,
      text:
        type === 'shove'
          ? g.p[target].name + ' launched ' + p.name
          : type === 'edge'
            ? p.name + ' knocked off deck'
            : text,
    }
    // Bound the noisy events independently so eliminations never get crowded out.
    if (type === 'shove' || type === 'edge') {
      const recent = g.highlights.filter((e) => e.type === type)
      if (recent.length >= 5) g.highlights.splice(g.highlights.indexOf(recent[0]), 1)
    }
    g.highlights.push(entry)
  }
}
export const axis = (x) => (Number.isFinite(x) ? clamp(x, -1, 1) : 0)

export const cost = { punch: 15, grab: 27, dodge: 23, escape: 14 }
export const panels = 18
export const panelIndex = (p) => Math.round(((Math.atan2(p.x, p.z) + TAU) * panels) / TAU) % panels
function spend(p, n) {
  if (p.stamina < n) return false
  p.stamina -= n
  p.regen = 32
  return true
}
function release(g, p) {
  if (p.held >= 0) p = g.p[p.held]
  if (p.grip < 0) return
  let q = g.p[p.grip]
  q.held = -1
  q.immune = 93
  p.hold = 0
  p.grip = -1
}
export function damage(g, p, amount, attacker = null, why = 'Knockout') {
  if (!p.hp || protectedPhase(g)) return
  const dealt = Math.min(p.hp, amount)
  p.hp -= dealt
  p.taken += dealt
  if (attacker) {
    p.by = attacker.i
    p.last = g.t
    attacker.dmg += dealt
    p.bruises = Math.min(3, p.bruises + 1)
  }
  p.hit = 10
  if (p.hp) return
  release(g, p)
  const killer = attacker || (g.t - p.last < 150 ? g.p[p.by] : null)
  if (killer) killer.kills++
  p.killer = killer?.i ?? -1
  p.cause = why
  p.death = g.t
  p.stun = p.atk = p.dash = p.reach = p.throwing = p.buffer = p.attempt = 0
  p.intent = null
  cue(g, 'out', p, p.name + ' · ' + why + (killer ? ' / ' + killer.name : ''), killer?.i)
}
function move(g, p, u) {
  for (const k of [
    'cd',
    'guard',
    'stun',
    'dcd',
    'dash',
    'atk',
    'hit',
    'land',
    'immune',
    'throwing',
    'reach',
    'regen',
    'buffer',
    'attempt',
    'edge',
    'brace',
  ])
    if (p[k]) p[k]--
  if (!p.regen && p.held < 0 && p.grip < 0) p.stamina = Math.min(100, p.stamina + 0.26)
  let x = axis(u.x),
    z = axis(u.z),
    d = Math.hypot(x, z)
  if (d > 1) {
    x /= d
    z /= d
  }
  const gear = weapons[p.weapon]
  if (d > 0.1 || u.light || u.grab || u.dash) p.active++
  let a = axis(u.ax),
    b = axis(u.az),
    n = Math.hypot(a, b)
  if (p.held >= 0) {
    if (u.dash && spend(p, cost.escape)) {
      const taker = g.p[p.held]
      release(g, p)
      taker.cd = 34
      taker.kx = -taker.ax * 9
      taker.kz = -taker.az * 9
      p.kx = taker.ax * 9
      p.kz = taker.az * 9
      p.guard = 40
      p.cd = 5
      p.defenses++
      cue(g, 'break', p, 'GRAB BROKEN', taker.i)
    }
    return
  }
  if (p.grip >= 0) {
    if (d > 0.2) {
      const goal = Math.atan2(x, z),
        base = Math.atan2(p.ax, p.az)
      const turn = clamp(Math.atan2(Math.sin(goal - base), Math.cos(goal - base)), -0.075, 0.075)
      p.ax = Math.sin(base + turn)
      p.az = Math.cos(base + turn)
    }
    p.vx = p.vz = 0
    return
  }
  if (u.light) p.buffer = 8
  if (u.grab) p.attempt = 10
  if (!p.stun && !p.dash && !p.atk && !p.reach && !p.throwing) {
    if (n > 0.1) {
      p.ax = a / n
      p.az = b / n
    } else if (d > 0.1) {
      p.ax = x / Math.hypot(x, z)
      p.az = z / Math.hypot(x, z)
    }
    if (u.dash && !p.dcd && spend(p, cost.dodge)) {
      p.dash = 11
      p.dcd = 68
      p.buffer = p.attempt = 0
      const m = Math.hypot(x, z)
      p.vx = 20 * (m > 0.1 ? x / m : p.ax)
      p.vz = 20 * (m > 0.1 ? z / m : p.az)
      p.kx *= 0.2
      p.kz *= 0.2
      cue(g, 'dash', p)
    } else if (!p.cd && p.attempt && spend(p, cost.grab)) {
      p.reach = 20
      p.cd = 52
      p.buffer = p.attempt = 0
      cue(g, 'reach', p)
    } else if (!p.cd && p.buffer && spend(p, gear.stamina)) {
      p.serial++
      p.atk = gear.wind + 11
      p.cd = gear.cd
      p.buffer = 0
      p.kx += p.ax * 4
      p.kz += p.az * 4
      cue(g, 'swing', p)
    }
  }
  if (!p.dash) {
    let speed = p.stun ? 0 : p.throwing ? 2 : p.reach || p.atk ? 4.65 : 7.65
    p.vx += (x * speed - p.vx) * 0.41
    p.vz += (z * speed - p.vz) * 0.41
  }
  p.step += Math.hypot(p.vx, p.vz) / 60
  p.x += (p.vx + p.kx) / 60
  p.z += (p.vz + p.kz) / 60
  p.kx *= 0.9
  p.kz *= 0.9
  if (p.y || p.vy) {
    p.y += p.vy / 60
    p.vy -= 22 / 60
    if (p.y <= 0) {
      p.land = 8
      p.y = p.vy = 0
    }
  }
}
function strike(g, p, q, shove) {
  let d = dist(p, q) || 1,
    x = shove ? p.ax : (q.x - p.x) / d,
    z = shove ? p.az : (q.z - p.z) / d
  if (q.grip >= 0) release(g, q)
  const gear = weapons[p.weapon]
  if (
    !shove &&
    q.weapon === 'shield' &&
    !q.stun &&
    !q.cd &&
    !q.atk &&
    !q.reach &&
    !q.brace &&
    -q.ax * x - q.az * z > 0.48 &&
    spend(q, 10)
  ) {
    q.defenses++
    q.brace = 22
    q.kx = x * 3
    q.kz = z * 3
    damage(g, q, 1, p)
    cue(g, 'block', q, 'BRACED', p.i)
    return
  }
  let power = shove ? 46 : q.guard ? (p.weapon === 'fists' ? 5.5 : gear.power * 0.46) : gear.power
  q.kx = power * x
  q.kz = power * z
  if (!q.guard) {
    q.stun = shove ? 17 : 9
    q.guard = 54
    q.atk = q.reach = 0
  }
  if (shove) {
    q.vy = 3.9
    p.throwing = 16
    p.cd = 40
    g.stats.shoves++
  } else g.stats.punches++
  let amt = shove ? 4 : gear.damage
  damage(g, q, amt, p)
  cue(g, shove ? 'shove' : 'hit', q, String(amt), p.i)
  g.fx.at(-1).injury = true
}
// Clip the full line of contact against the timber in its local frame.
// A midpoint sample misses strikes where the attacker hugs a board.
export function obstruction(g, p, q, padding = 0.11) {
  for (const b of g.walls) {
    if (!b.hp) continue
    const x = p.x - b.x,
      z = p.z - b.z,
      dx = q.x - p.x,
      dz = q.z - p.z
    let enter = 0,
      exit = 1
    for (let axis = 0; axis < 2; axis++) {
      const u = axis ? b.nz : b.nx,
        v = axis ? -b.nx : b.nz
      const s = x * u + z * v,
        d = dx * u + dz * v,
        h = padding + (axis ? 1.5 : 0)
      if (Math.abs(d) < 1e-8) {
        if (Math.abs(s) > h) {
          exit = -1
          break
        }
      } else {
        const a = (-h - s) / d,
          end = (h - s) / d
        enter = Math.max(enter, Math.min(a, end))
        exit = Math.min(exit, Math.max(a, end))
      }
      if (enter > exit) break
    }
    if (enter <= exit) return b
  }
  return null
}
export function barrierPoint(p, b) {
  const t = clamp((p.x - b.x) * b.nz - (p.z - b.z) * b.nx, -1.5, 1.5)
  return { x: b.x + t * b.nz, z: b.z - t * b.nx }
}
function obstacles(g, p) {
  for (let [j, b] of g.walls.entries()) {
    if (!b.hp || dist(p, b) > 4.8) continue
    const a = barrierPoint(p, b),
      d = dist(p, a) || 0.001,
      x = (p.x - a.x) / d,
      z = (p.z - a.z) / d
    if (p.atk === 11 && !p.connected && d < weapons[p.weapon].range - 0.55 && p.ax * x + p.az * z < -0.39)
      b.hp--
    if (d < 0.69 && -(p.kx * x + p.kz * z) > 7) b.hp = 0
    if (b.hp <= 0) {
      b.broke = g.t
      g.stats.wood++
      cue(g, 'wood', p, 'Barrier smashed', panels + j)
      continue
    }
    if (d < 0.69) {
      p.x += x * (0.69 - d)
      p.z += z * (0.69 - d)
    }
  }
}
function rail(g, p) {
  obstacles(g, p)
  let r = Math.hypot(p.x, p.z),
    i = panelIndex(p)
  if (r <= g.radius) return
  let force = (p.x * p.kx + p.z * p.kz) / r
  if (g.rails[i] && force > 7) {
    g.rails[i] = 0
    g.stats.wood++
    cue(g, 'wood', p, 'Barrier smashed', i)
    if (force < 17) {
      p.kx *= -0.35
      p.kz *= -0.35
    }
  }
  if (!g.rails[i] && force > 9 && g.t - p.last < 80) {
    damage(g, p, p.hp, null, 'Ring out')
    return
  }
  p.x *= g.radius / r
  p.z *= g.radius / r
}
function separate(ps) {
  for (let p of ps)
    for (let q of ps) {
      if (p.i >= q.i || p.dash || q.dash || p.held >= 0 || q.held >= 0) continue
      let d = dist(p, q)
      if (d < 1.04) {
        let push = (1.04 - d) * 0.5,
          dx = d ? ((p.x - q.x) * push) / d : push,
          dz = d ? ((p.z - q.z) * push) / d : 0
        p.x += dx
        p.z += dz
        q.x -= dx
        q.z -= dz
      }
    }
}
export function disarm(p) {
  p.grip = p.held = -1
  p.hold = p.reach = p.throwing = p.atk = p.buffer = p.attempt = 0
  p.stun = p.dash = p.kx = p.kz = 0
  p.vx = p.vz = 0
  p.intent = null
}

export function combat(g, inputs) {
  // Keep locomotion, collision and stamina regeneration. No action queue,
  // strike resolution, throw or equipment use during either protected phase.
  if (protectedPhase(g)) {
    const movers = alive(g)
    for (const p of movers) {
      const { x, z, ax, az } = inputs[p.i] || {}
      move(g, p, { x, z, ax, az })
    }
    separate(movers)
    for (const p of movers) rail(g, p)
    return
  }
  const ps = alive(g)
  for (let p of ps) move(g, p, inputs[p.i] || {})
  for (let p of ps)
    if (p.grip >= 0) {
      const q = g.p[p.grip]
      const carry = { x: p.x + p.ax * 1.04, z: p.z + p.az * 1.04 }
      if (!q.hp || obstruction(g, p, carry) || obstruction(g, q, carry)) {
        release(g, p)
        continue
      }
      q.x = p.x + p.ax * 1.04
      q.z = p.z + p.az * 1.04
      q.ax = -p.ax
      q.az = -p.az
      q.vx = q.vz = q.kx = q.kz = 0
      if (!--p.hold) {
        release(g, p)
        strike(g, p, q, true)
      }
    }
  separate(ps)
  // Snapshot active strike cones together so simultaneous punches can trade.
  let hits = []
  for (let p of ps) {
    const grab = p.reach === 10
    if (!p.hp || p.held >= 0 || (!grab && p.atk !== 11)) continue
    let victim = null,
      range = grab ? 2.05 : weapons[p.weapon].range
    for (let q of ps) {
      if (!q.hp || p === q || q.held >= 0 || (grab && (q.immune || q.grip >= 0))) continue
      let d = dist(p, q)
      if (
        d <= range &&
        !obstruction(g, p, q) &&
        (q.x - p.x) * p.ax + (q.z - p.z) * p.az > d * (grab ? 0.52 : 0.36)
      ) {
        if (q.dash >= 2) {
          if (g.t - q.defended > 65) {
            q.defended = g.t
            q.defenses++
          }
          continue
        }
        victim = q
        range = d
      }
    }
    p.connected = !!victim
    if (victim) hits.push({ p, q: victim, grab })
    else if (!grab && Math.hypot(p.x, p.z) > g.radius - 1.9 && p.ax * p.x + p.az * p.z > 11) {
      let i = panelIndex(p)
      if (g.rails[i] && !--g.rails[i]) {
        g.stats.wood++
        cue(g, 'wood', p, 'Barrier smashed', i)
      }
    }
  }
  for (let { p, q, grab } of hits) if (!grab && q.hp) strike(g, p, q, false)
  for (let { p, q, grab } of hits)
    if (grab && p.hp && q.hp && p.reach && p.held < 0 && q.held < 0 && q.grip < 0 && !q.immune) {
      p.reach = 0
      p.grip = q.i
      p.hold = 31
      q.held = p.i
      q.atk = q.reach = q.buffer = q.attempt = 0
      g.stats.grabs++
      cue(g, 'grab', p, 'SPACE · BREAK FREE', q.i)
    }
  for (let p of ps) if (p.hp) rail(g, p)
}

// Match the live contact eligibility checks before turning an assisted attack.
// The simulation still checks range, dodge frames and cover again at contact.
export function assistTarget(g, p, ax, az, grab) {
  let best = null,
    range = 3.3
  for (const q of g.p) {
    if (!q.hp || q === p || q.held >= 0 || (grab && (q.grip >= 0 || q.immune))) continue
    const d = dist(q, p)
    if (d > range || (best && d === range) || (q.x - p.x) * ax + (q.z - p.z) * az <= -0.09 * d) continue
    if (obstruction(g, p, q)) continue
    best = q
    range = d
  }
  return best
}
