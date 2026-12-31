import { appearance, options, weapons } from './progress.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { box, group, mesh, ring, batch, white, dark, steel, red } from './parts.js'
import { paint, roll, wear } from './surfaces.js'
import { collapse } from './fall.js'
import { clamp } from './combat.js'
const costumes = [
  [0xc25322, 0x384039, 0xb97550, 0x2c211c],
  [0x90362d, 0x4e4336, 0x77412a, 0x1f1713],
  [0xd1a136, 0x39332b, 0xd19465, 0x472d1e],
  [0x746087, 0x302e34, 0x854d33, 0x211917],
  [0x78834b, 0x443c30, 0xb97953, 0x4d3927],
  [0x984954, 0x2a3336, 0xd08c66, 0x602f20],
  [0x365e78, 0x303132, 0x92583a, 0x171514],
  [0xd7cbaa, 0x53513d, 0xb4815b, 0x45352b],
]
export const badges = [0xff914a, 0xee6856, 0xffca46, 0xd2abeb, 0xa7c26c, 0xff9eac, 0x8cc4e9, 0xe8debe]
const black = 0x221e1a,
  canvas = 0xcebc91,
  brown = 0x5a3925
let weave
function cloth(node) {
  batch(node)
  if (!weave)
    weave = paint(128, 128, (a, w, h) => {
      a.fillStyle = '#ece7df'
      a.fillRect(0, 0, w, h)
      wear(a, w, h, 1.2)
      for (let i = 0; i < h; i += 3) {
        a.fillStyle = '#24180d13'
        a.fillRect(0, i, w, 1)
      }
    })
  for (const m of node.children)
    if (m.isMesh && !m.material.isMeshBasicMaterial) {
      m.material.map = weave
      m.material.roughness = 0.91
    }
}
function portrait(i, skin, eyes = 0) {
  const map = paint(384, 384, (a, w, h) => {
    let c = '#' + skin.toString(16).padStart(6, '0')
    a.fillStyle = c
    a.fillRect(0, 0, w, h)
    let tint = a.createLinearGradient(0, 0, 0, h)
    tint.addColorStop(0, '#3e1c0d70')
    tint.addColorStop(0.38, '#ffb08213')
    tint.addColorStop(0.58, '#ba42132d')
    tint.addColorStop(1, '#331c165d')
    a.fillStyle = tint
    a.fillRect(0, 0, w, h)
    for (let i = 0; i < 2100; i++) {
      a.fillStyle = '#32170e24'
      a.fillRect(roll() * 384, roll() * 384, 1 + roll() * 2, 2)
    }
    if ([0, 1, 4, 7].includes(i)) {
      for (let j = 0; j < 3700; j++) {
        let x = roll() * w,
          y = roll() * 134 + 240
        if (y < 303 - Math.abs(x - 192) * 0.33 && Math.abs(x - 192) < 121) continue
        a.fillStyle = i === 1 ? '#1f171499' : '#28181155'
        a.fillRect(x, y, 2, roll() * 5)
      }
    }
    for (let s of [-1, 1]) {
      let x = 192 + s * 78
      a.save()
      a.translate(x, 186)
      if (eyes === 3) a.rotate(-s * 0.23)
      a.scale(eyes === 1 ? 0.9 : 1, [1, 1.42, 0.58, 0.88][eyes])
      a.translate(-x, -186)
      a.fillStyle = '#3e1b1261'
      a.beginPath()
      a.ellipse(x, 187, 43, 23, 0, 0, 7)
      a.fill()
      a.fillStyle = '#f6e7cd'
      a.beginPath()
      a.roundRect(x - 30, 175, 60, 24, 7)
      a.fill()
      a.fillStyle = '#271a13'
      a.beginPath()
      a.ellipse(x - s * 6, 186, 14, 14, 0, 0, 7)
      a.fill()
      a.fillStyle = '#f6e7cd'
      a.fillRect(x - s * 6 - 7, 180, 5, 5)
      a.fillStyle = '#351a11'
      a.fillRect(x - 31, 171, 63, 6)
      a.fillStyle = '#66331a86'
      a.fillRect(x - 21, 214, 33, 3)
      a.restore()
    }
    if (i === 0 || i === 6) {
      a.save()
      a.translate(295, 224)
      a.rotate(-0.43)
      a.fillStyle = '#622914af'
      a.fillRect(-23, 0, 55, 6)
      a.fillRect(-11, 11, 45, 4)
      a.restore()
    }
    a.strokeStyle = '#4c2419'
    a.lineWidth = 7
    a.beginPath()
    a.moveTo(147, 287)
    a.quadraticCurveTo(188, 277, 236, 285)
    a.stroke()
    a.fillStyle = '#5b301f60'
    a.fillRect(168, 302, 42, 5)
    for (const x of [0, 352]) {
      let edge = a.createLinearGradient(x, 0, x + 32, 0)
      edge.addColorStop(0, c + (x ? '00' : 'ff'))
      edge.addColorStop(1, c + (x ? 'ff' : '00'))
      a.fillStyle = edge
      a.fillRect(x, 0, 32, 384)
    }
  })
  const geo = new RoundedBoxGeometry(0.819, 0.803, 0.752, 3, 0.153)
  const { position, uv } = geo.attributes
  for (let j = 0; j < position.count; j += 3) {
    const front = position.getZ(j) + position.getZ(j + 1) + position.getZ(j + 2) > 0.725
    for (let k = j; k < j + 3; k++)
      uv.setXY(k, front ? position.getX(k) / 0.82 + 0.5 : 0.001, position.getY(k) / 0.804 + 0.5)
  }
  return { geo, material: new T.MeshStandardMaterial({ map, roughness: 0.85 }) }
}
function bib(chest, i, back, hood = false) {
  const tex = paint(256, 174, (a, w, h) => {
    a.fillStyle = back ? '#dfd3ae' : '#22211d'
    a.fillRect(0, 0, w, h)
    a.fillStyle = back ? '#27251f' : '#efd9aa'
    a.font = '900 128px Arial'
    a.textAlign = 'center'
    a.fillText('0' + (i + 1), 128, 134)
    a.strokeStyle = '#493e33'
    a.setLineDash([5, 3])
    a.strokeRect(6, 6, w - 12, h - 12)
    wear(a, w, h, 1.15)
  })
  let b = mesh(
    chest,
    new T.PlaneGeometry(back ? 0.46 : 0.225, back ? 0.31 : 0.148),
    new T.MeshStandardMaterial({ map: tex, roughness: 0.9 }),
    back ? 0 : 0.186,
    back ? 0.485 : 0.515,
    back ? (hood ? -0.446 : -0.318) : 0.329,
  )
  if (back) b.rotation.y = Math.PI
  b.receiveShadow = true
}
export function pilot(scene, i, look, weapon = 'fists') {
  let [jacket, trouser, skin, hair] = costumes[i]
  const goldTone = 0xd29740
  if (look) {
    // Older match servers can send a look that predates independent hair color and presentation.
    look = appearance(look)
    const tone = (k) => parseInt(options[k][look[k]].slice(1), 16)
    jacket = tone('color')
    skin = tone('skin')
    trouser = tone('pants')
    hair = tone('hairColor')
  }
  const outfit = look?.outfit
  const street = outfit === 'street',
    worker = outfit === 'worker',
    sport = outfit === 'athlete',
    vest = outfit === 'underground',
    veteran = outfit === 'veteran',
    winner = outfit === 'champion',
    runner = outfit === 'stealth'
  const gear = weapons[weapon]
  let base = group(scene),
    spine = group(base, 0, 0.96),
    head = group(spine, 0, 0.847),
    limbs = [],
    legs = [],
    arms = [],
    brows = []
  if (look)
    spine.scale.set([1, 1.15, 0.866][look.body], [1, 0.96, 1.045][look.body], [1, 1.1, 0.958][look.body])
  // Waist, bomber or vest, shirt, folds, belt and chest hardware.
  box(spine, 0.66, 0.36, 0.496, trouser, 0, 0.013, 0, 0.125)
  if (look) {
    const width = [1.065, 0.927, 1][look.presentation]
    spine.scale.x *= width
    spine.scale.z *= [1.038, 0.952, 1][look.presentation]
    head.scale.x /= width
    head.scale.z /= [1.038, 0.952, 1][look.presentation]
  }
  box(spine, 0.787, 0.74, 0.562, jacket, 0, 0.401, 0, 0.133)
  box(spine, 0.756, 0.178, 0.57, i % 2 ? trouser : 0x49342b, 0, 0.074, 0, 0.05)
  box(spine, 0.174, 0.114, 0.064, 0xb9a681, 0, 0.066, 0.305, 0.021)
  box(spine, 0.761, 0.139, 0.541, i % 2 ? jacket : trouser, 0, 0.687, 0, 0.058)
  box(spine, 0.37, 0.23, 0.4, skin, 0, 0.804, 0, 0.06)
  box(spine, 0.44, 0.13, 0.47, black, 0, 0.77, 0, 0.044)
  for (let s of [-1, 1]) {
    box(spine, 0.244, 0.149, 0.38, 0x453423, 0.338 * s, 0.1, 0.012, 0.032)
    box(spine, 0.274, 0.264, 0.042, jacket, 0.174 * s, 0.43, 0.279, 0.02)
    box(spine, 0.256, 0.048, 0.025, 0x31241d, 0.177 * s, 0.531, 0.303, 0.008)
    box(
      spine,
      0.117,
      0.34,
      0.092,
      i % 3 === 0 ? trouser : 0x493c2d,
      0.128 * s,
      0.704,
      0.243,
      0.032,
    ).rotation.z = -s * 0.62
    box(spine, 0.066, 0.57, 0.04, 0x423324, 0.294 * s, 0.474, -0.262, 0.014)
    box(spine, 0.081, 0.18, 0.54, 0x584d36, 0.316 * s, 0.696, 0, 0.032)
  }
  box(spine, 0.031, 0.499, 0.031, black, 0, 0.37, 0.292, 0.011)
  box(spine, 0.019, 0.475, 0.018, 0xd1b47b, 0, 0.38, 0.308)
  if (look ? look.outfit === 'workshirt' : i === 2 || i === 4 || i === 7)
    box(spine, 0.093, 0.832, 0.06, brown, 0, 0.437, 0.342, 0.017).rotation.z = 0.785
  if (look ? look.accessory === 'scarf' : i % 3 === 0)
    box(spine, 0.65, 0.172, 0.6, i === 0 ? 0x3a4039 : 0x302332, 0, 0.81, -0.003, 0.074)
  if (['vest', 'coat', 'warden'].includes(look?.outfit)) {
    const trim = look.outfit === 'warden' ? goldTone : look.outfit === 'vest' ? canvas : 0xb43524
    for (const s of [-1, 1]) {
      box(spine, 0.147, 0.596, 0.08, trim, s * 0.263, 0.411, 0.301, 0.016)
      box(spine, 0.15, 0.185, 0.108, trouser, s * 0.263, 0.357, 0.346, 0.02)
      box(spine, 0.123, 0.533, 0.1, trim, s * 0.293, 0.42, -0.287, 0.02)
      box(spine, 0.064, 0.14, 0.54, trim, s * 0.37, 0.712, 0, 0.025)
    }
    if (look.outfit === 'coat') box(spine, 0.83, 0.287, 0.62, jacket, 0, -0.015, 0, 0.085)
    if (look.outfit === 'warden') box(spine, 0.773, 0.1, 0.585, black, 0, 0.15, 0, 0.03)
  }
  if (street || veteran) {
    box(spine, 0.85, 0.38, 0.34, street ? jacket : 0x544635, 0, 0.624, -0.237, 0.135)
    for (const s of [-1, 1]) box(spine, 0.03, 0.31, 0.025, canvas, s * 0.126, 0.605, 0.33, 0.012)
  }
  if (veteran || winner) {
    box(spine, 0.86, 0.31, 0.63, jacket, 0, 0.021, 0, 0.08)
    box(spine, 0.85, 0.11, 0.63, winner ? goldTone : brown, 0, 0.156, 0, 0.035)
    box(spine, 0.82, 0.16, 0.62, veteran ? 0x9e825d : goldTone, 0, 0.762, 0, 0.058)
  }
  if (runner || vest)
    box(spine, 0.112, 0.88, 0.053, black, 0, 0.413, 0.327, 0.023).rotation.z = runner ? -0.79 : 0.77
  for (const s of [-1, 1]) {
    if (worker || winner || sport || runner) {
      const trim = worker ? 0xf3ba45 : winner ? goldTone : sport ? white : 0x292929
      box(spine, 0.094, 0.62, 0.072, trim, s * 0.295, 0.41, 0.293, 0.022)
      box(spine, 0.091, 0.58, 0.07, trim, s * 0.293, 0.45, -0.27, 0.02)
    }
    if (worker || veteran || runner)
      box(spine, 0.216, 0.2, 0.116, runner ? black : trouser, s * 0.239, 0.216, 0.308, 0.025)
  }
  cloth(spine)
  bib(spine, i, true, street || veteran)
  bib(spine, i, false)
  // Textured faces, individual haircuts, ears and wraps.
  for (let s of [-1, 1]) {
    box(head, 0.115, 0.202, 0.14, skin, 0.41 * s, 0.383, -0.024, 0.05)
    box(head, 0.082, 0.276, 0.318, hair, 0.397 * s, 0.605, -0.116, 0.037)
  }
  box(head, 0.117, 0.092, 0.093, skin, 0, 0.326, 0.38, 0.033)
  box(head, 0.834, 0.506, 0.274, hair, 0, 0.578, -0.265, 0.115)
  box(head, 0.857, 0.27, 0.781, hair, 0, 0.751, 0, 0.102)
  const style = look ? [[8, 8, 2, 7, 8][look.hair], 0, 6, 4, 3][look.headwear] : i
  if (look?.headwear === 3) {
    box(head, 0.995, 0.071, 1.04, 0xc17d26, 0, 0.686, 0.061, 0.032)
    box(head, 0.173, 0.148, 0.797, 0xce8d35, 0, 0.939, -0.025, 0.058)
  }
  if (look?.hair === 1) box(head, 0.738, 0.13, 0.22, hair, 0, 0.705, 0.321, 0.053)
  if (look?.hair === 2 && look.headwear) {
    box(head, 0.292, 0.45, 0.265, hair, 0, 0.562, -0.51, 0.102)
  }
  if (look?.hair === 4)
    for (const s of [-1, 1]) {
      for (let n = 0; n < 5; n++)
        box(head, 0.143, 0.187, 0.165, hair, s * (0.385 + n * 0.012), 0.6 - n * 0.144, -0.297, 0.064)
      box(head, 0.15, 0.051, 0.172, canvas, s * 0.434, 0.04, -0.297, 0.02)
    }
  if (look?.hair === 3 && look.headwear)
    box(head, 0.48, 0.124, 0.138, hair, 0.13, 0.615, 0.338, 0.038).rotation.z = 0.15
  if (style !== 8) {
    if (style === 0 || style === 4) {
      const color = look?.headwear === 3 ? 0xbf772d : style ? 0x5d5434 : 0x36342b
      box(head, 0.895, 0.344, 0.821, color, 0, 0.782, -0.004, 0.14)
      box(head, 0.937, 0.154, 0.853, color, 0, 0.676, 0.014, 0.056)
      for (let k = -8; k <= 8; k++) box(head, 0.018, 0.104, 0.02, 0x454236, k * 0.047, 0.678, 0.438, 0.007)
      box(head, 0.154, 0.102, 0.02, canvas, -0.236, 0.669, 0.454, 0.009)
      box(head, 0.076, 0.068, 0.022, 0x873c23, -0.236, 0.674, 0.468, 0.006)
    } else if (style === 1 || style === 6) {
      box(head, 0.846, 0.169, 0.843, style === 1 ? 0x631f18 : 0x303844, 0, 0.714, 0, 0.055)
      box(head, 0.91, 0.052, 0.45, style === 1 ? 0x783324 : 0x1b2934, 0, 0.672, 0.453, 0.023).rotation.x =
        0.085
      if (style === 1) box(head, 0.723, 0.184, 0.557, hair, 0, 0.084, -0.024, 0.074)
    } else {
      for (let j = -3; j <= 3; j++)
        box(
          head,
          0.224,
          0.207 + roll() * 0.115,
          0.563,
          hair,
          j * 0.106,
          0.799 + roll() * 0.06,
          0.107,
          0.073,
        ).rotation.z = style === 7 ? 0.13 : -0.33
      if (style === 2 || style === 5) {
        box(head, 0.417, 0.383, 0.382, hair, 0, 0.788, -0.47, 0.146)
        box(head, 0.265, 0.563, 0.263, hair, 0.09, 0.426, -0.51, 0.091).rotation.z = 0.28
      }
      if (style === 3 || style === 7)
        box(head, 0.856, 0.087, 0.82, style === 3 ? 0x764268 : brown, 0, 0.628, 0, 0.033)
    }
  }
  if (look?.accessory === 'earpiece') {
    box(head, 0.11, 0.29, 0.28, black, 0.46, 0.43, 0, 0.035)
    box(head, 0.06, 0.12, 0.14, goldTone, 0.52, 0.44, 0, 0.021)
  }
  if (['goggles', 'visor'].includes(look?.accessory)) {
    const rim = look.accessory === 'visor' ? 0xc89243 : 0x38362c
    box(head, 0.89, 0.105, 0.81, rim, 0, 0.445, 0, 0.04)
    for (const side of [-1, 1]) {
      box(head, 0.32, 0.23, 0.09, rim, 0.185 * side, 0.426, 0.402, 0.04)
      box(head, 0.263, 0.17, 0.053, 0x21282b, 0.185 * side, 0.426, 0.454, 0.035)
      box(head, 0.173, 0.022, 0.015, 0x98aaa1, 0.19 * side, 0.473, 0.483)
    }
  }
  if (look?.accessory === 'mask') {
    box(head, 0.685, 0.245, 0.3, 0x343b38, 0, 0.228, 0.337, 0.083)
    for (let j = -2; j <= 2; j++) box(head, 0.025, 0.107, 0.024, steel, j * 0.069, 0.231, 0.49)
  }
  cloth(head)
  let face = portrait(look ? [0, 2, 6, 4][look.face] : i, skin, look?.eyes),
    mask = mesh(head, face.geo, face.material, 0, 0.417, 0)
  mask.castShadow = mask.receiveShadow = true
  for (let s of [-1, 1]) brows.push(box(head, 0.183, 0.042, 0.027, hair, s * 0.175, 0.502, 0.379, 0.012))
  for (let s of [-1, 1]) {
    const arm = group(spine, s * 0.457, 0.652),
      elbow = group(arm, 0, -0.4),
      leg = group(spine, s * 0.192, 0),
      knee = group(leg, 0, -0.441),
      boot = group(knee, 0, -0.312)
    arms.push({ upper: arm, lower: elbow, s, reach: 0.451 })
    legs.push({ upper: leg, lower: knee, boot, s, reach: 0.405 })
    const bare = vest || outfit === 'vest' || outfit === 'workshirt' || outfit === 'rookie'
    if (bare) {
      box(arm, 0.305, 0.455, 0.385, skin, 0, -0.146, 0, 0.091)
      if (!vest) box(arm, 0.326, 0.215, 0.403, jacket, 0, -0.007, 0, 0.066)
    } else {
      box(arm, 0.312, 0.462, 0.39, jacket, 0, -0.133, 0, 0.097)
      box(arm, 0.318, 0.111, 0.395, !look && i % 2 ? trouser : jacket, 0, -0.285, 0, 0.036)
      if (s < 0 || i === 2) box(arm, 0.322, 0.057, 0.396, canvas, 0, -0.156, 0, 0.014)
    }
    box(arm, 0.281, 0.14, 0.301, bare ? skin : jacket, 0, -0.372, 0, 0.041)
    if (sport || winner || worker)
      box(arm, 0.348, 0.182, 0.423, winner ? goldTone : worker ? canvas : black, 0, -0.006, 0, 0.065)
    if (sport || winner || street) box(arm, 0.33, 0.045, 0.4, winner ? goldTone : canvas, 0, -0.203, 0, 0.019)
    cloth(arm)
    box(elbow, 0.246, 0.365, 0.28, bare || (!look && i % 2) ? skin : jacket, 0, -0.105, 0, 0.061)
    for (let j = 0; j < 3; j++)
      box(
        elbow,
        0.261,
        0.061,
        0.293,
        j === 1 ? 0xa6916e : canvas,
        0,
        -0.206 - j * 0.048,
        0,
        0.022,
      ).rotation.z = j === 1 ? 0.066 : -0.05
    box(elbow, 0.267, 0.254, 0.312, brown, 0, -0.399, 0, 0.071)
    box(elbow, 0.128, 0.165, 0.155, skin, -s * 0.11, -0.366, 0.085, 0.054)
    for (let j = -1; j <= 1; j++) box(elbow, 0.089, 0.144, 0.153, skin, 0.079 * j, -0.435, 0.106, 0.031)
    if (look?.gloves && look.gloves !== 'plain') {
      const trim = look.gloves === 'gloves' ? 0x313432 : 0xa53220
      box(elbow, 0.322, 0.287, 0.354, trim, 0, -0.398, 0.009, 0.064)
      for (let k = -1; k <= 1; k++)
        box(
          elbow,
          0.087,
          0.083,
          0.072,
          look.gloves === 'gloves' ? steel : canvas,
          0.093 * k,
          -0.465,
          0.177,
          0.017,
        )
    }
    if (s === 1 && weapon !== 'fists') {
      const mount = group(elbow, 0, -0.397, 0.106)
      if (weapon === 'shield') {
        box(mount, 0.736, 0.86, 0.136, 0x292f30, 0, 0, 0.168, 0.063)
        box(mount, 0.654, 0.76, 0.044, 0x68716a, 0, 0, 0.248, 0.035)
        for (let j of [-1, 1]) {
          box(mount, 0.63, 0.055, 0.03, 0xe6aa48, 0, j * 0.284, 0.28)
          for (let k of [-1, 1]) box(mount, 0.059, 0.058, 0.03, black, j * 0.245, k * 0.181, 0.285, 0.015)
        }
        box(mount, 0.288, 0.28, 0.064, 0x313532, 0, 0, 0.275, 0.024)
        box(mount, 0.182, 0.045, 0.033, goldTone, 0, 0, 0.31)
      } else {
        const club = weapon === 'club'
        box(mount, 0.106, 0.12, 1.46, club ? 0x885632 : 0x555955, 0, 0, 0.445, 0.039)
        box(mount, 0.135, 0.137, 0.54, black, 0, 0, -0.04, 0.035)
        box(mount, 0.14, 0.14, 0.07, steel, 0, 0, -0.309, 0.021)
        if (club) {
          box(mount, 0.219, 0.212, 0.753, 0xa06a3a, 0, 0, 0.871, 0.064)
          for (let z of [0.625, 1.098]) box(mount, 0.227, 0.223, 0.068, 0x594735, 0, 0, z, 0.023)
        } else {
          box(mount, 0.148, 0.146, 0.85, 0x919795, 0, 0, 0.756, 0.043)
          box(mount, 0.223, 0.23, 0.07, black, 0, 0, 0.287, 0.022)
          box(mount, 0.155, 0.157, 0.07, 0xe09b36, 0, 0, 1.11, 0.023)
        }
      }
      batch(mount)
      mount.name = 'tool'
    }
    if ((street || vest || sport || runner) && look.gloves === 'plain') {
      box(elbow, 0.326, 0.253, 0.361, vest ? canvas : black, 0, -0.396, 0.043, 0.071)
      if (vest)
        for (let j = 0; j < 3; j++) box(elbow, 0.272, 0.034, 0.32, canvas, 0, -0.143 - j * 0.06, 0, 0.013)
    }
    cloth(elbow)
    box(leg, 0.339, 0.504, 0.407, trouser, 0, -0.185, 0, 0.081)
    box(leg, 0.103, 0.245, 0.27, 0x4c4538, s * 0.139, -0.221, 0, 0.026)
    box(leg, 0.124, 0.061, 0.27, trouser, s * 0.153, -0.137, 0, 0.018)
    if (worker || runner) box(leg, 0.121, 0.222, 0.338, runner ? black : trouser, s * 0.194, -0.203, 0, 0.039)
    if (vest)
      for (let k = 0; k < 3; k++)
        box(leg, 0.147 + k * 0.025, 0.018, 0.023, canvas, 0, -0.195 - k * 0.057, 0.207)
    if (sport || winner) box(leg, 0.065, 0.379, 0.232, winner ? goldTone : canvas, s * 0.17, -0.2, 0, 0.02)
    cloth(leg)
    box(knee, 0.331, 0.353, 0.379, trouser, 0, -0.096, 0, 0.062)
    box(knee, 0.275, 0.182, 0.101, 0x453f33, 0, -0.014, 0.16, 0.038)
    // Pivot the boot at the ankle so it can stay level through the support step.
    const sneaker = look?.shoes === 1,
      tactical = look?.shoes === 2
    box(boot, 0.334, 0.263, 0.412, sneaker ? trouser : tactical ? black : brown, 0, 0.063, 0, 0.047)
    box(boot, 0.347, 0.204, 0.572, sneaker ? jacket : tactical ? 0x292829 : 0x392b22, 0, -0.067, 0.057, 0.068)
    box(boot, 0.362, 0.075, 0.59, sneaker ? canvas : black, 0, -0.147, 0.052, 0.028)
    for (let j = 0; j < 3; j++) box(boot, 0.188, 0.023, 0.055, 0xb59a70, 0, 0.122 - j * 0.043, 0.201)
    if (sneaker) box(boot, 0.329, 0.091, 0.13, canvas, 0, -0.061, 0.286, 0.039)
    if (tactical) box(boot, 0.37, 0.059, 0.42, steel, 0, 0.071, 0, 0.024)
    cloth(boot)
    if (sport || runner) box(knee, 0.317, 0.278, 0.119, black, 0, -0.03, 0.185, 0.039)
    cloth(knee)
  }
  limbs = [...arms, ...legs]
  let shade = mesh(
    scene,
    new T.CircleGeometry(0.69, 26),
    new T.MeshBasicMaterial({ color: 0x1e1308, transparent: true, opacity: 0.34, depthWrite: false }),
  )
  shade.rotation.x = -Math.PI / 2
  let tell = ring(
    base,
    1,
    0.125,
    new T.MeshBasicMaterial({ color: 0x992e14, transparent: true, opacity: 0.72, depthWrite: false }),
    0.089,
    true,
    Math.PI * 1.5 - 1.13,
    2.26,
  )
  const aim = group(base)
  for (let j = 0; j < 2; j++)
    for (let s of [-1, 1]) {
      const v = box(aim, 0.46, 0.018, 0.115, 0xffe291, s * 0.17, 0.121, 2.03 + j * 0.44, 0, true)
      v.rotation.y = s * 0.66
    }
  batch(aim)
  let indicator = ring(base, 0.778, 0.037, 0xfff8e3, 0.056, true, 0.38, Math.PI * 2 - 0.76)
  const bruise = mesh(
    head,
    new T.PlaneGeometry(0.22, 0.135),
    new T.MeshBasicMaterial({
      map: paint(48, 48, (a) => {
        const grad = a.createRadialGradient(24, 24, 2, 24, 24, 23)
        grad.addColorStop(0, '#432033')
        grad.addColorStop(0.56, '#75393294')
        grad.addColorStop(1, '#52242d00')
        a.fillStyle = grad
        a.fillRect(0, 0, 48, 48)
      }),
      transparent: true,
      depthWrite: false,
    }),
    i % 2 ? 0.19 : -0.19,
    0.305,
    0.383,
  )
  bruise.rotation.z = i % 2 ? 0.25 : -0.23
  let fall = null,
    stumble = 0,
    lastHit = 0,
    lean = 0,
    guard = 0,
    walk = 0
  return (p, t, yaw, hero, won, local, dt, floor, age) => {
    const dead = !p.hp
    bruise.visible = p.bruises > 0
    bruise.material.opacity = p.bruises * 0.28
    aim.visible = !dead && local && !hero && p.grip >= 0
    if (aim.visible) aim.rotation.y = Math.atan2(p.ax, p.az) - yaw
    if (dead) {
      tell.visible = indicator.visible = false
      if (!fall) fall = collapse(base, spine, head, limbs, p, floor)
      let hip = fall(dt)
      base.visible = shade.visible = age < 4.8
      shade.position.set(hip.x, floor + 0.008, hip.z)
      shade.scale.set(1.46, 0.88, 1)
      return true
    }
    // Ragdoll simulation writes entire quaternions. Every live hinge must
    // explicitly own all three axes, including when the same rig respawns.
    if (fall) {
      fall = null
      lean = stumble = lastHit = guard = walk = 0
    }
    base.visible = shade.visible = true
    const run = hero ? 0 : Math.min(1, Math.hypot(p.vx, p.vz) / 7.4)
    walk += (run - walk) * (1 - Math.exp(-dt * 19))
    base.position.set(p.x, p.y + floor, p.z)
    base.rotation.set(0, yaw, 0)
    let dir = Math.cos(yaw) * p.vz + Math.sin(yaw) * p.vx
    let phase = p.step * 2.57,
      beat = Math.sin(phase) * (dir < -0.4 ? -1 : 1)
    if (p.hit > lastHit) stumble = 1
    lastHit = p.hit
    stumble = Math.max(0, stumble - dt * 3.36)
    lean +=
      (clamp((Math.cos(yaw) * p.kx - Math.sin(yaw) * p.kz) * 0.051, -0.66, 0.66) - lean) *
      (1 - Math.exp(-dt * 13))
    guard += (Number(p.held >= 0) - guard) * (1 - Math.exp(-dt * 27))
    const two = p.reach || p.throwing || p.grip >= 0
    const frame = p.atk ? gear.wind + 11 - p.atk : 0
    const thrust =
      p.grip >= 0
        ? 0.69
        : p.throwing
          ? Math.min(1, p.throwing / 11)
          : p.reach
            ? Math.sin((Math.PI * (20 - p.reach)) / 20)
            : p.atk
              ? Math.sin(Math.PI * clamp((frame - gear.wind + 5) / 11, 0, 1))
              : 0
    const draw =
      p.reach > 10
        ? 0.42
        : p.atk && frame < gear.wind
          ? Math.min(1, frame * 0.43, (gear.wind - frame) * 0.36)
          : 0
    const side = weapon !== 'fists' ? 1 : p.serial % 2 ? 1 : -1
    const dash = p.dash ? Math.sin((Math.PI * p.dash) / 12) : 0
    const drop = p.land * 0.014 + dash * 0.184 + 0.09 * guard + 0.135 * stumble + 0.076 * draw
    const grip = p.grip >= 0
    spine.position.z = (grip ? -0.084 : thrust * 0.16) - stumble * 0.09 - guard * 0.06
    spine.position.y =
      0.939 * spine.scale.y + 0.008 * Math.sin(t * 2.75 + i) - walk * 0.052 * beat * beat - drop
    spine.rotation.set(
      0.03 + walk * 0.15 + dash * 0.64 - guard * 0.155 + (grip ? -0.05 : thrust * 0.169) - stumble * 0.39,
      hero ? -0.137 : (two ? 0 : side * (thrust * 0.75 - draw * 0.579)) - beat * walk * 0.176,
      lean - stumble * 0.099 * side,
    )
    head.rotation.set(
      -spine.rotation.x * 0.49 + 0.034 * Math.cos(t * 1.7) + stumble * 0.13,
      hero ? 0.139 + Math.sin(t) * 0.062 : -spine.rotation.y * 0.73,
      hero ? -0.038 : -lean * 0.31,
    )
    brows.forEach((b, j) => {
      b.rotation.z = (j ? 1 : -1) * (won ? -0.12 : 0.19 + 0.17 * draw + 0.122 * stumble)
      b.position.y = 0.498 + (won ? 0.033 : 0) + 0.014 * Math.sin(t * 2 + j)
    })
    for (let { upper: a, lower: b, s } of arms) {
      const strike = s === side || two
      const reach = strike ? thrust : 0
      let swing = hero ? s * 0.21 + 0.16 : 0.1 + s * beat * walk * 0.65
      if (won) swing = s === 1 ? -2.64 + 0.199 * Math.sin(t * 6) : -0.26
      a.rotation.set(
        swing * (1 - guard) * (1 - reach) -
          1.35 * guard -
          (grip ? 2.22 : 1.78) * reach +
          draw * (strike ? 0.936 : -0.42) +
          stumble * 0.56,
        0.26 * s * guard,
        s *
          (0.148 +
            draw * 0.237 +
            (two ? -0.29 : 0.24) * thrust +
            0.3 * stumble +
            0.08 * dash +
            0.034 * Math.sin(t * 2)),
      )
      const bend = hero
        ? s > 0
          ? -0.603
          : -1.079
        : (-0.68 - walk * 0.416 - 0.64 * guard) * (1 - reach) - 0.21 * draw
      b.rotation.set(bend, 0, 0)
      if (s === 1 && weapon !== 'fists') {
        const tool = b.getObjectByName('tool')
        if (weapon === 'shield') {
          a.rotation.x -= 0.37 * (1 - reach) + 0.19 * (p.brace ? 1 : 0)
          b.rotation.x -= 0.43 * (1 - reach)
          tool.rotation.x = -a.rotation.x - b.rotation.x - 0.14
        } else {
          const club = weapon === 'club'
          a.rotation.x -= draw * (club ? 3.17 : 1.55)
          a.rotation.z += club ? 0.26 : 0.85 * draw
          a.rotation.y += club ? 0 : draw - 0.66 * reach
          tool.rotation.x = club ? -0.56 + 2.24 * reach : -0.37 + 2.01 * reach
          tool.rotation.y = club ? 0.32 : 1.34 * draw - 0.6 * reach
          if (hero && !won) tool.rotation.set(-0.29, 0.68, 0)
        }
      }
    }
    for (const { upper: thigh, lower: shin, boot, s } of legs) {
      const stride = -s * beat * walk
      const lift = Math.max(0, -s * Math.sin(phase - 0.86) * (dir < -0.4 ? -1 : 1)) * walk
      const airborne = p.y > 0.085
      const knee = 0.22 + lift * 0.78 + drop * 1.48 + (airborne ? 0.63 : 0)
      // Flex the knee behind the swinging hip. Keep the support leg
      // under the pelvis rather than twisting the foot across the body.
      const hip = hero
        ? s * 0.145 - 0.111
        : airborne
          ? s === 1
            ? -1.128
            : 0.21
          : stride * 0.57 - 0.5 * knee - spine.rotation.x * 0.76 + dash * s * 0.58 + stumble * s * 0.21
      thigh.rotation.set(hip, 0, s * (0.085 + 0.075 * guard + drop * 0.45))
      shin.rotation.set(knee, 0, 0)
      boot.rotation.set(
        airborne ? 0 : clamp(-(hip + knee + spine.rotation.x) + lift * 0.46, -0.62, 0.62),
        0,
        -s * 0.045,
      )
    }
    tell.visible = !!(draw && !hero)
    tell.scale.setScalar(p.reach ? 2.05 : gear.range)
    indicator.visible = local && !hero && !grip
    shade.position.set(p.x, floor + 0.007, p.z)
    shade.scale.set(1.06 - p.y * 0.167, 0.72, 1)
    return false
  }
}
