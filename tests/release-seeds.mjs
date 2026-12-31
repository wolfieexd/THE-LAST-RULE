import { pathToFileURL } from 'node:url'
import { create, step, bot } from '../src/sim.js'
import { alive, dist, combat } from '../src/combat.js'
import { ranking, weapons, settle, profile } from '../src/progress.js'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('out', { recursive: true })
// Counterfactual solo runner: use the same controller, timber, acceleration and
// radius, excluding opponents and future rewrites. Aim for the announced destination.
function travel(game, source) {
  const p = { ...source, i: 0, grip: -1, held: -1 }
  const g = {
    ...game,
    walls: game.walls.map((w) => ({ ...w })),
    rails: [...game.rails],
    stats: { ...game.stats },
    p: [p],
    phase: 'WARNING',
    rule: { ...game.rule, zones: [{ ...game.rule.to, r: 0 }] },
    fx: [],
    highlights: [],
  }
  let remaining = g.rule.end - g.t
  while (dist(p, g.rule.to) > g.rule.to.r && remaining > 0) {
    combat(g, [bot(g, p)])
    remaining--
  }
  assert.ok(
    remaining > 0,
    'route ' + source.i + ' ' + game.rule.kind + ' ' + JSON.stringify([source.x, source.z, g.rule.to]),
  )
  return remaining
}
export async function runSeeds(file, total = 60) {
  const tactics = {},
    roles = new Set(),
    winners = new Set()
  let routes = 0,
    minSpare = Infinity,
    protectedTransitions = 0,
    duelTrades = 0
  const rows = [],
    failures = []
  for (let i = 0; i < total; i++) {
    const tier = i % 3,
      seed = (Math.imul(0x9e3779b1, i + 1) ^ 0xd0a10947) >>> 0
    const g = create(seed, 0, tier)
    if (tier === 1) {
      g.p[3].weapon = 'club'
      g.p[6].weapon = 'shield'
    }
    if (i % 2)
      for (const f of g.p) {
        const angle = (Math.PI * f.i) / 4 + ((seed % 37) - 18) * 0.005
        f.x = Math.sin(angle) * 11.8
        f.z = Math.cos(angle) * 11.8
        f.ax = -Math.sin(angle)
        f.az = -Math.cos(angle)
      }
    const scenario = i,
      custom = i % 5 === 4
    if (custom) for (const f of g.p) f.weapon = Object.keys(weapons)[(i + f.i) % 4]
    const kits = g.p.map((p) => p.weapon),
      dead = new Set()
    let start = g.t,
      phase = g.phase,
      protectedTicks = 0,
      first = null,
      breaks = 0,
      checks = 0
    try {
      for (const [i, p] of g.p.entries()) {
        assert.ok(p.bot && p.hp === 100 && p.stamina === 100 && weapons[p.weapon])
        if (custom) assert.equal(p.weapon, Object.keys(weapons)[(scenario + i) % 4])
        else if (tier === 0) assert.equal(p.weapon, 'fists')
        else if (tier === 2) assert.equal(p.weapon, Object.keys(weapons)[(seed + i) % 4])
      }
      while (g.t < 60 * 240 && g.winner < 0) {
        const t = g.t
        step(g)
        if (!['ACTIVE_ZONE', 'RECOVERY', 'WARNING', 'VICTORY'].includes(g.phase)) throw Error('bad phase')
        if (g.t === 0 || (g.phase !== phase && g.phase === 'WARNING') || g.t === g.rule.changed) {
          for (const f of alive(g)) {
            minSpare = Math.min(minSpare, travel(g, f))
            routes++
          }
        }
        if (g.t !== t + 1) throw Error('stalled clock')
        const z = g.rule.zones[0]
        if (
          !z ||
          g.rule.zones.length !== 1 ||
          !(z.r > 0 && Number.isFinite(z.r)) ||
          !(Math.hypot(z.x, z.z) + z.r <= g.radius + 1e-6)
        )
          throw Error('invalid ring ' + JSON.stringify(z))
        if (!(Math.hypot(g.rule.to.x, g.rule.to.z) + g.rule.to.r <= g.radius + 1e-6 && g.rule.to.r > 0))
          throw Error('invalid destination')
        if (g.phase !== phase) {
          if (phase === 'RECOVERY') assert.equal(g.t - start, 420)
          if (phase === 'WARNING') assert.equal(g.t - start, 180)
          if (g.phase === 'WARNING') protectedTransitions++
          if (g.phase === 'RECOVERY') breaks++
          phase = g.phase
          start = g.t
        }
        const rest = phase === 'RECOVERY' || phase === 'WARNING'
        if (rest) protectedTicks++
        let count = 0
        for (const p of g.p) {
          if (
            !Number.isFinite(p.x + p.z + p.y + p.hp + p.stamina) ||
            p.hp < 0 ||
            p.hp > 100 ||
            p.stamina < 0 ||
            p.stamina > 100
          )
            throw Error('invalid fighter state')
          if (!p.hp) {
            dead.add(p.i)
            continue
          }
          count++
          if (p.tactic) {
            roles.add(p.personality)
            tactics[p.tactic] = (tactics[p.tactic] || 0) + 1
          }
          if (Math.hypot(p.x, p.z) > g.radius + 0.0001) throw Error('out of bounds')
          if (p.y < 0 || p.stun > 17) throw Error('invalid motion')
          if (dead.has(p.i)) throw Error('resurrection')
          if (rest && (p.atk || p.reach || p.held >= 0 || p.grip >= 0 || p.throwing))
            throw Error('protected attack')
          if (p.grip >= 0 && g.p[p.grip].held !== p.i) throw Error('dangling grip')
          if (p.held >= 0 && g.p[p.held].grip !== p.i) throw Error('orphan hold')
          if (p.weapon !== kits[p.i]) throw Error('unexpected loadout')
        }
        if (!count || (count === 1 && g.winner < 0)) throw Error('invalid alive count')
        if (g.rule.kind === 'final' && count > 2) throw Error('incorrect duel size')
        if (!first && (g.stats.grabs || g.stats.punches)) first = g.t / 60
        checks++
      }
      assert.ok(g.winner >= 0, 'timeout')
      assert.ok(g.t + 180 < 150 * 60, 'match including entry countdown took 150s or more')
      assert.equal(g.phase, 'VICTORY')
      assert.equal(dead.size, 7)
      assert.equal(alive(g)[0].i, g.winner)
      assert.equal(ranking(g)[0].i, g.winner)
      assert.equal(g.highlights.filter((e) => e.type === 'win').length, 1)
      assert.equal(g.highlights.filter((e) => e.type === 'out').length, 7)
      const t = g.t,
        w = g.winner
      step(g)
      assert.equal(g.t, t)
      assert.equal(g.winner, w)
      winners.add(w)
      // Replay settlement into a separate guest profile, without modifying the contest.
      const fake = { ...g, p: g.p.map((f) => ({ ...f, bot: f.i !== w })) },
        career = profile(),
        key = String(seed)
      assert.ok(settle(career, fake, w, key))
      assert.equal(settle(career, fake, w, key), null)
      assert.equal(career.matches, 1)
      const clean = create(seed, 0, tier)
      assert.ok(
        clean.p.every((f) => f.hp === 100 && f.death === -1 && !f.dmg && f.grip < 0) &&
          clean.winner === -1 &&
          !clean.highlights.length,
      )
      rows.push({
        seed,
        tier,
        kits,
        w,
        seconds: g.t / 60,
        first,
        checks,
        protectedTicks,
        breaks,
        history: g.history,
        ...g.stats,
      })
    } catch (e) {
      failures.push({ seed, tier, tick: g.t, error: e.message })
    }
  }
  // Force exact-tick trades in a duel and require bounded, deterministic resolution.
  for (let i = 0; i < 12; i++) {
    const g = create(i, 0, i % 3)
    g.t = 30
    g.rule.kind = 'final'
    for (const f of g.p) if (f.i >= 2) Object.assign(f, { hp: 0, death: 10 })
    for (const f of alive(g))
      Object.assign(f, { hp: 1, atk: 12, x: f.i ? 1 : -1, z: 0, ax: f.i ? -1 : 1, az: 0, cd: 20 })
    step(g)
    assert.equal(g.sudden, true)
    while (g.winner < 0 && g.t < 6000) step(g)
    assert.ok(g.winner === 0 || g.winner === 1)
    assert.equal(alive(g).length, 1)
    duelTrades++
  }
  const summary = {
    routes,
    minSpare,
    protectedTransitions,
    duelTrades,
    tactics,
    roles: roles.size,
    winners: winners.size,
    pass: rows.length,
    fail: failures.length,
    firstMax: Math.max(...rows.map((x) => x.first)),
    min: Math.min(...rows.map((x) => x.seconds)),
    max: Math.max(...rows.map((x) => x.seconds)),
    avg: rows.reduce((a, r) => a + r.seconds, 0) / rows.length,
    maxWithEntry: Math.max(...rows.map((x) => x.seconds + 3)),
    target: rows.filter((r) => r.seconds >= 90 && r.seconds <= 150).length,
    final: rows.filter((r) => r.history.includes('final')).length,
    breaks: rows.reduce((a, r) => a + r.breaks, 0),
    ticks: rows.reduce((a, r) => a + r.checks, 0),
    rewrites: rows.reduce((a, r) => a + r.rewrites, 0),
  }
  await writeFile(file, JSON.stringify({ summary, rows, failures }, null, 2))
  console.log(summary, failures.slice(0, 3))
  assert.equal(failures.length, 0)
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await runSeeds(process.argv[2] || 'out/release-seeds.json', Number(process.argv[3]) || 60)
