import { abs, cap, clamp, cos, ell, fbm, hypot, max, min, mix, noise, PI, ridge, sin, smax, smin, step } from './lib.mjs'
// What lies out in the open, between the places: isles of rock that hang in the air, a
// gate of stone, a needle, and the serpent of the sea.

// A piece of land that was torn out: about one unit to every side, one and a half down.
// On top a bed where a brook runs to the edge, and an outcrop; the sides are beds of stone
// that broke off unevenly; the root is a bundle of spires.
const spot = (i, k) => { const s = sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }
export const RUN = { crag: PI * 0.30, shelf: PI * 0.75 } // the way the brook goes
// How far a point lies from the middle of the brook, and how far down it
export const brook = (x, z, run) => { const q = x * sin(run) + z * cos(run); return [abs(x * cos(run) - z * sin(run) + 0.055 * sin(q * 7.5) * step(0.2, 0.5, q)), q] }
const isle = (x, y, z, k, long = 1, deep = 1.55, run = 0) => {
  const X = x / long, r = hypot(X, z), a = Math.atan2(X, z), n = noise(X * 1.7 + k * 9, k, z * 1.7)
  // Broken straight in some places, bitten into in others
  const bite = ridge(sin(a) * 1.5 + k * 3, cos(a) * 1.5 + k, k, 3), crack = ridge(sin(a) * 4.3 + k, cos(a) * 4.3 + 5, y * 0.55 + k, 3)
  const R = 0.71 + 0.34 * (n - 0.35) + 0.26 * (bite - 0.62), t = r / R
  // The top
  const [w, q] = brook(x, z, run), wet = step(0.10, 0.025, w) * step(0.20, 0.32, q), pond = step(0.17, 0.09, hypot(w * 1.1, q - 0.33))
  const out = spot(3, k) * 6.283, side = X * sin(out) + z * cos(out), hump = step(0.30, 0.62, side + 0.30 * (noise(x * 2.1 + k, 8, z * 2.1) - 0.5)) * step(1.02, 0.80, t)
  const cut = ridge(x * 2.6 + k, y * 0.7, z * 2.6, 4)
  let top = 0.15 * (noise(x * 2.1 + k, 3, z * 2.1) - 0.5) + 0.035 * (fbm(x * 7, k, z * 7, 3) - 0.45) + hump * (0.13 + 0.42 * max(0, cut - 0.42)) - 0.06 * step(0.80, 1.05, t)
  top = mix(top, min(top, 0.01) - 0.03, max(wet, pond) * 0.9) - 0.030 * wet - 0.022 * pond
  // Beds of stone, each with its own edge, tilted a little
  const tilt = y + 0.10 * x * sin(k * 5) + 0.09 * z * cos(k * 3) + 0.05 * (noise(x * 1.5, y, z * 1.5 + k) - 0.5), lay = tilt * 7.4 + 60, bed = Math.floor(lay), f = lay - bed
  const jut = (i) => 0.105 * (noise(sin(a) * 2.6 + i * 3.7, cos(a) * 2.6 + k, i * 1.9) - 0.5) + 0.05 * (spot(i, k) - 0.5), ledge = mix(jut(bed), jut(bed + 1), step(0.80, 1.0, f)) + 0.018 * sin(f * PI)
  const cliff = r - (R + ledge - 0.10 * (crack - 0.55) - 0.16 * step(-0.12, -0.75, y) * (1 - 0.5 * n))
  // The root: spires of different length that hang from the slab
  let root = 0.20 + 0.10 * n
  for (let i = 0; i < 7; i++) {
    const b = spot(i, k + 20) * 6.283, far = i ? 0.20 + 0.36 * spot(i, k + 21) : 0.05, wide = i ? 0.26 + 0.16 * spot(i, k + 22) : 0.48, long_ = i ? 0.32 + 0.46 * spot(i, k + 23) ** 1.4 : 0.92
    const e = hypot(X - sin(b) * far, z - cos(b) * far) / wide * (1 + 0.42 * (ridge(x * 3.4 + i, y * 1.1, z * 3.4 + k, 3) - 0.6))
    root = smax(root, deep * long_ * max(0, 1 - e) ** 0.82, 0.10)
  }
  const rr = ridge(x * 2.4 + k * 5, y * 0.9 + k, z * 2.4, 5) - 0.6
  const under = -(y + root * (1 - 0.35 * step(0.7, 1.05, t)) + 0.20 * rr + 0.45 * ledge)
  let d = smax((y - top) * 0.92, under * 0.44, 0.03)
  return smax(d, cliff * 0.72, 0.028)
}
export const crag = (x, y, z) => isle(x, y, z, 1, 1, 1.7, RUN.crag) * 0.74
export const shelf = (x, y, z) => isle(x, y, z, 2.3, 1.5, 1.15, RUN.shelf) * 0.70

