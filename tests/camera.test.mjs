import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createLook,
  cameraPreferences,
  relative,
  castBoom,
  createRenderPose,
  defaultPitch,
  distances,
} from '../src/camera.js'
import { create, step } from '../src/sim.js'
import { createRig, occlusion } from '../src/rig.js'
import { PerspectiveCamera } from 'three'
const cfg = cameraPreferences()
const close = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, a + ' vs ' + b)
test('direct mouse displacement, no filter tail and one turn at every render rate', () => {
  for (const fps of [30, 60, 120]) {
    const l = createLook()
    for (let n = 0; n < fps; n++) {
      l.move((2 * Math.PI) / 0.0015 / fps, 120 / fps, cfg)
      const [yaw, pitch] = l.advance(1 / fps)
      close(yaw, (-(n + 1) * Math.PI * 2) / fps)
      close(pitch, defaultPitch + ((n + 1) * 0.144) / fps)
    }
    const end = [...l.advance(1 / fps)]
    assert.deepEqual(l.advance(1), end)
    for (let i = 0; i < 100; i++) {
      l.move(-150, 0, cfg)
      l.move(150, 0, cfg)
    }
    close(l.advance(1 / 30)[0], -Math.PI * 2)
  }
})
test('shared sensitivity, inversion, pitch stops, lock spikes and menu motion reset', () => {
  const l = createLook()
  l.reset(0, 0, true)
  l.move(560, 200, cfg)
  assert.deepEqual(l.advance(1 / 120), [0, 0])
  l.move(200, 250, { ...cfg, sensitivity: 50, invert: true })
  let [yaw, pitch] = l.advance(1 / 120)
  close(yaw, -0.15)
  close(pitch, -0.15)
  l.move(0, -600, cfg)
  close(l.advance(1 / 30)[1], (-40 * Math.PI) / 180)
  l.move(0, 1000, cfg)
  l.move(0, 1000, cfg)
  close(l.advance(1 / 60)[1], (65 * Math.PI) / 180)
  l.move(350, 0, cfg)
  l.reset()
  close(l.advance(1 / 30)[0], yaw)
})
test('old preferences migrate once, bad values bounded, nearest distance preset, legacy controls dropped', () => {
  const v = cameraPreferences({
    cameraVersion: 2,
    sensitivity: 35,
    verticalSensitivity: 25,
    distance: -1,
    fov: 1,
    shakeStrength: 135,
  })
  assert.deepEqual(v, { cameraVersion: 4, sensitivity: 100, invert: false, distance: 2.8, shake: true })
  const prior = cameraPreferences({
    cameraVersion: 3,
    sensitivity: 65,
    verticalSensitivity: 94,
    distance: 6.3,
    autoAlign: true,
    captureMouse: false,
    invert: true,
    shake: false,
  })
  assert.deepEqual(prior, { cameraVersion: 4, sensitivity: 65, invert: true, distance: 5.8, shake: false })
  assert.equal(cameraPreferences({ distance: 4.45 }).distance, 4.2)
  assert.deepEqual(cameraPreferences(v), v)
  assert.equal(cameraPreferences({ cameraVersion: 3, sensitivity: Infinity }).sensitivity, 100)
})
test('WASD orthonormal even on diagonals and after many full turns', () => {
  for (let y = -15; y < 15; y += 0.13) {
    const [x, z] = relative(0, -1, y),
      [dx, dz] = relative(1, 0, y)
    close(x, -Math.sin(y))
    close(z, -Math.cos(y))
    close(x * dx + z * dz, 0)
    for (const a of [-1, 1]) for (const b of [-1, 1]) close(Math.hypot(...relative(a, b, y)), 1)
  }
})
test('manual orbit, combat, backpedal and default setting suppress alignment', () => {
  const p = { hp: 100, vx: 4, vz: -4, ax: -0.7, az: -0.7 },
    l = createLook()
  const run = (s, forward = true) => {
    for (let n = 0; n < 180; n++) l.advance(1 / 60, 0, p, s, forward)
    return l.advance(0, 0, p, s, forward)[0]
  }
  const on = { ...cfg, autoAlign: true }
  close(run(cfg), 0)
  close(run(on, false), 0)
  p.atk = 3
  close(run(on), 0)
  p.atk = 0
  l.move(20, 0, cfg)
  close(l.advance(1 / 60, 0, p, on, true)[0], -0.03)
  close(l.advance(1, 0, p, on, true)[0], -0.03)
  close(run(on), -0.03)
})
test('lens sweep uses board orientation, post margin, broken panels, ground and perimeter', () => {
  const g = create(8),
    o = { x: 0, z: 0, y: 1.65 }
  const b = { x: 0, z: 3, nx: 0, nz: 1, hp: 2 }
  g.walls = [b]
  assert.ok(castBoom(g, o, 0, -1, 6) < 0.5)
  assert.equal(castBoom(g, o, 0, 1, 6), 1)
  assert.ok(castBoom(g, { ...o, x: 1.6 }, 0, -1, 6) < 1)
  assert.equal(castBoom(g, { ...o, x: 1.8 }, 0, -1, 6), 1)
  b.hp = 0
  assert.equal(castBoom(g, o, 0, -1, 6), 1)
  close(castBoom(g, o, 0, -4, 0), (1.65 - 0.28) / 4)
  assert.ok(castBoom(g, { ...o, z: 13 }, 0, -1, 6) < 0.65)
  close(castBoom(g, { ...o, z: 15 }, 0, 1, 7), 3.85 / 7)
})
test('render poses interpolate all axes without mutating or reviving fighters', () => {
  const g = create(2),
    pose = createRenderPose(),
    p = g.p[0]
  pose.snapshot(g)
  p.x = 1
  p.y = 0.2
  const a = pose.sample(g, 0.5).p[0]
  close(a.x, 0.5)
  close(a.y, 0.1)
  close(p.x, 1)
  p.hp = 0
  close(pose.sample(g, 0.5).p[0].x, 1)
})
test('rig retracts immediately, eases out, ignores player facing and isolates positional impacts', () => {
  const g = create(9),
    p = g.p[0],
    cam = new PerspectiveCamera(),
    canvas = { dataset: {} }
  const rig = createRig(cam, canvas, { matches: false })
  const render = () => rig.update(g, p, 0, 0.3, 1 / 60, { ...cfg, distance: 7.5 }, false, 1)
  render()
  const start = cam.position.z
  p.az = 1
  p.ax = 0
  render()
  close(cam.position.z, start)
  p.z = 16
  for (let i = 0; i < 60; i++) {
    render()
    assert.ok(Math.hypot(cam.position.x, cam.position.z) <= 18.851)
  }
  const short = +canvas.dataset.orbit.split(',')[8]
  p.z = 10
  render()
  assert.ok(+canvas.dataset.orbit.split(',')[8] < short + 1)
  p.atk = 8
  rig.hit(true)
  render()
  assert.equal(canvas.dataset.cameraMode, 'COMBAT')
  close(cam.rotation.y, 0)
  close(cam.rotation.x, -0.3)
})
test('only bodies blocking the chest sightline fade', () => {
  const subject = { x: 0, z: 0, y: 0 },
    eye = { x: 0, z: 5, y: 3 }
  assert.ok(occlusion(eye, subject, { x: 0, z: 1.5, y: 0 }) > 0.6)
  for (const other of [
    { x: 0, z: -1.5, y: 0 },
    { x: 1, z: 2, y: 0 },
    { x: 0, z: 8, y: 0 },
  ])
    assert.equal(occlusion(eye, subject, other), 0)
})

