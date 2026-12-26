import { BufferAttribute, BufferGeometry, CatmullRomCurve3, DataTexture, RepeatWrapping, ShaderMaterial, SRGBColorSpace, Vector3 } from 'three'
import { light, noise } from './glsl'

/* Living wood: limbs that grow out of each other without a seam.

   A limb is a tube along a curve. Where it leaves another one, its foot gets wide and lies on
   the skin of the other, the way a branch has a collar: both are pushed out to one common
   surface that is rounded between them. Every corner there knows its place on both barks, so
   the one goes over into the other. The bark is a scan of a real tree (tools/nature/bark.cjs). */

const v = (x, y, z) => new Vector3(x, y, z)
const TAU = Math.PI * 2
const round = (x) => { x -= Math.floor(x / TAU + 0.5) * TAU; return x }

// How far the skin is from a circle: ribs along the limb, and burls. w: how far along it.
const shape = (L, w, a) => {
  const s = L.seed, twist = a * L.ribs + Math.sin(w * 0.10 + s) * 1.3 + s, burl = Math.max(0, Math.sin(w * 0.55 + s * 5) * Math.sin(a * 2 + s * 3 + w * 0.13)) ** 3
  return 1 + L.rough * (0.09 * Math.sin(twist) + 0.045 * Math.sin(twist * 1.7 + 2 + w * 0.6) + 0.055 * Math.sin(w * 0.35 + a + s * 3) + 0.17 * burl)
}

// The nearest point on the middle line of a limb, looked for between two of its rows.
const hit = { d: 0, i: 0, f: 0, a: 0, x: 0, y: 0, z: 0 }
function probe(L, x, y, z, from, to) {
  const { C, N, B, R, W } = L
  let best = Infinity, at = from, part = 0
  for (let i = from; i < to; i++) {
    const k = i * 3, dx = C[k + 3] - C[k], dy = C[k + 4] - C[k + 1], dz = C[k + 5] - C[k + 2], qx = x - C[k], qy = y - C[k + 1], qz = z - C[k + 2]
    let f = (qx * dx + qy * dy + qz * dz) / (dx * dx + dy * dy + dz * dz + 1e-12)
    f = f < 0 ? 0 : f > 1 ? 1 : f
    const ex = qx - dx * f, ey = qy - dy * f, ez = qz - dz * f, d = ex * ex + ey * ey + ez * ez
    if (d < best) { best = d; at = i; part = f }
  }
  const k = at * 3, g = 1 - part, ex = x - C[k] * g - C[k + 3] * part, ey = y - C[k + 1] * g - C[k + 4] * part, ez = z - C[k + 2] * g - C[k + 5] * part, long = Math.sqrt(best) || 1e-6
  hit.a = Math.atan2(ex * (B[k] * g + B[k + 3] * part) + ey * (B[k + 1] * g + B[k + 4] * part) + ez * (B[k + 2] * g + B[k + 5] * part), ex * (N[k] * g + N[k + 3] * part) + ey * (N[k + 1] * g + N[k + 4] * part) + ez * (N[k + 2] * g + N[k + 5] * part))
  hit.d = long - (R[at] * g + R[at + 1] * part) * shape(L, W[at] * g + W[at + 1] * part, hit.a)
  hit.i = at; hit.f = part
  hit.x = ex / long; hit.y = ey / long; hit.z = ez / long
  return hit
}
// Which rows of a limb lie within a reach of a point. Gives null when it is too far away.
function span(L, x, y, z, reach) {
  const { C, R, rows } = L
  let best = Infinity, at = 0
  for (let i = 0; i <= rows; i++) { const k = i * 3, d = (C[k] - x) ** 2 + (C[k + 1] - y) ** 2 + (C[k + 2] - z) ** 2; if (d < best) { best = d; at = i } }
  if (Math.sqrt(best) - R[at] * 1.4 - L.step > reach) return null
  const near = (reach + R[at] * 1.4 + L.step) ** 2
  let from = at, to = at
  const far = (i) => { const k = i * 3; return (C[k] - x) ** 2 + (C[k + 1] - y) ** 2 + (C[k + 2] - z) ** 2 > near }
  while (from > 0 && !far(from)) from--
  while (to < rows && !far(to)) to++
  return { L, from: Math.max(0, from - 1), to: Math.min(rows, to + 1), at }
}
// Two distances become one, rounded over k where they meet. mix_: how much the second one counts.
let mix_ = 0
const melt = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; mix_ = b < a ? 1 - h / 2 : h / 2; return Math.min(a, b) - h * h * k * 0.25 }

