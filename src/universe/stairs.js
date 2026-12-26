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
const FLAT = 3 // so many columns are level at both ends of a stair, where it meets a deck or a landing
export const LAND = 1.2 // half as long as a landing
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
    if (w.mother !== null) continue // it forks off another one, far from the trunk
    const curve = new CatmullRomCurve3(w.pts, false, 'catmullrom', 0.5), p = v(0, 0, 0)
    let c = 0
    for (let s = 0; s < 0.6; s += 0.005) { curve.getPointAt(s, p); const m = heart(p.y), d = Math.hypot(p.x - m.x, p.z - m.z); c = Math.floor(Math.atan2(p.x - m.x, p.z - m.z) / TURN); if (d > bare[Math.min(ROWS * 2 - 1, Math.max(0, Math.round((p.y - LOW) * 2)))] + 1.5) break }
    let y = Math.round(p.y / FINE) * FINE
    const top = p.y + 16
    const room = () => { for (let q = -FLAT; q <= FLAT; q++) if (need(c + q, y) === 99) return false; return true }
    while (y < top && !room()) y += FINE
    if (y < top && y < p.y + w.R + 5) { places.push({ y, gate: { 1: c, [-1]: c }, id: -1 - i }); continue }
    // Another bough lies close above it: the stairs come up to its sides
    y = Math.round((p.y + w.R * 0.35) / FINE) * FINE
    const gate = {}
    for (const way of [1, -1]) for (let k = 4; k < 26; k++) if (need(c + way * k, y) !== 99) { gate[way] = c + way * k; break }
    places.push({ y, gate, id: -1 - i, beside: true })
  }
  for (const [i, h] of homes.entries()) {
    if (h.wall === undefined) continue
    const y = Math.round(h.at.y / FINE) * FINE, c = Math.floor(h.wall / TURN), gate = {}
    for (const way of [1, -1]) for (let k = 4; k < 24; k++) if (need(c + way * k, y) !== 99) { gate[way] = c + way * k; break }
    places.push({ y, gate, id: i })
  }
  places.sort((a, b) => a.y - b.y)
  // Each side of a place holds one stair, so that no two of them ever share a joint. busy: the sides
  // that are taken. out: how far from the trunk its stairs begin, so that they meet.
  for (const p of places) { p.busy = {}; p.out = {}; for (const way of [1, -1]) if (p.gate[way] !== undefined) { let r = 0; for (let q = -FLAT; q <= FLAT; q++) { const n = need(p.gate[way] + q, p.y); if (n < 99) r = Math.max(r, n) } p.out[way] = r } }

  // The cheapest ways up from one place, in one direction round the trunk, to all the others
  const MOST = 170, M = 300, RISES = [0, 1, 2, 3, 4]
  const search = (from, way) => {
    const first = from.gate[way], found = []
    if (from.busy[way] || first === undefined || need(first, from.y) === 99) return found
    let cost = new Float32Array(M).fill(1e9), next = new Float32Array(M)
    const came = new Int8Array(MOST * M).fill(-1)
    cost[0] = 0
    for (let k = 1; k < MOST; k++) {
      next.fill(1e9)
      let alive = false
      for (let i = 0; i < M; i++) {
        if (cost[i] >= 1e9) continue
        const y = from.y + i * FINE, r = need(first + way * (k - 1), y), arc = r * TURN
        for (const d of k <= FLAT ? [0] : RISES) {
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
        if (to === from || to.met || to.busy[-way] || to.y < from.y + 0.8 || to.gate[-way] === undefined || wrap(to.gate[-way] - way * FLAT - first - way * k) !== 0) continue
        const i = Math.round((to.y - from.y) / FINE)
        let level = true
        for (let q = 1; q <= FLAT; q++) if (need(first + way * (k + q), to.y) === 99) level = false
        if (level && i < M && cost[i] < 1e9 && !found.some((f) => f.to === to)) {
          const line = Array.from({ length: FLAT }, (_, q) => ({ c: first + way * (k + FLAT - q), y: to.y }))
          for (let q = k, j = i; q >= 0; q--) { line.push({ c: first + way * q, y: from.y + j * FINE }); if (q) j -= came[q * M + j] }
          found.push({ from, to, way, cost: cost[i], line: line.reverse() })
        }
      }
    }
    return found
  }

  const out = [], worth = (s) => s.line.length * 0.6 < 27 + 3 * (s.to.y - s.from.y) // no long way round for a few steps
  for (const from of places) {
    const ways = [...search(from, 1), ...search(from, -1)].filter(worth).sort((a, b) => a.cost - b.cost), best = ways[0]
    if (!best) continue
    best.to.met = best.to.busy[-best.way] = from.busy[best.way] = true
    for (const p of best.line) { const c = wrap(p.c); if (!taken.has(c)) taken.set(c, []); taken.get(c).push(p.y) }
    out.push(best)
  }
  return out.map((s) => {
    const made = laid(s, need, at), { pts } = made
    // The ends of a stair. A deck is met square to its rim, a landing at its edge.
    const end = (id, list) => (id >= 0 ? meet(list, homes[id]) : cut(list, LAND))
    made.pts = end(made.to, end(made.from, pts).reverse()).reverse()
    return made
  })
}
// The landings on the boughs: one for each place there that a stair begins or ends at.
// ends: at which of its ends a stair comes in. beside: at which end it runs into the bough.
export const landings = (list) => {
  const all = new Map()
  for (const s of list) for (const e of [s.first, s.last]) if (e) { const k = `${e.id} ${e.beside ?? 0}`; all.set(k, { ...e, ends: [...(all.get(k)?.ends ?? []), ...e.ends] }) }
  return [...all.values()]
}
// list: a stair from the deck outwards. Its last steps swing round until they lead to the middle.
function meet(list, { at, r }) {
  const q = list[FLAT], n = list[FLAT - 1], l = Math.hypot(n[0] - q[0], n[2] - q[2]), side = Math.hypot(list[0][0] - at.x, list[0][2] - at.z)
  const X = (list[0][0] - at.x) / side, Z = (list[0][2] - at.z) / side, e = [at.x + X * r, at.z + Z * r], h = Math.hypot(q[0] - e[0], q[2] - e[1]) * 0.42
  const a = [q[0] + ((n[0] - q[0]) / l) * h, q[2] + ((n[2] - q[2]) / l) * h], b = [e[0] + X * h, e[1] + Z * h]
  const by = (t) => { const u = 1 - t, m = (i, k) => u * u * u * q[k] + 3 * u * u * t * a[i] + 3 * u * t * t * b[i] + t * t * t * e[i]; return [m(0, 0), q[1] + (at.y - q[1]) * t, m(1, 2), q[3] + (list[0][3] - q[3]) * t] }
  return [1, 0.84, 0.68, 0.52, 0.36, 0.18].map(by).concat(list.slice(FLAT))
}
// Without its first bit
function cut(list, long) {
  let i = 0, left = long
  for (;;) {
    const a = list[i], b = list[i + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2])
    if (l >= left || i + 2 >= list.length) return [a.map((x, k) => x + (b[k] - x) * Math.min(1, left / l)), ...list.slice(i + 1)]
    left -= l; i++
  }
}

