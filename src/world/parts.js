import {
  BoxGeometry, BufferAttribute, Color, ConeGeometry, CylinderGeometry, DynamicDrawUsage, IcosahedronGeometry,
  InstancedMesh, LatheGeometry, Matrix4, Object3D, Quaternion, Euler, SphereGeometry, Vector2, Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { SimplexNoise } from 'three/examples/jsm/math/SimplexNoise.js'

export const UP = new Vector3(0, 1, 0)
export const TAU = Math.PI * 2
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt))

export function rng(seed) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const noiseOf = (seed) => new SimplexNoise({ random: rng(seed) })

// A direction from latitude and longitude in degrees. Longitude 0 faces +z.
export function dir(lat, lon) {
  const a = (lat * Math.PI) / 180
  const b = (lon * Math.PI) / 180
  return new Vector3(Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b))
}

export function fibonacci(n) {
  return Array.from({ length: n }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / n
    const r = Math.sqrt(1 - y * y)
    const a = i * 2.39996
    return new Vector3(Math.sin(a) * r, y, Math.cos(a) * r)
  })
}

const q = new Quaternion()
const holder = new Object3D()

export function stand(target, d, radius, turn = 0, scale = 1) {
  target.position.copy(d).multiplyScalar(radius)
  target.quaternion.setFromUnitVectors(UP, d).multiply(q.setFromAxisAngle(UP, turn))
  if (typeof scale === 'number') target.scale.setScalar(scale)
  else target.scale.copy(scale)
  return target
}

export const box = (w, h, d) => new BoxGeometry(w, h, d)
export const ball = (r, detail = 1) => new IcosahedronGeometry(r, detail)
export const orb = (r, a = 20, b = 14) => new SphereGeometry(r, a, b)
export const tube = (top, bottom, h, sides = 8) => new CylinderGeometry(top, bottom, h, sides)
export const cone = (r, h, sides = 8) => new ConeGeometry(r, h, sides)
export const lathe = (points, sides = 14) => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), sides)

// Joins coloured shapes into one geometry, so a whole tree or house is a
// single draw call. A part is [geometry, colour, [x, y, z], [rx, ry, rz]].
export function model(parts, soft = false) {
  const list = parts.map(([geo, colour, at = [0, 0, 0], turn = [0, 0, 0]]) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name)
    g.applyMatrix4(new Matrix4().compose(new Vector3(...at), q.setFromEuler(new Euler(...turn)), new Vector3(1, 1, 1)))
    if (!soft) g.computeVertexNormals()
    const c = new Color(colour)
    const n = g.attributes.position.count
    const data = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) data.set([c.r, c.g, c.b], i * 3)
    g.setAttribute('color', new BufferAttribute(data, 3))
    return g
  })
  return mergeGeometries(list)
}

// Many copies of one model standing on a planet.
export class Crowd {
  constructor(geometry, material, items, { spare = 0, shadow = true } = {}) {
    this.items = items
    this.room = items.length + spare
    this.base = items.length
    this.next = items.length
    this.mesh = new InstancedMesh(geometry, material, this.room)
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    this.mesh.castShadow = shadow
    this.mesh.receiveShadow = true
    this.mesh.frustumCulled = false
    this.mesh.count = items.length
    items.forEach((it, i) => this.write(i, it))
    if (items.some((it) => it.colour)) {
      const c = new Color()
      for (let i = 0; i < this.room; i++) this.mesh.setColorAt(i, c.set(items[i]?.colour ?? '#ffffff'))
    }
    this.growing = []
  }

  write(i, it) {
    stand(holder, it.d, it.r, it.turn ?? 0, it.s ?? 1)
    holder.updateMatrix()
    this.mesh.setMatrixAt(i, holder.matrix)
    this.mesh.instanceMatrix.needsUpdate = true
  }

  paint(i, colour) {
    this.mesh.setColorAt(i, colour)
    this.mesh.instanceColor.needsUpdate = true
  }

  // Adds one more, with a small bounce. The oldest added one is reused when full.
  grow(it) {
    if (this.next >= this.room) this.next = this.base
    const i = this.next++
    this.items[i] = it
    this.mesh.count = Math.max(this.mesh.count, i + 1)
    this.growing.push({ i, t: 0 })
  }

  tick(dt) {
    if (!this.growing.length) return
    this.growing = this.growing.filter((g) => {
      g.t += dt * 1.7
      const it = this.items[g.i]
      const k = g.t >= 1 ? 1 : 1 + 2.2 * (g.t - 1) ** 3 + 1.2 * (g.t - 1) ** 2
      this.write(g.i, { ...it, s: (it.s ?? 1) * Math.max(0.001, k) })
      return g.t < 1
    })
  }
}
