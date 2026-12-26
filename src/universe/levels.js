import { BufferAttribute, BufferGeometry, Frustum, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, Sphere, Vector3 } from 'three'
import { CELLS, simpler } from './coarser'
import { rest } from './pace'

// Everything heavy also exists in simpler versions. The further away a thing is, the
// simpler the version that is drawn: always one whose difference is smaller than about
// a dot on the screen. What is out of sight or too small to see is not drawn at all.
// The simpler versions share the corners of the original, and only have their own list
// of triangles, so they cost little memory.

const LONG = 30 // things longer than this are cut into pieces
const FAR = 34 // nearer than this, a thing out of sight can still throw a shadow

const m4 = new Matrix4(), look = new Matrix4(), view = new Frustum(), ball = new Sphere()
const sizeOf = (g) => (g.index ? g.index.count : g.attributes.position.count)
const plain = (g) => (g.index ? g.index.array : Uint32Array.from({ length: g.attributes.position.count }, (_, i) => i))

// The simpler versions are made in a thread of their own. Where there is none, here.
let thread, jobs = 0
const waiting = [], open_ = new Map(), sent = new Map() // what is asked for, and the corners the thread has: number
const alone = (e) => { e?.preventDefault?.(); thread?.terminate(); thread = null; sent.clear(); for (const { job, done } of open_.values()) done(simpler(job)); open_.clear(); waiting.splice(0).forEach((go) => go()) }
function ask(g, index, scale) {
  if (thread === undefined) {
    try {
      thread = new Worker(new URL('./coarser.js', import.meta.url), { type: 'module' })
      thread.onmessage = ({ data }) => { open_.get(data.id)?.done(data.made); open_.delete(data.id); if (open_.size < 12) waiting.splice(0).forEach((go) => go()) }
      thread.onerror = alone
    } catch { thread = null }
  }
  const at = g.attributes.position, { min, max } = g.boundingBox, job = { P: at.array, N: g.attributes.normal?.array, box: [min.x, min.y, min.z, max.x, max.y], index, scale }
  if (!thread) return rest().then(() => simpler(job))
  return new Promise((done) => {
    const id = jobs++, known = sent.has(at)
    if (!known) sent.set(at, id)
    open_.set(id, { job, done })
    try { thread.postMessage({ id, of: sent.get(at), box: job.box, index, scale, ...(known ? {} : { P: job.P, N: job.N }) }) } catch { alone() } // no memory left for a copy
  })
}
// Everything that is asked for lies in memory twice until it is done, so not too much of it at once.
const drained = () => (open_.size > 24 ? new Promise((go) => { waiting.push(go) }) : null)
const forget = (corners) => { const drop = [...corners].filter((at) => sent.has(at)).map((at) => sent.get(at)); if (thread && drop.length) thread.postMessage({ drop }); for (const at of corners) sent.delete(at) }

