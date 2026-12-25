import { abs, atan2, cap, clamp, cos, encode, floor, hypot, max, min, mix, PI, ready, reduce, sin, sqrt } from './lib.mjs'
import { solid } from './body.mjs'
import { seated } from './seat.mjs'
import { ledge } from './rocks.mjs'
import { T } from './paints.mjs'

/* Cloth that really falls. A net of points under gravity and a little wind lies
   over the body, the ground and itself until it rests. Coarse first, then finer. */

// Everything the cloth can touch, sampled once on a grid.
const CELL = 0.02
let LO = [-1.5, -0.26, -1.9], N = [150, 95, 140]
export const ARMS = [[0.205, 1.370, -0.010, 0.365, 1.130, 0.010], [0.365, 1.130, 0.010, 0.470, 1.230, 0.215], [-0.205, 1.370, -0.010, -0.300, 1.098, -0.036], [-0.300, 1.098, -0.036, -0.330, 0.850, 0.030]]
const things = (x, y, z) => {
  let d = abs(x) < 0.7 && abs(z) < 0.7 ? solid(x, y, z) : 0.5
  for (const a of ARMS) d = min(d, cap(x, y, z, ...a, 0.074, 0.060))
  return min(d, cap(x, y, z, 0.47, 0, 0.225, 0.47, 2, 0.225, 0.022), y < 0.5 ? ledge(x, y, z) : 0.5)
}
let grid = null, touch = things
const stage = (what, lo, n) => { touch = what; LO = lo; N = n; grid = null }
const field = () => { if (grid) return grid; grid = new Float32Array(N[0] * N[1] * N[2]); for (let k = 0, q = 0; k < N[2]; k++) for (let j = 0; j < N[1]; j++) for (let i = 0; i < N[0]; i++) grid[q++] = touch(LO[0] + i * CELL, LO[1] + j * CELL, LO[2] + k * CELL); return grid }
const look = (g, x, y, z) => {
  const a = clamp((x - LO[0]) / CELL, 0, N[0] - 1.001), b = clamp((y - LO[1]) / CELL, 0, N[1] - 1.001), c = clamp((z - LO[2]) / CELL, 0, N[2] - 1.001), i = a | 0, j = b | 0, k = c | 0, u = a - i, v = b - j, w = c - k, q = i + N[0] * (j + N[1] * k), Y = N[0], Z = N[0] * N[1]
  return ((g[q] * (1 - u) + g[q + 1] * u) * (1 - v) + (g[q + Y] * (1 - u) + g[q + Y + 1] * u) * v) * (1 - w) + ((g[q + Z] * (1 - u) + g[q + Z + 1] * u) * (1 - v) + (g[q + Z + Y] * (1 - u) + g[q + Z + Y + 1] * u) * v) * w
}

