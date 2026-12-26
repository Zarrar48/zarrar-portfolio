import { CatmullRomCurve3 } from 'three'
import { rnd, TAU, v } from './kit'
import { heart } from './tree'

// The stairs of the World Tree. They wind round the trunk from one great bough to the next,
// and to the houses that hang on it. Nobody has drawn them: the wood is measured first, all
// round and all the way up, and then each stair looks for its own way through what is free.
const COLS = 180, LOW = -62, FINE = 0.125, ROWS = 136, CELL = 1, TURN = TAU / COLS
const HIGH = LOW + ROWS * CELL
export const WIDE = 1.16 // how wide a stair is
const TALL = 1.75 // room for a head
const STEEP = 0.82
const wrap = (c) => ((c % COLS) + COLS) % COLS

// How far out the wood reaches, seen from the middle of the trunk, in each direction and at each height.
function survey(wood) {
  const far = new Float32Array(COLS * ROWS * 2), mid = Array.from({ length: ROWS * 2 + 1 }, (_, j) => heart(LOW + j * 0.5)), most = 31
  const mark = (x, y, z) => {
    const j = Math.floor((y - LOW) * 2)
    if (j < 0 || j >= ROWS * 2) return
    const c = mid[j], dx = x - c.x, dz = z - c.z, r2 = dx * dx + dz * dz
    if (r2 > most * most) return
    const k = wrap(Math.floor(Math.atan2(dx, dz) / TURN)) * ROWS * 2 + j, r = Math.sqrt(r2)
    if (r > far[k]) far[k] = r
  }
  for (const g of [...wood.strands.map((s) => s.made), ...wood.ways.map((s) => s.made), wood.core]) {
    const p = g.attributes.position.array, index = g.index.array
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3
      if (p[a + 1] < LOW - 3 || p[a + 1] > HIGH + 3 || Math.abs(p[a] + 14) > most + 5 || Math.abs(p[a + 2] - 122) > most + 5) continue
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], wx = p[c] - p[a], wy = p[c + 1] - p[a + 1], wz = p[c + 2] - p[a + 2]
      const n = Math.min(8, Math.ceil(Math.max(Math.abs(ux) + Math.abs(uz), Math.abs(uy), Math.abs(wx) + Math.abs(wz), Math.abs(wy)) / 0.6))
      for (let s = 0; s <= n; s++) for (let t = 0; t <= n - s; t++) mark(p[a] + (ux * s + wx * t) / n, p[a + 1] + (uy * s + wy * t) / n, p[a + 2] + (uz * s + wz * t) / n)
    }
  }
  // Boughs are cut off where the measuring ends, so what is inside them is filled in here.
  const p = v(0, 0, 0)
  for (const w of wood.ways) {
    const curve = new CatmullRomCurve3(w.pts, false, 'catmullrom', 0.5)
    for (let s = 0; s < 0.6; s += 0.004) {
      curve.getPointAt(s, p)
      const m = heart(p.y), d = Math.hypot(p.x - m.x, p.z - m.z), R = w.size(s) * 0.86
      if (d < 21) continue
      if (d > most) break
      const c = Math.atan2(p.x - m.x, p.z - m.z) / TURN, wide = R / d / TURN
      for (let q = Math.ceil(c - wide); q <= c + wide; q++) { const h = R * Math.sqrt(1 - ((q - c) / wide) ** 2); for (let j = Math.max(0, Math.ceil((p.y - h - LOW) * 2)); j <= (p.y + h - LOW) * 2 && j < ROWS * 2; j++) far[wrap(q) * ROWS * 2 + j] = most }
    }
  }
  return far
}

