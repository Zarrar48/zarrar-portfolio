import { abs, atan2, box, cap, clamp, cos, ell, exp, fbm, floor, hypot, max, min, mix, noise, ridge, sin, smax, smin, sqrt, step, PI } from './lib.mjs'
import { T } from './figure.mjs'
const WOOD = 10, FLEECE = 9, STONE = 7

/* The king's court: a shelf of rock in the sky, open towards +z, where the ways begin.
   At -12.4 three steps lead up to the throne. Behind it the rock is split, and the sky
   stands in the gap. */
export const SEAT = -12.4
export function terrace(x, y, z) {
  const n = fbm(x * 0.55 + 5, y * 0.8, z * 0.55, 4) - 0.47, r = ridge(x * 0.8 + 3, y * 1.4 + 1, z * 0.8 + 8, 5) - 0.6
  // How wide it is: narrow where the ways begin, wide before the throne
  const w = 3.1 + 1.15 * step(2.6, 0.4, z) + 2.5 * step(-0.5, -7.5, z) - 1.6 * step(-13, -17.5, z) + 0.75 * n
  const calm = step(0.8, 2.6, hypot(x, z)), a = abs(x)
  let top = -0.01 + 0.09 * (noise(x * 1.3, 3, z * 1.3) - 0.5) * calm + 0.03 * (noise(x * 5, 7, z * 5) - 0.5) * calm
  // Broken rock along the edge, but not where the ways begin
  top += 0.50 * step(w - 1.1, w - 0.1, a) * noise(x * 1.7, 9, z * 1.7) * step(1.4, -1.2, z)
  let d = y - top - 0.05 * r
  const own = step(2.0, 1.1, hypot(x, z))
  if (own > 0) d = mix(d, y + 0.01 - 0.10 * (noise(x * 1.4, 3, z * 1.4) - 0.5) * step(0.5, 1.5, hypot(x, z)) - 0.05 * (ridge(x * 0.9 + 3, y * 1.5 + 1, z * 0.9 + 8, 5) - 0.6), own)
  // Three steps, cut from the rock and worn in the middle
  const Z = z - SEAT
  for (const [i, h, wx, wz] of [[0, 0.24, 3.5, 2.75], [1, 0.48, 2.85, 2.2], [2, 0.72, 2.2, 1.65]]) {
    const worn = 0.035 * exp(-x * x * 1.4) * step(0, 1, Z), chip = 0.05 * ridge(x * 2 + i * 4, y * 2, z * 2, 3)
    d = smin(d, box(x, y - h / 2 + 0.6 + worn, Z, wx - chip, h / 2 + 0.6, wz - chip, 0.035), 0.03)
  }
  // A shoulder of rock where the bridge lies: level with the floor until its first plank,
  // and then just under its joists.
  const shoulder = -0.015 - 1.02 * step(3.62, 4.05, x + 0.25 * n) - 0.6 * step(6.4, 7.8, x), tall = 3.9 * (1 - 0.62 * clamp(hypot((x - 4.6) / 3.4, (z - 1.6) / 6.6)) ** 1.6)
  const land = max(y - shoulder - 0.06 * r - 0.05 * (noise(x * 1.3, 3, z * 1.3) - 0.5), (abs(x - 4.95) - 2.55 - 0.7 * n - 0.5 * r) * 0.75, (abs(z - 1.7) - 5.75 - 0.9 * n - 0.6 * r) * 0.75, -(y + tall + 1.2 * r) * 0.62)
  // Two walls of rock left and right of it, and rubble in between
  const far = hypot(x * 0.86, z + 9.4), high = 0.10 + (x > 0 ? 3.0 : 4.6) * step(4.0, 6.0, a) * step(9.0, 6.4, a) + (0.4 + 2.2 * step(3.6, 5.4, a)) * (n + 0.25) + (0.3 + 1.6 * step(3.6, 5.6, a)) * (noise(x * 0.9 + (x > 0 ? 3 : 0), 1, 4) - 0.5)
  const layered = 0.22 * abs((((y * 1.35 + 0.5 * n + x * 0.10) % 1) + 1) % 1 - 0.5)
  // Beds of rock that broke off at different depths, with joints from top to bottom between them
  const lean = y * 1.05 + 0.35 * n + x * 0.16, bed = Math.floor(lean), across = abs(x) * 0.95 + 0.3 * noise(bed * 3.1, 2, 5), joint = Math.floor(across), broke = noise(bed * 5.3 + 2, joint * 7.7, x > 0 ? 11 : 4) - 0.5
  const seam = min(abs(lean - bed - 0.5) * -1 + 0.5, abs(across - joint - 0.5) * -1 + 0.5), face = 0.62 * broke + 0.30 * r + 0.20 * (noise(x * 2.3, y * 2.3, 6) - 0.5) - 0.10 * step(0.10, 0.0, seam)
  let cliff = max(5.35 - far - 0.9 * r - 0.35 * (y - 1) * 0.35 + layered, (z + 11.45 - face) * 0.85, (y - high) * 0.8 - 0.35 * r - 0.25 * broke)
  d = smin(d, cliff * 0.8, 0.35)
  const depth = mix(0.8, 6.2, step(2.6, -8, z)) * (1 - 0.35 * step(-12, -18, z))
  const under = -(y + depth * (1 - 0.66 * clamp(a / w) ** 1.5) + 1.3 * r)
  d = smax(d, under * 0.6, 0.08)
  d = smax(d, (a - w - 0.6 * r) * 0.75, 0.14)
  d = smax(d, (z - 2.35 - 0.7 * r - 0.35 * n + 0.10 * x * x * 0.35) * 0.75, 0.12)
  d = smax(d, (-16.4 - z - 0.9 * r - 0.5 * n) * 0.75, 0.2)
  d = smin(d, land, 0.10)
  const s = abs((((y + 0.12 * n) * 2.6) % 1) + (y < 0 ? 1 : 0) - 0.5)
  return (d + 0.06 * step(-0.10, -0.35, y) * (s - 0.25) - 0.07 * r * step(-0.05, -0.4, y)) * 0.68
}

