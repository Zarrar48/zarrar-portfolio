import { abs, atan2, box, cap, clamp, cos, ell, exp, fbm, floor, hypot, max, min, mix, noise, PI, ridge, sin, smax, smin, step } from './lib.mjs'
import * as F from './figure.mjs'
const T = { steel: 1, gold: 2, cloak: 3, leather: 4, dark: 5, rune: 6, fur: 9, wood: 10, feather: 11, beak: 12 }

/* Crown: seven forged points on one band, in the space of the face. */
const CR = { y: 0.066, z: -0.016, rx: 0.0905, rz: 0.1150, tilt: -0.17 }
const TALL = [0.066, 0.050, 0.040, 0.034, 0.034, 0.040, 0.050]
export const crownAt = (i) => { const a = (i / 7) * PI * 2; return [sin(a) * CR.rx, 0, cos(a) * CR.rz] }
export const crown = (i) => (x, y, z) => { // band space: y up from the middle of the band
  const a0 = (i / 7) * PI * 2; let a = atan2(x / CR.rx, z / CR.rz) - a0; a -= Math.round(a / (2 * PI)) * 2 * PI
  const u = a * 0.1, half = 0.0432, H = TALL[i], q = hypot(x / CR.rx, z / CR.rz), out = (q - 1) * 0.1
  const k = clamp(abs(u) / half), lift = max(0, y) * 0.16 // the points lean outwards
  const t = out - lift
  // outline: a low band, then a blade that rises from the middle
  const tip = 0.012 + (H - 0.012) * Math.pow(max(0, 1 - k * 1.30), 1.5) + 0.012 * exp(-(((k - 0.86) / 0.09) ** 2))
  let d2 = max((y - tip) * 0.72, -0.0115 - y - 0.005 * exp(-((k / 0.25) ** 2)), abs(u) - half + 0.0012)
  let d = smax(d2, abs(t) - 0.0030, 0.0022)
  // raised rim, sunken field, ridge down the blade
  d = smin(d, max(abs(d2 + 0.0016) - 0.0011, abs(t - 0.0006) - 0.0036), 0.0016)
  d = smin(d, max(hypot(u, t - 0.0010) - 0.0022 * clamp(1.2 - y / H), y - H * 0.96, 0.006 - y), 0.0022)
  d = min(d, max(ell(u, y - 0.0015, t - 0.0022, 0.0070, 0.0088, 0.0042))) // stone
  d = min(d, max(hypot(hypot(u / 0.0086, (y - 0.0015) / 0.0106) - 1, 0) * 0.009 - 0.0011, abs(t - 0.0022) - 0.0018))
  // small runes left and right of the stone
  const c = abs(u) - 0.0235, rune = min(max(abs(c) - 0.0007, abs(y) - 0.0062), max(abs(c - 0.0026 + (y - 0.001) * 0.8) - 0.0007, abs(c - 0.002) - 0.0024), max(abs(c + 0.0024 + (y + 0.002) * 0.8) - 0.0007, abs(c + 0.002) - 0.0024))
  if (t > 0) d = smax(d, -max(rune, 0.0022 - t), 0.0008)
  return d
}
export const crownPaint = (i) => (x, y, z) => { const a0 = (i / 7) * PI * 2; let a = atan2(x / CR.rx, z / CR.rz) - a0; a -= Math.round(a / (2 * PI)) * 2 * PI; const u = a * 0.1, t = (hypot(x / CR.rx, z / CR.rz) - 1) * 0.1 - max(0, y) * 0.16; if (hypot(u / 0.0074, (y - 0.0015) / 0.0092) < 1 && t > 0.0020) return T.rune; const c = abs(u) - 0.0235; const ru = min(max(abs(c) - 0.0007, abs(y) - 0.0062), max(abs(c - 0.0026 + (y - 0.001) * 0.8) - 0.0007, abs(c - 0.002) - 0.0024), max(abs(c + 0.0024 + (y + 0.002) * 0.8) - 0.0007, abs(c + 0.002) - 0.0024)); return ru < 0.0002 && t > 0 && t < 0.0029 ? T.rune : T.gold }

