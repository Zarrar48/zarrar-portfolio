import { BufferAttribute, BufferGeometry, Frustum, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, Sphere, Vector3 } from 'three'

// Everything heavy also exists in simpler versions. The further away a thing is, the
// simpler the version that is drawn: always one whose difference is smaller than about
// a dot on the screen. What is out of sight or too small to see is not drawn at all.
// The simpler versions share the corners of the original, and only have their own list
// of triangles, so they cost little memory.

const CELLS = [0.012, 0.034, 0.10] // how far corners may move, in units of the world
const LONG = 30 // things longer than this are cut into pieces
const FAR = 34 // nearer than this, a thing out of sight can still throw a shadow

const box = new Vector3(), m4 = new Matrix4(), look = new Matrix4(), view = new Frustum(), ball = new Sphere()
const sizeOf = (g) => (g.index ? g.index.count : g.attributes.position.count)
const plain = (g) => (g.index ? g.index.array : Uint32Array.from({ length: g.attributes.position.count }, (_, i) => i))

// Corners that share a small cell, and face the same way, become one. Triangles that
// have no surface left are dropped.
function coarser(g, index, cell) {
  const P = g.attributes.position.array, N = g.attributes.normal?.array, count = g.attributes.position.count
  const { x: x0, y: y0, z: z0 } = g.boundingBox.min
  let bits = 1
  while (bits < index.length) bits <<= 1
  const mask = bits - 1, held = new Int32Array(bits).fill(-1), keys = new Float64Array(bits), to = new Int32Array(count).fill(-1)
  const [wide, high] = box.copy(g.boundingBox.max).sub(g.boundingBox.min).divideScalar(cell).ceil().addScalar(2).toArray()
  const place = (i) => {
    if (to[i] >= 0) return to[i]
    const j = i * 3, x = Math.round((P[j] - x0) / cell), y = Math.round((P[j + 1] - y0) / cell), z = Math.round((P[j + 2] - z0) / cell)
    let face = 0
    if (N) { const a = N[j], b = N[j + 1], c = N[j + 2], A = Math.abs(a), B = Math.abs(b), C = Math.abs(c); face = A > B && A > C ? (a > 0 ? 0 : 1) : B > C ? (b > 0 ? 2 : 3) : c > 0 ? 4 : 5 }
    const key = ((z * high + y) * wide + x) * 6 + face
    let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791) ^ Math.imul(face, 2654435761)) & mask
    while (held[h] >= 0 && keys[h] !== key) h = (h + 1) & mask
    if (held[h] < 0) { held[h] = i; keys[h] = key }
    to[i] = held[h]
    return held[h]
  }
  const made = new Uint32Array(index.length)
  let n = 0
  for (let i = 0; i < index.length; i += 3) {
    const a = place(index[i]), b = place(index[i + 1]), c = place(index[i + 2])
    if (a === b || b === c || a === c) continue
    // two sides of a thin thing that fell onto each other
    const A = a * 3, B = b * 3, C = c * 3
    if ((P[A] === P[B] && P[A + 1] === P[B + 1] && P[A + 2] === P[B + 2]) || (P[B] === P[C] && P[B + 1] === P[C + 1] && P[B + 2] === P[C + 2])) continue
    made[n++] = a; made[n++] = b; made[n++] = c
  }
  return made.slice(0, n)
}

// The list of triangles goes to the graphics card and is let go here.
const listed = (index, count) => {
  const a = new BufferAttribute(count < 65536 ? new Uint16Array(index) : new Uint32Array(index), 1)
  a.onUpload(function () { this.array = new this.array.constructor(0) })
  return a
}
const sharing = (g, index) => {
  const c = g.isInstancedBufferGeometry ? new InstancedBufferGeometry() : new BufferGeometry()
  for (const k in g.attributes) c.setAttribute(k, g.attributes[k])
  if (g.isInstancedBufferGeometry) c.instanceCount = g.instanceCount
  c.boundingBox = g.boundingBox
  c.boundingSphere = g.boundingSphere
  c.setIndex(listed(index, g.attributes.position.count))
  c.userData.shed = true
  return c
}