// Two cords that cross each other, for the carving. 0 in the middle of a cord.
const plait = (u, v, k = 1) => { const a = abs(v - 0.44 * sin(u * 6.2832 * k)), b = abs(v + 0.44 * sin(u * 6.2832 * k)), over = 0.10 * cos(u * 12.566 * k); return min(a - over * 0.5, b + over * 0.5) }

// A raven's head on the end of a post, beak along z.
const bird = (x, y, z, s) => {
  const X = abs(x) / s, Y = y / s, Z = z / s
  let d = smin(ell(X, Y, Z, 0.42, 0.44, 0.56), cap(X, Y, Z, 0, -0.10, -0.12, 0, -0.95, -0.10, 0.40, 0.47), 0.25)
  const b = clamp((Z - 0.35) / 1.05), cy = 0.02 - 0.05 * b - 0.34 * b ** 3
  d = smin(d, max(hypot(X * 1.35, (Y - cy) * 1.05) - mix(0.27, 0.03, b ** 1.2), 0.25 - Z, Z - 1.42) * 0.8, 0.06)
  d = smax(d, -max(abs(Y + 0.10 + 0.24 * b ** 2) - 0.022, 0.55 - Z), 0.02) // the beak is a little open
  d = smin(d, cap(X, Y, Z, 0.10, 0.27, 0.42, 0.40, 0.19, 0.12, 0.07, 0.05), 0.06)
  d = smax(d, -(hypot(X - 0.37, Y - 0.07, Z - 0.27) - 0.11), 0.03)
  d = min(d, hypot(X - 0.335, Y - 0.07, Z - 0.26) - 0.085)
  d += 0.030 * abs(sin(Y * 9 + abs(atan2(X, Z)) * 6)) * step(-0.05, -0.35, Y)
  return d * s
}
/* The throne. Its feet are at 0, the seat looks along +z. Oak posts end in ravens, the
   arms in wolves, and the tree of the worlds is cut into its back. */
