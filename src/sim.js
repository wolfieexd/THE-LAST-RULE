import { gameplay, protectedPhase } from './gameplay.js'
import { weapons } from './progress.js'
import {
  TAU,
  clamp,
  dist,
  alive,
  cue,
  combat,
  disarm,
  damage,
  fighter,
  panels,
  barrierPoint,
  obstruction,
} from './combat.js'
export function random(g) {
  g.rng = (Math.imul(g.rng, 1664525) + 1013904223) >>> 0
  return g.rng / 4294967296
}
export const circle = (a, d, r) => ({
  x: Math.sin(a) * d,
  z: Math.cos(a) * d,
  r,
})
export const origin = { x: 0, z: 0 }
export const near = (p, a) => a.reduce((x, y) => (!x || dist(p, y) < dist(p, x) ? y : x), null)
export const left = (g) => Math.max(0, ((protectedPhase(g) ? g.phaseEnd : g.rule.end) - g.t) / 60)
export const elapsed = (g) => (g.t - g.rule.start) / 60

export const catalog = {
  yard: { name: 'The Yard', sec: 46 },
  crush: { name: 'The Crush', sec: 22 },
  final: { name: 'The Last Stand', sec: 21 },
}
// Roles use ordinary actions and the same tier-dependent decision intervals.
export const personalities = [
  'Defensive survivor',
  'Rewriter specialist',
  'Zone controller',
  'Aggressive fighter',
  'Evasive strategist',
  'Balanced contender',
  'Opportunistic attacker',
]
export function create(seed = 1, humans = 1, tier = 1) {
  let g = {
    tier,
    seed,
    rng: seed >>> 0,
    t: -180,
    phase: 'ACTIVE_ZONE',
    phaseEnd: null,
    eliminated: [],
    next: null,
    radius: 16.5,
    seq: 0,
    fx: [],
    highlights: [],
    p: Array.from({ length: 8 }, (_, i) => fighter(i, i >= humans)),
    winner: -1,
    round: 0,
    history: [],
    walls: Array.from({ length: 4 }, (_, i) => {
      const a = ((i * 2 + 0.5) * TAU) / 8
      return {
        ...circle(a, 9.8),
        nx: Math.sin(a),
        nz: Math.cos(a),
        hp: 2,
        broke: -100,
      }
    }),
    rails: Array(panels).fill(2),
    stats: {
      punches: 0,
      grabs: 0,
      shoves: 0,
      wood: 0,
      sirens: 0,
      rewrites: 0,
      outs: 0,
    },
  }
  for (const p of g.p)
    if (p.bot && tier !== 1)
      p.weapon = tier === 0 ? 'fists' : ['fists', 'club', 'shield', 'baton'][((seed >>> 0) + p.i) % 4]
  for (const f of g.p) if (f.bot) f.personality = personalities[(f.i + (seed >>> 0)) % 7]
  begin(g, 'yard')
  return g
}
export function begin(g, kind, extra = false, delay = 0) {
  let start = Math.max(g.t, 0) + delay,
    prev = g.rule,
    a = random(g) * TAU
  let sec = extra ? gameplay.overtimeSeconds : catalog[kind].sec
  const endR = kind === 'yard' ? 4.18 : kind === 'crush' ? (extra ? 1.65 : 2.55) : 0.51
  const z = {
    x: prev?.zones[0].x || 0,
    z: prev?.zones[0].z || 0,
    r: kind === 'yard' ? 11 : kind === 'crush' ? (extra ? 4.25 : 7) : 5.4,
  }
  let to = circle(a, kind === 'final' ? 3.8 : kind === 'yard' ? 6 : 7.7, endR)
  g.rule = {
    kind,
    start,
    sec,
    end: start + sec * 60,
    from: { ...z },
    zones: [z],
    to,
    moveStart: start,
    lock: start + (sec - 5) * 60,
    open: start + 240,
    close: start + (sec - 12) * 60,
    writer: extra ? prev.writer : -1,
    changed: -1000,
    extra,
  }
  if (kind === 'final')
    cue(
      g,
      'duel',
      null,
      alive(g)
        .map((f) => f.name)
        .join(' vs ') + ' · Last Stand',
    )
  g.history.push(kind)
  g.round++
  for (let p of alive(g)) {
    p.intent = null
    p.safe = dist(z, p) <= z.r
    if (!extra && kind !== 'yard') {
      p.hp = Math.min(100, p.hp + (kind === 'final' ? 100 : 33))
      p.stamina = 100
    }
  }
  cue(g, 'rule', null, catalog[kind].name)
}
export const canWrite = (g) =>
  g.phase === 'ACTIVE_ZONE' &&
  g.winner < 0 &&
  g.t >= g.rule.open &&
  g.t < g.rule.close &&
  g.rule.writer === -1