/* Shoulders without a hood: cloak, breastplate, clasps, a high collar. */
const collar = (x, y, z) => { const t = clamp((1.60 - y) / 0.14), r = (hypot(x / mix(0.070, 0.105, t), (z + 0.004) / mix(0.070, 0.100, t)) - 1) * 0.075; return max(abs(r) - 0.0050 - 0.0016 * abs(sin(y * 210)), y - 1.592 + 0.10 * clamp(z / 0.08, -0.2, 1) * 0.35, 1.44 - y) }
const list = F.parts.filter(([, , name]) => name !== 'mantle')
const near = (x, y, z) => { let d = 9; for (const [f] of list) d = min(d, f(x, y, z)); return d }
export const bust = (x, y, z) => min(near(x, y, z), collar(x, y, z))
export const bustPaint = (x, y, z) => (collar(x, y, z) < near(x, y, z) ? T.leather : F.bodyPaint(x, y, z))

/* Fur over the shoulders, open at the throat. The strands are added when drawn. */
export const fur = (x, y, z) => {
  const t = clamp((1.545 - y) / 0.225), e = Math.pow(t, 0.55), rx = mix(0.108, 0.345, e), rz = mix(0.100, 0.235, e), th = atan2(x / rx, z / rz)
  const lump = 0.050 * (fbm(th * 2.6 + 5, y * 11, 1.7, 3) - 0.45) + 0.018 * sin(th * 9 + 3 * noise(th * 2, y * 9, 4))
  const r = (hypot(x / rx, (z + 0.012) / rz) - 1 - lump) * rz
  const hem = 1.318 + 0.030 * sin(th * 4.3 + 1) * 0.5 + 0.022 * noise(th * 7, 2, 2)
  let d = smax(abs(r + 0.002) - 0.020, max(hem - y, y - 1.548), 0.020)
  return smax(d, -(abs(th) - 0.22 - t * 0.26) * rx * 0.9, 0.026)
}

/* A two-handed rune hammer. Stands on its head; y = 0 is the ground. */
const HB = [0.150, 0.082, 0.082]
export const hammer = (x, y, z) => {
  const Y = y - HB[1]; let d = box(x, Y, z, HB[0], HB[1], HB[2], 0.004)
  const c = (a, b, o) => (abs(a) + abs(b)) * 0.7071 - o
  d = smax(d, c(x, Y, 0.146), 0.003); d = smax(d, c(x, z, 0.146), 0.003); d = smax(d, c(Y, z, 0.098), 0.003)
  d = min(d, max(box(abs(x) - 0.098, Y, z, 0.011, HB[1] + 0.005, HB[2] + 0.005, 0.003), c(Y, z, 0.1025)))
  // knot relief on the long faces
  const face = z > 0 ? z : -z, w = 0.0085, s = abs(sin(x * 52)) , band = min(abs(Y - 0.030 * sin(x * 52)) , abs(Y + 0.030 * sin(x * 52)))
  if (abs(x) < 0.080 && face > 0.07) d = smin(d, max(band - w * 0.62, abs(face - HB[2]) - 0.0042), 0.004)
  // shaft, grip and ring
  const h = y - HB[1] * 2
  d = smin(d, max(hypot(x, z) - 0.0185 - 0.0016 * (h > 0.18 && h < 0.72 ? abs(sin(h * 150 + atan2(x, z))) : 0), -h, h - 0.86), 0.010)
  for (const [p, r, k] of [[0.02, 0.031, 0.020], [0.17, 0.0245, 0.009], [0.73, 0.0245, 0.009], [0.86, 0.030, 0.018]]) d = smin(d, max(hypot(x, z) - r, abs(h - p) - k), 0.004)
  return min(d, hypot(hypot(x, h - 0.925) - 0.040, z) - 0.0078)
}
export const hammerPaint = (x, y, z) => { const Y = y - HB[1], h = y - HB[1] * 2, face = abs(z); if (h > 0.18 && h < 0.72 && hypot(x, z) < 0.0225) return T.leather; if (h > -0.002) return hypot(x, z) < 0.021 && h < 0.8 ? T.wood : T.gold; if (abs(abs(x) - 0.098) < 0.0125) return T.gold; const band = min(abs(Y - 0.030 * sin(x * 52)), abs(Y + 0.030 * sin(x * 52))); return abs(x) < 0.081 && face > 0.0835 && band < 0.0070 ? T.rune : T.steel }

