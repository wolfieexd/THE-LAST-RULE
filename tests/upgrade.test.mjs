import test from 'node:test'
import assert from 'node:assert/strict'
import { appearance, profile, dress, starter, costumes, settle, equip, buy } from '../src/progress.js'
import { create, step, begin, rewrite, update, personalities } from '../src/sim.js'
import { damage, cue, alive } from '../src/combat.js'

test('24 body and costume combinations preserve appearance, actions and hitboxes', () => {
  const results = new Set()
  for (const presentation of [0, 1, 2])
    for (const id of Object.keys(costumes)) {
      const look = dress({ ...starter, presentation, hairColor: 5, eyes: 2, hair: 4, headwear: 3 }, id)
      const p = profile({ name: 'Ada', xp: 5000, owned: Object.keys(costumes), look })
      assert.deepEqual(p.look, look)
      assert.deepEqual(profile(JSON.parse(JSON.stringify(p))).look, look)
      const g = create(3, 1)
      g.p[0].look = look
      for (let i = 0; i < 500; i++) step(g, [{ z: -1, light: true, dash: i === 200 }])
      const { look: omit, ...state } = g.p[0]
      results.add(JSON.stringify(state))
    }
  assert.equal(results.size, 1)
  assert.equal(appearance({ hair: 4 }).headwear, 2)
  assert.equal(appearance({ presentation: -1, eyes: 777 }).presentation, 2)
  assert.equal(appearance({ outfit: 'champion' }, []).outfit, 'bomber')
})
test('wardrobe purchases use one debit and equip or reset through validated slots', () => {
  const p = profile({ xp: 100, credits: 40 })
  assert.ok(buy(p, 'champion'))
  assert.equal(buy(p, 'athlete'), '')
  assert.equal(equip(p, 'athlete'), true)
  assert.equal(p.look.shoes, 1)
  assert.ok(buy(p, 'athlete'))
  assert.equal(p.credits, 5)
  assert.equal(equip(p, 'bomber'), true)
  assert.equal(p.look.outfit, 'bomber')
})
test('rivals, comeback wins and skill badges settle once per active match', () => {
  const p = profile(),
    g = create(2, 1)
  g.t = 61
  const f = g.p[0]
  f.active = 60
  damage(g, f, 100, g.p[1])
  g.winner = 1
  settle(p, g, 0, 'first')
  assert.equal(p.rival, 'Flint')
  assert.equal(p.previousVictor, 'Flint')
  const second = create(2, 1)
  second.t = 2000
  Object.assign(second.p[0], { checks: 1, defenses: 2, active: 150 })
  for (const q of second.p.slice(1)) damage(second, q, 100, second.p[0])
  second.winner = 0
  const report = settle(p, second, 0, 'second')
  assert.equal(report.earned.length, 6)
  assert.equal(p.rivalWins, 1)
  assert.equal(p.streak, 1)
  assert.equal(p.comebacks, 1)
  assert.equal(settle(p, second, 0, 'second'), null)
  assert.ok(p.medals.every((x) => x === 1))
  const idle = create(9)
  idle.winner = 0
  assert.equal(settle(p, idle, 0, 'idle').earned.length, 0)
})
test('event record keeps credited eliminations, rewrite and duel after particle cues expire', () => {
  const g = create(2, 8)
  g.t = 300
  Object.assign(g.p[0], { x: 0, z: 0 })
  assert.ok(rewrite(g, g.p[0]))
  for (const p of g.p.slice(2)) damage(g, p, 100, g.p[0])
  step(g)
  for (let j = 0; j < 601; j++) step(g)
  for (let j = 0; j < 50; j++) cue(g, 'shove', g.p[1], '4', 0)
  damage(g, g.p[1], 100, g.p[0])
  step(g)
  assert.equal(g.winner, 0)
  assert.equal(g.p[1].killer, 0)
  assert.equal(g.highlights.filter((e) => e.type === 'out').length, 7)
  assert.equal(g.highlights.filter((e) => e.type === 'shove').length, 5)
  for (const t of ['rewrite', 'duel', 'win']) assert.ok(g.highlights.some((e) => e.type === t))
})
test('a late return into the locked ring records one genuine save', () => {
  const g = create(9, 8)
  g.t = g.rule.end - 1
  const p = g.p[0]
  Object.assign(p, { x: g.rule.to.x, z: g.rule.to.z, outsideAt: g.t - 9 })
  step(g)
  assert.ok(g.highlights.some((e) => e.type === 'escape' && e.i === 0))
})
test('seeded lane openings are announced, harmless and never run during a break', () => {
  const g = create(8, 8)
  g.t = 959
  step(g)
  assert.deepEqual(g.opening.ids, [0, 2])
  assert.equal(g.opening.until - g.t, 240)
  assert.ok(g.walls.every((b) => b.hp))
  for (let i = 0; i < 240; i++) step(g)
  assert.deepEqual(
    g.walls.map((b) => b.hp),
    [0, 2, 0, 2],
  )
  assert.ok(g.p.every((f) => f.hp === 100))
  assert.equal(g.opening, null)
  const other = create(9, 8)
  other.t = 959
  step(other)
  assert.ok(!other.opening)
})
test('seven distinct bot roles compete normally and rematches clear history', () => {
  const g = create(11)
  assert.equal(new Set(g.p.slice(1).map((p) => p.personality)).size, 7)
  while (g.winner === -1 && g.t < 15000) step(g)
  assert.equal(alive(g).length, 1)
  assert.equal(g.highlights.filter((h) => h.type === 'win').length, 1)
  const rematch = create(11)
  assert.deepEqual(rematch.highlights, [])
  assert.ok(rematch.p.every((p) => p.killer === -1 && !p.taken && p.hp === 100))
})
