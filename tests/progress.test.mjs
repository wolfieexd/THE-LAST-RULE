import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  profile,
  settle,
  buy,
  equip,
  appearance,
  difficulty,
  nameError,
  level,
  weapons,
  starter,
} from '../src/progress.js'
import { relative, clearance } from '../src/camera.js'
import { create, step } from '../src/sim.js'
import { combat, alive } from '../src/combat.js'
test('survivor name validation rejects markup, obscenities and unsafe lengths', () => {
  for (const name of ['', '…', 'A', 'A'.repeat(17), '<img src=x>', 'f_u_c_k', 'Sh1t', 'The Host', null, 42])
    assert.ok(nameError(name))
  for (const name of ['Elena', 'Fox 05', '曙光', 'Åsa']) assert.equal(nameError(name), '')
  assert.deepEqual(appearance({ weapon: 'constructor', gloves: '<img>', color: 999, body: [1] }), starter)
  assert.deepEqual(profile({ owned: [], look: { weapon: 'club' } }).look, starter)
})
test('level thresholds have no off-by-one errors', () => {
  assert.deepEqual(level(69), { lv: 1, xp: 69, need: 70 })
  assert.equal(level(70).lv, 2)
  assert.equal(level(158).lv, 3)
  assert.deepEqual(level(100, { base: 20, step: 0, max: 20 }), { lv: 6, xp: 0, need: 20 })
  assert.equal(level(1234, { base: 100, step: 50, max: 200 }).xp, 184)
})
test('only completed active play pays, categories are capped, replays are idempotent', () => {
  const p = profile(),
    g = create(),
    f = g.p[0]
  assert.equal(settle(p, g, 0, 'unfinished'), null)
  g.winner = 0
  g.t = 6600
  g.p.slice(1).forEach((q) => (q.hp = 0))
  Object.assign(f, { kills: 2, active: 300, rounds: 3, defenses: 200, writes: 1, objectives: 2 })
  const r = settle(p, g, 0, 'a')
  assert.equal(r.xp, 70 + 60 + 45 + 26 + 24 + 20 + 14)
  assert.ok(r.credits >= 40 && r.unlocked.some((x) => x.id === 'club'))
  assert.equal(settle(p, g, 0, 'a'), null)
  assert.equal(profile(JSON.parse(JSON.stringify(p))).xp, r.xp)
  assert.equal(p.wins, 1)
  assert.equal(p.kills, 2)
  const idle = create()
  idle.winner = 1
  assert.equal(settle(p, idle, 0, 'b').credits, 0)
})
test('store enforces levels, sufficient funds, ownership and free unequip', () => {
  const p = profile({ credits: 19 })
  assert.ok(buy(p, 'club'))
  p.xp = 70
  assert.match(buy(p, 'club'), /21/)
  assert.equal(equip(p, 'club'), false)
  p.credits = 60
  assert.equal(buy(p, 'club'), '')
  assert.ok(buy(p, 'club'))
  assert.equal(p.credits, 20)
  assert.ok(equip(p, 'club'))
  assert.equal(profile(JSON.parse(JSON.stringify(p))).look.weapon, 'club')
  assert.ok(equip(p, 'fists'))
  assert.equal(p.look.weapon, 'fists')
})
test('recent placements affect decisions separately from level', () => {
  const p = profile()
  assert.equal(difficulty(p), 0)
  p.xp = 400
  assert.equal(difficulty(p), 1)
  p.recent = [2, 1, 1]
  assert.equal(difficulty(p), 2)
  p.recent = [8, 7, 8]
  assert.equal(difficulty(p), 0)
})
test('camera ray stays inside fence for every spawn and yaw, movement rotates with view', () => {
  const [x, z] = relative(0, -1, Math.PI / 2)
  assert.ok(x < -0.9999 && Math.abs(z) < 1e-6)
  for (let p of create().p)
    for (let a = 0; a < 6.28; a += 0.04) {
      const back = clearance(p.x, p.z, a)
      assert.ok(Math.hypot(p.x + Math.sin(a) * back, p.z + Math.cos(a) * back) <= 18.851)
    }
})
function bout(id, shield = false, d = 1.8) {
  const g = create(2, 8),
    [p, q] = g.p
  Object.assign(p, { weapon: id, x: 0, z: 0, az: 1 })
  Object.assign(q, { weapon: shield ? 'shield' : 'fists', x: 0, z: d, ax: 0, az: -1 })
  return {
    g,
    p,
    q,
    run: (n) => {
      for (let j = 0; j < n; j++) {
        g.t++
        combat(g, [{ light: true, az: 1 }])
      }
    },
  }
}
test('all four swing types spend correctly and respect active frames, reach and recovery', () => {
  for (const [id, w] of Object.entries(weapons)) {
    const { p, q, run } = bout(id)
    run(w.wind)
    assert.equal(q.hp, 100)
    run(1)
    assert.equal(q.hp, 100 - w.damage)
    assert.equal(q.kz, w.power)
    assert.equal(p.stamina, 100 - w.stamina)
    assert.equal(p.cd, w.cd - w.wind)
    const far = bout(id, false, w.range + 1)
    far.run(w.wind + 1)
    assert.equal(far.q.hp, 100)
    assert.ok((w.damage * 60) / w.cd <= 11 && w.damage / w.stamina <= 0.34)
  }
})
test('shield braces against frontal attacks only and grabs bypass it', () => {
  const a = bout('club', true)
  a.run(18)
  assert.equal(a.q.hp, 99)
  assert.equal(a.q.defenses, 1)
  assert.equal(a.q.stamina, 90)
  const b = bout('club', true)
  b.q.az = 1
  b.run(18)
  assert.equal(b.q.hp, 92)
  const c = bout('club', true)
  for (let i = 0; i < 11; i++) combat(c.g, [{ az: 1, grab: true }])
  assert.equal(c.q.held, 0)
})
test('every bot tier finishes a full match without base stat changes', () => {
  for (let tier = 0; tier < 3; tier++) {
    const g = create(3, 0, tier)
    assert.ok(g.p.every((p) => p.hp === 100 && p.stamina === 100))
    while (g.winner === -1 && g.t < 12000) step(g)
    assert.equal(alive(g).length, 1)
  }
})
