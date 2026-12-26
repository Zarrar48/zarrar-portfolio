import { CatmullRomCurve3, Color, Group } from 'three'
import { createFire } from './carve'
import { log, woodpile } from './carver'
import { workshop } from './housekit'
import { many, piece, rnd, TAU, v } from './kit'
import { landing, landings, stair, WIDE } from './stairs'
import { heart } from './tree'
import { cottage, ENDS, heads, yard } from './yard'

// The people of the World Tree. Their houses stand on decks on the great boughs and hang
// on the trunk, with lanterns along the boughs and stairs that wind round the trunk.
const K = 1.5 // metres in one unit
const DECK = 3.5 // how far a deck reaches from its middle, in units

// How far out the skin of the trunk is, seen from its middle, in a direction and at a height.
export function skinOf(wood) {
  const A = 72, Y0 = -96, STEP = 3, N = 64, far = new Float32Array(A * N)
  for (const g of [wood.core, ...wood.strands.map((s) => s.made)]) {
    const p = g.attributes.position.array
    for (let i = 0; i < p.length; i += 3) {
      const j = Math.floor((p[i + 1] - Y0) / STEP)
      if (j < 0 || j >= N) continue
      const c = heart(p[i + 1]), x = p[i] - c.x, z = p[i + 2] - c.z, r = Math.hypot(x, z)
      if (r > 34) continue
      const a = Math.floor((((Math.atan2(x, z) / TAU) % 1) + 1) % 1 * A)
      for (let q = -1; q <= 1; q++) { const k = ((a + q + A) % A) * N + j; if (r > far[k]) far[k] = r }
    }
  }
  return (angle, y) => far[(Math.round((((angle / TAU) % 1) + 1) % 1 * A) % A) * N + Math.min(N - 1, Math.max(0, Math.round((y - Y0) / STEP)))]
}

// Where a house can stand: nothing above it that people walk on, no other wood through it.
// Returns { at, turn, kind, r }: the middle of the deck, which way the gable looks.
export function sites(worldAt, legs, wood) {
  const walk = legs.flatMap((c) => c.getSpacedPoints(Math.ceil(c.getLength() / 2))), out = [], skin = skinOf(wood), ways = wood.ways.map((w) => w.made.attributes.position.array), all = [...ways, wood.core.attributes.position.array, ...wood.strands.map((s) => s.made.attributes.position.array)]
  const high = 6.5
  const room = (p, r, own = -1) => walk.every((q) => q.y < p.y - 3 || q.y > p.y + high + 2.5 || Math.hypot(p.x - q.x, p.z - q.z) > r + 3)
    && worldAt.every((q) => p.y + high < q.y - 9 || Math.hypot(p.x - q.x, p.z - q.z) > r + 9.5)
    && out.every((q) => q.at.distanceTo(p) > 13)
    && all.every((a, j) => { if (j === own) return true; for (let i = 0; i < a.length; i += 9) if (a[i + 1] > p.y + 0.6 && a[i + 1] < p.y + high && Math.hypot(a[i] - p.x, a[i + 2] - p.z) < r) return false; return true })
  // On the boughs, from the trunk outwards
  for (const [i, w] of wood.ways.entries()) {
    const curve = new CatmullRomCurve3(w.pts, false, 'catmullrom', 0.5), a = ways[i]
    let put = 0
    for (let s = 0.16; s < 0.95 && put < 2; s += 0.01) {
      const p = curve.getPointAt(s), d = curve.getTangentAt(s)
      let top = -1e9
      for (let k = 0; k < a.length; k += 3) if (Math.hypot(a[k] - p.x, a[k + 2] - p.z) < DECK * 0.8 && a[k + 1] > top) top = a[k + 1]
      if (Math.abs(d.y) > 0.34 || top < -1e8) continue
      p.y = top + 0.22
      if (!room(p, DECK + 0.6, i)) continue
      out.push({ at: p, turn: Math.PI + Math.atan2(p.x, p.z + 40) * 0.6 + (rnd(i, put) - 0.5) * 0.7, kind: (i + put * 2) % 3, r: DECK, way: i, s })
      put++
    }
  }
  // On the trunk, on the sides that are seen from the land of the king
  for (const [a, y] of [[2.2, 26], [4.0, 22], [2.55, 44], [3.75, 50], [1.6, 2], [4.75, -6], [0.6, 30], [5.5, 34], [3.2, 64], [2.0, -34], [4.3, -38]]) {
    let best = null
    for (const dy of [0, 3, -3, 6, -6, 9, -9]) for (const da of [0, 0.16, -0.16, 0.32, -0.32]) {
      if (best) continue
      const q = heart(y + dy), r = skin(a + da, y + dy) + 1.5
      const p = q.add(v(Math.sin(a + da) * r, 0, Math.cos(a + da) * r))
      if (room(p, DECK - 1.2)) best = { at: p, turn: a + da + (rnd(y, 3) - 0.5) * 0.3, kind: Math.abs(Math.round(y)) % 3, r: DECK, wall: a + da }
    }
    if (best) out.push(best)
  }
  return out
}

