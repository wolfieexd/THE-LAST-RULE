import { test } from 'node:test'
import assert from 'node:assert/strict'
import { create, step, catalog, begin, update, canWrite, rewrite } from '../src/sim.js'
import { alive, dist, damage } from '../src/combat.js'
test('ring travels and shrinks, with a five-second lock in every phase', () => {
  for (const kind of ['yard', 'crush', 'final']) {
    let g = create(3, 8)
    g.t = 0
    begin(g, kind)
    let r = g.rule,
      z = r.zones[0]
    g.t = r.lock / 2
    update(g)
    assert.ok(z.r < r.from.r && z.r > r.to.r && dist(z, r.to) > 1)
    g.t = r.end - 300
    update(g)
    assert.ok(dist(z, r.to) < 0.001 && Math.abs(z.r - r.to.r) < 0.001)
    assert.ok(!canWrite(g))
  }
})
test('lever requires proximity and readiness, reverses the route once without jumping', () => {
  for (let kind of ['yard', 'crush', 'final']) {
    let g = create(3, 8),
      p = g.p[0]
    g.t = 0
    begin(g, kind)
    let r = g.rule
    assert.ok(!canWrite(g))
    g.t = r.close - 1
    update(g)
    const z = { ...r.zones[0] },
      to = { ...r.to }
    assert.ok(!rewrite(g, p))
    p.x = p.z = 0
    p.stun = 5
    assert.ok(!rewrite(g, p))
    p.stun = 0
    assert.ok(rewrite(g, p))
    update(g)
    assert.deepEqual(z, r.zones[0])
    assert.equal(r.to.x, -to.x)
    assert.ok(!canWrite(g) && !rewrite(g, p))
    assert.ok(r.end - g.t >= 720)
  }
})
test('at zero only outsiders fall and survivors advance to the Crush', () => {
  const g = create(5, 8),
    r = g.rule
  g.t = r.end - 1
  for (let i = 0; i < 3; i++) Object.assign(g.p[i], { x: r.to.x, z: r.to.z + (i - 1) * 1.5 })
  for (let i = 3; i < 8; i++) Object.assign(g.p[i], { x: i * 1.5 - 8, z: -13 })
  step(g)
  assert.equal(alive(g).length, 3)
  assert.equal(g.p[4].cause, 'Outside at siren')
  assert.equal(g.phase, 'RECOVERY')
  assert.deepEqual(g.eliminated, [3, 4, 5, 6, 7])
  assert.equal(g.phaseEnd - g.t, 420)
  assert.equal(g.rule, r)
  assert.equal(g.round, 1)
  const start = g.t
  while (g.t < start + 419) step(g)
  assert.equal(g.phase, 'RECOVERY')
  step(g)
  assert.equal(g.phase, 'WARNING')
  assert.equal(g.rule.kind, 'crush')
  assert.equal(g.rule.start - g.t, 180)
  const zone = { ...g.rule.zones[0] }
  for (let i = 0; i < 179; i++) step(g)
  assert.equal(g.phase, 'WARNING')
  assert.deepEqual(g.rule.zones[0], zone)
  step(g)
  assert.equal(g.phase, 'ACTIVE_ZONE')
  assert.equal(g.t - start, 600)
  assert.equal(g.rule.end - g.t, catalog.crush.sec * 60)
  assert.equal(g.stats.sirens, 1)
  assert.equal(g.round, 2)
  assert.equal(g.p[0].rounds, 1)
  assert.equal(g.fx.filter((f) => f.type === 'out').length, 5)
  assert.deepEqual(
    alive(g).map((p) => p.i),
    [0, 1, 2],
  )
})
test('all-out siren grants seven seconds to re-enter, with no arbitrary winner', () => {
  let g = create(4, 8)
  g.t = g.rule.end - 1
  for (let p of g.p) {
    p.x *= 1.45
    p.z *= 1.45
  }
  step(g)
  assert.equal(alive(g).length, 8)
  const original = g.rule
  assert.equal(g.phase, 'RECOVERY')
  for (let i = 0; i < 600; i++) step(g)
  assert.equal(g.rule, original)
  assert.equal(g.rule.end - g.t, 420)
  assert.equal(g.winner, -1)
})
test('two left enter Last Stand and a sole occupant wins', () => {
  let g = create(6, 8)
  g.t = 0
  for (let p of g.p.slice(2)) p.hp = 0
  step(g)
  assert.equal(g.phase, 'RECOVERY')
  for (let i = 0; i < 600; i++) step(g)
  assert.equal(g.phase, 'ACTIVE_ZONE')
  assert.equal(g.rule.kind, 'final')
  g.t = g.rule.end - 1
  Object.assign(g.p[0], { x: g.rule.to.x, z: g.rule.to.z })
  step(g)
  assert.equal(g.winner, 0)
  assert.equal(g.phase, 'VICTORY')
  const end = g.t
  step(g)
  assert.equal(g.t, end)
})
test('same inputs reproduce the full match with all seven bots', () => {
  function play(seed) {
    let g = create(seed, 1)
    while (g.winner < 0 && g.t < 13000) step(g, [g.t < 75 ? { z: -1 } : {}])
    assert.equal(alive(g).length, 1)
    assert.ok(g.stats.grabs && g.stats.shoves && g.stats.punches && g.stats.rewrites)
    return g
  }
  // Repositioning changes which seeds reach a duel. Cover both a
  // full Last Stand and an earlier decisive finish with the original seed.
  const duel = play(1)
  assert.ok(duel.history.includes('final'))
  assert.deepEqual(duel, play(1))
  assert.deepEqual(play(2654435761), play(2654435761))
})
test('recovery and warning ignore buffered or held actions, release grips and let bots and humans move', () => {
  const g = create(5, 1)
  const [p, b, q] = g.p
  g.t = g.rule.end - 1
  for (const f of g.p) Object.assign(f, { x: f.i - 4, z: -13 })
  for (const f of [p, b, q]) Object.assign(f, { x: g.rule.to.x + f.i * 1.25, z: g.rule.to.z })
  Object.assign(p, { grip: 1, hold: 20, ax: 1, az: 0, buffer: 4, attempt: 5 })
  Object.assign(b, { held: 0 })
  q.atk = 17
  step(g)
  assert.equal(g.phase, 'RECOVERY')
  assert.equal(p.grip, -1)
  assert.equal(b.held, -1)
  const stats = { ...g.stats }
  const start = { ...p },
    botStart = { ...b }
  for (let i = 1; i < 600; i++) {
    step(g, [{ light: true, grab: true, use: true, dash: true, x: i < 25 ? -1 : 0 }])
    assert.equal(g.phase, i < 420 ? 'RECOVERY' : 'WARNING')
    assert.equal(canWrite(g), false)
    assert.equal(rewrite(g, p), false)
    damage(g, b, 100, p)
    for (const f of [p, b, q]) {
      assert.equal(f.hp, 100)
      assert.equal(f.grip, -1)
      assert.equal(f.atk + f.reach + f.dash + f.attempt + f.buffer, 0)
    }
    if (i === 200) {
      assert.ok(dist(b, botStart) > 1)
      assert.ok(dist(p, start) > 1)
    }
  }
  assert.deepEqual(g.stats, stats)
  assert.equal(
    g.fx.filter(
      (e) =>
        e.t > g.rule.start - 600 && ['swing', 'reach', 'grab', 'hit', 'shove', 'rewrite'].includes(e.type),
    ).length,
    0,
  )
  step(g, [{ light: true }])
  assert.ok(p.atk > 0)
})
test('siren with only one survivor skips both waits, two survivors get the full break', () => {
  for (const n of [1, 2]) {
    const g = create(5, 8)
    g.t = g.rule.end - 1
    for (const f of g.p)
      Object.assign(f, f.i < n ? { x: g.rule.to.x + f.i * 1.25, z: g.rule.to.z } : { x: f.i - 4, z: -13 })
    step(g)
    assert.equal(alive(g).length, n)
    if (n === 1) {
      assert.equal(g.winner, 0)
      assert.equal(g.phase, 'VICTORY')
      assert.equal(g.phaseEnd, null)
    } else {
      assert.equal(g.phase, 'RECOVERY')
      for (let i = 0; i < 600; i++) step(g)
      assert.equal(g.rule.kind, 'final')
      assert.equal(g.t, g.rule.start)
      assert.equal(g.rule.end - g.t, catalog.final.sec * 60)
    }
  }
})
test('two left on an all-outside check get a single recovery before the duel', () => {
  const g = create(4, 8)
  g.t = g.rule.end - 1
  for (const p of g.p.slice(2)) p.hp = 0
  Object.assign(g.p[0], { x: 0, z: 14 })
  Object.assign(g.p[1], { x: 0, z: -14 })
  step(g)
  for (let i = 0; i < 601; i++) step(g)
  assert.equal(g.rule.kind, 'final')
  assert.equal(g.phase, 'ACTIVE_ZONE')
  assert.equal(g.stats.sirens, 1)
  assert.equal(g.round, 2)
})
