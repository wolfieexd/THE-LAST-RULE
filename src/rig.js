import * as T from 'three'
import { castBoom, fighting, minZoom } from './camera.js'

const alpha = (rate, dt) => 1 - Math.exp(-rate * dt)
// Height-aware distance from an intervening body to the lens-to-chest segment.
export function occlusion(eye, subject, other) {
  const dx = eye.x - subject.x,
    dz = eye.z - subject.z
  const ox = other.x - subject.x,
    oz = other.z - subject.z
  const t = (ox * dx + oz * dz) / Math.max(1e-6, dx * dx + dz * dz)
  if (t <= 0 || t > 1.25) return 0
  const height = subject.y + 1.5 + (eye.y - subject.y - 1.5) * t - other.y
  const miss = Math.hypot(ox - t * dx, oz - t * dz, Math.max(0, height - 2.42, -height))
  return 0.7 * (1 - T.MathUtils.smoothstep(miss, 0.25, 0.93)) * T.MathUtils.smoothstep(t, 0, 0.12)
}
export function createRig(camera, canvas, reduced = matchMedia('(prefers-reduced-motion: reduce)')) {
  const anchor = new T.Vector3(),
    target = new T.Vector3(),
    boom = new T.Vector3()

  let following = -1,
    zoom = 0,
    arm = 0,
    impact = 0,
    combat = 0,
    shoulder = 0,
    offset = 0,
    swap = 0
  function reset() {
    following = -1
    impact = combat = zoom = arm = shoulder = offset = swap = 0
  }
  function update(g, player, yaw, pitch, dt, cfg, watch, t) {
    const first = following < 0
    if (dt === 0 && !first) return
    if (watch) combat = 0
    else combat = fighting(player) ? 0.65 : Math.max(0, combat - dt)
    const state = watch ? 'SPECTATOR' : combat ? 'COMBAT' : 'EXPLORATION'
    if (following !== player.i) {
      swap = first || reduced.matches ? 0 : 0.32
      following = player.i
      impact = 0
    }
    target.set(player.x, 1.63 + player.y * 0.64, player.z)
    let framing = 0
    if (watch && g.rule.kind === 'final') {
      for (const rival of g.p)
        if (rival.hp && rival !== player) {
          target.x += (rival.x - player.x) * 0.32
          target.z += (rival.z - player.z) * 0.32
          framing = Math.min(4, Math.hypot(rival.x - player.x, rival.z - player.z) * 0.34)
          break
        }
    }
    if (first) anchor.copy(target)
    else anchor.lerp(target, alpha(swap > 0 ? 10 : 29, dt))
    swap = Math.max(0, swap - dt)
    const desired = Math.max(minZoom, cfg.distance + framing - (combat && !reduced.matches ? 0.24 : 0))
    zoom = first ? desired : zoom + (desired - zoom) * alpha(11, dt)
    const lateral = watch ? 0 : 0.48
    shoulder = first ? lateral : shoulder + (lateral - shoulder) * alpha(12, dt)
    const sx = Math.sin(yaw),
      sz = Math.cos(yaw)
    const horizontal = zoom * Math.cos(pitch)
    boom.set(
      sx * horizontal + sz * shoulder,
      Math.max(0.31 - anchor.y, zoom * Math.sin(pitch)),
      sz * horizontal - sx * shoulder,
    )
    // When pressed against a waist-high rail there isn't room to shorten
    // the arm without entering the actor. Route the sightline over its top.
    let fraction = castBoom(g, anchor, boom.x, boom.y, boom.z)
    const length = Math.hypot(boom.x, boom.z)
    const low = boom.y < 0
    if (low && fraction < 1 && length * fraction < 3.15) {
      boom.y = 0
      fraction = castBoom(g, anchor, boom.x, 0, boom.z)
    }
    const limit = fraction
    if (first || limit < arm) arm = limit
    else arm += (limit - arm) * alpha(6.5, dt)
    const k = arm
    // Correct the real sightline first, then relax the height after passing a board.
    const lift = low && boom.y === 0 ? Math.min(anchor.y - 0.31, -zoom * Math.sin(pitch)) : 0
    // Never ease below the clearance required by this frame, including when
    // consecutive casts need exactly the same lift at a corner.
    offset = Math.max(lift, offset * Math.exp(-9 * dt))
    if (low) boom.y = Math.min(0, Math.max(0.31 - anchor.y, zoom * Math.sin(pitch)) + offset)
    camera.position.copy(anchor).addScaledVector(boom, k)
    const jitter = cfg.shake && !reduced.matches ? impact * 0.4 * Math.sin(t * 117) : 0
    camera.position.y += jitter
    impact *= Math.exp(-dt * 24)
    // Maintain explicit yaw even at steep angles. When the ground or short
    // cover pushes the lens up, preserve the upper body in the lower frame.
    const optical = Math.atan2(boom.y, horizontal)
    const elevation = pitch < 0 ? Math.max(pitch, optical - 0.18) : pitch
    camera.rotation.set(-elevation, yaw, 0, 'YXZ')
    const fov = 70
    camera.fov = first ? fov : camera.fov + (fov - camera.fov) * alpha(14, dt)
    canvas.dataset.physics = (player.simX ?? player.x) + ',' + (player.simZ ?? player.z)
    canvas.dataset.cameraMode = state
    canvas.dataset.orbit = [
      yaw,
      pitch,
      zoom,
      Math.hypot(camera.position.x, camera.position.z),
      player.x,
      player.z,
      player.ax,
      player.az,
      arm * length,
      camera.position.y,
      elevation,
      player.y,
      camera.fov,
      camera.position.x,
      camera.position.z,
      player.dash,
    ]
      .map((v) => v.toFixed(5))
      .join(',')
  }
  return {
    update,
    reset,
    hit(shove) {
      impact = shove ? 0.066 : 0.04
    },
  }
}
