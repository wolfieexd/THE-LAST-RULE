const limit = (n, min, max) => Math.min(max, Math.max(min, n))
const deg = Math.PI / 180
export const defaultPitch = 18 * deg
export const distances = [2.8, 4.2, 5.8]
export const minZoom = distances[0]
export const radiansPerPixel = 0.0015
export const verticalScale = 0.8
export function cameraPreferences(saved = {}) {
  const flag = (v, d) => (typeof v === 'boolean' ? v : d)
  let sensitivity = saved.sensitivity ?? saved.verticalSensitivity
  if (!Number.isFinite(sensitivity)) sensitivity = 100
  else if (!(saved.cameraVersion >= 3)) {
    const old = saved.cameraVersion === 2 ? sensitivity : 0.35 * sensitivity
    sensitivity = old === 35 ? 100 : (old * 0.0036) / radiansPerPixel
  }
  const d = Number.isFinite(saved.distance) ? saved.distance : distances[1]
  return {
    cameraVersion: 4,
    sensitivity: limit(Math.round(sensitivity), 10, 150),
    invert: flag(saved.invert, false),
    distance: distances.reduce((best, x) => (Math.abs(x - d) < Math.abs(best - d) ? x : best)),
    shake: flag(saved.shake, true),
  }
}
export function relative(x, z, yaw) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    m = Math.max(1, Math.hypot(x, z))
  return [(x * c + z * s) / m, (z * c - x * s) / m]
}
export function fighting(p) {
  return !!(
    p.atk ||
    p.reach ||
    p.grip >= 0 ||
    p.held >= 0 ||
    p.throwing ||
    p.stun ||
    p.hit ||
    p.buffer ||
    p.attempt
  )
}
export function createLook() {
  let yaw = 0,
    pitch = defaultPitch,
    dx = 0,
    dy = 0,
    warpWindow = 0,
    entering = false
  const output = [yaw, pitch]
  return {
    reset(angle = yaw, elevation = pitch, lockStart = false) {
      yaw = angle
      pitch = elevation
      dx = dy = 0
      entering = lockStart
      warpWindow = lockStart ? 0.1 : 0
    },
    move(x, y, cfg) {
      const pixels = Math.max(Math.abs(x), Math.abs(y))
      if (!pixels || !Number.isFinite(pixels)) return
      // Only reject a single capture warp. A later flick or a batch of rapid events is real motion.
      const warp = (entering && pixels > 48) || (warpWindow > 0 && pixels > 180)
      entering = false
      warpWindow = 0
      if (warp) return
      const scale = (radiansPerPixel * cfg.sensitivity) / 100
      dx -= x * scale
      dy += y * scale * verticalScale * (cfg.invert ? -1 : 1)
    },
    advance(dt, keyboard = 0) {
      warpWindow = Math.max(0, warpWindow - dt)
      entering = false
      yaw += dx + keyboard * 2.4 * dt
      pitch = limit(pitch + dy, -40 * deg, 65 * deg)
      dx = dy = 0
      output[0] = yaw
      output[1] = pitch
      return output
    },
  }
}
// Render between adjacent physics ticks. No writes to the authoritative fighters.
// Each proxy inherits current flags and owns only the displayed transform.
export function createRenderPose() {
  const before = [],
    actors = []
  let frame, source
  return {
    snapshot(g) {
      if (source !== g) {
        source = g
        frame = Object.create(g)
        frame.p = actors
        actors.length = g.p.length
        for (const p of g.p) {
          actors[p.i] = Object.create(p)
          before[p.i] = {}
        }
      }
      for (const p of g.p) {
        const b = before[p.i]
        b.x = p.x
        b.y = p.y
        b.z = p.z
        b.step = p.step
      }
    },
    sample(g, fraction) {
      if (source !== g) return g
      for (const p of g.p) {
        const b = before[p.i],
          a = actors[p.i]
        const k = !p.hp || Math.abs(p.x - b.x) + Math.abs(p.z - b.z) > 1.6 ? 1 : limit(fraction, 0, 1)
        a.simX = p.x
        a.simZ = p.z
        a.x = b.x + (p.x - b.x) * k
        a.y = b.y + (p.y - b.y) * k
        a.z = b.z + (p.z - b.z) * k
        a.step = b.step + (p.step - b.step) * k
      }
      return frame
    },
  }
}
export function clearance(x, z, yaw, radius = 18.85) {
  const b = x * Math.sin(yaw) + z * Math.cos(yaw)
  return Math.max(0, Math.sqrt(Math.max(0, b * b + radius * radius - x * x - z * z)) - b)
}
// Sweep the lens along a segment against expanded oriented timber boxes.
// Expansion conservatively includes the near plane and the ends of each post.
const padding = 0.21,
  top = 1.3 + padding
function board(origin, dx, dy, dz, x, z, nx, nz, half) {
  const ox = origin.x - x,
    oz = origin.z - z
  let enter = 0,
    exit = 1
  for (let axis = 0; axis < 2; axis++) {
    const d = axis ? dx * nz - dz * nx : dx * nx + dz * nz
    const start = axis ? ox * nz - oz * nx : ox * nx + oz * nz
    const extent = (axis ? half : 0.125) + padding
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(start) > extent) return 1
    } else {
      const a = (-extent - start) / d,
        b = (extent - start) / d
      enter = Math.max(enter, Math.min(a, b))
      exit = Math.min(exit, Math.max(a, b))
      if (enter > exit) return 1
    }
  }
  if (origin.y > top) {
    if (dy >= 0) return 1
    enter = Math.max(enter, (top - origin.y) / dy)
  }
  return enter <= exit ? enter : 1
}
export function castBoom(g, origin, dx, dy, dz) {
  const length = Math.hypot(dx, dz)
  let fraction = length ? Math.min(1, clearance(origin.x, origin.z, Math.atan2(dx, dz)) / length) : 1
  if (dy < 0) fraction = Math.min(fraction, (origin.y - 0.28) / -dy)
  if (origin.y + Math.min(0, dy * fraction) > top) return limit(fraction, 0, 1)
  for (const w of g.walls)
    if (w.hp) fraction = Math.min(fraction, board(origin, dx, dy, dz, w.x, w.z, w.nx, w.nz, 1.5))
  if (Math.hypot(origin.x, origin.z) + length > 16.4) {
    for (let i = 0; i < g.rails.length; i++) {
      if (!g.rails[i]) continue
      const a = (i * 2 * Math.PI) / g.rails.length,
        nx = Math.sin(a),
        nz = Math.cos(a)
      fraction = Math.min(fraction, board(origin, dx, dy, dz, 16.8 * nx, 16.8 * nz, nx, nz, 2.88))
    }
  }
  return limit(fraction, 0, 1)
}