const dressed = (mesh, from) => {
  mesh.layers.mask = from.layers.mask
  mesh.renderOrder = from.renderOrder
  mesh.userData.bare = from.userData.bare
  mesh.frustumCulled = true
  return mesh
}
// Cuts a long thing into pieces, so that only the pieces in view are drawn.
function cut(mesh) {
  const g = mesh.geometry, sphere = mesh.isInstancedMesh ? mesh.boundingSphere : g.boundingSphere, scale = mesh.matrixWorld.getMaxScaleOnAxis()
  if (!sphere || sphere.radius * scale * 2 < LONG * 1.4) return null
  const parts = new Map(), e = mesh.matrixWorld.elements, step = LONG
  const spot = (x, y, z) => { const X = e[0] * x + e[4] * y + e[8] * z + e[12], Z = e[2] * x + e[6] * y + e[10] * z + e[14]; return `${Math.floor(X / step)},${Math.floor(Z / step)}` }
  const into = (key, ...a) => { let p = parts.get(key); if (!p) parts.set(key, p = []); p.push(...a) }
  let made
  if (mesh.isInstancedMesh) {
    const M = mesh.instanceMatrix.array
    for (let i = 0; i < mesh.count; i++) into(spot(M[i * 16 + 12], M[i * 16 + 13], M[i * 16 + 14]), i)
    if (parts.size < 2) return null
    made = [...parts.values()].map((ids) => {
      const pick = (a) => { const n = a.itemSize, out = new a.array.constructor(ids.length * n); ids.forEach((i, k) => out.set(a.array.subarray(i * n, i * n + n), k * n)); return out }
      const own = new BufferGeometry()
      for (const k in g.attributes) own.setAttribute(k, g.attributes[k].isInstancedBufferAttribute ? new InstancedBufferAttribute(pick(g.attributes[k]), g.attributes[k].itemSize) : g.attributes[k])
      own.setIndex(g.index)
      own.boundingBox = g.boundingBox
      own.boundingSphere = g.boundingSphere
      const part = new InstancedMesh(own, mesh.material, ids.length)
      part.instanceMatrix.array.set(pick(mesh.instanceMatrix))
      return part
    })
  } else {
    const P = g.attributes.position.array, index = plain(g)
    for (let i = 0; i < index.length; i += 3) { const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3; into(spot((P[a] + P[b] + P[c]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3), index[i], index[i + 1], index[i + 2]) }
    if (parts.size < 2) return null
    made = [...parts.values()].map((list) => {
      const own = sharing(g, list), low = new Vector3(Infinity, Infinity, Infinity), high = low.clone().negate(), p = new Vector3()
      for (const i of list) { p.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); low.min(p); high.max(p) }
      own.boundingBox = g.boundingBox
      own.boundingSphere = new Sphere(low.clone().add(high).multiplyScalar(0.5), low.distanceTo(high) / 2)
      own.userData.list = list
      return new Mesh(own, mesh.material)
    })
  }
  made.forEach((part) => mesh.add(dressed(part, mesh)))
  mesh.layers.mask = 0 // from now on it is drawn in pieces
  mesh.userData.bare = true
  return made
}

// Where all the copies of a thing are together.
function around(mesh) {
  const M = mesh.instanceMatrix.array, low = new Vector3(Infinity, Infinity, Infinity), high = low.clone().negate(), p = new Vector3(), s = mesh.geometry.boundingSphere
  let scale = 0
  for (let i = 0; i < mesh.count; i++) { m4.fromArray(M, i * 16); const k = m4.getMaxScaleOnAxis(); if (k < 1e-5) continue; scale = Math.max(scale, k); p.copy(s.center).applyMatrix4(m4); low.min(p); high.max(p) }
  if (!scale) return 0
  mesh.boundingSphere = new Sphere(low.clone().add(high).multiplyScalar(0.5), low.distanceTo(high) / 2 + s.radius * scale)
  return scale
}

export class Levels {
  constructor() { this.list = []; this.off = false; this.whole = false }