// Pulls a stair straight where it can be, and gives it its places in the world.
function laid({ from, to, way, line }, need, at) {
  const y = line.map((p) => p.y), free = (a, b) => { for (let k = a; k <= b; k++) if (need(line[k].c, y[a] + ((y[b] - y[a]) * (k - a)) / (b - a)) === 99) return false; return true }
  y[0] = from.y; y[y.length - 1] = to.y
  const last = y.length - 1
  for (let k = 0; k <= FLAT; k++) { y[k] = from.y; y[last - k] = to.y }
  const steep = (a, b) => { let s = 0; for (let k = a; k < b; k++) s += need(line[k].c, line[k].y) * TURN; return (y[b] - y[a]) / s }
  for (let a = FLAT; a < last - FLAT;) {
    let b = last - FLAT
    while (b > a + 1 && !(free(a, b) && steep(a, b) <= STEEP)) b--
    for (let k = a + 1; k < b; k++) y[k] = y[a] + ((y[b] - y[a]) * (k - a)) / (b - a)
    a = b
  }
  // Out as far as the wood asks for, but in a calm line
  const near = line.map((p, k) => { const r = need(p.c, y[k]); return r === 99 ? need(p.c, p.y) : r })
  const wide = near.map((_, k) => Math.max(...near.slice(Math.max(0, k - 3), k + 4)))
  const pts = wide.map((_, k) => {
    let sum = 0
    for (let q = -3; q <= 3; q++) sum += wide[Math.min(last, Math.max(0, k + q))]
    // Both stairs of a place begin equally far out
    const soft = (q) => { const t = Math.min(1, Math.max(0, (q - FLAT + 1) / 5)); return t * t * (3 - 2 * t) }
    let far = sum / 7
    far = from.out[way] + (far - from.out[way]) * soft(k)
    far = to.out[-way] + (far - to.out[-way]) * soft(last - k)
    const r = far + 0.10 + WIDE / 2, a = (line[k].c + 0.5) * TURN, m = heart(y[k])
    return [m.x + Math.sin(a) * r, y[k], m.z + Math.cos(a) * r, Math.max(0, r - at(line[k].c, Math.floor((y[k] - 1.5 - LOW) * 2)))]
  })
  const land = (p, side, k) => (p.id >= 0 ? null : { id: p.id, at: pts[k].slice(0, 3), turn: (line[k].c + 0.5) * TURN, far: pts[k][3], ends: [side], ...(p.beside ? { beside: -side } : {}) })
  return { from: from.id, to: to.id, way, pts, first: land(from, way, 0), last: land(to, -way, last) }
}