export function rewrite(g, p) {
  let r = g.rule
  if (
    !canWrite(g) ||
    !p.hp ||
    dist(p, origin) > 2.55 ||
    p.grip >= 0 ||
    p.held >= 0 ||
    p.dash ||
    p.atk ||
    p.stun ||
    p.reach ||
    p.throwing
  )
    return false
  r.writer = p.i
  r.changed = g.t
  r.moveStart = g.t
  r.from = { ...r.zones[0] }
  r.to.x *= -1
  r.to.z *= -1
  p.cd = Math.max(19, p.cd)
  g.stats.rewrites++
  cue(g, 'rewrite', p, p.name + ' pulled the lever · zone redirected')
  return true
}
export function update(g) {
  let r = g.rule,
    z = r.zones[0],
    k = clamp((g.t - r.moveStart) / (r.lock - r.moveStart), 0, 1)
  k = k * k * (3 - 2 * k)
  for (let key of ['x', 'z', 'r']) z[key] = r.from[key] + (r.to[key] - r.from[key]) * k
  for (let p of alive(g)) p.safe = dist(p, z) <= z.r
}
// Route toward the nearer end, with enough clearance for the fighter's radius.
function route(g, p, x, z) {
  const wall = obstruction(g, p, { x: p.x + x, z: p.z + z }, 0.65)
  if (!wall) return { x, z }
  const side = (p.x - wall.x) * wall.nz - (p.z - wall.z) * wall.nx >= 0 ? 1 : -1
  // Once past the near corner, round the end before steering back inward.
  const pastEnd = Math.abs((p.x - wall.x) * wall.nz - (p.z - wall.z) * wall.nx) > 2.22
  const face =
    (p.x - wall.x + (pastEnd ? x : 0)) * wall.nx + (p.z - wall.z + (pastEnd ? z : 0)) * wall.nz >= 0 ? 1 : -1
  return {
    x: wall.x + side * wall.nz * 2.33 + face * wall.nx * 0.85 - p.x,
    z: wall.z - side * wall.nx * 2.33 + face * wall.nz * 0.85 - p.z,
  }
}

