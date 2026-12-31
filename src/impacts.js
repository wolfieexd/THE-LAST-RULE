import * as T from 'three'
import { paint, roll } from './surfaces.js'
export function impacts(scene) {
  let soft = paint(96, 96, (a, w, h) => {
    let grad = a.createRadialGradient(48, 48, 1, 48, 48, 48)
    grad.addColorStop(0, 'white')
    grad.addColorStop(0.49, '#ffffff96')
    grad.addColorStop(1, '#ffffff00')
    a.fillStyle = grad
    a.fillRect(0, 0, 96, 96)
  })
  const parts = [],
    drops = new T.IcosahedronGeometry(0.034, 0),
    red = new T.MeshBasicMaterial({ color: 0x90241a })
  for (let i = 0; i < 112; i++) {
    const stain = i >= 72
    const m = stain
      ? new T.Mesh(drops, red)
      : new T.Sprite(
          new T.SpriteMaterial({
            map: soft,
            color: 0xd3b186,
            opacity: 0.43,
            transparent: true,
            depthWrite: false,
          }),
        )
    scene.add(m)
    m.visible = false
    parts.push({ m, stain, v: new T.Vector3(), age: 0 })
  }
  let index = 0,
    bloody = 0
  function spawn(x, y, z, dx, dz, stain, scale) {
    let a = parts[stain ? 72 + (bloody++ % 40) : index++ % 72]
    a.m.visible = true
    a.age = 0
    a.scale = scale
    a.life = stain ? 0.33 + roll() * 0.18 : 0.46 + roll() * 0.47
    a.m.position.set(x + roll() * 0.26 - 0.13, y, z + roll() * 0.26 - 0.13)
    a.v.set((roll() - 0.5) * 3 + dx, roll() * (stain ? 3 : 1.9) + 0.3, (roll() - 0.5) * 3 + dz)
    if (!stain) a.m.material.color.set(roll() < 0.5 ? 0xe4cfaf : 0xaf8963)
  }
  function burst(f, g, cfg) {
    let hit = f.type === 'hit' || f.type === 'shove',
      block = ['grab', 'break', 'wood'].includes(f.type)
    if (!hit && !block && !['dash', 'out', 'rewrite'].includes(f.type)) return
    let p = g.p[f.i],
      a = f.type === 'wood' ? null : g.p[f.target],
      dx = a ? (p.x - a.x) * 0.66 : 0,
      dz = a ? (p.z - a.z) * 0.66 : 0
    let y = hit || block ? 1.48 + (p?.y || 0) : 0.119
    for (let j = 0; j < (hit ? 8 : block ? 4 : 9); j++) spawn(f.x, y, f.z, dx, dz, false, hit ? 0.86 : 1.17)
    if (hit && cfg.blood && f.injury)
      for (let j = 0; j < Math.ceil(cfg.intensity * 0.09); j++)
        spawn(f.x, y, f.z, dx, dz, true, 0.81 + roll() * 0.46)
  }
  const flecks = paint(96, 96, (a) => {
    a.fillStyle = '#681c13'
    for (let i = 0; i < 21; i++) {
      let theta = i * 2.4
      a.beginPath()
      a.arc(
        48 + 1.96 * i * Math.cos(theta),
        48 + 1.71 * i * Math.sin(theta),
        1.5 + 8 * (1 - i / 21) ** 3,
        0,
        Math.PI * 2,
      )
      a.fill()
    }
  })
  const marks = Array.from({ length: 16 }, () => {
    const m = new T.Mesh(
      new T.PlaneGeometry(0.53, 0.53),
      new T.MeshBasicMaterial({ map: flecks, transparent: true, depthWrite: false }),
    )
    m.visible = false
    m.rotation.x = -Math.PI / 2
    scene.add(m)
    return m
  })
  let cursor = 0,
    previous = -200
  const prev = Array.from({ length: 8 }, () => ({ step: 0, land: 0 }))
  function update(g, dt, menu, cfg) {
    for (let p of g.p) {
      let a = prev[p.i],
        s = Math.floor(p.step * 0.81)
      if (!menu && p.hp && p.y === 0 && ((s !== a.step && p.step > 0) || p.land > a.land)) {
        let n = p.land ? 4 : 1
        for (let j = 0; j < n; j++) spawn(p.x, 0.14, p.z, -p.vx * 0.15, -p.vz * 0.15, false, 0.55)
      }
      a.step = s
      a.land = p.land
    }
    const zone = g.rule.zones[0],
      reset = menu || g.t < previous
    previous = g.t
    const floor = (v) =>
      g.phase !== 'RECOVERY' && Math.hypot(v.x - zone.x, v.z - zone.z) < zone.r ? 0.079 : 0.016
    for (const m of marks)
      if (m.visible) {
        m.material.opacity = (Math.min(0.76, (m.until - g.t) / 95) * cfg.intensity) / 100
        m.position.y = floor(m.position)
        m.visible = !reset && cfg.blood && m.material.opacity > 0
      }
    let blood = 0
    for (let a of parts) {
      const { m, v, stain } = a
      if (!m.visible) continue
      a.age += dt
      if (reset || a.age > a.life || (stain && !cfg.blood) || m.position.y < 0.04) {
        m.visible = false
        continue
      }
      v.y -= (stain ? 14 : 1) * dt
      m.position.addScaledVector(v, dt)
      let k = a.age / a.life
      if (stain) {
        if (m.position.y < 0.23 || a.age + dt >= a.life) {
          const stain = marks[cursor++ % marks.length]
          stain.position.copy(m.position)
          stain.position.y = floor(m.position)
          stain.rotation.z = cursor * 1.92
          stain.until = g.t + 440
          stain.visible = true
          stain.material.opacity = cfg.intensity * 0.007
          m.visible = false
          continue
        }
        blood++
        m.scale.set(a.scale, 1.4 * a.scale, a.scale)
        m.rotation.z += dt * 7
      } else {
        m.material.opacity = 0.56 * (1 - k) ** 2
        m.scale.setScalar((0.33 + k * 1.62) * a.scale)
      }
    }
    scene.userData.decals = marks.filter((m) => m.visible).length
    return blood
  }
  function reset() {
    for (const { m } of parts) m.visible = false
    for (const m of marks) m.visible = false
    for (const p of prev) p.step = p.land = 0
    previous = -200
  }
  return { burst, update, reset }
}