// A gate: wind and water ate the middle out of a wall of rock.
export function arch(x, y, z) {
  const ground = isle(x, y, z * 1.25, 4.1, 1.75, 1.1)
  const a = Math.atan2(y - 0.02, x), rr = ridge(x * 2.1 + 3, y * 2.1, z * 2.1 + 6, 5) - 0.6, n = fbm(x * 1.7, y * 1.7 + 5, z * 1.7, 3) - 0.45
  const foot = abs(cos(a)) ** 1.6, R = 0.92 + 0.10 * n + 0.05 * sin(a * 3 + 1), q = hypot(x, (y - 0.02) * 0.92) - R
  let d = hypot(q * mix(1.0, 0.82, foot), z * mix(1.05, 0.80, foot)) - (0.185 + 0.13 * foot + 0.05 * sin(a * 2 + 0.6)) - 0.20 * rr
  d = max(d, -0.20 - y)
  return smin(ground, d * 0.7, 0.14) * 0.72
}

// A needle, 3 high, with a place on top where a bird can stand
export function needle(x, y, z) {
  const rr = ridge(x * 2.4 + 9, y * 0.8, z * 2.4, 5) - 0.6, lean = 0.10 * sin(y * 0.9), px = x - lean, r = hypot(px, z)
  const wide = y > 0 ? mix(0.52, 0.19, step(0, 2.75, y) ** 0.8) + 0.05 * step(2.45, 2.90, y) : 0.50 * max(0, 1 + y / 2.0) ** 0.8
  let d = (r - wide - 0.16 * rr * (1 - 0.5 * step(2.2, 2.9, y)) - 0.03 * sin(y * 7 + x * 3)) * 0.72
  d = smax(d, y - 2.98 - 0.03 * noise(x * 7, 1, z * 7), 0.03)
  d = smin(d, isle(x * 0.9, (y + 0.05) * 1.1, z * 0.9, 6.7, 1, 1.7) * 0.8, 0.10)
  return d * 0.72
}

/* The serpent. It looks along +z, its neck comes from below and behind. The head is about
   one unit long. */