// How thick a limb is when each of its points has a size of its own.
export function sized(points, sizes) {
  const curve = new CatmullRomCurve3(points, false, 'catmullrom', 0.5), n = 24 * (points.length - 1), long = curve.getLengths(n), all = long[n]
  return (t) => {
    let a = 0, b = n
    const goal = t * all
    while (b - a > 1) { const m = (a + b) >> 1; if (long[m] < goal) a = m; else b = m }
    const u = Math.min(sizes.length - 1.0001, ((a + (goal - long[a]) / (long[b] - long[a] || 1)) / n) * (sizes.length - 1)), i = Math.floor(u), f = u - i
    return sizes[i] + (sizes[i + 1] - sizes[i]) * f * f * (3 - 2 * f)
  }
}

// thick: how thick it is, from 0 to 1 along its way. onto: the limbs it grows out of. tile: how
// wide one piece of the picture of the bark is on it. id: so that one branch can light up.
export function limb(points, r0, r1, { along = 60, around = 12, seed = 1, flare = 0, ribs = 5, id = 0, tuck = 0, size: thick = null, tile = 4.2, onto = null, blend = 1, rough = 1 } = {}) {
  const curve = new CatmullRomCurve3(points, false, 'catmullrom', 0.5), long = curve.getLength(), wide = Math.max(r0, r1)
  const r_ = (t) => (thick ? thick(t) : r0 + (r1 - r0) * t ** 0.8) * (1 + flare * Math.exp(-t * 14)) * (tuck ? 0.45 + 0.55 * Math.sqrt(Math.min(1, Math.min(t, 1 - t) / tuck)) : 1)
  // Where it comes out of the other one there are more rows, and none before that.
  const ts = [], p = v(0, 0, 0), d = v(0, 0, 0)
  let k = 0, list = null
  if (onto) {
    const deep = (t) => { curve.getPointAt(t, p); let m = Infinity; for (const L of onto) { const s = span(L, p.x, p.y, p.z, 1e6); m = Math.min(m, probe(L, p.x, p.y, p.z, s.from, s.to).d) } return m }
    let out = 0
    for (let i = 0; i <= 40; i++) if (deep(i / 60) < 0) out = i / 60; else if (out || i > 12) break
    const r = r_(out), before = onto[0].R[0] // the collar is never wider than what it sits on
    k = Math.min(r * 1.25, (onto[0].most ?? before) * 0.9) * blend
    const from = Math.min(0.8, Math.max(0, out - (k * 1.1 + r * 0.9) / long)), to = Math.max(from + 0.02, Math.min(0.9, out + (k * 1.2 + r * 1.2) / long)), n = Math.max(5, Math.min(18, Math.round(along * 0.16) + 4))
    for (let i = 0; i < n; i++) ts.push(from + ((to - from) * i) / n)
    const rest = Math.max(3, Math.round(along * (1 - to)))
    for (let i = 0; i <= rest; i++) ts.push(Math.min(1, to + ((1 - to) * i) / rest))
    list = onto
  } else for (let i = 0; i <= along; i++) ts.push(i / along)
  const rows = ts.length - 1, L = { seed, ribs, rough, rows, around, step: 0, most: 0, k, C: new Float32Array(rows * 3 + 3), N: new Float32Array(rows * 3 + 3), B: new Float32Array(rows * 3 + 3), R: new Float32Array(rows + 1), W: new Float32Array(rows + 1), V: new Float32Array(rows + 1), turns: 1 }
  for (let i = 0; i <= rows; i++) { L.R[i] = r_(ts[i]); L.most = Math.max(L.most, L.R[i]) }
  L.turns = Math.max(1, Math.round((TAU * L.most) / tile))
  if (L.turns >= 7) L.turns = 4 * Math.round(L.turns / 4)
  const big = L.turns >= 8 ? 1 : 0, side = v(0, 0, 0), up = v(0, 0, 0)
  for (let i = 0; i <= rows; i++) {
    curve.getPointAt(ts[i], p); curve.getTangentAt(ts[i], d)
    if (!i) { side.set(Math.abs(d.x) < 0.6 ? 1 : 0, 0, Math.abs(d.x) < 0.6 ? 0 : 1) }
    side.addScaledVector(d, -side.dot(d)).normalize()
    up.crossVectors(d, side)
    p.toArray(L.C, i * 3); side.toArray(L.N, i * 3); up.toArray(L.B, i * 3)
    L.W[i] = (ts[i] * long) / Math.max(0.05, wide)
    if (i) { const go = (ts[i] - ts[i - 1]) * long; L.step = Math.max(L.step, go); L.V[i] = L.V[i - 1] + (go * L.turns) / (TAU * Math.max(L.R[i], L.most * 0.3)) }
  }
  L.big = big
  const wideRow = around + 1, count = (rows + 1) * wideRow, pos = new Float32Array(count * 3), uv = new Float32Array(count * 2), girth = new Float32Array(count * 2), knit = new Float32Array(count * 4), idx = new (count < 65536 ? Uint16Array : Uint32Array)(rows * around * 6)
  for (let i = 0, q = 0; i <= rows; i++) for (let j = 0; j <= around; j++) {
    const a = (j / around) * TAU, r = L.R[i] * shape(L, L.W[i], a), c = Math.cos(a) * r, s = Math.sin(a) * r, m = i * wideRow + j, t = i * 3
    for (let e = 0; e < 3; e++) pos[m * 3 + e] = L.C[t + e] + L.N[t + e] * c + L.B[t + e] * s
    uv[m * 2] = (j / around) * L.turns; uv[m * 2 + 1] = L.V[i]
    girth[m * 2] = big; girth[m * 2 + 1] = id; knit[m * 4 + 3] = 1
    if (i < rows && j < around) { const o = m + wideRow; idx[q++] = m; idx[q++] = m + 1; idx[q++] = o; idx[q++] = o; idx[q++] = m + 1; idx[q++] = o + 1 }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3))
  g.setAttribute('uv', new BufferAttribute(uv, 2))
  g.setAttribute('girth', new BufferAttribute(girth, 2))
  g.setAttribute('knit', new BufferAttribute(knit, 4))
  g.setIndex(new BufferAttribute(idx, 1))
  g.userData.limb = L
  if (list) weld(g, list, k, true); else smooth(g)
  return g
}

