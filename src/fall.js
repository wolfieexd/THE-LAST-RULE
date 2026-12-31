import { Vector3, Quaternion, Matrix4 } from 'three'
// World-space Verlet joints. Capture the last visible pose, then solve a braced
// torso, a neck and four two-link limbs. No feedback into combat or room state.
const V = Vector3
export class Fall {
  constructor(points, impulse, floor = 0) {
    this.nodes = points.map((p, i) => ({
      p: p.clone(),
      prev: p.clone().addScaledVector(impulse, -(i === 6 ? 1.1 : 0.72) / 90),
      r: [0.26, 0.31, 0.19, 0.19, 0.195, 0.195, 0.4][i] || 0.172,
    }))
    for (const node of this.nodes) {
      let y = Math.max(0, node.r + floor - node.p.y)
      node.p.y += y
      node.prev.y += y
    }
    this.nodes[6].prev.x += 0.016
    // Limit knee and elbow flexion, keep the feet away from the rib cage.
    this.limits = [
      [2, 8, 0.42],
      [3, 10, 0.42],
      [4, 12, 0.59],
      [5, 14, 0.59],
      [1, 12, 1.07],
      [1, 14, 1.07],
      [12, 14, 0.31],
      [0, 6, 1.11],
      [7, 6, 0.5],
      [9, 6, 0.5],
    ]
    for (const j of [11, 12, 13, 14]) this.nodes[j].prev.addScaledVector(impulse, 0.005)
    this.links = []
    this.floor = floor
    this.time = 0
    this.remainder = 0
    const link = (a, b, f = 1) => this.links.push([a, b, points[a].distanceTo(points[b]) * f])
    for (let i = 0; i < 6; i++) for (let j = 0; j < i; j++) link(i, j)
    link(1, 6)
    link(2, 6)
    link(3, 6)
    for (let i = 0; i < 4; i++) {
      link(i + 2, 7 + i * 2)
      link(7 + i * 2, 8 + i * 2)
    }
  }
  advance(dt) {
    this.remainder += Math.min(0.18, dt)
    while (this.remainder >= 1 / 90 && this.time < 4) {
      this.remainder -= 1 / 90
      this.time += 1 / 90
      let delta = new V()
      for (let { p, prev, r } of this.nodes) {
        delta.subVectors(p, prev).multiplyScalar(0.993)
        if (p.y <= this.floor + r + 0.002) {
          delta.x *= 0.77
          delta.z *= 0.77
          delta.y = Math.max(0, -delta.y * 0.12)
        }
        prev.copy(p)
        p.add(delta)
        p.y -= 13.2 / 8100
      }
      for (let j = 0; j < 9; j++) {
        for (let [a, b, d] of this.limits) {
          const p = this.nodes[a].p,
            q = this.nodes[b].p
          delta.subVectors(q, p)
          let l = delta.length() || 0.0001
          if (l < d) {
            delta.multiplyScalar((0.45 * (d - l)) / l)
            q.add(delta)
            p.sub(delta)
          }
        }
        for (let [a, b, d] of this.links) {
          const p = this.nodes[a].p,
            q = this.nodes[b].p
          delta.subVectors(q, p)
          const length = delta.length() || 1
          delta.multiplyScalar(((length - d) * 0.5) / length)
          p.add(delta)
          q.sub(delta)
        }
        for (let { p, r } of this.nodes) {
          p.y = Math.max(this.floor + r, p.y)
          let l = Math.hypot(p.x, p.z)
          if (l > 18.1) {
            p.x *= 18.1 / l
            p.z *= 18.1 / l
          }
        }
      }
    }
  }
}
const up = new V(0, 1, 0),
  down = new V(0, -1, 0)
const world = (o) => o.getWorldPosition(new V())
export function collapse(base, spine, head, limbs, p, floor) {
  base.updateMatrixWorld(true)
  let joints = [
    world(spine),
    world(head),
    ...limbs.map((l) => world(l.upper)),
    head.localToWorld(new V(0, 0.39, 0)),
  ]
  for (const { lower, reach } of limbs) joints.push(world(lower), lower.localToWorld(new V(0, -reach, 0)))
  let dir = new V(p.vx + p.kx, 0, p.vz + p.kz)
  if (dir.length() < 1) dir.set(-p.ax, 0.05, -p.az)
  dir.normalize().multiplyScalar(Math.min(6, 2.2 + Math.hypot(p.kx, p.kz) * 0.145))
  dir.y = 1.4 + Math.max(0, p.vy) * 0.6
  const fall = new Fall(joints, dir, floor)
  function orient(o, v, axis) {
    let q = o.parent.getWorldQuaternion(new Quaternion()).invert()
    o.quaternion.setFromUnitVectors(axis, v.applyQuaternion(q).normalize())
  }
  return (dt) => {
    fall.advance(dt)
    const n = fall.nodes.map((v) => v.p)
    const y = new V().subVectors(n[1], n[0]).normalize(),
      x = new V().subVectors(n[3], n[2]).normalize()
    const z = new V().crossVectors(x, y).normalize()
    x.crossVectors(y, z)
    base.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(x, y, z))
    spine.rotation.set(0, 0, 0)
    base.position.copy(n[0]).sub(spine.position.clone().applyQuaternion(base.quaternion))
    orient(head, new V().subVectors(n[6], n[1]), up)
    limbs.forEach(({ upper, lower }, i) => {
      orient(upper, new V().subVectors(n[7 + i * 2], n[2 + i]), down)
      orient(lower, new V().subVectors(n[8 + i * 2], n[7 + i * 2]), down)
    })
    return n[0]
  }
}
