import { createRig, occlusion } from './rig.js'
import * as T from 'three'
import { pilot, badges as colors } from './model.js'
import { arena } from './arena.js'
import { dist, clamp } from './combat.js'
import { impacts } from './impacts.js'
export function renderer(canvas) {
  const gl = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  })
  let scene = new T.Scene(),
    cam = new T.PerspectiveCamera(53, 1, 0.08, 112)
  scene.background = new T.Color(0xffedca)
  scene.fog = new T.FogExp2(0xcdb397, 0.024)
  gl.shadowMap.enabled = true
  gl.shadowMap.type = T.PCFSoftShadowMap
  scene.add(new T.HemisphereLight(0xdde8ff, 0xb89676, 1.65))
  let sun = new T.DirectionalLight(0xffdbac, 3.12)
  sun.position.set(17, 24, -20)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, {
    left: -24,
    right: 24,
    bottom: -24,
    top: 24,
    near: 0.3,
    far: 85,
  })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.00044
  sun.shadow.normalBias = 0.022
  sun.shadow.mapSize.set(2048, 2048)
  scene.add(sun)
  let bounce = new T.DirectionalLight(0xffebdb, 0.6)
  bounce.position.set(-4, 5, 8)
  scene.add(bounce)
  let heroLight = new T.PointLight(0xffdfaf, 13, 6)
  scene.add(heroLight)
  const particles = impacts(scene)
  let update = arena(scene)
  /** @type {{draw?:ReturnType<typeof pilot>,look?:object,weapon?:string,key?:string,root?:T.Group,mask?:{value:number}}[]} */
  const actors = colors.map(() => ({}))
  function actor(q) {
    const a = actors[q.i]
    // Local appearances are replaced on edit. Network snapshots may recreate identical looks.
    if (a.draw && a.look === q.look && a.weapon === q.weapon) return a.draw
    a.look = q.look
    a.weapon = q.weapon
    const key = JSON.stringify([q.look, q.weapon])
    if (a.key !== key) {
      if (a.root) {
        scene.remove(a.root)
        a.root.traverse((node) => {
          if (!(node instanceof T.Mesh)) return
          const m = node
          if (!m.geometry.userData.sharedForm) m.geometry.dispose()
          if (m.material.map && !m.material.vertexColors) m.material.map.dispose()
          m.material.dispose()
        })
      }
      a.key = key
      a.root = new T.Group()
      scene.add(a.root)
      a.draw = pilot(a.root, q.i, q.look, q.weapon)
      // A shared screen-door mask across the occluder's meshes exposes the
      // subject without moving the camera or sorting transparent limbs.
      a.mask = { value: 0 }
      const mask = a.mask
      a.root.traverse((node) => {
        if (!(node instanceof T.Mesh)) return
        const m = node
        // Small moving details can share materials across contestants.
        if (!m.material.vertexColors && !m.material.map) m.material = m.material.clone()
        m.material.onBeforeCompile = (shader) => {
          shader.uniforms.obscuresPlayer = mask
          shader.fragmentShader =
            'uniform float obscuresPlayer;\n' +
            shader.fragmentShader.replace(
              '#include <clipping_planes_fragment>',
              `
            #include <clipping_planes_fragment>
            if (obscuresPlayer > 0.) {
              vec2 xy = floor(gl_FragCoord.xy);
              float screenDoor = fract(52.982 * fract(dot(xy,vec2(0.06711056,0.00583715))));
              if (screenDoor < obscuresPlayer) discard;
            }
          `,
            )
        }
      })
    }
    return a.draw
  }
  const rig = createRig(cam, canvas)
  let blend = 0,
    lastMode
  const oldPos = new T.Vector3(),
    oldRot = new T.Quaternion(),
    headings = []
  function burst(f, local, g, cfg) {
    if (local && ['hit', 'shove', 'break', 'wood'].includes(f.type)) rig.hit(f.type === 'shove')
    particles.burst(f, g, cfg)
  }
  const labels = colors.map((c, i) => {
    let el = document.createElement('div')
    el.className = 'name'
    el.style.color = '#' + c.toString(16).padStart(6, '0')
    document.querySelector('#labels').append(el)
    return el
  })
  const project = new T.Vector3()
  function size(q) {
    gl.setPixelRatio(Math.min(devicePixelRatio, [0.68, 1, 1.4][q]))
    const resolution = [768, 1536, 2048][q]
    if (sun.shadow.mapSize.x !== resolution) {
      sun.shadow.mapSize.set(resolution, resolution)
      sun.shadow.map?.dispose()
      sun.shadow.map = null
    }
    gl.setSize(innerWidth, innerHeight, false)
    cam.aspect = innerWidth / innerHeight
    cam.updateProjectionMatrix()
  }
  function render(g, id, t, dt, yaw, tilt, mode, cfg, orbit) {
    const menu = mode === 'home',
      win = mode === 'results',
      p = g.p[id],
      goal = win ? g.p[g.winner] : p
    let fallen = 0
    for (const [index, a] of actors.entries()) {
      if (index < g.p.length) continue
      if (a.root) a.root.visible = false
      if (!labels[index].hidden) labels[index].hidden = true
    }
    for (let q of g.p) {
      if ((win && q !== goal) || (!q.hp && g.t - q.death >= 288)) {
        if (actors[q.i].root) actors[q.i].root.visible = false
        continue
      }
      let featured = (menu && q.i === 0) || (win && goal === q)
      let angle = featured ? (menu ? orbit.spin - 0.55 : -0.55) : Math.atan2(q.ax, q.az)
      if (headings[q.i] == null || lastMode !== mode) headings[q.i] = angle
      headings[q.i] +=
        Math.atan2(Math.sin(angle - headings[q.i]), Math.cos(angle - headings[q.i])) *
        (1 - Math.exp(-dt * (q.atk ? 36 : 19)))
      const floor = !menu && g.phase !== 'RECOVERY' && g.rule.zones.some((z) => dist(q, z) < z.r) ? 0.069 : 0
      if (actor(q)(q, t, headings[q.i], featured, win && featured, q === p, dt, floor, (g.t - q.death) / 60))
        fallen++
      actors[q.i].root.visible = !win || featured
    }
    if (menu) canvas.dataset.preview = String(orbit.fit || 1)
    if (lastMode && lastMode !== mode && (win || menu)) {
      oldPos.copy(cam.position)
      oldRot.copy(cam.quaternion)
      blend = 1
    }
    if (menu || win) canvas.dataset.cameraMode = win ? 'VICTORY' : 'MENU'
    heroLight.visible = menu || win
    if (menu || win) {
      const w = clamp(cam.aspect, 1, 2.1)
      const narrow = menu && cam.aspect <= 1
      const fit = menu ? orbit.fit || 1 : 1
      heroLight.position.set(goal.x + 1.28, 3.68, goal.z + 1)
      cam.position.set(
        goal.x + 0.64 + 0.16 * Math.sin(t * 0.42),
        1.49 + (1 - fit) * 0.45,
        goal.z + (win ? 4.82 : (narrow ? 9.2 : 5.02) * fit),
      )
      cam.lookAt(
        goal.x - (narrow ? 0 : ((win ? 1.6 : 1.86) * w * fit) / 1.6),
        1.332 - (narrow ? 2.24 * fit : 0) + (1 - fit) * 0.62,
        goal.z,
      )
    } else {
      rig.update(g, goal, yaw, tilt, dt, cfg, orbit.watching, t)
      if (orbit.paused || mode !== 'play') canvas.dataset.cameraMode = 'MENU'
    }
    if (blend > 0) {
      blend = Math.max(0, blend - dt * (lastMode === mode ? 3.7 : 3))
      const weight = blend * blend * (3 - 2 * blend)
      cam.position.lerp(oldPos, weight)
      cam.quaternion.slerp(oldRot, weight)
    }
    const radial = Math.hypot(cam.position.x, cam.position.z)
    if (radial > 18.9) {
      cam.position.x *= 18.9 / radial
      cam.position.z *= 18.9 / radial
    }
    if (menu || win) {
      const wanted = menu && cam.aspect <= 1 ? 55 : 42
      cam.fov = lastMode && !menu ? T.MathUtils.lerp(cam.fov, wanted, 1 - Math.exp(-dt * 12)) : wanted
    }
    cam.updateProjectionMatrix()
    lastMode = mode
    update(g, t, menu, cfg.quality, cam)
    canvas.dataset.fallen = fallen
    canvas.dataset.droplets = particles.update(g, dt, menu, cfg)
    canvas.dataset.decals = scene.userData.decals
    for (const q of g.p) {
      const mask = actors[q.i].mask
      if (!mask) continue
      const amount = menu || win || !p.hp || q === p ? 0 : occlusion(cam.position, p, q)
      if (menu || win || q === p) mask.value = 0
      else mask.value += (amount - mask.value) * (1 - Math.exp(-dt * (amount > mask.value ? 26 : 14)))
      if (mask.value < 0.005) mask.value = 0
    }
    gl.render(scene, cam)
    for (let q of g.p) {
      let el = labels[q.i]
      project.set(q.x, q.y + 2.85, q.z).project(cam)
      let visible =
        !win &&
        !menu &&
        q.hp > 0 &&
        q !== p &&
        project.z < 1 &&
        Math.abs(project.x) < 1.1 &&
        Math.abs(project.y) < 1
      if (el.hidden === visible) el.hidden = !visible
      if (!visible) continue
      let label = q.name + (q.bot ? '' : ' •') + (q.held >= 0 ? '  ×' : q.reach ? '  !' : '')
      if (el.dataset.label !== label) {
        el.dataset.label = label
        el.replaceChildren(document.createTextNode(label), document.createElement('b'))
      }
      const bar = el.querySelector('b')
      const width = q.hp + '%'
      if (bar.style.width !== width) bar.style.width = width
      el.style.transform =
        'translate(' +
        ((project.x + 1) * innerWidth) / 2 +
        'px,' +
        ((1 - project.y) * innerHeight) / 2 +
        'px) translate(-50%,-100%) scale(' +
        clamp(1.2 - dist(p, q) * 0.024, 0.64, 1) +
        ')'
    }
  }
  function reset() {
    headings.length = 0
    blend = 0
    rig.reset()
    particles.reset()
  }
  return { render, size, burst, gl, reset }
}