// The list of triangles goes to the graphics card and is let go here.
const listed = (index, count) => {
  const a = new BufferAttribute(count < 65536 ? (index instanceof Uint16Array ? index : new Uint16Array(index)) : index instanceof Uint32Array ? index : new Uint32Array(index), 1)
  a.onUpload(function () { this.array = new this.array.constructor(0) })
  return a
}
const lists = new WeakMap() // corners: the lists made for them
const sharing = (g, index) => {
  const c = g.isInstancedBufferGeometry ? new InstancedBufferGeometry() : new BufferGeometry()
  for (const k in g.attributes) c.setAttribute(k, g.attributes[k])
  if (g.isInstancedBufferGeometry) c.instanceCount = g.instanceCount
  c.boundingBox = g.boundingBox
  c.boundingSphere = g.boundingSphere
  c.setIndex(index.isBufferAttribute ? index : listed(index, g.attributes.position.count))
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
  const spot = (x, y, z) => { const X = e[0] * x + e[4] * y + e[8] * z + e[12], Z = e[2] * x + e[6] * y + e[10] * z + e[14]; return (Math.floor(X / step) + 512) * 1024 + Math.floor(Z / step) + 512 }
  // First what belongs where, then the lists, each as long as it has to be
  const sorted = (n, where, size) => {
    const own = new Uint32Array(n)
    for (let i = 0; i < n; i++) { const key = own[i] = where(i); parts.set(key, (parts.get(key) ?? 0) + 1) }
    if (parts.size < 2) return false
    for (const [key, many] of parts) parts.set(key, { ids: new Uint32Array(many * size), at: 0 })
    return own
  }
  let made
  if (mesh.isInstancedMesh) {
    const M = mesh.instanceMatrix.array
    const own_ = sorted(mesh.count, (i) => spot(M[i * 16 + 12], M[i * 16 + 13], M[i * 16 + 14]), 1)
    if (!own_) return null
    own_.forEach((key, i) => { const p = parts.get(key); p.ids[p.at++] = i })
    made = [...parts.values()].map(({ ids }) => {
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
    const where = (i) => { const a = index[i * 3] * 3, b = index[i * 3 + 1] * 3, c = index[i * 3 + 2] * 3; return spot((P[a] + P[b] + P[c]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3) }
    const own_ = sorted(index.length / 3, where, 3)
    if (!own_) return null
    own_.forEach((key, i) => { const p = parts.get(key); p.ids[p.at++] = index[i * 3]; p.ids[p.at++] = index[i * 3 + 1]; p.ids[p.at++] = index[i * 3 + 2] })
    made = [...parts.values()].map(({ ids: list }) => {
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
  constructor() { this.list = []; this.off = false; this.whole = false; this.open = new Map() }

  // Has to happen before the page lets go of the shapes: see ready.
  *take(object) {
    const open = { wait: [], corners: new Set() }
    this.open.set(object, open)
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
      for (const part of (heavy > 1500 && cut(o)) || [o]) { if (part.isInstancedMesh && part !== o) part.userData.scale = around(part); this.add(part, open) }
      yield drained()
    }
  }

  add(mesh, open) {
    mesh.userData.taken = true
    const g = mesh.geometry, instanced = mesh.isInstancedMesh, scale = mesh.matrixWorld.getMaxScaleOnAxis() * (instanced ? mesh.userData.scale || 1 : 1), steps = [{ g, cell: 0 }]
    if (sizeOf(g) * (instanced ? mesh.count : 1) >= 240 * 3 && sizeOf(g) >= 36 * 3) {
      g.userData.steps ??= {}
      const key = scale.toFixed(2)
      if (!g.userData.steps[key]) {
        // Pieces of one crowd have the same shape, so they share its lists too.
        const own = g.userData.list, all = own ? null : (lists.get(g.attributes.position) ?? lists.set(g.attributes.position, new Map()).get(g.attributes.position)), name = `${key} ${g.index?.id ?? ''}`
        let asked = all?.get(name)
        if (!asked) { asked = ask(g, own ? Uint32Array.from(own) : g.index?.array ?? null, scale).then((made) => made.map(({ list, cell }) => ({ list: listed(list, g.attributes.position.count), cell }))); all?.set(name, asked) }
        g.userData.steps[key] = asked.then((made) => made.map(({ list, cell }) => ({ g: sharing(g, list), cell })))
      }
      open.corners.add(g.attributes.position)
      open.wait.push(g.userData.steps[key].then((made) => steps.push(...made)))
    }
    delete g.userData.list
    this.list.push({ mesh, steps, at: 0, mask: mesh.layers.mask, gone: false, version: instanced ? mesh.instanceMatrix.version : 0, sphere: instanced ? mesh.boundingSphere : g.boundingSphere, one: instanced ? g.boundingSphere.radius * (mesh.userData.scale || 1) : g.boundingSphere.radius })
  }

  // The thread and everything it still holds are let go. If more is asked for, a new one starts.
  done() { if (!open_.size) { thread?.terminate(); thread = undefined; sent.clear() } }

  // Waits until all the simpler versions of something are there.
  async ready(object) {
    const { wait, corners } = this.open.get(object) ?? {}
    if (!wait) return
    await Promise.all(wait)
    this.open.delete(object)
    forget(corners)
  }

  // Draws every version once, so that none has to be handed over during the journey. All of
  // it has to be there for that, also what is out of sight right now: what the graphics
  // card doesn't get here, it never gets (see shed). A few things at a time, with a pause
  // after each handful. In the pause everything is as it was, and the picture on the screen
  // may hide what it likes: so for every handful all of it is made visible anew.
  async each(object, draw, pause) {
    const all = [], of = new Map(this.list.map((r) => [r.mesh, r])), seen = new Set()
    object.traverse((o) => { if (o.material) all.push(o) })
    for (let i = 0; i < all.length;) {
      const hidden = []
      object.traverse((o) => { hidden.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false })
      const masks = all.map((o) => o.layers.mask), some = []
      let much = 0, fresh = 0
      while (i < all.length && some.length < 12 && much < 60000 && fresh < 3) { const o = all[i++], r = of.get(o); some.push([o, r]); much += sizeOf(o.geometry) / 3; if (!seen.has(o.material)) { seen.add(o.material); fresh++ } }
      for (const o of all) o.layers.mask = 0
      for (const [o, r] of some) o.layers.mask = r?.gone ? r.mask : masks[all.indexOf(o)]
      for (let k = 0; k <= CELLS.length; k++) {
        const now = some.filter(([, r]) => (k ? r?.steps[k] : true))
        if (!now.length) break
        if (k) for (const [o, r] of some) if (!r?.steps[k]) o.layers.mask = 0
        for (const [o, r] of now) if (r) o.geometry = r.steps[k].g
        draw()
      }
      for (const [o, r] of some) if (r) o.geometry = r.steps[r.at].g
      all.forEach((o, n) => { o.layers.mask = masks[n] })
      for (const [o, visible, culled] of hidden) { o.visible = visible; o.frustumCulled = culled }
      await pause()
    }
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