// pin(u): where the top edge is held. fall(u, v): where it starts. wide(v), long(u): how it is cut.
export function drape({ name, cols, rows, wrap = false, pin, fall, wide, long, levels = 3, steps = [420, 260, 200], wind = [0, 0, 0], others = [], thick = 0.010, held = () => false }) {
  const g = field(), t0 = Date.now()
  let C = cols, R = rows, P = null
  for (let level = 0; level < levels; level++) {
    if (level) { // twice as fine
      const C2 = wrap ? C * 2 : C * 2 - 1, R2 = R * 2 - 1, Q = new Float32Array(C2 * R2 * 3)
      for (let j = 0; j < R2; j++) for (let i = 0; i < C2; i++) for (let c = 0; c < 3; c++) { const a = i >> 1, b = j >> 1, a2 = i & 1 ? (a + 1) % C : a, b2 = j & 1 ? b + 1 : b; Q[(j * C2 + i) * 3 + c] = (P[(b * C + a) * 3 + c] + P[(b * C + a2) * 3 + c] + P[(b2 * C + a) * 3 + c] + P[(b2 * C + a2) * 3 + c]) / 4 }
      C = C2; R = R2; P = Q
    } else { P = new Float32Array(C * R * 3); for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) P.set(fall(i / (wrap ? C : C - 1), j / (R - 1)), (j * C + i) * 3) }
    const n = C * R, U = (i) => i / (wrap ? C : C - 1), fixed = new Uint8Array(n), A = [], B = [], L = [], K = []
    for (let i = 0; i < C; i++) for (let j = 0; j < R; j++) if (j === 0 || held(U(i), j / (R - 1))) { fixed[j * C + i] = 1; if (j === 0) P.set(pin(U(i)), i * 3) }
    const add = (a, b, l, k) => { A.push(a); B.push(b); L.push(l); K.push(k) }, over = (i) => (wrap ? (i + C) % C : i)
    for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) {
      const v = j / (R - 1), W = wide(v) / (wrap ? C : C - 1), H = long(U(i)) / (R - 1), q = j * C + i
      if (wrap || i < C - 1) add(q, j * C + over(i + 1), W, 1)
      if (j < R - 1) add(q, q + C, H, 1)
      if (j < R - 1 && (wrap || i < C - 1)) { const d = hypot(W, H); add(q, (j + 1) * C + over(i + 1), d, 0.35); add(j * C + over(i + 1), q + C, d, 0.35) }
      if (wrap || i < C - 2) add(q, j * C + over(i + 2), W * 2, 0.10)
      if (j < R - 2) add(q, q + 2 * C, H * 2, 0.10)
    }
    // a random order keeps the net from leaning to one side
    const m = A.length, order = Uint32Array.from({ length: m }, (_, i) => i); let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = m - 1; i > 0; i--) { const k = floor(rand() * (i + 1)), t = order[i]; order[i] = order[k]; order[k] = t }
    const a_ = Uint32Array.from(order, (k) => A[k] * 3), b_ = Uint32Array.from(order, (k) => B[k] * 3), l_ = Float32Array.from(order, (k) => L[k]), k_ = Float32Array.from(order, (k) => K[k])
    const O = Float32Array.from(P), dt = 1 / 60, S = steps[level], self = level > 0, D = min(0.013, (long(0.5) / (R - 1)) * 0.95)
    const M = 65536, headOf = new Int32Array(M), next = new Int32Array(n + others.length / 3), key = (x, y, z) => ((Math.imul(floor(x / D), 73856093) ^ Math.imul(floor(y / D), 19349663) ^ Math.imul(floor(z / D), 83492791)) >>> 0) & (M - 1)
    for (let s = 0; s < S; s++) {
      const calm = s > S * 0.75 ? 0.90 : 0.985, gust = 1 + 0.5 * sin(s * 0.05)
      for (let q = 0; q < n; q++) { const e = q * 3; if (fixed[q]) { O[e] = P[e]; O[e + 1] = P[e + 1]; O[e + 2] = P[e + 2]; continue } const x = P[e], y = P[e + 1], z = P[e + 2], low = clamp(y * 2.5); P[e] += (x - O[e]) * calm + wind[0] * low * gust * dt * dt; P[e + 1] += (y - O[e + 1]) * calm - 9.8 * dt * dt; P[e + 2] += (z - O[e + 2]) * calm + wind[2] * low * gust * dt * dt; O[e] = x; O[e + 1] = y; O[e + 2] = z }
      for (let r = 0; r < 14; r++) {
        for (let c = 0; c < m; c++) {
          const a = a_[c], b = b_[c], dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], d = sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, fa = fixed[a / 3], fb = fixed[b / 3]; if (fa && fb) continue
          const f = ((d - l_[c]) / d) * k_[c] * (fa || fb ? 1 : 0.5)
          if (!fa) { P[a] += dx * f; P[a + 1] += dy * f; P[a + 2] += dz * f } if (!fb) { P[b] -= dx * f; P[b + 1] -= dy * f; P[b + 2] -= dz * f }
        }
        // Wool does not stretch: nothing is further from its hem than it was cut.
        if (r % 4 === 3) for (let i = 0; i < C; i++) { const t = i * 3, H = long(U(i)) / (R - 1); for (let j = 1; j < R; j++) { const e = (j * C + i) * 3, dx = P[e] - P[t], dy = P[e + 1] - P[t + 1], dz = P[e + 2] - P[t + 2], d = sqrt(dx * dx + dy * dy + dz * dz), far = H * j * 1.015; if (d > far) { const f = far / d; P[e] = P[t] + dx * f; P[e + 1] = P[t + 1] + dy * f; P[e + 2] = P[t + 2] + dz * f } } }
        if (r === 6 || r === 13) for (let q = C; q < n; q++) {
          const e = q * 3, x = P[e], y = P[e + 1], z = P[e + 2], d = look(g, x, y, z) - thick; if (d >= 0) continue
          const h = 0.012; let a = look(g, x + h, y, z) - look(g, x - h, y, z), b = look(g, x, y + h, z) - look(g, x, y - h, z), c = look(g, x, y, z + h) - look(g, x, y, z - h); const l = hypot(a, b, c) || 1; a /= l; b /= l; c /= l
          const f = min(-d, 0.03); P[e] += a * f; P[e + 1] += b * f; P[e + 2] += c * f
          // friction
          const vx = P[e] - O[e], vy = P[e + 1] - O[e + 1], vz = P[e + 2] - O[e + 2], vn = vx * a + vy * b + vz * c, F = 0.35; O[e] += (vx - vn * a) * F; O[e + 1] += (vy - vn * b) * F; O[e + 2] += (vz - vn * c) * F
        }
      }
      if (self && s % 2 === 0) { // folds lie on each other, not in each other
        headOf.fill(-1); const X = (q) => (q < n ? P : others), at = (q) => (q < n ? q : q - n) * 3
        for (let q = 0; q < n + others.length / 3; q++) { const p = X(q), e = at(q), h = key(p[e], p[e + 1], p[e + 2]); next[q] = headOf[h]; headOf[h] = q }
        for (let q = C; q < n; q++) { const e = q * 3, i = q % C, j = (q / C) | 0
          for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) for (let o = headOf[key(P[e] + a * D, P[e + 1] + b * D, P[e + 2] + c * D)]; o >= 0; o = next[o]) {
            if (o <= q) continue; if (o < n) { const di = abs((o % C) - i), dj = abs(((o / C) | 0) - j); if (min(di, wrap ? C - di : di) < 3 && dj < 3) continue }
            const p = X(o), f = at(o), dx = P[e] - p[f], dy = P[e + 1] - p[f + 1], dz = P[e + 2] - p[f + 2], d2 = dx * dx + dy * dy + dz * dz; if (d2 >= D * D || d2 < 1e-12) continue
            const d = sqrt(d2), own = o < n && !fixed[o], k = ((D - d) / d) * (own ? 0.5 : 1); if (!fixed[q]) { P[e] += dx * k; P[e + 1] += dy * k; P[e + 2] += dz * k } if (own) { p[f] -= dx * k; p[f + 1] -= dy * k; p[f + 2] -= dz * k }
          } }
      }
    }
  }
  const lowest = P.reduce((s, v, i) => (i % 3 === 1 ? min(s, v) : s), 9)
  console.log(`${name}: ${C} x ${R}, lowest ${lowest.toFixed(3)}, ${((Date.now() - t0) / 1000).toFixed(1)}s`)
  return { P, C, R, wrap, wide, long }
}