test('a narrow lane clears the lens and a sideways orbit meets either side without oscillation', () => {
  const g = { rails: [], walls: [-0.85, 0.85].map((x) => ({ x, z: 2, nx: 1, nz: 0, hp: 2 })) }
  const o = { x: 0, y: 1.65, z: 0 }
  for (let i = -2; i <= 2; i += 0.05) {
    o.z = i
    close(castBoom(g, o, 0, -0.8, 5), 1)
    for (const side of [-1, 1]) {
      const first = castBoom(g, o, side * 1.25, -0.8, 5)
      // Once past the end post the same ray must clear the side.
      if (i + (5 * (0.85 - 0.125 - 0.21)) / 1.25 <= 3.71)
        close(first, Math.max((0.85 - 0.125 - 0.21) / 1.25, (0.29 - i) / 5))
      else close(first, 1)
      close(first, castBoom(g, o, side * 1.25, -0.8, 5))
    }
  }
})
test('steep pitch reversal never collapses the boom, and reduced motion disables combat zoom and impacts', () => {
  const g = create(13),
    p = g.p[0],
    cam = new PerspectiveCamera(),
    canvas = { dataset: {} }
  const rig = createRig(cam, canvas, { matches: true })
  const draw = (pitch) => rig.update(g, p, 0, pitch, 1 / 60, cfg, false, 1.0)
  draw((65 * Math.PI) / 180)
  p.atk = 15
  rig.hit(true)
  draw(0)
  close(cam.position.z, p.z + cfg.distance)
  close(cam.position.y, 1.63)
})
test('only the first capture warp is filtered, even across many events before a paint', () => {
  const l = createLook()
  l.reset(0, 0, true)
  l.move(-650, 0, cfg)
  for (let i = 0; i < 25; i++) l.move(90, 0, cfg)
  close(l.advance(1 / 30)[0], -3.375)
  l.move(1600, 0, cfg)
  close(l.advance(1 / 60)[0], -5.775)
})
test('all presets keep continuous yaw and a clear lens in a timber corner at the rim', () => {
  for (const distance of distances)
    for (const fps of [30, 60, 120]) {
      const g = create(13),
        p = g.p[0],
        camera = new PerspectiveCamera()
      const rig = createRig(camera, { dataset: {} }, { matches: false })
      Object.assign(p, { x: 0, z: 16.45 })
      g.walls = [
        { x: 0.85, z: 16.45, nx: 1, nz: 0, hp: 2 },
        { x: 0, z: 15.6, nx: 0, nz: 1, hp: 2 },
      ]
      for (let i = 0; i < fps * 4; i++) {
        const yaw = (i * 2 * Math.PI) / fps - 2 * Math.PI
        const pitch = -0.55 + (0.7 * (i % fps)) / fps
        rig.update(g, p, yaw, pitch, 1 / fps, { ...cfg, distance }, false, i / fps)
        close(camera.rotation.y, yaw)
        const c = camera.position
        assert.ok(Math.hypot(c.x, c.z) <= 18.851)
        assert.ok(Math.hypot(c.x - p.x, c.z - p.z) > 1)
        assert.ok(c.y >= 0.279)
        const clear = castBoom(g, { x: p.x, y: 1.63, z: p.z }, c.x - p.x, c.y - 1.63, c.z - p.z)
        close(clear, 1, 0.0001)
      }
    }
})
test('changing presets eases distance without rotating the view', () => {
  const cam = new PerspectiveCamera(),
    canvas = { dataset: {} }
  const rig = createRig(cam, canvas, { matches: false })
  const g = create(14),
    p = g.p[0]
  const draw = (distance) => {
    rig.update(g, p, 11.2, 0.3, 1 / 60, { ...cfg, distance }, false, 1)
    close(cam.rotation.y, 11.2)
    return Number(canvas.dataset.orbit.split(',')[2])
  }
  let prev = draw(2.8)
  for (let i = 0; i < 90; i++) {
    const d = draw(5.8)
    assert.ok(d >= prev && d <= 5.8 && d - prev < 0.55)
    prev = d
  }
  close(prev, 5.8, 0.001)
})