/* Builds one of them. K: metres in one unit. Each step is a board let into two long beams, which
   rest on arms from the trunk. A rail runs along the outside, with a lantern now and then. At
   both ends the posts belong to the deck or the landing it leads to. */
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
    const [a, b, c, far] = spots[k], lit = k % 26 === 13 && k > 6 && k < n - 6, last = k === 0 || k === n
    y.at(a, b, c, turns[k], () => {
      // Its boards lie level and straight where people step onto it.
      const own = last ? 0 : 1
      y.beam(0, last ? -0.02 : -0.04, (rnd(k, seed) - 0.5) * 0.10 * own, GO + 0.09, 0.08, side * 2 + 0.10 * rnd(k, seed + 1) * own, 2, 0, 0, (rnd(k, seed + 2) - 0.5) * 0.03 * own, 0, (rnd(k, seed + 3) - 0.5) * 0.05 * own)
      if (k % 6 === 3 && k > 3 && k < n - 3 && far < 4) { // an arm, and a strut under it, both deep in the wood
        y.from([0, -0.46, side - 0.02], [0, -0.52, -far - 4.6], 0.17, 0.20)
        y.from([0, -0.56, side - 0.20], [0, -2.0, -far - 1.2], 0.14, 0.17)
      }
      if (lit) y.beam(0, 0.95, side + 0.03, 0.15, 2.5, 0.15, 1, 1, 1).beam(0, 2.08, side + 0.28, 0.09, 0.11, 0.66, 2).lamp(0, 1.30, side + 0.48)
      else if (k % 4 === 1 && !last) y.beam(0, 0.38, side + 0.03, 0.11, 1.42, 0.11, 1)
    })
  }
  for (let k = 0; k < n; k += 4) {
    const q = Math.min(n, k + 4)
    for (const e of [-1, 1]) y.from(by(k, e * (side - 0.14), -0.24), by(q, e * (side - 0.14), -0.24), 0.11, 0.30)
    y.from(by(k, side + 0.03, HEAD), by(q, side + 0.03, HEAD), 0.12, 0.08)
    y.rope([by(k, side + 0.03, 0.56), by(Math.min(n, k + 2), side + 0.03, 0.50), by(q, side + 0.03, 0.56)], 0.022, 4)
  }
}