/* From a net to a mesh: normals, and how much light reaches each side. */
export function finish(net, all) {
  const { P, C, R, wrap } = net, n = C * R, nor = new Float32Array(n * 3), over = (i) => (wrap ? (i + C) % C : clamp(i, 0, C - 1)), row = (j) => clamp(j, 0, R - 1)
  for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const a = (j * C + over(i + 1)) * 3, b = (j * C + over(i - 1)) * 3, c = (row(j + 1) * C + i) * 3, d = (row(j - 1) * C + i) * 3, u = [0, 1, 2].map((k) => P[a + k] - P[b + k]), v = [0, 1, 2].map((k) => P[c + k] - P[d + k]); const q = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = hypot(...q) || 1; nor.set(q.map((x) => (x / l) * net.side), (j * C + i) * 3) }
  net.nor = nor
  // Rays through a grid in which the body and all cloth are marked.
  if (!all.full) { const g = Float32Array.from(field()); for (const { P: p } of all) for (let q = 0; q < p.length; q += 3) { const i = floor((p[q] - LO[0]) / CELL + 0.5), j = floor((p[q + 1] - LO[1]) / CELL + 0.5), k = floor((p[q + 2] - LO[2]) / CELL + 0.5); if (i > 0 && j > 0 && k > 0 && i < N[0] && j < N[1] && k < N[2]) g[i + N[0] * (j + N[1] * k)] = -0.012 } all.full = g }
  const D = Array.from({ length: 36 }, (_, i) => { const y = 1 - (2 * i + 1) / 36, r = sqrt(1 - y * y), a = i * 2.399963; return [cos(a) * r, y, sin(a) * r] })
  const open = [new Float32Array(n), new Float32Array(n)]
  for (let q = 0; q < n; q++) for (const s of [0, 1]) { const f = s ? -1 : 1, e = q * 3, N_ = [nor[e] * f, nor[e + 1] * f, nor[e + 2] * f]; let sum = 0, w = 0
    for (const d of D) { const c = d[0] * N_[0] + d[1] * N_[1] + d[2] * N_[2]; if (c < 0.08) continue; let o = 1; for (let t = 0.034; t < 0.42; t *= 1.45) { const v = look(all.full, P[e] + N_[0] * 0.012 + d[0] * t, P[e + 1] + N_[1] * 0.012 + d[1] * t, P[e + 2] + N_[2] * 0.012 + d[2] * t); o = min(o, clamp((v + 0.004) / (t * 0.30))); if (o <= 0) break } sum += o * c; w += c } open[s][q] = sum / w }
  net.open = open.map((o) => { let a = o; for (let r = 0; r < 3; r++) { const b = new Float32Array(n); for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) b[j * C + i] = (a[j * C + i] * 2 + a[j * C + over(i + 1)] + a[j * C + over(i - 1)] + a[row(j + 1) * C + i] + a[row(j - 1) * C + i]) / 6; a = b } return a })
  return net
}
const bounds = (list) => { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const p of list) for (let i = 0; i < p.length; i++) { lo[i % 3] = min(lo[i % 3], p[i]); hi[i % 3] = max(hi[i % 3], p[i]) } return { lo, hi: hi.map((v, i) => max(v, lo[i] + 0.001)) } }
const join = (list) => { const n = list.reduce((s, m) => s + m.pos.length / 3, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), more = new Uint8Array(n * 4), idx = []; let at = 0; for (const m of list) { pos.set(m.pos, at * 3); nor.set(m.nor, at * 3); more.set(m.more, at * 4); for (const i of m.idx) idx.push(i + at); at += m.pos.length / 3 } return { pos, nor, more, idx: new Uint32Array(idx) } }
const out = ({ pos, nor, more, idx }, target, error) => { const t0 = Date.now(), r = reduce(idx, pos, nor, target, error, more, []), { lo, hi } = bounds([pos]); return encode({ ...r, lo, hi, extra: r.e2, t0 }) }