// Even light over the whole tube, also where its two ends of the round meet.
function smooth(g) {
  g.computeVertexNormals()
  const L = g.userData.limb, nor = g.attributes.normal, n = v(0, 0, 0)
  for (let i = 0; i <= L.rows; i++) { const a = i * (L.around + 1), b = a + L.around; n.set(nor.getX(a) + nor.getX(b), nor.getY(a) + nor.getY(b), nor.getZ(a) + nor.getZ(b)).normalize(); nor.setXYZ(a, n.x, n.y, n.z); nor.setXYZ(b, n.x, n.y, n.z) }
}

// Pushes the skin of a limb out to the common surface it has with others, k wide. skirt: its
// foot lies down on them. The others are always taken in the same order, so that limbs that
// are welded to each other all find the same surface.
export function weld(g, others, k, skirt = false) {
  const L = g.userData.limb, { rows, around, C, R } = L, w_ = around + 1, pos = g.attributes.position.array, knit = g.attributes.knit.array, girth = g.attributes.girth.array
  const near = new Uint8Array((rows + 1) * w_), whose = new Int16Array((rows + 1) * w_).fill(-1), spots = [], P = [0, 0, 0], G = [0, 0, 0], T = [0, 0, 0]
  // The common surface: how far a point is from it, and which way is out. Also the nearest of the others.
  // The others may have grown together already, less widely than this one with them: what it
  // lies down on has to be exactly the skin that they have.
  let one = 0, two = 0, three = 0, who = 0, all = null
  const joint = others.includes(L) ? (L.joint = k) : (others[0].joint ?? k)
  const field = (x, y, z, way) => {
    let f = Infinity
    who = -1; two = three = Infinity
    for (const s of all) {
      const h = probe(s.L, x, y, z, s.from, s.to), hd = h.d
      if (s.L === L) one = hd; else if (hd < two) { three = two; two = hd; who = s.n } else if (hd < three) three = hd
      if (f === Infinity) { f = hd; if (way) { way[0] = h.x; way[1] = h.y; way[2] = h.z } } else {
        f = melt(f, hd, s.L === L ? k : joint)
        if (way) { way[0] += (h.x - way[0]) * mix_; way[1] += (h.y - way[1]) * mix_; way[2] += (h.z - way[2]) * mix_ }
      }
    }
    return f
  }
  const lists = []
  for (let i = 0; i <= rows; i++) {
    const c = i * 3, reach = R[i] * 1.5 + k * 1.3
    const wing = 2 + Math.ceil(k / Math.max(0.01, L.step)), self = { L, from: Math.max(0, i - wing), to: Math.min(rows, i + wing), n: -1 }, spans = []
    let has = false
    for (let n = 0; n < others.length; n++) {
      if (others[n] === L) { spans.push(self); continue }
      const s = span(others[n], C[c], C[c + 1], C[c + 2], reach)
      if (s) { s.n = n; spans.push(s); has = true }
    }
    if (!has) { lists.push(null); continue }
    if (!spans.includes(self)) spans.push(self)
    all = spans
    lists.push(spans)
    for (let j = 0; j <= around; j++) {
      const m = i * w_ + j, o = m * 3
      P[0] = pos[o]; P[1] = pos[o + 1]; P[2] = pos[o + 2]
      let f = field(P[0], P[1], P[2], G)
      if (two > k) continue // nothing near it
      near[m] = 1
      if (skirt && two < 0) { // its foot spreads out over the skin of the other
        const more = Math.min(k, -two) * 1.05, a = (j / around) * TAU, ca = Math.cos(a) * more, sa = Math.sin(a) * more
        for (let e = 0; e < 3; e++) P[e] += L.N[c + e] * ca + L.B[c + e] * sa
        f = field(P[0], P[1], P[2], G)
      }
      if (two < -k * (skirt ? 1.6 : 0.8)) { near[m] = 2; if (skirt) { pos[o] = P[0]; pos[o + 1] = P[1]; pos[o + 2] = P[2] } continue } // deep inside, never seen
      for (let e = 0; e < 3; e++) { const l = Math.hypot(G[0], G[1], G[2]) || 1; for (let q = 0; q < 3; q++) P[q] -= (G[q] / l) * f; if (Math.abs(f) < 0.004 * R[i]) break; f = field(P[0], P[1], P[2], G) }
      // Its rim goes under that skin
      const rim = skirt ? Math.min(1, Math.max(0, (one - two - k * 0.60) / (k * 0.30))) * 0.075 * k : 0, l = rim ? Math.hypot(G[0], G[1], G[2]) || 1 : 1
      for (let e = 0; e < 3; e++) pos[o + e] = P[e] - (G[e] / l) * rim
    }
  }
  smooth(g)
  // Which way the common surface looks, how much of the other bark is on it, and how little
  // light gets into the corners.
  const nor = g.attributes.normal.array, place = (i, j, n) => { // where a corner lies on the bark of another limb
    const m = i * w_ + j, o = m * 3, s = lists[i]?.find((q) => q.n === n)
    if (!s) return
    const M = others[n], h = probe(M, C[i * 3], C[i * 3 + 1], C[i * 3 + 2], s.from, s.to)
    if (spots[i * others.length + n] === undefined) { // it goes on from the row beside it, so that it never jumps by a whole turn
      let last = null
      for (let q = 1; q <= rows && last === null; q++) for (const y of [i - q, i + q]) { const known = y >= 0 && y <= rows ? spots[y * others.length + n] : undefined; if (known !== undefined) { last = known; break } }
      spots[i * others.length + n] = last === null ? h.a : last + round(h.a - last)
    }
    const about = spots[i * others.length + n], e = probe(M, pos[o], pos[o + 1], pos[o + 2], s.from, s.to)
    knit[m * 4] = ((about + round(e.a - about)) / TAU) * M.turns; knit[m * 4 + 1] = M.V[e.i] * (1 - e.f) + M.V[e.i + 1] * e.f
    girth[m * 2] = L.big + 2 * M.big
  }
  for (let i = 0; i <= rows; i++) {
    all = lists[i]
    if (!all) continue
    for (let j = 0; j <= around; j++) {
      const m = i * w_ + j, o = m * 3
      if (near[m] !== 1) continue
      const x = pos[o], y = pos[o + 1], z = pos[o + 2], e = 0.05 * R[i] + 0.004, f = field(x, y, z, null)
      const lone = skirt ? Math.min(1, Math.max(0, (three - two) / (k * 0.35))) : 1, w = Math.min(1, Math.max(0, 0.5 - (two - one) / (k * 1.7))) * lone, n = who // halfway between two others it keeps its own bark
      T[0] = field(x + e, y, z, null) - f; T[1] = field(x, y + e, z, null) - f; T[2] = field(x, y, z + e, null) - f
      const l = Math.hypot(T[0], T[1], T[2]) || 1
      for (let q = 0; q < 3; q++) nor[o + q] = T[q] / l
      const h = 0.55 * Math.min(k * 1.6, R[i] + k), a = field(x + nor[o] * h, y + nor[o + 1] * h, z + nor[o + 2] * h, null) / h
      knit[m * 4 + 2] = w * w * (3 - 2 * w); knit[m * 4 + 3] = Math.min(1, Math.max(0.12, a * 1.05))
      if (w > 0) { whose[m] = n; place(i, j, n) }
    }
  }
  // Corners next to those lie on the same other bark, or the picture would be torn between them.
  const laid = Int16Array.from(whose)
  for (let i = 0; i <= rows; i++) if (lists[i]) for (let j = 0; j <= around; j++) {
    const m = i * w_ + j
    if (whose[m] >= 0) continue
    let n = -1
    for (const [a, b] of [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, 1], [-1, 1], [1, -1]]) { const y = i + a, x = j + b; if (y < 0 || y > rows || x < 0 || x > around) continue; const q = whose[y * w_ + x]; if (q >= 0) { n = q; break } }
    if (n >= 0) { place(i, j, n); laid[m] = n; if (near[m] === 2) knit[m * 4 + 2] = 1 }
  }
  // Where two of the others meet, the limb keeps its own bark: no triangle lies between two of them.
  const none = new Uint8Array(laid.length)
  for (let i = 0; i <= rows; i++) if (lists[i]) for (let j = 0; j <= around; j++) {
    const m = i * w_ + j
    for (const o of [j < around ? m + 1 : -1, i < rows ? m + w_ : -1, i < rows && j > 0 ? m + w_ - 1 : -1]) if (o >= 0 && laid[m] >= 0 && laid[o] >= 0 && laid[m] !== laid[o]) none[m] = none[o] = 1
  }
  for (let i = 0; i <= rows; i++) { const a = i * w_; if (none[a] || none[a + around]) none[a] = none[a + around] = 1 }
  for (let m = 0; m < none.length; m++) if (none[m]) knit[m * 4 + 2] = 0
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= around; j++) { // and it fades there, over the next corners
    const m = i * w_ + j
    if (none[m] || !lists[i]) continue
    let by = false
    for (const [a, b] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { const y = i + a, x = (j + b + w_) % w_; if (y >= 0 && y <= rows && none[y * w_ + x]) by = true }
    if (by) knit[m * 4 + 2] *= 0.55
  }
  return g
}

