import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group, BoxGeometry, CylinderGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { batch, box, cylinder } from '../src/parts.js'

test('indexed batches retain the original triangle order, normals, UV seams and colors', () => {
  const g = new Group()
  const items = [
    [
      box(g, 0.787, 0.74, 0.562, 0xb97550, 0, 0.401, 0, 0.133),
      new RoundedBoxGeometry(0.787, 0.74, 0.562, 1, 0.133),
    ],
    [box(g, 1.17, 0.024, 0.805, 0x211f19, 0, 0.131, 0), new BoxGeometry(1.17, 0.024, 0.805)],
    [cylinder(g, 1.06, 0.132, 0x37332d, 0.039, 1.13, 12), new CylinderGeometry(1.06, 1.13, 0.132, 12)],
  ]
  const expected = { position: [], normal: [], uv: [], color: [] }
  for (const [mesh, original] of items) {
    mesh.rotation.y = 0.7
    mesh.updateMatrix()
    const geo = (original.index ? original.toNonIndexed() : original).applyMatrix4(mesh.matrix)
    for (const key of ['position', 'normal', 'uv']) expected[key].push(...geo.attributes[key].array)
    for (let n = 0; n < geo.attributes.position.count; n++)
      expected.color.push(...mesh.material.color.toArray())
  }
  batch(g)
  assert.equal(g.children.length, 1)
  const geo = g.children[0].geometry
  assert.ok(geo.index && geo.attributes.position.count < geo.index.count)
  const expanded = geo.toNonIndexed()
  for (const [name, values] of Object.entries(expected))
    assert.deepEqual(expanded.attributes[name].array, new Float32Array(values), name)
})
