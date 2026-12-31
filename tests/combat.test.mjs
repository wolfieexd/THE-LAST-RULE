import { test } from 'node:test'
import assert from 'node:assert/strict'
import { create } from '../src/sim.js'
import { combat, damage } from '../src/combat.js'
function arena() {
  const g = create(1, 8)
  g.t = 0
  const [p, q] = g.p
  Object.assign(p, { x: 0, z: 1, ax: 0, az: -1 })
  Object.assign(q, { x: 0, z: -0.72, ax: 0, az: 1 })
  function run(n, ...actions) {
    for (let j = 0; j < n; j++) {
      g.t++
      combat(g, actions)
    }
  }
  return { g, p, q, run }
}
test('diagonal movement stays speed capped and a dodge has a cooldown', () => {
  const { p, run } = arena()
  run(25, { x: 1, z: 1 })
  assert.ok(Math.abs(Math.hypot(p.vx, p.vz) - 7.65) < 0.01)
  run(1, { x: 1, dash: true })
  assert.equal(p.stamina, 77)
  run(20, { x: 1, dash: true })
  assert.equal(p.dash, 0)
  assert.equal(p.stamina, 77)
})
test('punch costs stamina, connects only on its active frame and respects aim and reach', () => {
  for (let [az, z, damage] of [
    [1, -0.72, 0],
    [-1, -3, 0],
    [-1, -0.72, 5],
  ]) {
    const { p, q, run } = arena()
    q.z = z
    run(8, { light: true, az })
    assert.equal(q.hp, 100)
    run(1)
    assert.equal(q.hp, 100 - damage)
    assert.equal(p.stamina, 85)
    if (damage) {
      assert.ok(q.kz < 0 && q.stun && q.bruises)
      run(9)
      assert.ok(q.guard && !q.stun)
    }
    run(4, { light: true })
    assert.equal(p.serial, 1)
  }
})
test('simultaneous punches can trade, dodges avoid damage', () => {
  let { p, q, run } = arena()
  run(9, { light: true }, { light: true })
  assert.equal(p.hp, 95)
  assert.equal(q.hp, 95)
  let a = arena()
  a.run(7, { light: true })
  a.run(2, {}, { dash: true, x: 1 })
  assert.equal(a.q.hp, 100)
})
test('exhaustion blocks spending and rest replenishes stamina', () => {
  let { p, run } = arena()
  p.stamina = 1
  run(10, { light: true, grab: true, dash: true })
  assert.equal(p.cd + p.dash, 0)
  run(110)
  assert.ok(p.stamina > 27)
})
test('right click catches, WASD steers and the shove releases with momentum', () => {
  let { p, q, run, g } = arena()
  run(11, { grab: true })
  assert.equal(q.held, 0)
  assert.equal(p.grip, 1)
  assert.equal(p.stamina, 73)
  run(31, { x: 1 })
  assert.ok(p.throwing && q.kx > 42 && q.vy > 0 && q.immune)
  assert.equal(q.held, -1)
  run(12)
  assert.ok(q.x > 5 && q.y > 0)
  assert.equal(g.stats.shoves, 1)
})
test('escape spends stamina and grants regrab immunity, exhaustion prevents escape', () => {
  for (const can of [true, false]) {
    let { p, q, run } = arena()
    run(11, { grab: true })
    q.stamina = can ? 14 : 1
    run(1, {}, { dash: true })
    assert.equal(p.grip, can ? -1 : 1)
    if (can) {
      assert.ok(q.immune && q.guard)
      assert.equal(q.stamina, 0)
    }
  }
})
test('taking a hit interrupts a hold and dropping a victim clears both references', () => {
  let { p, q, g, run } = arena()
  run(11, { grab: true })
  Object.assign(g.p[2], { x: 0, z: 2.7, ax: 0, az: -1 })
  run(9, {}, {}, { light: true })
  assert.equal(q.held, -1)
  assert.equal(p.grip, -1)
  assert.equal(g.stats.shoves, 0)
})
test('timber blocks punches through cover and breaks on a second strike', () => {
  let { g, p, q, run } = arena()
  let b = g.walls[0]
  Object.assign(b, { x: 0, z: 0, nx: 0, nz: 1 })
  run(9, { light: true })
  assert.equal(b.hp, 1)
  assert.equal(q.hp, 100)
  run(28, { light: true })
  assert.equal(b.hp, 0)
  assert.ok(g.stats.wood)
})
test('a shove smashes a rail and credits the ring out exactly once', () => {
  let { g, p, q, run } = arena()
  p.z = 14.9
  p.az = 1
  q.z = 16.3
  run(11, { grab: true })
  run(36)
  assert.equal(g.rails[0], 0)
  assert.equal(q.cause, 'Ring out')
  damage(g, q, 50, p)
  assert.equal(p.kills, 1)
})