/* The bark */
const blank = (r, g, b, colour) => { const t = new DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); if (colour) t.colorSpace = SRGBColorSpace; t.needsUpdate = true; return t }
// One set of pictures for all the wood there is. Plain colours stand in until they are here.
const skin = { tBarkC: { value: blank(72, 65, 48, true) }, tBarkN: { value: blank(128, 128, 150) }, tFineC: { value: blank(104, 93, 82, true) }, tFineN: { value: blank(128, 128, 128) }, tMossC: { value: blank(40, 61, 18, true) }, tMossN: { value: blank(128, 128, 160) } }
export const barks = [['/bark-c.webp', 'tBarkC', true], ['/bark-n.webp', 'tBarkN'], ['/plate-c.webp', 'tFineC', true], ['/plate-n.webp', 'tFineN'], ['/moss-c.webp', 'tMossC', true], ['/moss-n.webp', 'tMossN']]
export function dress(name, map, colour) {
  map.wrapS = map.wrapT = RepeatWrapping
  map.colorSpace = colour ? SRGBColorSpace : ''
  map.needsUpdate = true
  skin[name].value = map
}

// moss: how much of it, frost: how much snow, relief: how deep the furrows look. fine: how much
// smaller than the great tree it is built.
export function barkMaterial(shared, low, sap, { moss = 0.75, frost = 0.45, relief = 1, tone = 1, fine = 1 } = {}) {
  return new ShaderMaterial({
    defines: low ? { LIGHT: 1 } : {},
    uniforms: { ...shared, ...skin, uSap: { value: sap }, uFlow: { value: 0 }, uMoss: { value: moss }, uFrost: { value: frost }, uRelief: { value: relief }, uTone: { value: tone }, uFine: { value: fine }, uLit: { value: -1 }, uLitK: { value: 0 }, uLitCol: { value: v(1, 1, 1) } },
    vertexShader: 'attribute vec2 girth; attribute vec4 knit; varying vec3 vP, vN; varying vec2 vUv, vG; varying vec4 vK; void main() { vUv = uv; vG = girth; vK = knit; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vP, vN; varying vec2 vUv, vG; varying vec4 vK; uniform sampler2D tBarkC, tBarkN, tFineC, tFineN, tMossC, tMossN; uniform float uTime, uFlow, uMoss, uFrost, uLit, uLitK, uRelief, uTone, uFine; uniform vec3 uSap, uLitCol; ${noise} ${light}
      vec3 dpx, dpy;
      // The bark at one place of a limb: its colour, how high it is, and which way it leans
      struct Skin { vec3 c; float h; vec3 n; };
      Skin bark(vec2 q, vec2 qx, vec2 qy, float big, float old, float close, vec3 G) {
        Skin s; vec3 a = textureGrad(tBarkN, q, qx, qy).xyz; s.c = textureGrad(tBarkC, q, qx, qy).rgb; vec2 t = a.xy * 2. - 1.; s.h = a.z;
        #ifdef LIGHT
          // One look at a larger piece of the same bark is enough to hide where it repeats
          if (big > .5) { vec3 b = textureGrad(tBarkN, q * vec2(.23, .19) + .37, qx * vec2(.23, .19), qy * vec2(.23, .19)).xyz; t = t * .7 + (b.xy * 2. - 1.); s.h = clamp(s.h * .5 + b.z * .8 - .12, 0., 1.); s.c = mix(s.c, vec3(dot(s.c, vec3(.33))) * vec3(1.15, 1., .84), .4) * (.45 + 1.05 * b.z); }
        #else
          // Large limbs have large furrows as well, and older plates in some places
          if (big > .5) { vec3 b = textureGrad(tBarkN, q * .25 + .37, qx * .25, qy * .25).xyz; vec3 bc = textureGrad(tBarkC, q * .25 + .37, qx * .25, qy * .25).rgb; t = t * .75 + (b.xy * 2. - 1.) * .95; s.h = clamp(s.h * .55 + b.z * .75 - .12, 0., 1.); s.c = mix(s.c, bc, .5) * (.62 + .7 * b.z); }
          if (old > .01) { vec3 b = textureGrad(tFineN, q * 2., qx * 2., qy * 2.).xyz; s.c = mix(s.c, textureGrad(tFineC, q * 2., qx * 2., qy * 2.).rgb * .72, old * .8); t = mix(t, t * .4 + (b.xy * 2. - 1.) * .9, old); s.h = mix(s.h, s.h * .4 + b.z * .6, old); }
          // Close by, every ridge has a grain of its own
          if (close > .01) { vec3 b = textureGrad(tFineN, q * 5. + .21, qx * 5., qy * 5.).xyz; t += (b.xy * 2. - 1.) * .75 * close; s.c *= mix(1., .55 + .9 * b.z, close); }
        #endif
        vec3 T = dpy * qx.x + dpx * qy.x, B = dpy * qx.y + dpx * qy.y; float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); s.n = (T * t.x + B * t.y) * k * uRelief; return s;
      }
      // Moss, laid on from the two sides that see most of the place. Two sizes of it, so that it never shows a pattern.
      vec3 cushion(vec3 p, vec3 px, vec3 py, vec3 G, out vec3 lean, out float high) {
        vec3 a = abs(G); vec2 q, qx, qy, r, rx, ry; vec3 t, b, t2, b2; float k;
        if (a.y >= max(a.x, a.z)) { q = p.xz; qx = px.xz; qy = py.xz; t = vec3(1., 0., 0.); b = vec3(0., 0., 1.); if (a.x > a.z) { r = p.zy; rx = px.zy; ry = py.zy; t2 = vec3(0., 0., 1.); b2 = vec3(0., 1., 0.); k = a.x; } else { r = p.xy; rx = px.xy; ry = py.xy; t2 = vec3(1., 0., 0.); b2 = vec3(0., 1., 0.); k = a.z; } k = smoothstep(.62, 1.6, k / a.y); }
        else { if (a.x > a.z) { q = p.zy; qx = px.zy; qy = py.zy; t = vec3(0., 0., 1.); } else { q = p.xy; qx = px.xy; qy = py.xy; t = vec3(1., 0., 0.); } b = vec3(0., 1., 0.); r = p.xz; rx = px.xz; ry = py.xz; t2 = vec3(1., 0., 0.); b2 = vec3(0., 0., 1.); k = smoothstep(.62, 1.6, a.y / max(a.x, a.z)); }
        #ifdef LIGHT
          const float S = .21;
        #else
          const float S = .46;
        #endif
        const mat2 R = mat2(.29, .13, -.13, .29);
        vec3 n = textureGrad(tMossN, q * S, qx * S, qy * S).xyz, c = textureGrad(tMossC, q * S, qx * S, qy * S).rgb; n.xy = n.xy * 2. - 1.; lean = t * n.x + b * n.y; high = n.z;
        #ifndef LIGHT
          vec3 n2 = textureGrad(tMossN, r * S, rx * S, ry * S).xyz, c2 = textureGrad(tMossC, r * S, rx * S, ry * S).rgb; n2.xy = n2.xy * 2. - 1.; lean = mix(lean, t2 * n2.x + b2 * n2.y, k); high = mix(high, n2.z, k); c = mix(c, c2, k);
          vec3 w = textureGrad(tMossN, R * q * S, R * qx * S, R * qy * S).xyz; c *= .55 + .85 * w.z; lean += (t * (w.x * 2. - 1.) + b * (w.y * 2. - 1.)) * .8; high = high * .6 + w.z * .4;
        #endif
        return c;
      }
      void main() {
        vec3 G = normalize(vN), V = cameraPosition - vP; float dist = length(V); V /= dist;
        vec3 P_ = vP * uFine; vec3 px_ = dFdx(P_), py_ = dFdy(P_); dpy = cross(py_, G); dpx = cross(G, px_);
        vec2 ux = dFdx(vUv), uy = dFdy(vUv); float w = vK.z, px = length(vec2(length(px_), length(py_)));
        float broad = vnoise(P_ * .16 + 4.), patch_ = vnoise(P_ * .52 + 9.), old = smoothstep(.46, .66, broad + .22 * (patch_ - .5)), close = 1. - smoothstep(.006, .030, max(length(ux), length(uy)) * 1.6);
        Skin s = bark(vUv, ux, uy, mod(vG.x, 2.), old, close, G);
        if (w > .004) {
          vec2 vx = dFdx(vK.xy), vy = dFdy(vK.xy); float torn = step(.9, max(length(vx), length(vy)));
          Skin o = bark(vK.xy, vx * (1. - torn), vy * (1. - torn), step(1.5, vG.x), old, close, G);
          float a = 1. - w + s.h * .7, b = w + o.h * .7, m = max(a, b) - .28; a = max(a - m, 0.); b = max(b - m, 0.) * (1. - torn); float k = b / (a + b + 1e-4);
          s.c = mix(s.c, o.c, k); s.h = mix(s.h, o.h, k); s.n = mix(s.n, o.n, k);
        }
        vec3 N = normalize(G + s.n), base = s.c * mix(.55, 1.25, s.h) * uTone * (.80 + .45 * broad); base = mix(base, base.ggg * vec3(1.02, 1., .97), .25 + .3 * patch_); float rough = .90, ao = vK.w * mix(.34, 1., smoothstep(.05, .62, s.h));
        // Lichen on the ridges, moss where the rain stays: first in the furrows, then over all of it
        float lichen = smoothstep(.60, .72, vnoise(P_ * 1.7 + 31.) + .16 * (s.h - .5)) * smoothstep(.40, .80, s.h); base = mix(base, vec3(.170, .190, .145) * (.55 + .8 * s.h), lichen * .38);
        float up = G.y + (vnoise(P_ * .42 + 9.) - .5) * 1.10 + (patch_ - .5) * .5, soft = smoothstep(.30, .62, up * .85 + (.5 - s.h) * .75 + (uMoss - .75) * .9) * step(.001, uMoss);
        if (soft > .01) {
          vec3 mn; float mh; vec3 mc = cushion(P_, px_, py_, G, mn, mh); soft *= smoothstep(-.05, .25, soft * 1.25 - .35 + .30 * mh); base = mix(base, mix(mc * vec3(1.15, 1.05, .9), vec3(dot(mc, vec3(.4))) * vec3(1.3, 1.12, .55), .35 * patch_) * (.55 + .8 * mh), soft); N = normalize(mix(N, normalize(G + mn * .9 + s.n * .35), soft)); rough = mix(rough, .97, soft); ao = mix(ao, vK.w * (.45 + .55 * mh), soft);
        }
        float flake = vnoise(P_ * 3.1) * .6 + vnoise(P_ * 11.) * .4 - .5, snow = smoothstep(.98, 1.10, G.y + .16 * (patch_ - .5) + .20 * (s.h - .5) + .42 * flake + .55 * (uFrost - .45) + .80 * (broad - .62)) * step(.02, uFrost); base = mix(base, vec3(.27, .31, .36) * (.85 + .5 * flake), snow); N = normalize(mix(N, G + s.n * .3, snow * .7)); ao = mix(ao, vK.w, snow);
        // Light that runs through the furrows, towards the crown of the tree.
        float deep = pow(1. - s.h, 6.) * (1. - soft * .8), run = pow(.5 + .5 * sin(vUv.y * 5. - uTime * 1.4 + broad * 9.), 5.);
        vec3 glow = uSap * deep * smoothstep(.56, .70, vnoise(P_ * .21 + 7.)) * (.05 + .85 * run) * uFlow;
        float mine = step(abs(vG.y - uLit), .5) * uLitK; glow += uLitCol * mine * (pow(1. - s.h, 4.) * (.35 + 1.5 * pow(.5 + .5 * sin(vUv.y * 9. - uTime * 6.), 3.)) * (1. - soft * .6) + .008);
        vec3 c = shade(N, V, base, rough, 0., ao);
        gl_FragColor = vec4(haze(c + glow, dist, -V), 1.);
      }`,
  })
}