// A landing: planks on two beams across the back of a bough, where stairs begin and end. It has a
// rail, two lanterns, and steps down to the bark. An end without a stair is closed by the rail.
export function landing(y, { at, turn, far, ends, beside = 0 }, K, seed) {
  const long = LAND * K, out = (WIDE * K) / 2 + 1.05, back = -(WIDE * K) / 2 - 0.35, rim = (WIDE * K) / 2 + 0.03, post = (x, z, tall = 1.18, w = 0.15, braid = 0) => y.beam(x, tall / 2 - 0.16, z, w, tall, w, 1, braid, braid)
  const rail = (a, b) => { y.from([a[0], HEAD, a[1]], [b[0], HEAD, b[1]], 0.12, 0.08); y.rope([[a[0], 0.56, a[1]], [(a[0] + b[0]) / 2, 0.50, (a[1] + b[1]) / 2], [b[0], 0.56, b[1]]], 0.022, 4) }
  y.at(at[0] * K, at[1] * K, at[2] * K, turn, () => {
    const from = beside < 0 ? -long - 2.2 : -long, to = beside > 0 ? long + 2.2 : long, n = Math.round((to - from) / 0.34)
    for (let i = 0; i < n; i++) y.beam(from + ((i + 0.5) / n) * (to - from), -0.05 + 0.012 * rnd(i, seed), (out + back) / 2 + (rnd(i, seed + 1) - 0.5) * 0.10, (to - from) / n - 0.012, 0.09, out - back + 0.12 * rnd(i, seed + 2), 2)
    for (const z of [back + 0.35, 0.25, out - 0.16]) y.beam((from + to) / 2, -0.24, z, to - from - 0.06, 0.26, 0.20, 0, z > 1 ? 1 : 0)
    // What it stands on
    for (const x of [-long + 0.22, long - 0.22]) { y.beam(x, -1.5, out - 0.18, 0.24, 2.6, 0.24, 1); y.from([x, -0.46, out - 0.3], [x, -0.60, -far - 1.6], 0.20, 0.24); y.from([x, -0.60, 0.3], [x, -2.4, -far - 1.2], 0.17, 0.20) }
    const gap = 0.62
    for (const e of [-1, 1]) {
      post(e * (long - 0.05), rim); post(e * (long - 0.05), out - 0.07)
      rail([e * (long - 0.05), rim], [e * (long - 0.05), out - 0.07])
      if (!ends.includes(e) && beside !== e) { post(e * (long - 0.05), back + 0.10); rail([e * (long - 0.05), back + 0.10], [e * (long - 0.05), rim]) }
      if (beside) continue
      post(e * gap, out - 0.07, 2.62, 0.17, 1); rail([e * gap, out - 0.07], [e * (long - 0.05), out - 0.07])
      y.beam(e * gap, 2.12, out + 0.20, 0.09, 0.11, 0.66, 2).lamp(e * gap, 1.34, out + 0.40)
    }
    if (beside) { rail([-long + 0.05, out - 0.07], [long - 0.05, out - 0.07]); post(-beside * 0.1, out - 0.07, 2.62, 0.17, 1); y.beam(-beside * 0.1, 2.12, out + 0.20, 0.09, 0.11, 0.66, 2).lamp(-beside * 0.1, 1.34, out + 0.40) }
    else for (let i = 0; i < 4; i++) y.beam(0, -0.28 - i * 0.24, out + 0.22 + i * 0.30, 1.16, 0.12, 0.36, 0, 0, 0, 0, 0, (rnd(i, seed + 4) - 0.5) * 0.06)
  })
}
