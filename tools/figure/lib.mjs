import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer'
export const ready = () => Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready])
export const { min, max, abs, sin, cos, sqrt, hypot, floor, PI, atan2, exp } = Math
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x)
export const mix = (a, b, t) => a + (b - a) * t
export const step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25 }
export const smax = (a, b, k) => -smin(-a, -b, k)
export const ell = (x, y, z, a, b, c) => { const k0 = hypot(x / a, y / b, z / c), k1 = hypot(x / a / a, y / b / b, z / c / c); return k1 < 1e-9 ? -min(a, b, c) : (k0 * (k0 - 1)) / k1 }
export const cap = (x, y, z, ax, ay, az, bx, by, bz, r1, r2 = r1) => { const dx = bx - ax, dy = by - ay, dz = bz - az, px = x - ax, py = y - ay, pz = z - az; const t = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)); return hypot(px - dx * t, py - dy * t, pz - dz * t) - mix(r1, r2, t) }
export const box = (x, y, z, a, b, c, r = 0) => { const qx = abs(x) - a + r, qy = abs(y) - b + r, qz = abs(z) - c + r; return hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r }
const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 & 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295 }
export const noise = (x, y, z) => { const X = floor(x), Y = floor(y), Z = floor(z); let u = x - X, v = y - Y, w = z - Z; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w); const L = (a, b, t) => a + (b - a) * t; return L(L(L(h3(X, Y, Z), h3(X + 1, Y, Z), u), L(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), u), v), L(L(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), u), L(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), u), v), w) }
export const fbm = (x, y, z, o = 4) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 1.9; a *= 0.5 } return s }
export const ridge = (x, y, z, o = 4) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * (1 - abs(noise(x, y, z) * 2 - 1)); x = x * 2.07 + 4.3; y = y * 2.07 + 9.1; z = z * 2.07 + 2.3; a *= 0.5 } return s }

