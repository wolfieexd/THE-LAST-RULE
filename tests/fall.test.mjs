import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { Fall } from '../src/fall.js'
const rig = [
  [0, 1, 0],
  [0, 1.84, 0],
  [-0.45, 1.64, 0],
  [0.45, 1.64, 0],
  [-0.19, 1, 0],
  [0.19, 1, 0],
  [0, 2.23, 0],
  [-0.47, 1.24, 0],
  [-0.49, 0.85, 0.22],
  [0.47, 1.24, 0],
  [0.49, 0.85, 0.22],
  [-0.19, 0.56, 0],
  [-0.19, 0.17, 0],
  [0.19, 0.56, 0],
  [0.19, 0.17, 0],
]
function drop(force, rate) {
  let joints = rig.map((v) => new Vector3(...v)),
    d = new Fall(joints, new Vector3(...force))
  let max = 0
  for (let i = 0; i < rate * 4; i++) {
    d.advance(1 / rate)
    for (let { p, r } of d.nodes) {
      assert.ok(Number.isFinite(p.x + p.y + p.z) && p.y >= r)
    }
    for (let [a, b, len] of d.links)
      max = Math.max(max, Math.abs(len - d.nodes[a].p.distanceTo(d.nodes[b].p)))
  }
  console.log({ max, head: d.nodes[6].p.y })
  assert.ok(max < 0.09)
  assert.ok(d.nodes[6].p.y < 0.75)
  return d.nodes
}
test('elimination joints remain attached, settle and follow knockback', () => {
  assert.ok(drop([4, 1.4, 3], 60)[0].p.x > 0)
  assert.ok(drop([-5, 4, 2], 30)[0].p.x < 0)
  drop([0, 1.4, 2.2], 120)
})
