import test from 'node:test'
import assert from 'node:assert/strict'
import { create, step, bot, begin } from '../src/sim.js'
import { alive, combat, damage, dist, obstruction } from '../src/combat.js'
import { profile, settle, equip, awardFor } from '../src/progress.js'
import { practice } from '../src/practice.js'

test('an off-center board blocks the whole swing and destruction restores the line of contact', () => {
  const g = create(1, 8),
    [a, b] = g.p
  const wall = { x: 0, z: 0, nx: 1, nz: 0, hp: 2 }
  g.walls = [wall]
  Object.assign(a, { weapon: 'club', x: -0.7, z: 0, ax: 1, az: 0, atk: 12 })
  Object.assign(b, { x: 2.08, z: 0 })
  assert.equal(obstruction(g, a, b), wall)
  combat(g, [])
  assert.equal(b.hp, 100)
  assert.equal(wall.hp, 1)
  wall.hp = 0
  a.atk = 12
  combat(g, [])
  assert.equal(b.hp, 92)
  for (let i = 0; i < 12; i++) combat(g, [])
  assert.equal(g.stats.punches, 1)
  assert.equal(a.dmg, 8)
})
test('a board blocks a grab and a dead attacker cannot finish a buffered swing', () => {
  const g = create(8, 8),
    [a, b] = g.p
  g.walls = [{ x: 0, z: 0, nx: 0, nz: 1, hp: 2 }]
  Object.assign(a, { x: 0, z: -0.85, ax: 0, az: 1, reach: 11 })
  Object.assign(b, { x: 0, z: 0.9 })
  combat(g, [])
  assert.equal(b.held, -1)
  a.atk = 12
  a.buffer = 8
  damage(g, a, 100, b)
  damage(g, a, 100, b)
  combat(g, [{ light: true }])
  assert.equal(b.hp, 100)
  assert.equal(b.kills, 1)
  assert.equal(g.fx.filter((f) => f.type === 'out').length, 1)
})
test('two missed sirens cannot loop forever and only one winner is announced', () => {
  const g = create(4, 8)
  g.t = g.rule.end - 1
  for (const f of g.p) {
    f.x *= 1.4
    f.z *= 1.4
  }
  step(g)
  assert.equal(g.phase, 'RECOVERY')
  for (let i = 0; i < 1100; i++) step(g)
  assert.equal(alive(g).length, 1)
  assert.equal(g.stats.sirens, 2)
  assert.equal(g.fx.filter((e) => e.type === 'win').length, 1)
})
test('a second simultaneous total knockout ends sudden death without reinstating prior outs', () => {
  const g = create(2, 8),
    [a, b] = g.p
  for (const f of g.p.slice(2)) damage(g, f, 100)
  g.t = 0
  begin(g, 'final')
  function trade() {
    Object.assign(a, { x: 0, z: -0.8, ax: 0, az: 1, hp: 4, atk: 12 })
    Object.assign(b, { x: 0, z: 0.8, ax: 0, az: -1, hp: 4, atk: 12 })
    step(g)
  }
  trade()
  assert.equal(g.phase, 'RECOVERY')
  assert.equal(alive(g).length, 2)
  for (let i = 0; i < 600; i++) step(g)
  trade()
  assert.equal(g.phase, 'VICTORY')
  assert.equal(alive(g).length, 1)
  assert.ok(g.p.slice(2).every((f) => !f.hp))
})
test('bots navigate around an intact board during warning with no combat or teleport', () => {
  const g = create(7, 0)
  g.phase = 'WARNING'
  const p = g.p[0]
  Object.assign(p, { x: 0, z: 8 })
  g.walls = [{ hp: 2, x: 0, z: 5, nx: 0, nz: 1 }]
  Object.assign(g.rule.zones[0], { x: 0, z: 0, r: 3 })
  for (const f of g.p.slice(1)) f.hp = 0
  for (let i = 0; i < 180; i++) {
    const last = { ...p }
    const cmd = bot(g, p)
    assert.equal(p.tactic, 'SEEK_SAFETY')
    assert.ok(!cmd.grab && !cmd.use && !cmd.light)
    combat(g, [cmd])
    assert.ok(dist(p, last) < 0.14)
  }
  assert.ok(dist(p, g.rule.zones[0]) <= 3)
  assert.equal(g.walls[0].hp, 2)
})
test('progress rejects stale awards after reload, practice, and under-level equipment', () => {
  const save = profile({ owned: ['baton'], xp: 0, look: { weapon: 'baton' } })
  assert.equal(save.look.weapon, 'fists')
  assert.equal(equip(save, 'baton'), false)
  const g = create(3, 1)
  g.winner = 0
  g.p[0].active = 70
  g.awards = [awardFor(g.p[0], 1)]
  const first = settle(save, g, 0, 'session-1')
  assert.equal(first.xp, 115)
  settle(save, g, 0, 'session-2')
  const copy = profile(JSON.parse(JSON.stringify(save)))
  assert.equal(settle(copy, g, 0, 'session-1'), null)
  const t = practice(copy.look, copy.name)
  t.winner = 0
  assert.equal(settle(copy, t, 0, 'drill'), null)
  assert.equal(copy.matches, 2)
})
