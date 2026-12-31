import { test } from 'node:test'
import assert from 'node:assert/strict'
import { create, step, bot } from '../src/sim.js'
import { combat, damage, obstruction } from '../src/combat.js'
import { weapons, profile, level, equip, buy } from '../src/progress.js'
import { createRenderPose, relative } from '../src/camera.js'
function pair() {
  const g = create(0, 8)
  g.t = 109
  g.p = g.p.slice(0, 2)
  Object.assign(g.p[0], { x: 0, z: 0, ax: 1, az: 0 })
  Object.assign(g.p[1], { x: 1.5, z: 0, ax: -1, az: 0 })
  return g
}
test('bots avoid wasting a grab on an intact wall', () => {
  const g = pair(),
    [p, q] = g.p
  p.x = -0.8
  q.x = 0.8
  p.bot = true
  g.walls = [{ x: 0, z: 0, nx: 1, nz: 0, hp: 2 }]
  assert.ok(obstruction(g, p, q))
  assert.equal(bot(g, p).grab, false)
  g.walls[0].hp = 0
  assert.equal(bot(g, p).grab, true)
})
for (const [kit, w] of Object.entries(weapons))
  test(kit + ' contact boundaries, cooldown, flanks and guard', () => {
    for (const [x, z, expected] of [
      [w.range, 0, w.damage],
      [w.range + 0.001, 0, 0],
      [0, 1.4, 0],
      [-1.3, 0, 0],
    ]) {
      const g = pair(),
        [p, q] = g.p
      Object.assign(q, { x, z })
      Object.assign(p, { weapon: kit, atk: 12 })
      combat(g, [])
      assert.equal(100 - q.hp, expected)
      for (let n = 0; n < 15; n++) combat(g, [])
      assert.equal(p.dmg, expected)
    }
    for (const [a, hit] of [
      [-1, 1],
      [0, w.damage],
      [1, w.damage],
    ]) {
      const g = pair(),
        [p, q] = g.p
      p.weapon = kit
      Object.assign(q, { weapon: 'shield', ax: a, az: a ? 0 : 1 })
      combat(g, [{ light: true }])
      assert.equal(p.stamina, 100 - w.stamina)
      for (let n = 1; n < w.wind; n++) combat(g, [])
      assert.equal(q.hp, 100)
      combat(g, [])
      assert.equal(q.hp, 100 - hit)
      for (let n = w.wind + 1; n < w.cd; n++) combat(g, [{ light: true }])
      assert.equal(p.serial, 1)
      combat(g, [{ light: true }])
      assert.equal(p.serial, 2)
    }
  })
test('seven independent CPU controllers pursue a threat without special movement, attack or HP', () => {
  for (let i = 1; i <= 7; i++) {
    const g = create(31, 1, i % 3),
      p = g.p[i],
      q = g.p[(i % 7) + 1]
    for (const f of g.p) if (f !== p && f !== q) f.hp = 0
    Object.assign(p, { x: 0, z: 0 })
    Object.assign(q, { x: 1.75, z: 0 })
    g.t = 1
    g.rule.kind = 'final'
    let tries = 0
    for (let k = 0; k < 270; k++) {
      const u = bot(g, p)
      if (u.light || u.grab) tries++
      assert.ok(Math.hypot(u.x || 0, u.z || 0) <= 1.00001)
      g.t++
    }
    assert.ok(tries > 0)
    assert.equal(p.hp, 100)
    assert.equal(p.stamina, 100)
  }
})
test('movement acceleration, braking, recovery translation, launch and landing', () => {
  const g = pair(),
    [p, q] = g.p
  q.x = -6
  combat(g, [{ x: 1 }])
  const v = p.vx
  for (let i = 0; i < 12; i++) combat(g, [{ x: 1 }])
  assert.ok(p.vx > v && v > 0 && p.vx <= 7.65)
  for (let i = 0; i < 18; i++) combat(g, [])
  assert.ok(p.vx < 0.01)
  g.phase = 'RECOVERY'
  const x = p.x
  Object.assign(p, { vy: 3.9 })
  for (let n = 0; n < 38; n++) {
    combat(g, [{ x: 1, light: true, grab: true, dash: true }])
    damage(g, p, 2)
    assert.ok(p.y >= 0 && p.hp === 100 && !p.atk && !p.reach)
  }
  assert.equal(p.y, 0)
  assert.ok(p.x > x + 4)
})
test('same inputs at 30, 60, 120 Hz yield identical combat and no render mutations', () => {
  const outcomes = []
  for (const fps of [30, 60, 120]) {
    let acc = 0
    const g = create(47),
      pose = createRenderPose()
    for (let n = 0; n < fps * 14; n++) {
      acc += 1 / fps
      while (acc + 1e-10 >= 1 / 60) {
        pose.snapshot(g)
        const [x, z] = relative(0, -1, 0.3)
        step(g, [{ x, z, light: g.t > 56, dash: g.t === 45 }])
        acc = Math.max(0, acc - 1 / 60)
      }
      pose.sample(g, acc * 60)
    }
    assert.equal(g.t, 660)
    outcomes.push(g)
  }
  assert.deepEqual(outcomes[0], outcomes[1])
  assert.deepEqual(outcomes[0], outcomes[2])
})
test('migration, invalid inventory, duplicate charges, affordability and multiple levels', () => {
  const p = profile({ name: '<abc>', xp: 1200, credits: 39, look: { body: 12, weapon: '???' } })
  assert.equal(p.name, '')
  assert.equal(p.version, 1)
  assert.equal(p.look.weapon, 'fists')
  assert.ok(level(p.xp).lv >= 6)
  assert.equal(equip(p, ''), false)
  assert.equal(equip(p, 'club'), false)
  assert.ok(buy(p, 'club'))
  p.credits++
  assert.equal(buy(p, 'club'), '')
  assert.ok(buy(p, 'club'))
  assert.equal(p.credits, 0)
  assert.equal(equip(p, 'club'), true)
  assert.deepEqual(profile(JSON.parse(JSON.stringify(p))), p)
})