const BACK = -0.52
// The tree on its back: a trunk, roots, and seven branches with a fruit each, one for every project.
const curve = (list, r0, r1) => { const out = [], n = 9; const at = (t) => { const [a, b, c] = list, u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]] }; for (let i = 0; i < n; i++) out.push([...at(i / n), ...at((i + 1) / n), mix(r0, r1, i / n), mix(r0, r1, (i + 1) / n)]); return out }
const FRUIT = [[0, 2.70], [0.30, 2.50], [0.50, 2.17], [0.47, 1.80]]
const LIMBS = [curve([[0, 1.02], [0.03, 1.5], [0, 1.95]], 0.062, 0.036), curve([[0, 1.90], [0, 2.3], FRUIT[0]], 0.036, 0.016), curve([[0.01, 1.95], [0.06, 2.3], FRUIT[1]], 0.030, 0.011), curve([[0.02, 1.74], [0.32, 1.80], FRUIT[2]], 0.034, 0.012), curve([[0.03, 1.52], [0.36, 1.42], FRUIT[3]], 0.034, 0.012),
  curve([[0.15, 1.80], [0.26, 1.92], [0.26, 2.12]], 0.018, 0.007), curve([[0.24, 1.50], [0.52, 1.44], [0.63, 1.56]], 0.016, 0.006), curve([[0.03, 1.25], [0.16, 1.10], [0.42, 1.20]], 0.034, 0.010), curve([[0.03, 1.18], [0.26, 1.08], [0.62, 1.10]], 0.030, 0.008), curve([[0.36, 1.82], [0.58, 1.88], [0.64, 2.02]], 0.014, 0.006)].flat()