export async function sheet(nets, target, error, paint = T.wool) {
  await ready()
  return out(join(nets.map(({ P, C, R, wrap, nor, open }) => { const more = new Uint8Array(C * R * 4), idx = []
    for (let q = 0; q < C * R; q++) more.set([open[0][q] * 255, paint * 16, 0, open[1][q] * 255], q * 4)
    for (let j = 0; j < R - 1; j++) for (let i = 0; i < (wrap ? C : C - 1); i++) { const a = j * C + i, b = j * C + ((i + 1) % C), c = a + C, d = b + C; nets.side < 0 ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d) }
    return { pos: P, nor, more, idx } })), target, error)
}

/* A woven band along an edge. It wraps round the edge, so it is there on both
   sides. extra.z runs along the braid, extra.w across it. */
const PERIOD = 0.062
export async function trim(list) {
  await ready()
  return out(join(list.map(({ net, path, band }) => {
    const { P, C, R, wrap, nor, open, wide, long } = net
    const read = (a, u, v, k = 3) => { const x = wrap ? (((u % 1) + 1) % 1) * C : clamp(u) * (C - 1), y = clamp(v) * (R - 1), i = min(floor(x), C - 1), j = min(floor(y), R - 2), i2 = wrap ? (i + 1) % C : min(i + 1, C - 1), s = x - i, t = y - j; return Array.from({ length: k }, (_, c) => mix(mix(a[(j * C + i) * k + c], a[(j * C + i2) * k + c], s), mix(a[((j + 1) * C + i) * k + c], a[((j + 1) * C + i2) * k + c], s), t)) }
    // walk along the edge in equal steps
    const pts = []; let far = 0, last = null; for (let i = 0; i <= 1600; i++) { const q = path(i / 1600), p = read(P, q.u, q.v); if (last) far += hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]); pts.push({ far, t: i / 1600 }); last = p }
    const turns = max(1, Math.round(far / PERIOD)), per = 6, pos = [], n_ = [], more = [], idx = [], at = (f) => { let a = 0, b = pts.length - 1; while (b - a > 1) { const m = (a + b) >> 1; pts[m].far < f ? (a = m) : (b = m) } return mix(pts[a].t, pts[b].t, (f - pts[a].far) / max(1e-6, pts[b].far - pts[a].far)) }
    const cross = [[-1, 0], [-0.5, 0], [0, 0], [0.5, 0], [1, 0], [1, 1], [0, 1], [-1, 1]]
    for (let r = 0; r < turns; r++) for (let k = 0; k <= per; k++) { const { u, v, du, dv } = path(at(((r + k / per) / turns) * far)), base = pos.length / 3
      cross.forEach(([a, back]) => { const inset = (band * (1 - a)) / 2, U = u + (du * inset) / wide(v), V = v + (dv * inset) / long(clamp(u)), p = read(P, U, V), N_ = read(nor, U, V), l = hypot(...N_) || 1, s = back ? -1 : 1, lift = 0.0030 + 0.0022 * (1 - a * a)
        N_.forEach((c, i) => { N_[i] = (c / l) * s }); const round = a === 1 ? 0.55 : 0; const e0 = read(P, u, v), e1 = read(P, u + (du * 0.02) / wide(v), v + (dv * 0.02) / long(clamp(u))), o = e0.map((c, i) => c - e1[i]), ol = hypot(...o) || 1, nn = N_.map((c, i) => c * (1 - round) + (o[i] / ol) * round), nl = hypot(...nn) || 1
        pos.push(...p.map((c, i) => c + N_[i] * lift + (a === 1 ? (o[i] / ol) * 0.0022 : 0))); n_.push(...nn.map((c) => c / nl)); more.push(read(open[back], U, V, 1)[0] * 255, T.trim * 16, (k / per) * 255, ((a + 1) / 2) * 255) })
      if (k) for (let c = 0; c < cross.length - 1; c++) { const a = base - cross.length + c, b = base + c; idx.push(a, b, a + 1, a + 1, b, b + 1) }
    }
    return { pos: Float32Array.from(pos), nor: Float32Array.from(n_), more: Uint8Array.from(more), idx }
  })), 1e6, 0)
}