export function bot(g, p) {
  if (protectedPhase(g)) {
    // Spread out without knowing the next destination. Approach the visible ring on warning.
    const warning = g.phase === 'WARNING'
    const z = warning ? g.rule.zones[0] : origin
    const offset = circle((p.i * TAU) / 8, warning ? Math.min(3.6, z.r * 0.65) : 5)
    if (
      warning &&
      g.walls.some(
        (w) =>
          w.hp &&
          dist(
            { x: z.x + offset.x, z: z.z + offset.z },
            barrierPoint({ x: z.x + offset.x, z: z.z + offset.z }, w),
          ) < 0.8,
      )
    )
      offset.x = offset.z = 0
    const x = z.x + offset.x - p.x,
      dz = z.z + offset.z - p.z
    const d = Math.hypot(x, dz)
    p.tactic = warning ? 'SEEK_SAFETY' : 'RECOVER'
    if (d < 0.12) return {}
    const move = route(g, p, x, dz)
    const scale = Math.max(1, Math.hypot(move.x, move.z) / (warning ? 0.84 : 0.58))
    return { x: move.x / scale, z: move.z / scale }
  }
  const r = g.rule,
    z = r.zones[0],
    l = left(g),
    foes = alive(g).filter((q) => q !== p)
  if (!foes.length) return {}
  const tier = g.tier,
    gear = weapons[p.weapon]
  const style = (p.i + g.seed) % 7,
    aggression = [0.33, 0.52, 0.62, 0.75, 0.45, 0.54, 0.68][style]
  let q = near(p, foes),
    d = dist(p, q)
  const seconds = g.t / 60,
    cycle = Math.sin(seconds * 1.83 + p.i * 4.13 + style)
  const priority =
    l < 6 + 2 * tier || dist(z, p) > z.r + (tier === 2 ? 0.7 : 1.55) || Math.hypot(p.x, p.z) > 14
  if (!priority && d > 3.2) {
    let soft = near(
      p,
      foes.filter((f) => f.hp < 32 || f.stamina < 18),
    )
    if (soft && dist(p, soft) < (style === 6 ? 10 : 8)) {
      q = soft
      d = dist(p, q)
    }
  }
  let ax = (q.x - p.x) / (d || 1),
    az = (q.z - p.z) / (d || 1)
  let imminent = q.atk > 11 || q.reach > 10
  let drive = l < 3 || r.kind === 'final' || cycle < aggression - 0.45 + (tier - 1) * 0.12
  let goLever =
    canWrite(g) &&
    (tier !== 0 || elapsed(g) > 10) &&
    (tier !== 2 || dist(q, r.to) < dist(q, origin) + 2 || dist(p, r.to) > 9) &&
    ((style === 1 && elapsed(g) > 7) ||
      (dist(p, origin) < 5 && style !== 0 && dist(p, r.to) > 6 && p.hp > 29 && cycle > 0.16))
  let angle = p.i * 2.4 + Math.sin(seconds * 0.7 + p.i) * 1.3
  let goal = goLever
    ? origin
    : (!priority && drive && p.hp > 20) || (!priority && d > 4 && p.stamina > 50)
      ? q
      : circle(angle, z.r * (l < 3 ? (z.r < 1 ? 0.13 : 0.33 + style * 0.08) : 0.65), 0)
  if (goal !== q && goal !== origin) {
    if (tier === 2 && l > 5) {
      goal.x += (r.to.x - z.x) * 0.23
      goal.z += (r.to.z - z.z) * 0.23
    }
    goal.x += z.x
    goal.z += z.z
  }
  let x = goal.x - p.x,
    v = goal.z - p.z,
    m = Math.hypot(x, v) || 1
  // Disengage toward the interior when wounded, except at the siren.
  const retreat =
    l > 6 &&
    p.safe &&
    d < 3.25 &&
    (p.hp < 15 || (tier > 0 && p.stamina < 9)) &&
    !goLever &&
    r.kind !== 'final'
  if (retreat) {
    x = z.x - p.x - ax * 3
    v = z.z - p.z - az * 3
    m = Math.hypot(x, v) || 1
  }
  x /= m
  v /= m
  if (goal !== q && m < 0.8) {
    x *= m
    v *= m
  }
  for (let b of g.walls) {
    if (b.hp && dist(p, b) < 3.8) {
      const w = barrierPoint(p, b),
        h = dist(p, w)
      if (h < (tier === 2 ? 1.85 : 1.18) && x * (w.x - p.x) + v * (w.z - p.z) > 0) {
        let sign = (p.x - b.x) * b.nz - (p.z - b.z) * b.nx > 0 ? 1 : -1
        x = b.nz * sign
        v = -b.nx * sign
      }
    }
  }
  // Steer the actual captive, even if another fighter moves closer mid-hold.
  if (p.grip >= 0) {
    const captive = g.p[p.grip]
    const dx = captive.x - z.x,
      dz = captive.z - z.z
    const length = Math.hypot(dx, dz) || 1
    p.tactic = 'ATTACK'
    return { x: dx / length, z: dz / length }
  }
  let dodge = false
  if (p.held >= 0)
    dodge = g.p[p.held].hold < 18 + (tier - 1) * 5 && Math.cos(g.t * 0.053 + p.i + style) > 0.36
  else if (
    imminent &&
    d < 2.6 &&
    p.stamina > 30 &&
    cycle > (style === 4 ? -0.08 : 0.18) - (tier - 1) * 0.34 &&
    (tier !== 2 || q.atk <= 16 || q.reach) &&
    l > 2
  ) {
    dodge = true
    if (!priority) {
      x = az
      v = -ax
    }
  } else if (priority && m > 6 && p.stamina > 40) dodge = true
  if (l < 1.9 && l > 0.65 && p.safe && d < 2.9 && style !== 0 && p.stamina >= 27) {
    x = ax
    v = az
  }
  let attempt =
    !(l < 4 && l > 1.3 && style % 2 === 1) &&
    !goLever &&
    !retreat &&
    (tier > 0 || l < 4 || Math.sin(seconds * 3.6 + style) < 0.36) &&
    d < gear.range - 0.17 &&
    p.stamina >= (l < 5 ? 15 : 27) &&
    !dodge &&
    (drive || imminent || cycle < 0.03)
  let grab =
    attempt &&
    d < (l < 2 ? 2.16 : 1.86) &&
    !obstruction(g, p, q) &&
    p.stamina >= 27 &&
    !q.immune &&
    (Math.cos(seconds * 2.67 + style) > 0.1 - (tier - 1) * 0.23 ||
      l < 2 ||
      (tier === 2 && q.weapon === 'shield'))
  const bracing = p.weapon === 'shield' && imminent && !dodge && !p.cd && p.stamina >= 10 && p.safe && l > 2
  if (bracing) {
    x = 0
    v = 0
    attempt = false
    grab = false
  }
  p.tactic = dodge
    ? 'DODGE'
    : goLever
      ? 'USE_REWRITER'
      : bracing
        ? 'DEFEND'
        : retreat
          ? 'RETREAT'
          : priority && !p.safe
            ? 'SEEK_SAFETY'
            : r.kind === 'final'
              ? 'FINAL_DUEL'
              : attempt || goal === q
                ? 'ATTACK'
                : p.safe
                  ? 'DEFEND'
                  : 'CONTEST_ZONE'
  return {
    x,
    z: v,
    ax,
    az,
    dash: dodge,
    light: attempt && !grab,
    grab,
    use: goLever,
  }
}
function recover(g, next) {
  g.phase = 'RECOVERY'
  g.phaseEnd = g.t + Math.round(gameplay.recoverySeconds * 60)
  g.next = next
  g.eliminated = g.p.filter((p) => !p.hp && p.death >= g.rule.start).map((p) => p.i)
  for (const p of alive(g)) {
    disarm(p)
    p.safe = false
  }
}