// Returns the stairs, from the lowest to the highest: { from, to, pts }. from and to: the number
// of a house, or a bough as -1, -2 … pts: [x, y, z, how far the wood below is from its middle].
// This takes a while, so it is worked out ahead of time: see tools/nature/stairs.mjs.
export function climbs(wood, homes) {
  const far = survey(wood), at = (c, j) => far[wrap(c) * ROWS * 2 + Math.min(ROWS * 2 - 1, Math.max(0, j))]
  // The trunk without its boughs, at each height
  const bare = Float32Array.from({ length: ROWS * 2 }, (_, j) => { const l = Array.from({ length: COLS }, (_, c) => at(c, j)).sort((a, b) => a - b); return l[COLS >> 1] })
  const known = new Map()
  // How far out a stair has to run here to have room, or 99 where it can't
  const need = (c, y) => {
    const i = Math.round((y - LOW) / FINE), key = wrap(c) * 4096 + i
    let r = known.get(key)
    if (r !== undefined) return r
    r = 0
    const from = Math.floor((y - 0.30 - LOW) * 2), to = Math.floor((y + TALL - LOW) * 2)
    for (let j = from; j <= to; j++) for (let k = -1; k <= 1; k++) r = Math.max(r, at(c + k, j))
    if (r > bare[Math.min(ROWS * 2 - 1, Math.max(0, from + 2))] + 3.6 || r < 4 || to >= ROWS * 2) r = 99
    else {
      const a = (wrap(c) + 0.5) * TURN, m = heart(y), x = m.x + Math.sin(a) * (r + 0.7), z = m.z + Math.cos(a) * (r + 0.7)
      if (homes.some((h) => y > h.at.y - 3.4 && y < h.at.y + 6.2 && Math.hypot(h.at.x - x, h.at.z - z) < h.r + 0.1)) r = 99
    }
    known.set(key, r)
    return r
  }
  const taken = new Map(), used = (c, y) => (taken.get(wrap(c)) ?? []).some((q) => Math.abs(q - y) < TALL + 0.45)

  /* Where stairs begin and end: on the back of each bough beside the trunk, and at both sides
     of a deck. gate: the column a stair arrives at or leaves from, by its direction. */
  const places = []
  for (const [i, w] of wood.ways.entries()) {
    const curve = new CatmullRomCurve3(w.pts, false, 'catmullrom', 0.5), p = v(0, 0, 0)
    let c = 0
    for (let s = 0; s < 0.6; s += 0.005) { curve.getPointAt(s, p); const m = heart(p.y), d = Math.hypot(p.x - m.x, p.z - m.z); c = Math.floor(Math.atan2(p.x - m.x, p.z - m.z) / TURN); if (d > bare[Math.min(ROWS * 2 - 1, Math.max(0, Math.round((p.y - LOW) * 2)))] + 1.5) break }
    let y = Math.round(p.y / FINE) * FINE
    const top = p.y + 16
    while (y < top && need(c, y) === 99) y += FINE
    if (y < top && y < p.y + w.R + 5) { places.push({ y: y + 0.05, gate: { 1: c, [-1]: c }, id: -1 - i }); continue }
    // Another bough lies close above it: the stairs come up to its sides
    y = Math.round((p.y + w.R * 0.35) / FINE) * FINE
    const gate = {}
    for (const way of [1, -1]) for (let k = 4; k < 26; k++) if (need(c + way * k, y) !== 99) { gate[way] = c + way * k; break }
    places.push({ y, gate, id: -1 - i })
  }
  for (const [i, h] of homes.entries()) {
    if (h.wall === undefined) continue
    const y = Math.round(h.at.y / FINE) * FINE, c = Math.floor(h.wall / TURN), gate = {}
    for (const way of [1, -1]) for (let k = 4; k < 24; k++) if (need(c + way * k, y) !== 99) { gate[way] = c + way * k; break }
    places.push({ y, gate, id: i })
  }
  places.sort((a, b) => a.y - b.y)

  // The cheapest ways up from one place, in one direction round the trunk, to all the others
  const MOST = 170, M = 300, RISES = [0, 1, 2, 3, 4]
  const search = (from, way) => {
    const first = from.gate[way], found = []
    if (first === undefined || need(first, from.y) === 99) return found
    let cost = new Float32Array(M).fill(1e9), next = new Float32Array(M)
    const came = new Int8Array(MOST * M).fill(-1)
    cost[0] = 0
    for (let k = 1; k < MOST; k++) {
      next.fill(1e9)
      let alive = false
      for (let i = 0; i < M; i++) {
        if (cost[i] >= 1e9) continue
        const y = from.y + i * FINE, r = need(first + way * (k - 1), y), arc = r * TURN
        for (const d of RISES) {
          if (i + d >= M) break
          const to = y + d * FINE, q = need(first + way * k, to), slope = (d * FINE) / arc
          if (q === 99 || slope > STEEP * 1.25 || Math.abs(q - r) > 1.5 || (k > 5 && used(first + way * k, to))) continue
          const c = cost[i] + arc * (1 + 6 * Math.max(0, slope - 0.62) ** 2 + 0.12 * Math.max(0, q - bare[Math.round((to - LOW) * 2)])) + Math.abs(q - r) * 1.2
          if (c < next[i + d]) { next[i + d] = c; came[k * M + i + d] = d; alive = true }
        }
      }
      if (!alive) break
      ;[cost, next] = [next, cost]
      for (const to of places) {
        if (to === from || to.y < from.y + 0.8 || to.gate[-way] === undefined || wrap(to.gate[-way] - first - way * k) !== 0) continue
        const i = Math.round((to.y - from.y) / FINE)
        if (i < M && cost[i] < 1e9 && !found.some((f) => f.to === to)) {
          const line = []
          for (let q = k, j = i; q >= 0; q--) { line.push({ c: first + way * q, y: from.y + j * FINE }); if (q) j -= came[q * M + j] }
          found.push({ from, to, way, cost: cost[i], line: line.reverse() })
        }
      }
    }
    return found
  }

  const out = [], worth = (s) => s.line.length * 0.6 < 27 + 3 * (s.to.y - s.from.y) // no long way round for a few steps
  for (const from of places) {
    const ways = [...search(from, 1), ...search(from, -1)].filter(worth).sort((a, b) => a.cost + (a.to.met ? 60 : 0) - b.cost - (b.to.met ? 60 : 0)), best = ways[0]
    if (!best) continue
    best.to.met = true
    for (const p of best.line) { const c = wrap(p.c); if (!taken.has(c)) taken.set(c, []); taken.get(c).push(p.y) }
    out.push(best)
  }
  return out.map((s) => {
    const made = laid(s, need, at), { pts } = made
    // Right up to the boards of a deck
    for (const [id, from, to, put] of [[made.from, 0, 2, 'unshift'], [made.to, -1, -3, 'push']]) {
      if (id < 0) continue
      const { at: m, r } = homes[id], q = pts.at(from), p = pts.at(to), l = Math.hypot(q[0] - p[0], q[2] - p[2]), x = (q[0] - p[0]) / l, z = (q[2] - p[2]) / l
      let on = 0
      while (on < 1.6 && Math.hypot(q[0] + x * on - m.x, q[2] + z * on - m.z) > r - 0.22) on += 0.1
      if (on && on < 1.6) pts[put]([q[0] + x * on, q[1], q[2] + z * on, q[3]])
    }
    return made
  })
}