/* Anvil on a stump of the tree */
export const anvil = (x, y, z) => {
  let d = box(x, y - 0.92, z, 0.30, 0.070, 0.115, 0.008)
  d = smin(d, cap(x, y, z, 0.27, 0.925, 0, 0.60, 0.965, 0, 0.066, 0.010), 0.02)
  d = smin(d, box(x + 0.36, y - 0.945, z, 0.085, 0.040, 0.085, 0.006), 0.012)
  d = smin(d, max(box(x, y - 0.77, z, 0.135 + 1.6 * (y - 0.77) ** 2 * 3, 0.120, 0.075 + 1.6 * (y - 0.77) ** 2 * 2, 0.010)), 0.03)
  d = smin(d, box(x, y - 0.625, z, 0.23, 0.040, 0.125, 0.010), 0.02)
  d = max(d, -(max(abs(x + 0.24) - 0.017, abs(z) - 0.017, 0.90 - y)))
  const a = atan2(x, z), r = hypot(x, z), bark = 0.022 * ridge(a * 5, y * 1.4, 3, 3) + 0.010 * ridge(a * 16, y * 3, 7, 2)
  let s = max(r - 0.36 - 0.10 * step(0.35, 0, y) * (1 + 0.6 * sin(a * 5)) - bark, y - 0.588 + 0.006 * sin(r * 130), -y)
  s = smin(s, max(abs(r - 0.385) - 0.008, abs(y - 0.45) - 0.020), 0.006)
  return min(d, s)
}
export const anvilPaint = (x, y, z) => (y > 0.590 ? T.steel : abs(hypot(x, z) - 0.387) < 0.012 && abs(y - 0.45) < 0.024 ? T.steel : T.wood)

