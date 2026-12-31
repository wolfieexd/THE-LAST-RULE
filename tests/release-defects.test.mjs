import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createLook, cameraPreferences, relative } from '../src/camera.js'
import { create, bot } from '../src/sim.js'
import { assistTarget, combat } from '../src/combat.js'
for (const fps of [30, 60, 120])
  test('capture guard expires and visible aim stays aligned at ' + fps + ' FPS', () => {
    const l = createLook(),
      cfg = cameraPreferences()
    l.reset(0, 0, true)
    for (let n = 0; n < fps * 2; n++) l.advance(1 / fps)
    l.move(240, 0, cfg)
    assert.ok(Math.abs(l.advance(1 / fps)[0] + 0.36) < 1e-9)
    l.reset()
    for (let n = 0; n < fps; n++) {
      l.move(-240 / fps, 0, cfg)
      l.advance(1 / fps)
    }
    const [yaw] = l.advance(1 / fps)
    assert.ok(Math.abs(yaw) < 1e-9)
    const [ax, az] = relative(0, -1, yaw)
    const g = create(5, 8),
      [p, q, b] = g.p
    Object.assign(p, { x: 0, z: 0 })
    Object.assign(q, { x: 0, z: -1.5 })
    Object.assign(b, { x: 2, z: 0 })
    g.walls = [{ x: 0, z: -0.75, nx: 0, nz: 1, hp: 2 }]
    assert.equal(assistTarget(g, p, ax, az, false), b)
    b.immune = 1
    assert.equal(assistTarget(g, p, ax, az, true), null)
    b.held = 3
    assert.equal(assistTarget(g, p, ax, az, false), null)
    b.held = -1
    Object.assign(p, { ax: 1, az: 0, atk: 12 })
    combat(g, [])
    assert.equal(b.hp, 95)
    assert.equal(q.hp, 100)
    g.walls[0].hp = 0
    assert.equal(assistTarget(g, p, ax, az, false), q)
  })
test('a crowd cannot redirect the bot away from its held fighter', () => {
  const g = create(5, 8),
    [p, q, b] = g.p
  g.t = 30
  Object.assign(p, { x: 0, z: 0, grip: 2, bot: true })
  Object.assign(q, { x: 0, z: -1.04 })
  Object.assign(b, { x: 1.04, z: 0, held: 0 })
  const cmd = bot(g, p)
  assert.equal(cmd.x, 1)
  assert.equal(cmd.z, 0)
  assert.ok(!cmd.grab && !cmd.light && !cmd.dash)
})