const seg = (x, y, [ax, ay, bx, by, r1, r2]) => { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)); return hypot(x - ax - dx * t, y - ay - dy * t) - mix(r1, r2, t) }
const tree = (x, y) => { const a = abs(x); let d = 9; for (const s of LIMBS) d = min(d, seg(a, y, s)); return d }
const fruit = (x, y) => { const a = abs(x); let d = 9; for (const [fx, fy] of FRUIT) d = min(d, hypot(a - fx, y - fy)); return d }
const backTop = (x) => 2.48 + 0.62 * sqrt(max(0, 1 - (x / 0.86) ** 2))
// The bench he sits on is as wide and as high as a man needs. Only its back is made for giants.
const ARM = 0.50, WOLF = [1.000, 0.255, 0.190], BOARD = 0.31
const pillar = (x, y) => 0.93 + 0.16 * clamp(y / 3.05) ** 3
export function throne(px, y, z) {
  const x = abs(px)
  // The foot: two boards of oak to climb, the second is where his feet rest
  let d = box(px, y - 0.08, z - 0.10, 0.66, 0.08, 0.74, 0.022)
  let rest = box(px, y - 0.235, z - 0.42, 0.47, 0.075, 0.36, 0.02)
  if (abs(z - 0.78) < 0.1) rest = smax(rest, -max(abs(plait(px * 1.5, (y - 0.235) / 0.052)) - 0.13, abs(z - 0.78) - 0.020, abs(y - 0.235) - 0.050), 0.006)
  d = min(d, rest)
  // The seat, with a carved front
  let seat = box(px, y - 0.44, z + 0.17, 0.555, 0.29, 0.32, 0.02)
  if (abs(z - 0.15) < 0.12) seat = smax(seat, -max(abs(plait(px * 0.95, (y - 0.52) / 0.12)) - 0.10, abs(z - 0.15) - 0.028, abs(y - 0.52) - 0.115), 0.010)
  d = min(d, seat, box(px, y - 0.728, z + 0.165, 0.575, 0.036, 0.345, 0.018))
  // The back: one board of oak with a frame, and the tree cut into it
  const T_ = backTop(px), b = max(abs(z - BACK) - 0.085, y - T_, 0.10 - y, x - 0.82)
  d = min(d, b + 0.006 * step(0.30, 0.46, abs((((px * 4.6) % 1) + 1) % 1 - 0.5)) * 0.7) // boards
  const rim = max(abs(z - BACK) - 0.130, y - T_ - 0.075, min(T_ - 0.075 - y, 0.70 - x), 0.10 - y, x - 0.86)
  d = min(d, smax(rim, -max(0.26 - abs(plait(y * 1.05, (x - 0.782) / 0.062)), BACK + 0.092 - z, x - 0.848, 0.716 - x, y - 2.45, 0.40 - y), 0.010))

  // Posts at its corners, leaning out, and the ravens on them
  const t = clamp(y / 3.05), cx = 0.93 + 0.16 * t ** 3, ph = 0.115 - 0.02 * t
  let post = max(hypot(max(abs(x - cx) - ph * 0.55, 0), max(abs(z - BACK) - ph * 0.55, 0)) - ph * 0.5, y - 3.05, -y)
  post += 0.012 * abs(sin(y * 21 + atan2(x - cx, z - BACK) * 2)) * step(0.75, 0.95, y) * step(2.95, 2.75, y)
  d = min(d, post)
  for (const h of [0.10, 0.72, 1.60, 2.70]) {
    const X = x - pillar(x, h), Y = y - h, Z = z - BACK, low = h < 0.2
    let ring = box(X, Y, Z, 0.124, low ? 0.10 : 0.046, 0.124, 0.02)
    if (!low) { ring = min(ring, box(X, abs(Y) - 0.040, Z, 0.132, 0.010, 0.132, 0.008)); for (const u of [-0.075, 0, 0.075]) ring = min(ring, hypot(X - u, Y, (Z - 0.124) * 1.3) - 0.0165, hypot((X - 0.124) * 1.3, Y, Z - u) - 0.0165) }
    d = min(d, ring)
  }
  // Nails of iron that hold the frame
  if (z > BACK && y > 0.3 && y < 3.2) { const v = ((((y - 0.42) / 0.235) % 1) + 1) % 1 - 0.5; d = min(d, y < 2.42 ? hypot(x - 0.700, v * 0.235, (z - BACK - 0.128) * 1.4) - 0.0150 : 9) }
  d = smin(d, bird(x - 1.10, y - 3.34, z - BACK - 0.02, 0.300), 0.03)
  // Arms: carved beams on short posts, that end in wolves
  const beam = box(x - ARM, y - WOLF[0] - 0.012 * (z + 0.15) ** 2, z + 0.13, 0.074, 0.045, 0.37, 0.028)
  d = min(d, beam + 0.004 * step(0.30, 0.42, abs((((z * 9) % 1) + 1) % 1 - 0.5)) * step(0.055, 0.075, x - ARM + 0.074 * 2))
  d = min(d, box(x - ARM, y - 0.57, z - 0.115, 0.058, 0.42, 0.058, 0.022))
  for (const h of [0.36, 0.80]) d = min(d, box(x - ARM, y - h, z - 0.115, 0.066, 0.020, 0.066, 0.012))
  d = min(d, smax(box(x - ARM, y - 0.86, z + 0.17, 0.030, 0.13, 0.30, 0.01), -max(abs(abs(plait(z * 1.9, (y - 0.865) / 0.085)) - 0.03) - 0.13, 0.512 - x, abs(y - 0.865) - 0.085), 0.006))
  // A fleece lies over the seat and hangs down in front
  return min(d, pelt(px, y, z))
}
// The same without its carving, for cloth to fall on.
export const bench = (px, y, z) => {
  const x = abs(px)
  return min(box(px, y - 0.08, z - 0.10, 0.66, 0.08, 0.74), box(px, y - 0.235, z - 0.42, 0.47, 0.075, 0.36), box(px, y - 0.44, z + 0.17, 0.575, 0.325, 0.345), max(abs(z - BACK) - 0.130, y - backTop(px) - 0.075, x - 0.86), box(x - 0.95, y - 1.5, z - BACK, 0.13, 1.5, 0.13),
    box(x - ARM, y - WOLF[0], z + 0.13, 0.080, 0.050, 0.37, 0.028), box(x - ARM, y - 0.57, z - 0.115, 0.066, 0.42, 0.066), box(x - ARM, y - 0.86, z + 0.17, 0.034, 0.13, 0.30), cap(x, y, z, ARM, WOLF[0], WOLF[1], ARM, WOLF[0] - 0.02, WOLF[1] + 0.16, 0.085, 0.05), box(px, y - 0.775, z + 0.15, 0.36, 0.035, 0.32, 0.03), box(px, y - 0.95, z - BACK - 0.13, 0.33, 0.17, 0.045, 0.03))
}
// What lies on its back in gold: the tree, and a setting at the top. And the gems in them.
const Q = BACK + 0.085
export const boughs = (px, y, z) => {
  const g = z - Q, f = fruit(px, y)
  let d = min(hypot(max(tree(px, y) + 0.012, 0), g) - 0.018 - 0.004 * sin(y * 60 + abs(px) * 40), hypot(max(f - 0.030, 0), g) - 0.020)
  const r = hypot(px, y - 3.20)
  d = min(d, max(r - 0.135, abs(z - BACK) - 0.075, 0.075 - r), hypot(hypot(px, y - 3.20) - 0.135, z - BACK - 0.06) - 0.014)
  return smin(d, max(abs(px) - 0.20 + 0.9 * abs(y - 3.06), abs(z - BACK) - 0.10, abs(y - 3.06) - 0.05), 0.03)
}
// The eyes of the ravens are set in as well.
const sight = (px, y, z) => hypot(abs(abs(px) - 1.10) - 0.335 * 0.3, y - 3.34 - 0.07 * 0.3, z - BACK - 0.02 - 0.26 * 0.3) - 0.026
export const gems = (px, y, z) => min(sight(px, y, z), hypot(fruit(px, y), z - Q - 0.016) - 0.034, abs(px) * 0.80 + abs(y - 3.23) * 0.52 + abs(z - BACK - 0.02) * 0.62 - 0.092)
const pelt = (px, y, z) => {
  const wave = 0.026 * noise(px * 7 + 3, y * 7, z * 7) + 0.012 * noise(px * 30, y * 22, z * 30)
  const over = z < 0.22 ? hypot(max(abs(px) - 0.32 - 0.04 * sin(z * 9), 0), y - 0.755) - 0.036 - wave : 9
  const seatFur = max(over, z - 0.185, BACK + 0.06 - z)
  const hang = max(hypot(max(abs(px) - 0.27 + 0.10 * clamp((0.78 - y) / 0.5) + 0.02 * sin(y * 23), 0), z - 0.185) - 0.030 - wave, y - 0.77, 0.38 + 0.08 * abs(sin(px * 9)) - y)
  const up = max(hypot(max(abs(px) - 0.31 - 0.04 * sin(y * 8), 0), z - BACK - 0.105) - 0.036 - wave, 0.74 - y, y - 1.08 - 0.05 * sin(px * 9))
  return smin(smin(seatFur, hang, 0.07), up, 0.07)
}
export const thronePaint = (px, y, z) => {
  const x = abs(px)
  if (pelt(px, y, z) < 0.004) return FLEECE
  for (const h of [0.72, 1.60, 2.70]) if (abs(y - h) < 0.052 && abs(x - pillar(x, h)) < 0.132 && abs(z - BACK) < 0.132) return T.gold
  for (const h of [0.36, 0.80]) if (abs(y - h) < 0.022 && abs(x - ARM) < 0.068 && abs(z - 0.115) < 0.068) return T.gold
  return WOOD
}
// Which way the grain runs: up in posts and boards, 0.5 across in the seat and the steps,
// 1 to the front in the arms. And the fleece is a pale one.
export const throneMore = (px, y, z) => {
  const x = abs(px), arm = abs(x - ARM) < 0.09 && y > 0.93 && y < 1.2 && z > -0.6
  return [arm ? 1 : z > BACK + 0.14 && y < 0.78 && !(abs(x - ARM) < 0.07 && z > 0.05) ? 0.5 : 0, 1]
}