  // Has to happen before the page lets go of the shapes.
  take(object) {
    object.updateWorldMatrix(true, true)
    const found = []
    object.traverse((o) => { const p = o.geometry?.attributes.position; if (o.isMesh && p && !p.isInterleavedBufferAttribute && p.array.length && !Array.isArray(o.material) && !o.userData.taken && !o.userData.whole) found.push(o) })
    for (const o of found) {
      const g = o.geometry
      if (g.isInstancedBufferGeometry && !g.attributes.layer) continue // leaves and sparks: their shader puts them where they are
      if (!g.boundingBox) g.computeBoundingBox()
      if (!g.boundingSphere) g.computeBoundingSphere()
      if (!(g.boundingSphere.radius > 0)) continue
      if (o.isInstancedMesh) o.userData.scale = around(o)
      const heavy = (sizeOf(g) / 3) * (o.isInstancedMesh ? o.count : 1)
      for (const part of (heavy > 1500 && cut(o)) || [o]) { if (part.isInstancedMesh && part !== o) part.userData.scale = around(part); this.add(part) }
    }
  }

  add(mesh) {
    mesh.userData.taken = true
    const g = mesh.geometry, instanced = mesh.isInstancedMesh, scale = mesh.matrixWorld.getMaxScaleOnAxis() * (instanced ? mesh.userData.scale || 1 : 1), steps = [{ g, cell: 0 }]
    if (sizeOf(g) * (instanced ? mesh.count : 1) >= 240 * 3 && sizeOf(g) >= 36 * 3) {
      g.userData.steps ??= {}
      const key = scale.toFixed(2)
      if (!g.userData.steps[key]) {
        const made = []
        let index = g.userData.list ?? plain(g)
        for (const cell of CELLS) {
          const less = coarser(g, index, cell / scale)
          if (less.length > index.length * 0.8) continue
          made.push({ g: sharing(g, less), cell: cell / scale })
          index = less
          if (less.length < 60) break
        }
        g.userData.steps[key] = made
      }
      steps.push(...g.userData.steps[key])
    }
    delete g.userData.list
    this.list.push({ mesh, steps, at: 0, mask: mesh.layers.mask, gone: false, version: instanced ? mesh.instanceMatrix.version : 0, sphere: instanced ? mesh.boundingSphere : g.boundingSphere, one: instanced ? g.boundingSphere.radius * (mesh.userData.scale || 1) : g.boundingSphere.radius })
  }

  // Draws every version once, so that none has to be handed over during the journey. All of
  // it has to be there for that, also what is out of sight right now: what the graphics
  // card doesn't get here, it never gets (see shed).
  each(object, draw) {
    const own = new Set()
    object.traverse((o) => own.add(o))
    const mine = this.list.filter((r) => own.has(r.mesh))
    for (const r of mine) if (r.gone) { r.gone = false; r.mesh.layers.mask = r.mask }
    for (let k = 0; k <= CELLS.length; k++) {
      const now = mine.filter((r) => r.steps[k])
      if (!now.length && k) break
      now.forEach((r) => { r.mesh.geometry = r.steps[k].g })
      draw()
    }
    mine.forEach((r) => { r.mesh.geometry = r.steps[r.at].g })
  }

  // dots: how many dots one unit has at a distance of one. slack: how many dots a corner may be off.
  tick(camera, eye, dots, slack) {
    view.setFromProjectionMatrix(look.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    for (const r of this.list) {
      const { mesh, steps } = r, e = mesh.matrixWorld.elements, scale = Math.hypot(e[0], e[1], e[2])
      if (mesh.isInstancedMesh && mesh.instanceMatrix.version !== r.version) r.moves = true // its copies move about
      ball.center.copy(r.sphere.center).applyMatrix4(mesh.matrixWorld)
      ball.radius = r.sphere.radius * scale
      const d = Math.max(0.2, ball.center.distanceTo(eye) - ball.radius), k = (scale * dots) / d
      let at = 0
      while (!this.off && at + 1 < steps.length && steps[at + 1].cell * k < slack * (r.at > at ? 1.15 : 1)) at++
      if (at !== r.at) { r.at = at; mesh.geometry = steps[at].g }
      ball.radius += 1.5 + d * 0.06
      const gone = !this.off && !r.moves && (r.one * 2 * k < slack * 0.8 || (d > FAR && !view.intersectsSphere(ball)))
      if (gone !== r.gone) { r.gone = gone; if (gone) { r.mask = mesh.layers.mask; mesh.layers.mask = 0 } else mesh.layers.mask = r.mask }
    }
  }
}