function warn(g) {
  const { kind, extra, recheck } = g.next
  const duration = Math.round(gameplay.warningSeconds * 60)
  g.phase = 'WARNING'
  g.phaseEnd = g.t + duration
  g.next = null
  if (recheck) {
    // Keep the same locked destination and spent lever on a void siren.
    Object.assign(g.rule, {
      end: g.phaseEnd + gameplay.recheckSeconds * 60,
      sec: gameplay.recheckSeconds,
      extra: true,
      recheck: true,
    })
    cue(g, 'overtime', null, 'Last check · closest to center wins ties')
  } else begin(g, kind, extra, duration)
}

function intermission(g, inputs) {
  if (g.t >= g.phaseEnd) {
    if (g.phase === 'RECOVERY') warn(g)
    else {
      g.phase = 'ACTIVE_ZONE'
      g.phaseEnd = null
      for (const p of alive(g)) p.intent = null
      cue(g, 'resume', null, 'Fight')
      return false
    }
  }
  const moves = g.p.map((p) => (p.hp && p.bot ? bot(g, p) : inputs[p.i]))
  combat(g, moves)
  if (g.phase === 'WARNING') for (const p of alive(g)) p.safe = dist(p, g.rule.zones[0]) <= g.rule.zones[0].r
  return true
}

// A bounded tiebreak rewards position first. Only contestants from this
// check participate. Never draw a previous elimination back into the game.
export function standings(field, z) {
  return [...field].sort(
    (a, b) => dist(a, z) - dist(b, z) || b.dmg - a.dmg || b.kills - a.kills || b.hp - a.hp || a.i - b.i,
  )
}
// Admit a retry only if its entire clock fits, including both protected
// intervals when a normal duel still has to follow. Never cut a live zone short.
function fitsRetry(g, seconds, needsDuel) {
  const pause = gameplay.recoverySeconds + gameplay.warningSeconds
  const reserve = needsDuel ? pause + catalog.final.sec : 0
  return g.t + (pause + seconds + reserve) * 60 <= gameplay.matchSeconds * 60
}