/* A deck: joists and planks in a circle, a rail of posts and rope that is open in front, and
   struts down to the wood it stands on. wall: it hangs on the trunk, which is behind it. */
function deck(y, wall, seed, gates = []) {
  const R = DECK * K, at = (a, r, h) => [Math.sin(a) * r, h, Math.cos(a) * r], N = 14
  for (let z = -R + 0.2, i = 0; z < R - 0.1; z += 0.43, i++) y.beam((rnd(i, seed) - 0.5) * 0.16, -0.07 + rnd(i, seed + 1) * 0.02, z, 2 * Math.sqrt(R * R - z * z) + 0.16 + 0.30 * rnd(i, seed + 2), 0.12, 0.40, 0)
  for (const k of [-0.55, 0, 0.55]) y.beam(k * R, -0.28, 0, 0.26, 0.30, 2 * R * Math.sqrt(1 - k * k) - 0.2, 2)
  for (let i = 0; i < N; i++) y.from(at((i / N) * TAU, R - 0.12, -0.28), at(((i + 1) / N) * TAU, R - 0.12, -0.28), 0.18, 0.30, i % 2)
  for (let i = 0; i < 7; i++) {
    const a = wall ? (i - 3) * 0.46 : (i / 7) * TAU + 0.3
    if (wall) y.from(at(a, R * 0.86, -0.4), [Math.sin(a) * R * 0.42, -4.6, -R - 0.7], 0.26, 0.30, 0, 1)
    else y.from(at(a, R * 0.80, -0.4), at(a, 1.0, -3.9), 0.26, 0.30, 0, 1)
  }
  /* The rail, from one way in to the next, with a post at both sides of each. A deck on the trunk is
     closed in front, where there is only air. */
  const near = (a) => Math.atan2(Math.sin(a), Math.cos(a)), half = Math.asin(((WIDE * K) / 2 + 0.03) / (R - 0.10)), open = [...gates.map((g) => [near(g) - half, near(g) + half]), ...(wall ? [] : [[-0.23, 0.23]])].sort((p, q) => p[0] - q[0])
  const arcs = [], first = wall ? -2.35 : open[0][1], last = wall ? 2.35 : open[0][0] + TAU
  let from = first
  for (const [p, q] of wall ? open : open.slice(1)) { arcs.push([from, p]); from = q }
  arcs.push([from, last])
  for (const [p, q] of arcs) {
    if (q - p < 0.1) continue
    const n = Math.max(1, Math.round((q - p) / 0.45))
    for (let i = 0; i <= n; i++) {
      const a = p + ((q - p) * i) / n, c = at(a, R - 0.10, 0), end = (i === 0 && p !== -2.35) || (i === n && q !== 2.35)
      y.beam(c[0], 0.46, c[2], 0.15, 1.18, 0.15, 1, end ? 1 : 0, end ? 1 : 0)
      if (i) for (const h of [0.98, 0.52]) { const b = at(a - (q - p) / n, R - 0.10, 0); y.rope([[b[0], h, b[2]], [(c[0] + b[0]) * 0.515, h - 0.09, (c[2] + b[2]) * 0.515], [c[0], h, c[2]]], 0.028, 7) }
    }
  }
  // A lantern at every stair, on the side away from the trunk
  for (const g of gates) { const s = near(g) > 0 ? -1 : 1, p = at(near(g) + s * half, R - 0.10, 0), q = at(near(g) + s * half, R + 0.42, 0); y.beam(p[0], 1.55, p[2], 0.15, 1.6, 0.15, 1, 1).from([p[0], 2.10, p[2]], [q[0], 2.10, q[2]], 0.09, 0.11).lamp(q[0], 1.32, q[2]) }
  // Two lanterns at the way in
  for (const k of ENDS) { const p = at(k * 0.42, R - 0.05, 0); y.beam(p[0], 1.2, p[2], 0.17, 2.7, 0.17, 1, 1, 1).beam(p[0], 2.42, p[2] + 0.28, 0.10, 0.12, 0.80, 2).lamp(p[0], 1.62, p[2] + 0.55) }
}

const HOUSES = [
  { w: 3.7, d: 4.4, h: 2.5, rise: 2.8 },
  { w: 3.9, d: 5.4, h: 2.3, rise: 3.1 },
  { w: 3.1, d: 3.1, h: 4.4, rise: 3.7, chimney: 0, over: 0.6 },
]