/* The king's clothes. */
const TAU = PI * 2
export function clothes() {
  // A skirt under the belt, wide enough to walk in.
  const skirt = drape({ name: 'skirt', cols: 56, rows: 13, wrap: true, thick: 0.009,
    pin: (u) => { const a = u * TAU, r = 1 + 0.050 * cos(u * TAU * 15); return [sin(a) * 0.151 * r, 0.945, cos(a) * 0.115 * r - 0.004] },
    fall: (u, v) => { const a = u * TAU, r = (1 + 0.050 * cos(u * TAU * 15) * (1 + v)) * (1 + v * 1.15); return [sin(a) * 0.151 * r, 0.945 - v * 0.44, cos(a) * 0.115 * r - 0.004] },
    wide: (v) => mix(1.24, 1.86, v), long: () => 0.475, wind: [0.35, 0, -0.35] })
  skirt.side = 1
  // A panel down the front.
  const panel = drape({ name: 'panel', cols: 13, rows: 25, thick: 0.012, others: skirt.P,
    pin: (u) => { const x = (u - 0.5) * 0.170; return [x, 0.935, sqrt(max(0, 1 - (x / 0.170) ** 2)) * 0.126] },
    fall: (u, v) => { const x = (u - 0.5) * (0.176 + 0.05 * v); return [x, 0.935 - v * 0.62, 0.126 + 0.17 * v] },
    wide: (v) => mix(0.178, 0.236, v), long: () => 0.650, wind: [0.3, 0, 0.5] })
  panel.side = 1
  // The cape hangs from the back of the shoulders and lies on the rock behind him.
  // Folds are never even: some are deep, some hardly there.
  const arc = 1.42, at = (u) => PI + (0.5 - u) * 2 * arc, folds = (u) => cos(u * TAU * 8.2 + 1.7 * sin(u * 9.1 + 0.6)) * (0.75 + 0.45 * sin(u * 15.7 + 1.1)) + 0.35 * cos(u * TAU * 14.3 + 2)
  const cape = drape({ name: 'cape', cols: 45, rows: 31, thick: 0.013, others: Float32Array.from([...skirt.P]),
    pin: (u) => { const a = at(u), w = 0.0140 * folds(u); return [sin(a) * (0.262 + w), 1.432 - 0.035 * abs(sin(a)) ** 3, cos(a) * (0.172 + w) - 0.012] },
    fall: (u, v) => { const a = at(u), w = (0.0140 + 0.035 * v) * folds(u); return [sin(a) * (0.262 + w + 0.46 * v), max(0.05, 1.432 - 1.40 * v), cos(a) * (0.172 + w + 0.52 * v) - 0.012] },
    wide: (v) => mix(0.95, 3.10, v ** 1.05), long: (u) => 1.36 + 0.34 * sin(clamp(u) * PI) ** 1.5, steps: [520, 300, 220], wind: [1.0, 0, -1.25] })
  cape.side = 1
  const all = [skirt, panel, cape]
  for (const n of all) finish(n, all)
  return { skirt, panel, cape }
}
/* The same clothes on a man who sits: the skirt lies over his thighs, the cape comes
   down between his back and the oak and flows out over both arms of the throne. */