export function step(g, inputs = []) {
  if (g.winner !== -1 || ++g.t <= 0) return
  if (protectedPhase(g) && intermission(g, inputs)) return
  const r = g.rule,
    ps = alive(g)
  update(g)
  // Alternating seeded lane openings never close a route or deal damage.
  if (r.kind === 'yard' && !r.extra && g.seed % 4 === 0) {
    const offset = (g.seed >>> 2) % 2
    const until = r.start + 20 * 60
    if (g.t === until - 240) {
      const ids = [offset, offset + 2].filter((i) => g.walls[i].hp)
      if (ids.length) {
        g.opening = { ids, until }
        cue(g, 'lanes', null, 'Striped barriers lower in 4 seconds')
      }
    }
    if (g.opening && g.t >= until) {
      for (const i of g.opening.ids) {
        const wall = g.walls[i]
        if (!wall.hp) continue
        wall.hp = 0
        wall.broke = g.t
        cue(g, 'gate', wall, 'Lane opened', panels + i)
      }
      g.opening = null
    }
  }
  const cmds = g.p.map((p) =>
    !p.hp
      ? {}
      : p.bot
        ? p.intent && g.t % [8, 5, 4][g.tier]
          ? p.intent
          : (p.intent = bot(g, p))
        : inputs[p.i] || {},
  )
  combat(g, cmds)
  for (let p of alive(g)) if (cmds[p.i].use) rewrite(g, p)
  const z = r.zones[0]
  for (let p of alive(g)) {
    let was = p.safe
    if (!was) p.outsideAt = g.t
    p.safe = dist(p, z) <= z.r
    if (was && !p.safe && g.t - p.last < 23 && !p.edge && Math.hypot(p.kx, p.kz) > 6) {
      p.land = 9
      p.edge = 60
      damage(g, p, r.kind === 'final' ? 7 : 3, null, 'Over the edge')
      cue(g, 'edge', p, 'Knocked off')
    }
  }
  let field = alive(g)
  if (!field.length) {
    g.highlights = g.highlights.filter((e) => e.t !== g.t || e.type !== 'out')
    // Void only a simultaneous total KO in this tick, before publishing
    // any eliminations. Earlier eliminations are never eligible for the tie.
    g.fx = g.fx.filter((f) => {
      if (f.t !== g.t || f.type !== 'out') return true
      if (f.target >= 0) g.p[f.target].kills--
      return false
    })
    for (const p of ps)
      Object.assign(p, {
        hp: 20,
        death: -1,
        killer: -1,
        hit: 0,
        cause: '',
        guard: 60,
      })
    if (g.sudden || !fitsRetry(g, gameplay.overtimeSeconds, ps.length > 2)) {
      const [winner, ...rest] = standings(ps, z)
      for (const p of rest) damage(g, p, p.hp, null, 'Sudden death decision')
      g.winner = winner.i
      g.phase = 'VICTORY'
      winner.rounds++
      cue(g, 'win', winner, winner.name + ' wins')
      return
    }
    g.sudden = true
    cue(g, 'overtime', null, 'Double knockout · sudden death')
    recover(g, { kind: ps.length === 2 ? 'final' : 'crush', extra: true })
    return
  }
  if (g.t === r.lock) cue(g, 'lock', null, 'Zone locked · five seconds')
  const siren = g.t >= r.end && field.length > 1
  if (!siren && field.length > 1 && !(field.length === 2 && r.kind !== 'final')) return

  // Resolve the elimination atomically on the check tick. The following
  // snapshot already includes the entire result and a full recovery clock.
  g.phase = 'ELIMINATION'
  if (siren) {
    g.stats.sirens++
    cue(g, 'siren', null, 'Siren')
    const outsideAll = !field.some((p) => p.safe)
    const duelReady = field.length === 2 && r.kind !== 'final'
    if (
      outsideAll &&
      !r.recheck &&
      (duelReady || fitsRetry(g, gameplay.recheckSeconds, r.kind !== 'final'))
    ) {
      // A combat KO on the siren tick may already have decided the finalists.
      recover(g, duelReady ? { kind: 'final' } : { recheck: true })
      return
    }
    // One recheck per zone. In tight overtime only the two closest
    // advance. The final check always resolves to a single winner.
    const cap = r.kind === 'final' ? 1 : r.extra && r.kind === 'crush' ? 2 : field.length
    const eligible = outsideAll ? field : field.filter((p) => p.safe)
    const keep = standings(eligible, z).slice(0, outsideAll ? 1 : cap)
    for (const p of field)
      if (!keep.includes(p)) {
        damage(g, p, p.hp, null, outsideAll || p.safe ? 'Center tiebreak' : 'Outside at siren')
        g.stats.outs++
      }
    field = alive(g)
    for (const p of field)
      if (p.safe) {
        p.checks++
        if (g.t - p.outsideAt <= 60 && p.outsideAt >= r.start)
          cue(g, 'escape', p, p.name + ' made it in the last second')
      }
  }
  for (const p of field) {
    p.rounds++
    if (p.safe && (siren || field.length === 1)) p.objectives++
    if (p.i === r.writer && r.changed >= r.start && p.safe) p.writes++
  }
  if (field.length === 1) {
    g.winner = field[0].i
    g.phase = 'VICTORY'
    cue(g, 'win', field[0], field[0].name + ' wins')
    return
  }
  const kind = field.length === 2 ? 'final' : 'crush'
  recover(g, { kind, extra: kind === r.kind })
}