export function* createVillage(shared, carved, { homes, stairs }, worldAt, wood, low) {
  const own = { uFire: { value: [v(0, -999, 0), v(0, -999, 0)] }, uBurn: { value: 5 }, uMetre: { value: K }, uHeart: { value: v(0, -9999, 0) } }
  const group = new Group(), kit = workshop(shared, carved, new Color('#c8743c'), 2, low, own), y = yard(Object.assign(kit, { simple: true })), logs = [], smoke = []
  const m = (p) => [p.x * K, p.y * K, p.z * K]
  for (const [i, home] of homes.entries()) {
    const h = HOUSES[home.kind], back = home.wall === undefined ? -0.55 : -1.1
    // Where a stair comes in, the rail is open
    const gates = stairs.flatMap((s) => [s.from === i ? s.pts[0] : null, s.to === i ? s.pts.at(-1) : null]).filter(Boolean).map(([a, , c]) => Math.atan2(a - home.at.x, c - home.at.z) - home.turn)
    y.at(...m(home.at), home.turn, () => deck(y, home.wall !== undefined, i * 7 + 1, gates))
    yield
    y.at(...m(home.at), home.turn, () => {
      y.at(0, 0, back, 0, () => {
        cottage(y, { ...h, low, row: 0.42, light: 1.15 })
        if (home.kind === 1) y.at(0, 0, 0, Math.PI / 2, () => heads(y, h.d / 2 + 0.62, h.h + h.rise + 0.02, 0, 0.30, true))
        if (home.kind === 2) for (const e of ENDS) y.beam(0, 2.6, e * (h.d / 2 + 0.05), h.w + 0.2, 0.22, 0.20, 0, 1).beam(e * (h.w / 2 + 0.05), 2.6, 0, 0.20, 0.22, h.d + 0.2, 2, 1)
        if (h.chimney !== 0) smoke.push([...y.spot(h.w * 0.14 + 0.33, h.h + h.rise + 0.7, -h.d * 0.275)])
      })
      for (const [a, b, c, r, s] of woodpile(1.6, 0.9, i * 40)) logs.push([...y.spot(-h.w / 2 - 0.62 - c, b + 0.02, a - 0.9 + back), r, s, home.turn])
    })
    yield
  }
  // Lanterns along the great boughs, from the trunk to the stone
  for (const [i, w] of wood.ways.entries()) {
    const curve = new CatmullRomCurve3(w.pts, false, 'catmullrom', 0.5), a = w.made.attributes.position.array, long = curve.getLength()
    let was = null
    for (let s = 24 / long, n = 0; s < 0.80; s += 7.2 / long, n++) {
      const p = curve.getPointAt(s), d = curve.getTangentAt(s), side = v(d.z, 0, -d.x).normalize().multiplyScalar(n % 2 ? 0.25 : -0.25)
      p.add(side)
      let top = -1e9
      for (let k = 0; k < a.length; k += 3) if (Math.hypot(a[k] - p.x, a[k + 2] - p.z) < 1.3 && a[k + 1] > top) top = a[k + 1]
      if (top < -1e8 || Math.hypot(p.x - worldAt[i].x, p.z - worldAt[i].z) < 9 || homes.some((q) => Math.hypot(q.at.x - p.x, q.at.z - p.z) < DECK + 1.2)) { was = null; continue }
      p.y = top
      const turn = Math.atan2(side.x, side.z)
      y.at(...m(p), turn, () => y.beam(0, 1.0, 0, 0.17, 3.0, 0.17, 1, 1, 1).beam(0, 2.36, 0.32, 0.10, 0.12, 0.85, 2).lamp(0, 1.56, 0.62))
      const top_ = [p.x * K, p.y * K + 2.2, p.z * K]
      if (was) y.rope([was, [(was[0] + top_[0]) / 2, (was[1] + top_[1]) / 2 - 1.0, (was[2] + top_[2]) / 2], top_], 0.035, 12)
      was = top_
    }
    yield
  }
  // The stairs round the trunk, from bough to bough and house to house
  for (const [i, s] of stairs.entries()) { stair(y, s, K, i * 11 + 3); yield }
  for (const [i, l] of landings(stairs).entries()) { landing(y, l, K, i * 7 + 90); yield }
  const made = y.done({ more: 1.2 }), pile = many(log(low), piece(kit.outside, `bool inner_ = false; oak(vO * vec3(1.6, 1.6, 1.) + vT.x * 9., vec3(0., 0., 1.), close, N, base, rough); float r = length(vO.xy); if (abs(vO.z) > .49) base = vec3(.21, .15, .088) * (.7 + .3 * sin(r * 34.)); else base *= .7; base *= .7 + .6 * vT.x; ${kit.heart} ${kit.fade}`, { extra: kit.extra }), logs.length)
  logs.forEach(([a, b, c, q, s, t], i) => { pile.userData.tone(i, s, 0, 0, 0); pile.userData.put(i, (o) => { o.position.set(a, b, c); o.rotation.y = t + Math.PI / 2; o.scale.set(q, q, 0.72) }) })
  const fire = createFire(shared, made.candles)
  group.add(...made.list, pile, fire.mesh)
  group.scale.setScalar(1 / K)
  const lamps = made.candles.map(([a, b, c]) => v(a, b, c).divideScalar(K))
  group.userData.smoke = smoke.map(([a, b, c]) => v(a, b, c).divideScalar(K))
  return {
    group,
    // The two lanterns nearest to the eye light the wood round them.
    show(eye) {
      let a = null, b = null, da = 1e9, db = 1e9
      for (const p of lamps) { const d = p.distanceToSquared(eye); if (d < da) { b = a; db = da; a = p; da = d } else if (d < db) { b = p; db = d } }
      if (a) own.uFire.value[0].copy(a)
      if (b) own.uFire.value[1].copy(b)
    },
  }
}
