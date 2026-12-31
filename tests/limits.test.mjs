import { test } from 'node:test'
import assert from 'node:assert/strict'
import { alive } from '../src/combat.js'
import { create, step, begin } from '../src/sim.js'
import { gameplay } from '../src/gameplay.js'

// Move a small field into a known formation one tick before the real siren.
// Let the simulation handle every elimination, intermission and victory.
function siren(g, miss = false) {
  assert.equal(g.phase, 'ACTIVE_ZONE')
  g.t = g.rule.end - 1
  const z = g.rule.to
  for (const [i, p] of alive(g).entries()) {
    const radius = g.rule.kind === 'final' && i === 0 ? 0 : 1.15
    const angle = (i * Math.PI) / 2
    Object.assign(p, {
      x: miss ? i * 1.5 - 3 : z.x + Math.cos(angle) * radius,
      z: miss ? (z.z < 0 ? 10 : -10) : z.z + Math.sin(angle) * radius,
      vx: 0,
      vz: 0,
      kx: 0,
      kz: 0,
    })
  }
  step(g)
  if (g.winner >= 0) return
  assert.equal(g.phase, 'RECOVERY')
  for (const [phase, ticks] of [
    ['RECOVERY', 420],
    ['WARNING', 180],
  ]) {
    for (let n = 0; n < ticks; n++) {
      assert.equal(g.phase, phase)
      step(g)
    }
  }
  assert.equal(g.phase, 'ACTIVE_ZONE')
}
function finish(g) {
  assert.equal(g.phase, 'VICTORY')
  assert.equal(g.winner, alive(g)[0].i)
  assert.equal(alive(g).length, 1)
  assert.ok(g.t + 180 < 150 * 60)
  const tick = g.t
  step(g)
  assert.equal(g.t, tick)
}
for (const retry of ['yard', 'crush', 'extra', 'final', 'none']) {
  test('clock budget with missed siren in ' + retry, () => {
    const g = create(23, 8)
    for (const p of g.p.slice(4)) Object.assign(p, { hp: 0, death: 0 })
    for (const phase of ['yard', 'crush', 'extra', 'final']) {
      if (phase === 'extra' && retry === 'crush') continue
      assert.equal(g.rule.kind, phase === 'extra' ? 'crush' : phase)
      if (phase === retry) {
        siren(g, true)
        assert.ok(g.rule.recheck)
        assert.equal(g.rule.end - g.t, 420)
      }
      // After a Yard or extra retry a second miss cannot fit at 144s.
      siren(g, phase === 'final' && ['yard', 'extra', 'final'].includes(retry))
    }
    finish(g)
    const expected = retry === 'none' ? 127 : retry === 'crush' ? 126 : 144
    assert.equal(g.t, expected * 60)
  })
}
test('late trade uses the last full overtime slot or the existing center decision', () => {
  for (const offset of [0, 1]) {
    const g = create(23, 8)
    for (const p of g.p.slice(2)) Object.assign(p, { hp: 0, death: 0 })
    g.t = 110 * 60
    begin(g, 'final')
    g.t =
      (gameplay.matchSeconds -
        gameplay.recoverySeconds -
        gameplay.warningSeconds -
        gameplay.overtimeSeconds) *
        60 -
      1 +
      offset
    for (const f of alive(g))
      Object.assign(f, { hp: 1, atk: 12, x: f.i ? 1 : -1, z: 0, ax: f.i ? -1 : 1, az: 0, cd: 20 })
    step(g)
    if (!offset) {
      assert.equal(g.phase, 'RECOVERY')
      for (let n = 0; n < 600; n++) step(g)
      assert.equal(g.rule.end, gameplay.matchSeconds * 60)
      siren(g, true)
    }
    finish(g)
  }
})