/* The raven. The head is its own piece, so it can look around. */
// overlapping feathers: rows down the body, every second row shifted by half
const feather = (x, y, z, n) => { const v = (y * 0.9 + z * 0.42) * n * 0.42, a = atan2(x, z + 0.03) * n * 0.075, row = floor(v), t = v - row, u = a + (row & 1) * 0.5 - floor(a + (row & 1) * 0.5) - 0.5; return 0.0046 * (1 - t) * (1 - clamp(abs(u) * 2) ** 3) * (n > 100 ? 0.55 : 1) }
export const raven = (px, y, z) => { // stands at 0, looks along z, about 0.5 tall
  const x = abs(px)
  let d = cap(px, y, z, 0, 0.245, 0.050, 0, 0.175, -0.080, 0.082, 0.064)
  d = smin(d, cap(px, y, z, 0, 0.260, 0.060, 0, 0.345, 0.085, 0.070, 0.046), 0.06)
  d -= 0.6 * feather(px, y, z, 95)
  // folded wings with long flight feathers
  let w = ell(x - 0.066, (y - 0.225) * 0.86 + (z + 0.02) * -0.50, (z + 0.035) * 0.86 + (y - 0.225) * 0.50, 0.026, 0.066, 0.150)
  const g = (z + 0.02) * 0.86 + (y - 0.225) * 0.5, v = (y - 0.225) * 0.86 - (z + 0.02) * 0.5
  w -= 0.0040 * (1 - 2 * abs(((v * 62 + g * 5) % 1 + 1) % 1 - 0.5)) * step(0.05, -0.05, g) + 0.004 * (1 - abs(sin(g * 90 + v * 40))) * step(-0.06, 0.05, g)
  d = smin(d, w, 0.012)
  for (const [i, L] of [[0, 0.20], [1, 0.185], [2, 0.165]]) d = min(d, max(cap(x, y, z, 0.050 - i * 0.014, 0.165 - i * 0.004, -0.09, 0.016 + 0.012 * i, 0.075 - i * 0.004, -0.14 - L, 0.018, 0.013), abs(y - 0.165 + (-0.09 - z) * 0.50 + i * 0.004) - 0.007))
  // legs and toes
  d = smin(d, cap(x, y, z, 0.036, 0.165, 0.010, 0.040, 0.085, 0.028, 0.030, 0.012), 0.014)
  d = smin(d, cap(x, y, z, 0.040, 0.085, 0.028, 0.042, 0.012, 0.020, 0.0075, 0.0070), 0.005)
  for (const [a, b] of [[-0.022, 0.058], [0, 0.068], [0.022, 0.058], [0, -0.042]]) { d = smin(d, cap(x, y, z, 0.042, 0.009, 0.020, 0.042 + a, 0.007, 0.020 + b, 0.0070, 0.0050), 0.004); d = min(d, cap(x, y, z, 0.042 + a, 0.008, 0.020 + b, 0.042 + a * 1.25, 0.001, 0.020 + b * 1.22, 0.0042, 0.0008)) }
  return max(d, y > 0.36 ? hypot(px, z - 0.088) - 0.043 : -9)
}
export const ravenPaint = (px, y, z) => (y < 0.088 ? T.beak : T.feather)
export const ravenHead = (px, y, z) => { // 0 is where the neck turns
  const x = abs(px)
  let d = ell(px, y - 0.036, z - 0.012, 0.041, 0.043, 0.056)
  d = smin(d, cap(px, y, z, 0, 0.020, 0.004, 0, -0.045, -0.006, 0.040, 0.050), 0.03)
  d -= 0.45 * feather(px, y, z, 130) + 0.0035 * step(0.0, -0.05, y) * (1 - abs(sin(px * 150 + y * 60)))
  d = smax(d, -ell(x - 0.041, y - 0.046, z - 0.032, 0.010, 0.0105, 0.012), 0.004)
  d = min(d, hypot(x - 0.0335, y - 0.046, z - 0.0320) - 0.0070)
  // upper beak, heavy and curved, with bristles over the nostrils
  const b = clamp((z - 0.05) / 0.092), cy = 0.040 - 0.010 * b - 0.026 * b * b * b, rr = mix(0.0185, 0.0020, Math.pow(b, 1.35))
  let k = max((hypot(px / 0.72, (y - cy) * (y > cy ? 1 : 1.5)) - rr), 0.03 - z, z - 0.142, cy - 0.0045 - 0.010 * (1 - b) * 0.25 - y)
  d = smin(d, k * 0.8, 0.003)
  return d
}
export const ravenJaw = (px, y, z) => { const b = clamp((z - 0.045) / 0.080), cy = 0.0335 - 0.006 * b, rr = mix(0.0130, 0.0016, Math.pow(b, 1.2)); return max(hypot(px / 0.80, y - cy) - rr, y - cy - 0.001, 0.025 - z, z - 0.126) * 0.85 }
export const ravenHeadPaint = (px, y, z) => (hypot(abs(px) - 0.0335, y - 0.046, z - 0.0320) < 0.0074 ? T.rune : z > 0.066 || (z > 0.054 && abs(px) < 0.012 && y < 0.05) ? T.beak : T.feather)

