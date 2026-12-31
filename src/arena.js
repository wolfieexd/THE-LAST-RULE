import * as T from 'three'
import { box, group, mesh, batch, cylinder, ring, glow, steel, dark, gold, white } from './parts.js'
import { paint, wear, roll, wallSkin, yardSurface, planks } from './surfaces.js'
import { TAU, dist, clamp, panels } from './combat.js'
import { canWrite, catalog, left } from './sim.js'
const rust = 0x884227,
  tar = 0x312d25
function panel(parent, w, h, map, x, y, z, cut = false) {
  const m = mesh(
    parent,
    new T.PlaneGeometry(w, h),
    new T.MeshStandardMaterial({
      map,
      side: T.DoubleSide,
      alphaTest: cut ? 0.36 : 0,
      roughness: 0.84,
    }),
    x,
    y,
    z,
  )
  m.receiveShadow = true
  return m
}
function sign(text, bg = '#352d23', fg = '#f0dcc1', stripe = false) {
  return paint(768, 192, (a, w, h) => {
    a.fillStyle = bg
    a.fillRect(0, 0, w, h)
    if (stripe)
      for (let i = 0; i < 20; i++) {
        a.save()
        a.translate(i * 52 - 70, 0)
        a.transform(1, 0, 0.53, 1, 0, 0)
        a.fillStyle = '#25241f'
        a.fillRect(0, 0, 26, h)
        a.restore()
      }
    else {
      a.fillStyle = fg
      a.font = '900 143px Arial'
      a.textAlign = 'center'
      a.fillText(text, w / 2, 146, 715)
      a.strokeStyle = fg
      a.lineWidth = 4
      a.strokeRect(9, 9, w - 18, h - 18)
    }
    wear(a, w, h, 1.5)
  })
}
function line(parent, points, color, width = 0.04) {
  const path = new T.CatmullRomCurve3(points)
  return mesh(parent, new T.TubeGeometry(path, Math.max(14, points.length), width, 4, false), color)
}
function cable(parent, a, b, drop, width = 0.036) {
  const mid = a.clone().lerp(b, 0.5)
  mid.y -= drop
  line(parent, [a, mid, b], 0x171810, width)
}
const vec = (x, y, z) => new T.Vector3(x, y, z)
function around(scene, a, r) {
  const m = group(scene, -Math.sin(a) * r, 0, -Math.cos(a) * r)
  m.rotation.y = a
  return m
}
export function arena(scene) {
  const scenery = group(scene)
  const floor = mesh(scenery, new T.PlaneGeometry(42, 42), yardSurface())
  floor.rotation.x = -Math.PI / 2
  // Opaque foreground depth rejects hidden fragments of the textured yard.
  // Keep the timber above it and the larger dirt plane last.
  floor.renderOrder = 10
  floor.receiveShadow = true
  const surround = box(scenery, 180, 0.18, 180, 0x705641, 0, -0.108, 0)
  surround.renderOrder = 11
  surround.receiveShadow = true
  let skins = {
    wall: wallSkin('wall'),
    iron: wallSkin('iron'),
    steel: wallSkin('steel'),
  }
  let stripes = sign('', '#d2a236', '#241707', true),
    warning = sign('KEEP CLEAR', '#832a18')
  let net = paint(256, 256, (a, w, h) => {
    for (let i = -256; i < 512; i += 32) {
      for (let s of [-1, 1]) {
        a.beginPath()
        a.moveTo(i, 0)
        a.lineTo(i + s * 256, 256)
        a.strokeStyle = '#4a382b'
        a.lineWidth = 2.6
        a.stroke()
      }
    }
  })
  net.wrapS = net.wrapT = T.RepeatWrapping
  net.repeat.set(3, 1)
  let girders = group(scenery),
    gates = [],
    boards = [],
    lamps = [],
    fences = []
  const clock = paint(1024, 216, () => {})
  const board = clock.image.getContext('2d')
  function frame(parent, x, y, z, w, h) {
    for (let i of [-1, 1]) box(parent, 0.14, h, 0.15, rust, x + i * w * 0.5, y, z)
    for (let j = 0; j <= h; j += 2.5) box(parent, w, 0.13, 0.18, steel, x, y - h * 0.5 + j, z)
    for (let i of [-1, 1])
      box(parent, 0.069, Math.hypot(w, h), 0.094, steel, x, y, z + 0.05).rotation.z = i * Math.atan(w / h)
  }
  for (let i = 0; i < 8; i++) {
    let a = (i * TAU) / 8,
      wall = around(scenery, a, 27),
      beam = group(wall),
      h = i % 2 ? 5 : 6
    // Seams between concrete slabs, glazed factory bays, rust streaks.
    for (let j = -1; j <= 1; j++) {
      panel(wall, 7.53, h, skins.wall, j * 7.51, h / 2, 0)
      box(beam, 0.34, h + 0.37, 0.55, 0x655c51, j * 7.51 - 3.74, h / 2, 0.13)
    }
    box(beam, 22.7, 0.32, 0.7, 0x403e35, 0, h, 0.05)
    if (i % 2 === 0) {
      let door = group(wall, 0, 0, 0.47)
      gates.push(door)
      panel(door, 6.2, 4.53, skins.iron, 0, 2.2, 0)
      panel(door, 6.21, 0.43, stripes, 0, 0.44, 0.04)
      panel(door, 3.4, 0.82, warning, 0, 2.08, 0.036)
      for (let s of [-1, 1]) box(beam, 0.43, 5, 0.72, steel, 3.3 * s, 2.45, 0.47)
      box(beam, 7.2, 0.5, 0.7, tar, 0, 4.77, 0.48)
      box(beam, 6.3, 4.5, 0.12, 0x1d1c19, 0, 2.2, 0.31)
      box(beam, 11.55, 2.87, 0.36, tar, 0, 7.13, 0)
      boards.push(panel(wall, 11.31, 2.53, clock, 0, 7.16, 0.21))
      for (let s of [-1, 1]) {
        panel(wall, 3.9, 1.75, sign('0' + (i / 2 + 1), '#453427'), s * 7.33, 3.47, 0.12)
        box(beam, 0.12, 8.3, 0.12, steel, s * 5.6, 4.25, 0.2)
        let bulb = box(wall, 0.48, 0.32, 0.29, 0xffad4a, s * 3.8, 4.79, 0.58, 0, true)
        lamps.push(bulb)
      }
    } else {
      panel(
        wall,
        10.6,
        1.86,
        sign(
          i === 1 ? 'SECTOR  09' : i === 3 ? 'NO EXIT' : i === 5 ? 'YARD  B' : 'RESTRICTED',
          '#a48141',
          '#211f19',
        ),
        0,
        3.28,
        0.11,
      )
      for (let j = -2; j <= 2; j++) {
        frame(beam, j * 4.25, 4.3, 1.85, 4.25, 8.6)
        box(beam, 4.27, 0.16, 1.96, 0x715238, j * 4.25, 5.46, 1)
      }
    }
    let shed = around(scenery, a, 34 + (i % 3)),
      roof = group(shed),
      H = 9 + roll() * 7
    box(roof, 27, H, 7, 0x574f46, 0, H / 2, -3.65)
    for (let j = -1; j <= 1; j++) panel(shed, 9, H, skins[i % 3 ? 'steel' : 'iron'], j * 9, H / 2, 0)
    for (let j = -6; j <= 6; j++) {
      box(roof, 1.76, 2.71, 0.18, 0x282c2a, j * 1.98, H - 2, 0.18)
      for (let k = -1; k <= 1; k++)
        for (let l = 0; l < 2; l++)
          box(
            roof,
            0.48,
            1.17,
            0.064,
            roll() > 0.79 ? 0xb49b70 : roll() > 0.42 ? 0x616966 : 0x3f4545,
            j * 1.98 + k * 0.548,
            H - 2.61 + l * 1.26,
            0.3,
          )
    }
    box(roof, 28, 0.22, 8.8, tar, 0, H, -3.69)
    for (let j = -2; j <= 2; j++) {
      box(roof, 4.8, 0.29, 3.6, 0x372c26, j * 5, H + 1.03, -1.13).rotation.x = -0.57
      box(roof, 4.8, 1.95, 0.23, 0x465352, j * 5, H + 0.91, -2.66)
    }
    if (i % 2 === 0) {
      let stack = group(shed, i % 4 ? 8 : -9, 0, -8)
      let length = 24 + 10 * roll()
      cylinder(stack, 1.24, length, 0x8c5034, length / 2, 2.1, 18)
      for (let j = 0; j < 4; j++)
        cylinder(
          stack,
          1.309 + j * 0.054,
          0.84,
          j % 2 ? 0x624130 : 0xe1d7bb,
          length - 1.9 * j,
          1.33 + j * 0.055,
          18,
        )
      batch(stack)
    }
    for (let j = 0; j < 3; j++)
      cable(beam, vec(-11, 8.74 + j * 0.49, 1.32), vec(11, 9 + j * 0.38, 1.32), 1.8 + 0.28 * j)
    for (let s of [-1, 1]) box(beam, 0.16, 10.5, 0.2, tar, s * 10.9, 4.82, 1.33)
    batch(beam)
    batch(roof)
  }
  for (let i = 0; i < 12; i++) {
    let a = (i * TAU) / 12,
      seg = around(scenery, a, 19.8),
      f = group(seg)
    fences.push({ seg, a })
    for (let j = -2; j <= 2; j++) box(f, 2.06, 0.79, 0.78, j % 2 ? 0x716856 : 0x827867, j * 2.11, 0.34, 0)
    for (let j = -1; j <= 1; j++) box(f, 0.118, 3.9, 0.133, rust, j * 5.25, 1.87, 0.12)
    for (let y of [0.84, 3.19, 3.64]) box(f, 10.6, 0.079, 0.09, tar, 0, y, 0.066)
    panel(seg, 10.57, 2.42, net, 0, 1.99, 0.04, true)
    let loop = []
    for (let n = 0; n <= 200; n++)
      loop.push(vec(-5.3 + n * 0.053, 3.67 + 0.31 * Math.cos(n * 0.637), 0.29 * Math.sin(n * 0.637)))
    line(f, loop, rust, 0.021)
    if (i % 3 === 0) panel(seg, 7.1, 0.61, stripes, 0, 0.39, 0.404)
    else if (i % 2) panel(seg, 2.4, 0.64, warning, 0, 1.96, 0.15)
    for (let j = 0; j < 15; j++) {
      let m = box(
        f,
        0.16 + roll() * 0.5,
        0.05 + roll() * 0.26,
        0.16 + roll() * 0.36,
        roll() < 0.5 ? 0x554237 : 0x8b7b64,
        roll() * 9 - 4.5,
        0.08,
        1.04 + roll() * 1.17,
      )
      m.rotation.set(roll() * 0.34, roll() * 4, 0)
    }
    batch(f)
  }
  for (let i = 0; i < 6; i++) {
    let a = ((i + 0.42) * TAU) / 6,
      tower = around(scenery, a, 23.3),
      stand = group(tower)
    for (let j = 0; j < 3; j++) frame(stand, 0, 2.5 + 5 * j, 0, 1.4, 5)
    box(stand, 4.32, 2.69, 0.32, tar, 0, 14.68, 0).rotation.x = 0.33
    for (let j = -2; j <= 2; j++)
      for (let k = -1; k <= 1; k++) {
        box(
          stand,
          0.64,
          0.56,
          0.2,
          0xffedbe,
          j * 0.8,
          14.69 + k * 0.74,
          0.3 + k * 0.247,
          0,
          true,
        ).rotation.x = 0.33
      }
    glow(tower, 0xffce85, 6.8, 0, 14.3, 1, 0.44)
    for (let k of [-1, 1]) {
      const horn = mesh(stand, new T.CylinderGeometry(0.4, 0.09, 0.74, 14, 1, true), steel, k * 0.64, 8, 0.41)
      horn.rotation.x = 1.91
      mesh(stand, new T.CircleGeometry(0.3, 14), tar, k * 0.64, 7.914, 0.68)
    }
    batch(stand)
  }
  for (let i = 0; i < 112; i++) {
    let r = 17.86 + roll() * 1.47,
      a = roll() * TAU
    box(
      girders,
      0.05 + roll() * 0.24,
      0.03 + roll() * 0.12,
      0.24,
      roll() < 0.5 ? rust : 0xa39781,
      r * Math.sin(a),
      0.042,
      r * Math.cos(a),
    ).rotation.y = a
  }
  batch(girders)
  // Walls, cables and towers never move. Gates still animate under their
  // fixed parents, and visibility, textures and materials remain live.
  scenery.updateMatrixWorld(true)
  scenery.traverse((node) => {
    if (!gates.includes(node)) node.matrixAutoUpdate = false
  })
  // Sliding timber decks, flush at the rim so contact tests retain the rule radius.
  const timber = planks()
  // These arrows sit outside the exact collision radius and retain a readable
  // size when the remaining deck is only wide enough for one contestant.
  const pointers = Array.from({ length: 8 }, (_, i) => {
    const pivot = group(scene),
      tip = group(pivot)
    pivot.rotation.y = (i * TAU) / 8
    for (let s of [-1, 1]) {
      box(tip, 0.58, 0.014, 0.24, 0x332b23, s * 0.18, 0, 0.01).rotation.y = -s * 0.76
      box(tip, 0.49, 0.014, 0.144, 0xffd23d, s * 0.18, 0.025, 0.01, 0, true).rotation.y = -s * 0.76
    }
    batch(tip)
    return { pivot, tip }
  })
  const bands = new T.MeshBasicMaterial({ color: 0xffd03a })
  const decks = [0].map((i) => {
    const rotor = group(scene)
    const base = cylinder(rotor, 1, 0.064, 0x372e21, 0.029, 1, 80)
    const d = mesh(
      rotor,
      new T.CircleGeometry(1, 96),
      new T.MeshStandardMaterial({
        map: timber,
        bumpMap: timber,
        bumpScale: 0.012,
        roughness: 0.79,
      }),
      0,
      0.063,
    )
    d.rotation.x = -Math.PI * 0.5
    d.renderOrder = 5
    d.receiveShadow = true
    ring(rotor, 1, 0.059, 0x452c14, 0.066)
    ring(rotor, 1, 0.044, bands, 0.071)
    ring(rotor, 0.945, 0.009, 0xffefa2, 0.072)
    return rotor
  })
  const center = group(scene),
    station = group(scene)
  cylinder(station, 1.06, 0.132, 0x37332d, 0.039, 1.13, 12)
  cylinder(station, 0.89, 0.028, 0x595449, 0.112, 0.89, 12)
  box(station, 1.17, 0.024, 0.805, 0x211f19, 0, 0.131, 0)
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12
    box(station, 0.079, 0.042, 0.079, 0x8a806a, 0.94 * Math.sin(a), 0.125, 0.94 * Math.cos(a)).rotation.y = a
  }
  for (let i = -3; i <= 3; i++) box(station, 0.134, 0.025, 0.73, 0x484640, i * 0.157, 0.15, 0)
  batch(station)
  ring(center, 2.53, 0.052, steel, 0.025, false)
  box(center, 0.81, 1.16, 0.67, 0x9a5e20, 0, 0.64, 0, 0.06)
  for (let j of [-1, 1]) {
    box(center, 0.086, 0.94, 0.72, tar, 0.36 * j, 0.74, 0)
    box(center, 0.67, 0.65, 0.051, 0xc7913b, 0, 0.75, 0.35 * j)
    for (let k = 0; k < 4; k++) box(center, 0.36, 0.035, 0.07, dark, 0, 0.65 + k * 0.082, 0.38 * j)
  }
  box(center, 1.14, 0.17, 0.77, 0x302f29, 0, 1.24, 0)
  batch(center)
  const handle = group(scene, 0, 1.28, 0)
  box(handle, 0.072, 0.68, 0.082, steel, 0, 0.29, 0)
  box(handle, 0.42, 0.126, 0.15, 0xad3414, 0, 0.63, 0, 0.048)
  batch(handle)
  const light = mesh(
    scene,
    new T.CylinderGeometry(0.12, 0.136, 0.25, 12),
    new T.MeshBasicMaterial({ color: 0xd67e21 }),
    0.37,
    1.46,
    0,
  )
  const halo = glow(scene, 0xff8a1f, 1.84, 0.37, 1.56, 0)

  // Split rails fall on their outside hinge, leaving the exposed rim dangerous.
  const rails = Array.from({ length: panels + 4 }, (_, i) => {
    const inner = i >= panels,
      span = inner ? 3 : 5.76
    const pivot = group(scene),
      w = group(pivot)
    for (const s of [-1, 1]) {
      const x = s * (span * 0.5 - 0.21)
      box(w, 0.19, 1.3, 0.18, 0x624328, x, 0.65)
      box(w, 0.225, 0.27, 0.25, steel, x, 0.15)
      box(w, 0.21, 0.1, 0.21, 0xeea441, x, 1.22)
    }
    for (let j = 0; j < 3; j++) {
      const y = 0.35 + 0.34 * j
      box(w, span, 0.28, 0.115, [0x946237, 0x795337, 0xaa7343][j], 0, y, 0)
      for (let k = 0; k < 9; k++) {
        let x = Math.sin(87 * k + i) * span * 0.33
        box(
          w,
          0.24 + (k % 4) * 0.16,
          0.011,
          0.119,
          k % 2 ? 0x533621 : 0xbc8c56,
          x,
          y + 0.113 * Math.cos(k * i + j),
          0,
        )
      }
      for (const s of [-1, 1]) {
        box(w, 0.056, 0.063, 0.24, dark, s * (span * 0.5 - 0.21), y)
        if (j === 2)
          for (let m = 0; m < 3; m++)
            box(
              w,
              0.133,
              0.293,
              0.134,
              m % 2 ? 0x302c23 : 0xf6ae38,
              s * (span * 0.5 - 0.51 - 0.18 * m),
              y,
            ).rotation.z = -0.32
      }
    }
    batch(w)
    return { pivot, w, hp: 2, at: -90 }
  })
  center.add(handle, light, halo)
  const dust = new Float32Array(740 * 3)
  for (let j = 0; j < dust.length; j += 3) {
    dust[j] = roll() * 50 - 25
    dust[j + 1] = roll() * 12
    dust[j + 2] = roll() * 50 - 25
  }
  let geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(dust, 3))
  const motes = new T.Points(
    geo,
    new T.PointsMaterial({
      color: 0xffe8bd,
      size: 0.024,
      opacity: 0.52,
      transparent: true,
      depthWrite: false,
    }),
  )
  scene.add(motes)
  let last = '',
    oldRound = '',
    gateAge = 0
  return (g, t, menu, quality, cam) => {
    const r = g.rule,
      resting = g.phase === 'RECOVERY',
      live = canWrite(g)
    let seconds =
      menu || (g.practice && !Number.isFinite(g.rule.end))
        ? '09'
        : String(Math.ceil(left(g))).padStart(2, '0')
    let title = menu
      ? 'THE YARD'
      : resting
        ? 'RECOVERY'
        : g.phase === 'WARNING'
          ? 'GET READY'
          : catalog[r.kind].name.toUpperCase()
    if (title + seconds !== last) {
      last = title + seconds
      board.fillStyle = '#252520'
      board.fillRect(0, 0, 1024, 216)
      board.fillStyle = '#e4d4af'
      board.font = 'bold 106px Arial'
      board.fillText(title, 23, 148, 752)
      for (let j = 0; j < 2; j++) {
        board.fillStyle = '#121311'
        board.fillRect(804 + j * 104, 19, 99, 177)
        board.fillStyle = '#f9be60'
        board.font = 'bold 145px monospace'
        board.fillText(seconds[j], 810 + j * 104, 157, 96)
      }
      board.fillStyle = '#171611ad'
      board.fillRect(0, 106, 1024, 5)
      clock.needsUpdate = true
    }
    if (oldRound !== g.round + ' ' + r.writer) {
      gateAge = t
      oldRound = g.round + ' ' + r.writer
    }
    const age = t - gateAge
    decks.forEach((d, i) => {
      const z = r.zones[i]
      d.visible = !!z && !menu && !resting
      if (!z) return
      d.position.set(z.x, 0, z.z)
      d.scale.set(z.r, Math.min(1, 0.2 + age * 2.3), z.r)
      d.rotation.y = i * 0.65 + Math.max(0, 1 - age * 1.6) * 0.28
    })
    for (const { pivot, tip } of pointers) {
      const z = r.zones[0]
      pivot.visible = !menu && !resting && z.r < 3.45
      pivot.position.set(z.x, 0.079, z.z)
      tip.position.z = z.r + 0.44 + 0.095 * Math.cos(t * 6)
      tip.scale.setScalar(clamp((3.45 - z.r) * 2, 0, z.r < 1 ? 0.74 : 1))
    }
    gates.forEach(
      (gate, i) =>
        (gate.position.y =
          (r.kind === 'final' ? 0 : 0.38 + ((g.round + i) % 2) * 0.66) +
          Math.sin(Math.min(3.14, age * 2)) * 0.6),
    )
    for (let l of lamps) l.visible = live || age > 2 || Math.sin(age * 16) > 0
    handle.rotation.x += ((r.writer >= 0 ? 0.98 : -0.85) - handle.rotation.x) * 0.14
    halo.visible = live
    // Stow the console under the steel plate when the deck travels through it.
    const clearance = g.p.reduce((m, p) => (p.hp ? Math.min(m, Math.hypot(p.x, p.z)) : m), 3)
    const height =
      (r.writer >= 0 && g.t - r.changed > 29) || g.t >= r.close ? 0 : clamp((clearance - 0.47) / 0.71, 0, 1)
    center.position.y = -2.05 * (1 - height)
    halo.visible = live && height > 0.8
    light.material.color.set(live ? 0xffed9b : 0x813112)
    halo.material.opacity = 0.6 + 0.32 * Math.sin(t * 13)
    bands.color.set(g.t >= r.lock && Math.cos(g.t * 0.16) > 0 ? 0xffed90 : 0xffcd21)
    rails.forEach((b, i) => {
      const wall = g.walls[i - panels],
        hp = wall ? wall.hp : g.rails[i],
        a = wall ? Math.atan2(wall.nx, wall.nz) : (i * TAU) / panels
      if (hp === 0 && b.hp) b.at = g.t
      b.hp = hp
      if (wall) {
        const alert = g.opening?.ids.includes(i - panels) && g.phase === 'ACTIVE_ZONE'
        for (const board of b.w.children)
          if (board.material?.emissive)
            board.material.emissive.setHex(alert && Math.sin(g.t * 0.24) > 0 ? 0x884300 : 0)
      }
      const k = hp ? 0 : clamp((g.t - b.at) / 30, 0, 1)
      b.pivot.position.set(wall ? wall.x : 16.8 * Math.sin(a), 0, wall ? wall.z : 16.8 * Math.cos(a))
      b.pivot.rotation.y = a
      b.w.rotation.x = hp === 1 ? 0.21 : 1.57 * k * k
      b.w.rotation.z = hp === 1 ? 0.05 : 0
      b.pivot.visible = !menu && k < 1
    })
    motes.visible = quality !== 0
    motes.position.x = 2 * Math.sin(t * 0.31)
    motes.position.y = 0.55 * Math.sin(t * 0.63)
    for (let { seg, a } of fences) {
      seg.visible = menu || -Math.sin(a) * cam.position.x - Math.cos(a) * cam.position.z < 19.2
    }
  }
}