// Pulls a stair straight where it can be, and gives it its places in the world.
function laid({ from, to, way, line }, need, at) {
  const y = line.map((p) => p.y), free = (a, b) => { for (let k = a; k <= b; k++) if (need(line[k].c, y[a] + ((y[b] - y[a]) * (k - a)) / (b - a)) === 99) return false; return true }
  y[0] = from.y; y[y.length - 1] = to.y
  const steep = (a, b) => { let s = 0; for (let k = a; k < b; k++) s += need(line[k].c, line[k].y) * TURN; return (y[b] - y[a]) / s }
  for (let a = 0; a < y.length - 1;) {
    let b = y.length - 1
    while (b > a + 1 && !(free(a, b) && steep(a, b) <= STEEP)) b--
    for (let k = a + 1; k < b; k++) y[k] = y[a] + ((y[b] - y[a]) * (k - a)) / (b - a)
    a = b
  }
  // Out as far as the wood asks for, but in a calm line
  const near = line.map((p, k) => { const r = need(p.c, y[k]); return r === 99 ? need(p.c, p.y) : r }), last = near.length - 1
  const wide = near.map((_, k) => Math.max(...near.slice(Math.max(0, k - 3), k + 4)))
  const pts = wide.map((_, k) => {
    let sum = 0
    for (let q = -3; q <= 3; q++) sum += wide[Math.min(last, Math.max(0, k + q))]
    const r = sum / 7 + 0.10 + WIDE / 2, a = (line[k].c + 0.5) * TURN, m = heart(y[k])
    return [m.x + Math.sin(a) * r, y[k], m.z + Math.cos(a) * r, Math.max(0, r - at(line[k].c, Math.floor((y[k] - 1.5 - LOW) * 2)))]
  })
  return { from: from.id, to: to.id, way, pts }
}