/* Gate of the north: two leaning beams that cross and end in dragon heads. y = 0 is the road. */
const knot = (u, v) => { const p = u * 2.1, a = abs(v - 0.21 * sin(p)), b = abs(v + 0.21 * sin(p)), c = abs(v - 0.34 * cos(p * 0.5 + 0.7)), o = 0.035 * sin(p * 0.5); return min(a - o, b + o, c + 0.02) }
const LEANX = 0.42
export const beam = (x, y, z) => { // along +y, origin at its foot, 9.4 long
  const L = 9.0, w = mix(0.62, 0.46, clamp(y / L)), dpt = mix(0.44, 0.34, clamp(y / L))
  let d = box(x, y - L / 2, z, w, L / 2, dpt, 0.05)
  const face = abs(z) - dpt
  if (abs(face) < 0.2 && y > 0.4 && y < L - 0.1) { const k = knot(y, x / w * 0.52); d = smax(d, -max(abs(k - 0.10) - 0.026, abs(face) - 0.060, abs(x) - w + 0.09), 0.020) }
  d -= 0.012 * (ridge(x * 5, y * 0.55, z * 5, 3) - 0.5)
  // shoes and straps of iron
  for (const [p, h] of [[0.30, 0.30], [3.1, 0.12], [6.2, 0.12], [8.7, 0.14]]) d = min(d, box(x, y - p, z, w + 0.045, h, dpt + 0.045, 0.03))
  // neck and head
  const n = (t) => [0.55 * sin(t * 1.9) * t, L + t * 2.1]
  let c = 9; for (let i = 0; i < 6; i++) { const [ax, ay] = n(i / 6), [bx, by] = n((i + 1) / 6); c = min(c, cap(x, y, z, ax, ay, 0, bx, by, 0, mix(0.44, 0.27, i / 6), mix(0.44, 0.27, (i + 1) / 6))) }
  const sc = 0.030 * abs(sin(y * 7.5 + abs(z) * 5)) * step(L, L + 0.5, y)
  d = smin(d, c - sc, 0.12)
  const hx = x - 0.55, hy = y - L - 2.05
  let h = smin(ell(hx - 0.10, hy, z, 0.42, 0.31, 0.27), cap(hx, hy, z, 0.35, 0.02, 0, 1.12, -0.10, 0, 0.20, 0.13), 0.12)
  h = smin(h, cap(hx, hy, z, 0.24, -0.26, 0, 0.98, -0.44, 0, 0.13, 0.075), 0.06) // lower jaw
  h = smin(h, hypot(hx - 1.13, hy - 0.05, (abs(z) - 0.06)) - 0.085, 0.04)
  h = smax(h, -(hypot(hx - 0.36, hy - 0.10, abs(z) - 0.27) - 0.085), 0.03); h = min(h, hypot(hx - 0.36, hy - 0.10, abs(z) - 0.215) - 0.062)
  for (const [tx, s] of [[0.98, 1], [0.80, 0.7], [0.64, 0.7]]) h = min(h, cap(hx, hy, abs(z), tx, -0.17, 0.085, tx + 0.02, -0.17 - 0.14 * s, 0.075, 0.034, 0.006))
  for (let i = 0; i < 4; i++) { const t = i / 3; h = smin(h, cap(hx, hy, abs(z), 0.10 - t * 0.35, 0.22 - t * 0.12, 0.12 + 0.04 * t, -0.42 - t * 0.25, 0.62 - t * 0.55, 0.20 + 0.10 * t, 0.075, 0.018), 0.05) } // mane
  return min(d, h)
}
export const beamPaint = (x, y, z) => { const L = 9.0, w = mix(0.62, 0.46, clamp(y / L)), dpt = mix(0.44, 0.34, clamp(y / L)); if (hypot(x - 0.91, y - L - 2.15, abs(z) - 0.215) < 0.070) return T.rune; for (const [p, h] of [[0.30, 0.30], [3.1, 0.12], [6.2, 0.12], [8.7, 0.14]]) if (abs(y - p) < h + 0.02 && (abs(x) > w + 0.012 || abs(z) > dpt + 0.012)) return T.gold; if (y > 0.4 && y < L - 0.1 && abs(z) < dpt - 0.030 && abs(z) > dpt - 0.2 && abs(x) < w - 0.09 && abs(knot(y, x / w * 0.52) - 0.10) < 0.030) return T.rune; return T.wood }