// map(x,y,z) -> distance; paint(x,y,z) -> material number
// edges: colours keep their outlines when the shape is simplified
export async function mesh({ map, paint, more = null, edges = false, lo, hi, cell, target, error = 0.01, reach = 0.35, lip = 1.6 }) {
  const t0 = Date.now()
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1), [nx, ny, nz] = n
  const v = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k)
  const B = 8, far = B * 0.5 * cell * sqrt(3) * lip
  for (let K = 0; K < nz; K += B) for (let J = 0; J < ny; J += B) for (let I = 0; I < nx; I += B) {
    const c = map(lo[0] + (I + B / 2) * cell, lo[1] + (J + B / 2) * cell, lo[2] + (K + B / 2) * cell)
    const skip = abs(c) > far + cell
    for (let k = K; k < min(K + B, nz); k++) for (let j = J; j < min(J + B, ny); j++) for (let i = I; i < min(I + B, nx); i++) v[id(i, j, k)] = skip ? c : map(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell)
  }
  const at = new Int32Array(v.length).fill(-1), P = [], idx = []
  const E = []; for (let a = 0; a < 8; a++) for (const s of [1, 2, 4]) if (!(a & s)) E.push([a, a | s])
  const g = new Float32Array(8)
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0
    for (let c = 0; c < 8; c++) { g[c] = v[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (g[c] < 0) m |= 1 << c }
    if (m === 0 || m === 255) continue
    let x = 0, y = 0, z = 0, e = 0
    for (const [a, b] of E) { if (((m >> a) & 1) === ((m >> b) & 1)) continue; const t = g[a] / (g[a] - g[b]); x += (a & 1) + t * ((b & 1) - (a & 1)); y += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1)); z += (a >> 2) + t * ((b >> 2) - (a >> 2)); e++ }
    at[id(i, j, k)] = P.length / 3
    P.push(lo[0] + (i + x / e) * cell, lo[1] + (j + y / e) * cell, lo[2] + (k + z / e) * cell)
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d) }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = v[id(i, j, k)] < 0
    if (s !== v[id(i + 1, j, k)] < 0) quad(at[id(i, j - 1, k - 1)], at[id(i, j, k - 1)], at[id(i, j, k)], at[id(i, j - 1, k)], !s)
    if (s !== v[id(i, j + 1, k)] < 0) quad(at[id(i - 1, j, k - 1)], at[id(i - 1, j, k)], at[id(i, j, k)], at[id(i, j, k - 1)], !s)
    if (s !== v[id(i, j, k + 1)] < 0) quad(at[id(i - 1, j - 1, k)], at[id(i, j - 1, k)], at[id(i, j, k)], at[id(i - 1, j, k)], !s)
  }
  const h = cell * 0.6
  const grad = (x, y, z) => { const a = map(x + h, y, z) - map(x - h, y, z), b = map(x, y + h, z) - map(x, y - h, z), c = map(x, y, z + h) - map(x, y, z - h), l = hypot(a, b, c) || 1; return [a / l, b / l, c / l] }
  let pos = new Float32Array(P), nor = new Float32Array(pos.length)
  // Pull vertices onto the surface, then take exact normals.
  for (let q = 0; q < pos.length; q += 3) { for (let r = 0; r < 2; r++) { const G = grad(pos[q], pos[q + 1], pos[q + 2]), d = clamp(map(pos[q], pos[q + 1], pos[q + 2]), -cell, cell) * 0.7; for (let c = 0; c < 3; c++) pos[q + c] -= G[c] * d } nor.set(grad(pos[q], pos[q + 1], pos[q + 2]), q) }
  await MeshoptSimplifier.ready; await MeshoptEncoder.ready
  const dyed = edges && Float32Array.from({ length: pos.length / 3 }, (_, i) => (paint(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]) * 0.618 % 1) * 3)
  const { cut, err, count, p2, n2, full } = reduce(new Uint32Array(idx), pos, nor, target, error, null, ['LockBorder'], dyed)
  // Shade from the shape itself: how open is the space around each point?
  const D = []; const N = 40; for (let i = 0; i < N; i++) { const y = 1 - (2 * i + 1) / N, r = sqrt(1 - y * y), a = i * 2.399963; D.push([cos(a) * r, y, sin(a) * r]) }
  const extra = new Uint8Array(count * 4)
  for (let i = 0; i < count; i++) {
    const [x, y, z] = p2.subarray(i * 3), [a, b, c] = n2.subarray(i * 3); let s = 0, w = 0
    for (const [dx, dy, dz] of D) { const f = dx * a + dy * b + dz * c; if (f < 0.05) continue; let open = 1; for (let t = cell * 2.5; t < reach; t *= 1.7) { const d = map(x + a * cell + dx * t, y + b * cell + dy * t, z + c * cell + dz * t); open = min(open, clamp((d / t) * 2.2)); if (open <= 0) break } s += open * f; w += f }
    extra[i * 4] = Math.round((s / w) * 255); extra[i * 4 + 1] = paint(x, y, z) * 16; if (more) extra.set(more(x, y, z).map((v) => clamp(v) * 255), i * 4 + 2)
  }
  return encode({ lo, hi, cut, p2, n2, extra, count, full, err, t0 })
}
// Fewer triangles where the surface is flat, in an order the graphics card likes.
export function reduce(idx, pos, nor, target, error, more = null, flags = ['LockBorder'], dyed = null) {
  const like = dyed ? Float32Array.from({ length: dyed.length * 4 }, (_, i) => (i % 4 < 3 ? nor[(i >> 2) * 3 + (i % 4)] : dyed[i >> 2])) : nor, n = dyed ? 4 : 3
  const [cut, err] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, like, n, dyed ? [0.35, 0.35, 0.35, 1.2] : [0.35, 0.35, 0.35], null, Math.min(idx.length, target * 3), error, more ? flags : [])
  const [remap, count] = MeshoptEncoder.reorderMesh(cut, true, true)
  const p2 = new Float32Array(count * 3), n2 = new Float32Array(count * 3), e2 = more && new Uint8Array(count * 4)
  for (let i = 0; i < remap.length; i++) if (remap[i] !== 0xffffffff) { p2.set(pos.subarray(i * 3, i * 3 + 3), remap[i] * 3); n2.set(nor.subarray(i * 3, i * 3 + 3), remap[i] * 3); if (more) e2.set(more.subarray(i * 4, i * 4 + 4), remap[i] * 4) }
  return { cut, err, count, p2, n2, e2, full: idx.length / 3 }
}
export function encode({ lo, hi, cut, p2, n2, extra, count, full, err, t0 }) {
  const size = hi.map((v, i) => v - lo[i]), qp = new Uint16Array(count * 4), qn = new Int8Array(count * 4)
  for (let i = 0; i < count; i++) for (let c = 0; c < 3; c++) { qp[i * 4 + c] = clamp((p2[i * 3 + c] - lo[c]) / size[c]) * 65535; qn[i * 4 + c] = Math.round(n2[i * 3 + c] * 127) }
  const u8 = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength)
  const parts = [MeshoptEncoder.encodeVertexBuffer(u8(qp), count, 8), MeshoptEncoder.encodeVertexBuffer(u8(qn), count, 4), MeshoptEncoder.encodeVertexBuffer(extra, count, 4), MeshoptEncoder.encodeIndexBuffer(u8(cut), cut.length, 4)]
  console.log(`tris ${full} -> ${cut.length / 3}, verts ${count}, err ${err.toFixed(4)}, ${(parts.reduce((s, p) => s + p.length, 0) / 1024).toFixed(0)} kB, ${((Date.now() - t0) / 1000).toFixed(1)}s`)
  return { lo, size, count, index: cut.length, parts }
}
import fs from 'fs'
export function pack(file, models) {
  const head = {}, blobs = []; let at = 0
  for (const [k, m] of Object.entries(models)) { head[k] = { lo: m.lo, size: m.size, count: m.count, index: m.index, at: m.parts.map((p) => { const r = [at, p.length]; at += p.length; blobs.push(p); return r }) } }
  const j = Buffer.from(JSON.stringify(head).padEnd(Math.ceil(JSON.stringify(head).length / 4) * 4)), l = Buffer.alloc(4); l.writeUInt32LE(j.length)
  fs.writeFileSync(file, Buffer.concat([l, j, ...blobs.map((b) => Buffer.from(b))])); console.log(file, (fs.statSync(file).size / 1024).toFixed(0), 'kB')
}
