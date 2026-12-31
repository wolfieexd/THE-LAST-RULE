import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { TAU } from './combat.js'
export const gold = 0xe6a32c,
  red = 0xa93920,
  white = 0xe8dcb8,
  dark = 0x24231f,
  steel = 0x575852
const materials = new Map(),
  forms = new Map()
function mat(c, lit = false) {
  if (c.isMaterial) return c
  let key = c + ' ' + lit
  if (!materials.has(key))
    materials.set(
      key,
      lit
        ? new T.MeshBasicMaterial({ color: c })
        : new T.MeshStandardMaterial({
            color: c,
            roughness: 0.36,
            metalness: 0.33,
          }),
    )
  return materials.get(key)
}
export function group(parent, x = 0, y = 0, z = 0) {
  let a = new T.Group()
  parent.add(a)
  a.position.set(x, y, z)
  return a
}
export function mesh(parent, geo, c, x = 0, y = 0, z = 0, lit = false) {
  let m = new T.Mesh(geo, mat(c, lit))
  parent.add(m)
  m.position.set(x, y, z)
  return m
}
export function box(parent, w, h, d, c, x = 0, y = 0, z = 0, r = 0, lit = false) {
  let k = [w, h, d, r].join()
  if (!forms.has(k)) {
    // Index once per shape, including normals and UVs so seams stay intact.
    const geo = r ? mergeVertices(new RoundedBoxGeometry(w, h, d, 1, r), 1e-7) : new T.BoxGeometry(w, h, d)
    geo.userData.sharedForm = true
    forms.set(k, geo)
  }
  return mesh(parent, forms.get(k), c, x, y, z, lit)
}
export function ring(parent, r, w, c, y = 0, lit = true, start = 0, len = TAU) {
  let m = mesh(parent, new T.RingGeometry(r - w, r, 96, 1, start, len), c, 0, y, 0, lit)
  m.rotation.x = -Math.PI / 2
  return m
}
export function cylinder(parent, r, h, c, y = 0, b = r, n = 48) {
  return mesh(parent, new T.CylinderGeometry(r, b, h, n), c, 0, y, 0)
}
export function batch(parent) {
  let sets = [[], []]
  for (const o of [...parent.children]) {
    if (!o.isMesh || o.material.transparent) continue
    o.updateMatrix()
    // Keep shared vertices and the original triangle order through the merge.
    const geo = o.geometry.clone()
    if (!geo.index) geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i))
    geo.applyMatrix4(o.matrix)
    if (!geo.attributes.uv)
      geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2))
    let v = new Float32Array(geo.attributes.position.count * 3)
    for (let i = 0; i < v.length; i += 3) o.material.color.toArray(v, i)
    geo.setAttribute('color', new T.BufferAttribute(v, 3))
    sets[o.material.isMeshBasicMaterial ? 1 : 0].push(geo)
    parent.remove(o)
  }
  for (let i = 0; i < 2; i++)
    if (sets[i].length) {
      let o = mesh(
        parent,
        mergeGeometries(sets[i]),
        i
          ? new T.MeshBasicMaterial({ vertexColors: true })
          : new T.MeshStandardMaterial({
              vertexColors: true,
              metalness: 0.04,
              roughness: 0.87,
            }),
      )
      o.castShadow = o.receiveShadow = !i
      sets[i].forEach((g) => g.dispose())
    }
}
let radial
export function glow(parent, c, size, x = 0, y = 0, z = 0, strength = 0.65) {
  if (!radial) {
    let a = document.createElement('canvas')
    a.width = a.height = 128
    let ctx = a.getContext('2d'),
      f = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (let [d, color] of [
      [0, '#fff'],
      [0.15, '#ffffff99'],
      [0.4, '#ffffff3a'],
      [1, '#ffffff00'],
    ])
      f.addColorStop(Number(d), String(color))
    ctx.fillStyle = f
    ctx.fillRect(0, 0, 128, 128)
    radial = new T.CanvasTexture(a)
  }
  let m = new T.Sprite(
    new T.SpriteMaterial({
      map: radial,
      color: c,
      opacity: strength,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  m.scale.setScalar(size)
  m.position.set(x, y, z)
  parent.add(m)
  return m
}