/* Builds one of them. K: metres in one unit. Each step is a board let into two long beams, which
   rest on arms from the trunk. A rail runs along the outside, with a lantern now and then. */
const GO = 0.40, HEAD = 1.02
export function stair(y, { way, pts }, K, seed) {
  // Places the same distance apart, seen from above
  const P = pts.map(([a, b, c, d]) => [a * K, b * K, c * K, d * K]), run = [0]
  for (let i = 1; i < P.length; i++) run.push(run[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]))
  const n = Math.max(4, Math.round(run.at(-1) / GO)), side = (WIDE * K) / 2
  let i = 0
  const spots = Array.from({ length: n + 1 }, (_, k) => {
    const s = (run.at(-1) * k) / n
    while (i < P.length - 2 && run[i + 1] < s) i++
    const f = Math.min(1, (s - run[i]) / (run[i + 1] - run[i] || 1))
    return P[i].map((q, j) => q + (P[i + 1][j] - q) * f)
  })
  const turns = spots.map((_, k) => { const a = spots[Math.max(0, k - 1)], b = spots[Math.min(n, k + 1)]; return Math.atan2(-(b[2] - a[2]) * way, (b[0] - a[0]) * way) })
  // A point beside step k: out from its middle, and up
  const by = (k, out, up) => { const p = spots[k], t = turns[k]; return [p[0] + Math.sin(t) * out, p[1] + up, p[2] + Math.cos(t) * out] }
  for (let k = 0; k <= n; k++) {
    const [a, b, c, far] = spots[k], lit = k % 26 === 13 || k === 0 || k === n
    y.at(a, b, c, turns[k], () => {
      y.beam(0, -0.04, (rnd(k, seed) - 0.5) * 0.10, GO + 0.09, 0.08, side * 2 + 0.10 * rnd(k, seed + 1), 2, 0, 0, (rnd(k, seed + 2) - 0.5) * 0.03, 0, (rnd(k, seed + 3) - 0.5) * 0.05)
      if (k % 6 === 3) { // an arm, and a strut under it
        y.from([0, -0.42, side + 0.06], [0, -0.50, -far - 0.5], 0.17, 0.20)
        if (far > 0.2) y.from([0, -0.50, side - 0.10], [0, -2.3, -far - 0.3], 0.14, 0.17)
      }
      if (lit) y.beam(0, 0.95, side + 0.03, 0.15, 2.5, 0.15, 1, 1, 1).beam(0, 2.08, side + 0.28, 0.09, 0.11, 0.66, 2).lamp(0, 1.30, side + 0.48)
      else if (k % 4 === 1) y.beam(0, 0.38, side + 0.03, 0.11, 1.42, 0.11, 1)
    })
  }
  for (let k = 0; k < n; k += 4) {
    const q = Math.min(n, k + 4)
    for (const e of [-1, 1]) y.from(by(k, e * (side - 0.14), -0.24), by(q, e * (side - 0.14), -0.24), 0.11, 0.30)
    y.from(by(k, side + 0.03, HEAD), by(q, side + 0.03, HEAD), 0.12, 0.08)
    y.rope([by(k, side + 0.03, 0.56), by(Math.min(n, k + 2), side + 0.03, 0.50), by(q, side + 0.03, 0.56)], 0.022, 4)
  }
}