const spine = (x, y, z, ax, ay, az, bx, by, bz, r, bow = 0) => { // a thorn that bends
  const mx = (ax + bx) / 2, my = (ay + by) / 2 + bow, mz = (az + bz) / 2
  return min(cap(x, y, z, ax, ay, az, mx, my, mz, r, r * 0.66), cap(x, y, z, mx, my, mz, bx, by, bz, r * 0.66, r * 0.10))
}
export function wyrm(x, y, z) {
  const p = abs(x)
  // Skull and upper jaw: broad behind, a long wedge in front
  const t = clamp((z - 0.05) / 0.78), w = mix(0.235, 0.105, t ** 0.85) + 0.035 * step(0.62, 0.80, z), h = mix(0.155, 0.066, t ** 0.8)
  let d = ell(x, y - 0.03, z + 0.02, 0.255, 0.185, 0.30)
  d = smin(d, (hypot(max(0, p - w * 0.55), (y - 0.030 - 0.045 * (1 - t)) * 1.05, max(0, z - 0.80, 0.0 - z)) - h) * 0.85, 0.09)
  d = smin(d, cap(p, y, z, 0.105, 0.128, 0.40, 0.232, 0.172, 0.02, 0.028, 0.066), 0.030) // brow, that hangs over the eye
  d = smin(d, cap(p, y, z, 0.225, 0.180, 0.06, 0.300, 0.255, -0.16, 0.050, 0.012), 0.03)
  for (let i = 0; i < 6; i++) { const s = i / 5, q = mix(0.68, 0.16, s); d = smin(d, spine(p, y, z, mix(0.030, 0.105, s), mix(0.100, 0.175, s), q, mix(0.034, 0.125, s), mix(0.150, 0.245, s), q - 0.060, mix(0.016, 0.024, s)), 0.018) }
  d = smin(d, cap(p, y, z, 0.0, 0.115, 0.52, 0.0, 0.165, 0.05, 0.026, 0.045), 0.06) // ridge of the nose
  d = smin(d, ell(p - 0.075, y - 0.085, z - 0.775, 0.046, 0.036, 0.060), 0.03) // nostrils
  d = smax(d, -ell(p - 0.090, y - 0.100, z - 0.812, 0.017, 0.013, 0.030), 0.012)
  d = smax(d, -ell(p - 0.215, y - 0.078, z - 0.185, 0.050, 0.030, 0.062), 0.020) // where the eye lies
  d = min(d, ell(p - 0.182, y - 0.076, z - 0.180, 0.034, 0.024, 0.042))
  d = smin(d, cap(p, y, z, 0.190, 0.020, 0.30, 0.255, 0.020, 0.02, 0.018, 0.046), 0.035) // cheekbone
  d = smin(d, cap(p, y, z, 0.205, -0.055, -0.03, 0.115, -0.030, 0.62, 0.050, 0.026), 0.03) // lip
  // Lower jaw, open
  const J = (a) => { const s = clamp((z + 0.05) / 0.80), jy = mix(-0.115, -0.335, s ** 1.1), jw = mix(0.185, 0.070, s ** 0.9); return (hypot(max(0, p - jw * 0.6), (y - jy) * 1.15, max(0, z - 0.70, -0.06 - z)) - mix(0.070, 0.036, s) * a) * 0.85 }
  d = smin(d, J(1), 0.035)
  d = smin(d, cap(p, y, z, 0.185, -0.02, -0.10, 0.150, -0.19, 0.06, 0.085, 0.060), 0.05) // the hinge
  d = smax(d, -ell(x, y + 0.115, z - 0.36, 0.098, 0.050 + 0.10 * clamp(z / 0.7), 0.46), 0.03) // the mouth
  // Neck
  d = smin(d, cap(x, y, z, 0, -0.03, -0.12, 0, -0.16, -0.52, 0.200, 0.215), 0.07)
  d = smin(d, cap(x, y, z, 0, -0.16, -0.52, 0, -0.42, -0.86, 0.215, 0.235), 0.05)
  // Skin that lies in folds, thicker on the neck and at the corner of the mouth
  d += 0.012 * (ridge(x * 5 + 2, y * 9, z * 5, 3) - 0.6) + 0.007 * step(-0.10, -0.34, z) * sin(z * 52 + y * 34)
  // Teeth
  for (let i = 0; i < 7; i++) { const s = i / 6, q = mix(0.70, 0.12, s), a = mix(0.072, 0.158, s ** 0.8), l = (i === 1 ? 0.175 : i === 3 ? 0.105 : 0.070) * (1 - 0.3 * s), jy = mix(-0.300, -0.150, s) ; d = min(d, cap(p, y, z, a, -0.030, q, a * 0.96, -0.030 - l, q + 0.018, i === 1 ? 0.026 : 0.019, 0.003)); if (i < 6) d = min(d, cap(p, y, z, a * 0.86, jy, q - 0.055, a * 0.86, jy + l * 0.85, q - 0.045, 0.014, 0.003)) }
  // Thorns that sweep back, webs between them, and a beard of short ones
  const T = [[0.150, 0.165, -0.10, 0.300, 0.420, -0.640, 0.050, 0.05], [0.215, 0.060, -0.12, 0.470, 0.150, -0.560, 0.042, 0.03], [0.205, -0.060, -0.10, 0.430, -0.120, -0.430, 0.034, 0.02], [0.060, 0.205, -0.08, 0.075, 0.430, -0.420, 0.034, 0.03]]
  for (const q of T) d = smin(d, spine(p, y, z, ...q), 0.028)
  const web = (a, b) => { const u = clamp((-0.10 - z) / 0.36), ax = mix(a[0], a[3], u * 0.8), ay = mix(a[1], a[4], u * 0.8) + 0.03 * sin(u * PI), bx = mix(b[0], b[3], u * 0.8), by = mix(b[1], b[4], u * 0.8) + 0.02 * sin(u * PI), len = hypot(bx - ax, by - ay), f = clamp(((p - ax) * (bx - ax) + (y - ay) * (by - ay)) / (len * len)), sag = 0.035 * sin(f * PI), q = hypot(p - mix(ax, bx, f) + sag * 0.5, y - mix(ay, by, f) + sag * 0.3); return max(q - 0.010, z + 0.09, -0.46 + 0.10 * sin(f * PI) - z) * 0.8 }
  d = smin(d, min(web(T[0], T[1]), web(T[1], T[2])), 0.014)
  for (let i = 0; i < 4; i++) { const q = 0.52 - i * 0.15; d = smin(d, spine(p, y, z, 0.045 + i * 0.022, -0.335 + i * 0.045, q, 0.060 + i * 0.03, -0.440 + i * 0.030, q - 0.10, 0.020, 0), 0.016) }
  // Along the neck
  for (let i = 0; i < 4; i++) { const s = i / 3, ay = 0.165 - 0.27 * s, az = -0.22 - 0.56 * s; d = smin(d, spine(x, y, z, 0, ay, az, 0, ay + 0.17, az - 0.15, 0.030, 0.02), 0.02) }
  return max(d, -(z * 0.795 + y * 0.607 + 0.93)) * 0.72
}
// 1 scales, 2 horn and teeth, 3 eye, 4 inside of the mouth
export const wyrmPaint = (x, y, z) => {
  const p = abs(x)
  if (ell(p - 0.182, y - 0.076, z - 0.180, 0.038, 0.028, 0.046) < 0 && p > 0.17) return 3
  const T = [[0.150, 0.165, -0.10, 0.300, 0.420, -0.640, 0.050, 0.05], [0.215, 0.060, -0.12, 0.470, 0.150, -0.560, 0.042, 0.03], [0.205, -0.060, -0.10, 0.430, -0.120, -0.430, 0.034, 0.02], [0.060, 0.205, -0.08, 0.075, 0.430, -0.420, 0.034, 0.03]]
  if (z < -0.14 && T.some((q) => spine(p, y, z, ...q) < 0.004)) return 2
  if (z > 0.02 && z < 0.76 && p < 0.17) { const s = clamp((0.70 - z) / 0.58), a = mix(0.072, 0.158, s ** 0.8); if (y < -0.035 && y > mix(-0.285, -0.150, s) && abs(p - a * 0.93) < 0.024) return 2; if (p < a - 0.012 && y < 0.02 && y > mix(-0.330, -0.170, s)) return 4 }
  return 1
}