// An iron basket for a fire, on three twisted legs. Its rim is at 1.42. Every bar is
// riveted to three hoops, and charred logs lie on a bed of coals.
const BARS = 12, bulge = (y) => mix(0.150, 0.345, clamp((y - 0.97) / 0.46) ** 0.62) + 0.055 * max(0, (y - 1.42) / 0.1) ** 2
const HOOPS = [[1.010, 0.0125], [1.215, 0.0105], [1.420, 0.0150]]
const LOGS = [[-0.17, 1.300, -0.10, 0.16, 1.375, 0.11, 0.046], [0.17, 1.290, -0.12, -0.15, 1.360, 0.13, 0.042], [0.02, 1.270, -0.20, -0.03, 1.420, 0.17, 0.040], [-0.21, 1.280, 0.05, 0.19, 1.400, -0.03, 0.036], [0.05, 1.300, 0.05, 0.13, 1.600, 0.10, 0.030]]
const pot = (x, y, z) => {
  const r = hypot(x, z), a = atan2(x, z), k = (a / (2 * PI)) * BARS, u = ((((k % 1) + 1) % 1) - 0.5) * ((2 * PI) / BARS), side = r * sin(u), R = bulge(y), out = []
  let iron = 9
  if (y > 0.90) {
    const bent = side + 0.004 * sin(y * 26 + floor(k) * 2.1), long = 1.500 + 0.022 * ((floor(k) & 1) ? 1 : -1)
    iron = max(box(bent, 0, r - R, 0.0125 * (1 - 0.75 * clamp((y - long + 0.05) / 0.05)), 1, 0.0052, 0.003), y - long, 0.965 - y) * 0.8
    for (const [h, w] of HOOPS) { iron = min(iron, max(abs(r - bulge(h) + 0.004) - 0.0048, abs(y - h) - w) , hypot(side, y - h, (r - bulge(h) - 0.0075) * 1.5) - 0.0088) }
    iron = min(iron, max(abs(hypot(r, (y - 1.045) * 1.25) - 0.165) - 0.006, y - 1.02, 0.86 - y)) // the dish under it
  }
  for (let i = 0; i < 3; i++) { // legs that are twisted in the fire, with a foot that curls up
    const q = i * 2.0944 + 0.5, s = sin(q), c = cos(q), g = x * s + z * c, w = x * c - z * s, t = clamp(y / 0.95), at = mix(0.385, 0.120, t ** 0.72) + 0.020 * sin(t * PI), tw = y * 46 * step(0.12, 0.24, y) * step(0.86, 0.74, y)
    const X = (g - at) * cos(tw) - w * sin(tw), Z = (g - at) * sin(tw) + w * cos(tw)
    iron = min(iron, max(box(X, 0, Z, 0.0135, 1, 0.0135, 0.004), y - 0.95, 0.012 - y) * 0.62, cap(x, y, z, 0.375 * s, 0.018, 0.375 * c, 0.430 * s, 0.016, 0.430 * c, 0.017, 0.013), cap(x, y, z, 0.430 * s, 0.016, 0.430 * c, 0.448 * s, 0.045, 0.448 * c, 0.013, 0.008))
    iron = min(iron, cap(x, y, z, 0.262 * s, 0.445, 0.262 * c, 0, 0.445, 0, 0.0085))
  }
  iron = min(iron, max(hypot(x, (y - 0.445) * 1.6, z) - 0.040, -9), hypot(x, y - 0.40, z) - 0.016)
  out.push([iron, T.steel])
  if (y > 1.0 && r < 0.40) {
    out.push([max(y - 1.265 - 0.055 * noise(x * 17, 3, z * 17) - 0.030 * noise(x * 41, 5, z * 41), 1.04 - y, r - bulge(y) + 0.020), T.dark])
    for (const [ax, ay, az, bx, by, bz, q] of LOGS) out.push([cap(x, y, z, ax, ay, az, bx, by, bz, q, q * 0.86) + 0.010 * (ridge(x * 9 + q * 90, y * 9, z * 9, 2) - 0.6) + 0.0035 * sin((x + z) * 90), WOOD])
  }
  return out
}
export const basket = (x, y, z) => { let d = 9; for (const [v] of pot(x, y, z)) d = min(d, v); return d }
export const basketPaint = (x, y, z) => { let d = 9, m = 1; for (const [v, k] of pot(x, y, z)) if (v < d) { d = v; m = k } return m }
void [floor, STONE]
