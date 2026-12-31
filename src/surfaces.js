import * as T from 'three'
// All surfaces are painted locally, with fixed noise so rematches reuse the same yard.
let seed = 175
export function roll() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
export function paint(w, h, fn) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  fn(c.getContext('2d'), w, h)
  let tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
function noise(ctx, w, h, size, amount, stretch = 1) {
  const c = document.createElement('canvas')
  c.width = Math.ceil(w / size)
  c.height = Math.ceil(h / (size * stretch))
  const a = c.getContext('2d'),
    d = a.createImageData(c.width, c.height)
  for (let i = 0; i < d.data.length; i += 4) {
    d.data[i] = d.data[i + 1] = d.data[i + 2] = roll() * 255
    d.data[i + 3] = 255
  }
  a.putImageData(d, 0, 0)
  ctx.save()
  ctx.globalCompositeOperation = 'overlay'
  ctx.globalAlpha = amount
  ctx.drawImage(c, 0, 0, w, h)
  ctx.restore()
}
export function wear(a, w, h, strength = 1) {
  for (let s of [84, 38, 13, 4, 1]) noise(a, w, h, s, (s === 1 ? 0.32 : 0.16) * strength)
  a.save()
  for (let i = 0; i < (w * h) / 260; i++) {
    a.fillStyle = roll() < 0.55 ? '#170c064a' : '#ffeace33'
    a.fillRect(roll() * w, roll() * h, roll() * 4, roll() * 3)
  }
  a.restore()
}
function stroke(a, x, y, X, Y, color, width = 1) {
  a.beginPath()
  a.moveTo(x, y)
  a.lineTo(X, Y)
  a.lineWidth = width
  a.strokeStyle = color
  a.stroke()
}
export function yardSurface() {
  /** @type {T.CanvasTexture} */
  let wet
  const map = paint(2048, 2048, (a, w, h) => {
    a.fillStyle = '#a19580'
    a.fillRect(0, 0, w, h)
    for (let i = 0; i < 32; i++)
      for (let j = 0; j < 32; j++) {
        const x = i * 128,
          y = j * 128
        a.fillStyle = 'rgba(40,36,31,' + roll() * 0.19 + ')'
        a.fillRect(x, y, 128, 128)
        a.strokeStyle = '#3e392cbb'
        a.lineWidth = 1.9
        a.strokeRect(x, y, 128, 128)
        a.strokeStyle = '#fcf1d082'
        a.lineWidth = 0.9
        a.strokeRect(x + 2, y + 2, 125, 125)
      }
    for (let i = 0; i < 235; i++) {
      let x = w * roll(),
        y = h * roll(),
        r = 50 + roll() * 170,
        f = a.createRadialGradient(x, y, 0, x, y, r)
      f.addColorStop(0, i % 3 ? '#5239255c' : '#e3ccb740')
      f.addColorStop(1, '#76584400')
      a.fillStyle = f
      a.fillRect(x - r, y - r, r * 2, r * 2)
    }
    for (let i = 0; i < 125; i++) {
      let x = w * roll(),
        y = h * roll(),
        u = roll() * 6.3
      for (let j = 0; j < 18; j++) {
        u += roll() - 0.5
        let X = x + Math.cos(u) * roll() * 18,
          Y = y + Math.sin(u) * roll() * 18
        stroke(a, x, y, X, Y, '#2c241881', 1.7 - j * 0.06)
        x = X
        y = Y
      }
    }
    a.save()
    a.translate(w / 2, h / 2)
    function hoop(r, line, c) {
      a.beginPath()
      a.arc(0, 0, r, 0, Math.PI * 2)
      a.lineWidth = line
      a.strokeStyle = c
      a.stroke()
    }
    hoop(789, 9, '#ebdabe')
    hoop(805, 6, '#c49539')
    hoop(207, 5, '#c7bdac55')
    a.setLineDash([24, 15])
    hoop(472, 4, '#eadbc79c')
    a.setLineDash([])
    for (let i = 0; i < 8; i++) {
      a.fillStyle = '#e5d6bab0'
      a.font = '900 73px Arial'
      a.textAlign = 'center'
      a.fillText('0' + (i + 1), 0, 711)
      a.fillRect(-86, 733, 172, 6)
      a.fillRect(-3, 370, 6, 72)
      for (let j = 0; j < 2; j++) a.fillRect(j ? 79 : -86, 544, 7, 195)
      a.rotate(Math.PI / 4)
    }
    for (let i = 0; i < 160; i++) {
      a.fillStyle = i % 5 ? '#e8af489d' : '#e1d9c193'
      a.fillRect(-7, 812, 14, 29)
      a.rotate(Math.PI / 80)
    }
    a.restore()
    for (let j = 0; j < 8; j++) {
      a.save()
      a.translate(w * roll(), h * roll())
      a.rotate(roll() * 6)
      for (let s of [-35, 35])
        for (let k = -520; k < 520; k += 8) {
          a.fillStyle = '#241e1638'
          a.fillRect(s, k, 12, roll() * 6)
        }
      a.restore()
    }
    wear(a, w, h, 0.94)
    const pixels = a.getImageData(0, 0, w, h)
    wet = paint(w, h, (b) => {
      b.fillStyle = '#888'
      b.fillRect(0, 0, w, h)
      for (let s of [180, 61, 23, 8, 2]) noise(b, w, h, s, s > 50 ? 0.64 : 0.16)
      let v = b.getImageData(0, 0, w, h)
      for (let i = 0; i < v.data.length; i += 4) {
        const l = v.data[i],
          liquid = Math.max(0, Math.min(1, (66 - l) / 7)),
          mud = Math.max(0, Math.min(1, (101 - l) / 32))
        v.data[i] = v.data[i + 1] = v.data[i + 2] = Math.max(5, 236 - liquid * 221 - mud * 10)
        for (let k = 0; k < 3; k++) {
          let col = pixels.data[i + k] * (1 - mud * (0.34 + 0.05 * k))
          pixels.data[i + k] = col * (1 - 0.83 * liquid) + liquid * (91 + 10 * k)
        }
      }
      a.putImageData(pixels, 0, 0)
      b.putImageData(v, 0, 0)
    })
  })
  wet.colorSpace = T.NoColorSpace
  const surface = new T.MeshStandardMaterial({
    map,
    roughnessMap: wet,
    bumpMap: map,
    bumpScale: 0.014,
    roughness: 1,
  })
  surface.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
float pool = 1.-smoothstep(.08,.38,roughnessFactor);
vec3 v = normalize(vViewPosition);
outgoingLight += pool * (vec3(.14,.155,.178)+vec3(.53,.38,.22)*pow(max(dot(v,vec3(.4,.52,.75)),0.),18.));
#include <opaque_fragment>`,
    )
  }
  return surface
}
export function wallSkin(kind) {
  return paint(512, 512, (a, w, h) => {
    a.fillStyle = kind === 'iron' ? '#715649' : kind === 'steel' ? '#525854' : '#908879'
    a.fillRect(0, 0, w, h)
    if (kind === 'wall') {
      for (let y = 0; y < h; y += 128) {
        a.fillStyle = '#3f3a338f'
        a.fillRect(0, y, w, 4)
        a.fillRect(1, 0, 3, h)
        for (let x = 36; x < w; x += 144)
          for (let j of [20, 104]) {
            a.beginPath()
            a.arc(x, y + j, 4, 0, Math.PI * 2)
            a.fill()
          }
      }
      a.fillStyle = '#52291fae'
      a.fillRect(0, 360, 512, 152)
      a.fillStyle = '#c4ac7ea0'
      a.fillRect(0, 343, 512, 9)
    } else {
      for (let i = 0; i < 512; i += 24) {
        a.fillStyle = '#251d1866'
        a.fillRect(i, 0, 8, 512)
        a.fillStyle = '#fff2de4a'
        a.fillRect(i + 8, 0, 3, 512)
      }
    }
    for (let i = 0; i < 270; i++) {
      let x = roll() * w,
        y = i % 3 ? 0 : roll() * h,
        k = roll() * 160 + 12
      let l = a.createLinearGradient(x, y, x, y + k)
      l.addColorStop(0, kind === 'iron' ? '#a3481fe6' : '#38261994')
      l.addColorStop(1, '#1e170900')
      a.fillStyle = l
      a.fillRect(x, y, roll() ** 3 * 32 + 1, k)
    }
    noise(a, w, h, 4, 0.35, 9)
    wear(a, w, h, 1.14)
  })
}
export function planks() {
  return paint(1024, 1024, (a, w, h) => {
    for (let y = 0; y < 1024; y += 42) {
      a.fillStyle = ['#865736', '#ae7f4c', '#946644', '#9f744c'][Math.floor(roll() * 4)]
      a.fillRect(0, y, w, 42)
      a.fillStyle = '#3e271a'
      a.fillRect(0, y, w, 3)
      a.fillRect(140 + roll() * 780, y, 3, 42)
      for (let j = 0; j < 22; j++) {
        a.fillStyle = j % 3 ? '#43291445' : '#ffdf9936'
        a.fillRect(roll() * w, y + roll() * 42, roll() * 240, roll() * 2)
      }
      for (let x = 69; x < 1024; x += 130) {
        a.fillStyle = '#29251d'
        a.fillRect(x, y + 9, 4, 4)
        a.fillRect(x, y + 31, 4, 4)
      }
    }
    a.translate(512, 512)
    a.strokeStyle = '#ffca53'
    a.beginPath()
    a.arc(0, 0, 475, 0, Math.PI * 2)
    a.lineWidth = 36
    a.stroke()
    for (let j = 0; j < 64; j++) {
      a.rotate(Math.PI / 32)
      a.save()
      a.translate(0, 473)
      a.transform(1, 0, -0.52, 1, 0, 0)
      a.fillStyle = '#211f17'
      a.fillRect(-10, -18, 20, 36)
      a.restore()
    }
    a.beginPath()
    a.arc(0, 0, 435, 0, Math.PI * 2)
    a.lineWidth = 8
    a.strokeStyle = '#f2e8c6'
    a.stroke()
    a.resetTransform()
    wear(a, w, h, 0.93)
  })
}