export function throned() {
  stage(seated, [-1.62, -0.10, -0.62], [162, 88, 88])
  const ahead = (c) => { const t = clamp((c + 0.35) / 0.95); return t * t * (3 - 2 * t) }
  const skirt = drape({ name: 'skirt, seated', cols: 56, rows: 13, wrap: true, thick: 0.010,
    pin: (u) => { const a = u * TAU, r = 1 + 0.050 * cos(u * TAU * 15); return [sin(a) * 0.151 * r, 0.948, cos(a) * 0.115 * r - 0.004] },
    fall: (u, v) => { const a = u * TAU, r = 1 + 0.050 * cos(u * TAU * 15) * (1 + v), f = ahead(cos(a)); return [sin(a) * (0.151 * r + v * mix(0.10, 0.17, f)), 0.948 + v * mix(-0.06, 0.055, f), cos(a) * (0.115 * r + v * mix(0.05, 0.40, f)) - 0.004] },
    wide: (v) => mix(1.24, 1.86, v), long: (u) => mix(0.34, 0.520, ahead(cos(u * TAU))), wind: [0, 0, 0] })
  skirt.side = 1
  const panel = drape({ name: 'panel, seated', cols: 13, rows: 27, thick: 0.014, others: skirt.P,
    pin: (u) => { const x = (u - 0.5) * 0.170; return [x, 0.940, sqrt(max(0, 1 - (x / 0.170) ** 2)) * 0.128] },
    fall: (u, v) => { const x = (u - 0.5) * (0.176 + 0.04 * v); return [x, 0.940 + 0.075 * sin(v * 3), 0.128 + 0.62 * v] },
    wide: (v) => mix(0.178, 0.232, v), long: () => 0.740, wind: [0, 0, 0] })
  panel.side = 1
  const arc = 1.42, at = (u) => PI + (0.5 - u) * 2 * arc, folds = (u) => cos(u * TAU * 8.2 + 1.7 * sin(u * 9.1 + 0.6)) * (0.75 + 0.45 * sin(u * 15.7 + 1.1)) + 0.35 * cos(u * TAU * 14.3 + 2)
  const far = (u) => { const t = clamp((abs(u - 0.5) - 0.10) / 0.27); return t * t * (3 - 2 * t) }
  const cape = drape({ name: 'cape, seated', cols: 49, rows: 29, thick: 0.013, others: Float32Array.from([...skirt.P]),
    pin: (u) => { const a = at(u), w = 0.0140 * folds(u); return [sin(a) * (0.262 + w), 1.432 - 0.035 * abs(sin(a)) ** 3, cos(a) * (0.172 + w) - 0.012] },
    fall: (u, v) => { const a = at(u), w = (0.0140 + 0.035 * v) * folds(u), s = far(u); return [sin(a) * (0.262 + w) + (u < 0.5 ? 1 : -1) * s * v * 1.16, 1.432 - v * mix(0.52, 0.10, s), max(-0.205, cos(a) * (0.172 + w * 0.3) - 0.012) + 0.05 * s * v] },
    wide: (v) => mix(0.95, 2.75, v ** 0.85), long: (u) => mix(0.62, 1.36, far(u)), steps: [520, 320, 240], wind: [0, 0, 0] })
  cape.side = 1
  const all = [skirt, panel, cape]
  for (const n of all) finish(n, all)
  return { skirt, panel, cape }
}
const hem = (t) => ({ u: t, v: 1, du: 0, dv: -1 }), left = (t) => ({ u: 0, v: t, du: 1, dv: 0 }), right = (t) => ({ u: 1, v: t, du: -1, dv: 0 })
const cape = ({ cape }) => sheet([cape], 15000, 0.0016), capeTrim = ({ cape: net }) => trim([hem, left, right].map((path) => ({ net, path, band: 0.052 })))
// The cloak alone, as it hangs from a man who stands: this is how it is shown among the armour.
export const hung = { cloak: cape, cloakTrim: capeTrim }
export const worn = {
  cape, capeTrim,
  skirt: ({ skirt, panel }) => sheet([skirt, panel], 8000, 0.0014),
  skirtTrim: ({ skirt, panel }) => trim([{ net: skirt, path: hem, band: 0.034 }, ...[hem, left, right].map((path) => ({ net: panel, path, band: 0.030 }))]),
}
