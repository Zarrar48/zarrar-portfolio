import { abs, atan2, box, cap, clamp, cos, ell, floor, hypot, max, min, mix, noise, ridge, sin, smax, smin, step } from './lib.mjs'

/* Wolves: one of stone that sits and keeps watch, and a head of oak for the arms of the
   throne. The head looks along +z. One unit is about the length of its skull. */

const rand = (n) => { const s = sin(n * 127.1 + 31.7) * 43758.5453; return s - floor(s) }
// Locks of fur that lie over each other. u: across them, v: down the way they grow, one
// lock wide and one long. Every strand of them starts at its own height.
const locks = (u, v) => {
  let best = 0
  for (const shift of [0, 0.5]) {
    const U = u + shift + 0.22 * sin(v * 2.1 + shift * 9), i = floor(U), V = v + rand(i * 3.1 + shift * 77) , f = V - floor(V), c = abs(U - i - 0.5) * 2, w = 1 - 0.92 * f ** 1.6
    if (c < w) best = max(best, (1 - (c / w) ** 2) * (0.35 + 0.65 * (1 - f)) * step(0, 0.10, f) + 0.12 * (1 - f))
  }
  return best
}
const ear = (X, Y, Z, [bx, by, bz], [tx, ty, tz], wide) => {
  const dx = tx - bx, dy = ty - by, dz = tz - bz, l = hypot(dx, dy, dz), t = ((X - bx) * dx + (Y - by) * dy + (Z - bz) * dz) / (l * l), k = clamp(t)
  // across: outwards and a little back. deep: to the front.
  const px = X - bx - dx * k, py = Y - by - dy * k, pz = Z - bz - dz * k, a = px * 0.86 - pz * 0.42 - py * 0.16, b = px * 0.42 + pz * 0.86 + py * 0.1, w = wide * (1 - k ** 1.35) * (0.80 + 0.65 * k * (1 - k) * 2) + 0.006
  const out = (hypot(a / w, b / (w * 0.55)) - 1) * w * 0.55, hollow = (hypot(a / (w * 0.74), (b - w * 0.42) / (w * 0.52)) - 1) * w * 0.52
  return max(smax(out, -hollow, 0.012), (t - 1) * l * 0.6)
}
export const EYE = [0.132, 0.118, 0.318, 0.050]
/* watch: ears up, and it shows its teeth. Otherwise they lie back, for a hand to rest on. */
export function head(x, Y, Z, watch) {
  const X = abs(x), t = clamp((Z - 0.20) / 0.74), gape = watch ? 0.115 : 0.018
  let d = ell(X, Y - 0.095, Z + 0.06, 0.285, 0.265, 0.335) // the skull
  d = smin(d, ell(X - 0.185, Y + 0.015, Z - 0.13, 0.115, 0.115, 0.20), 0.10) // cheekbones
  // The muzzle: narrow on top, with lips that hang over at the sides
  d = smin(d, cap(X, Y, Z, 0, 0.115, 0.24, 0, 0.030, 0.900, 0.130, 0.074), 0.085)
  d = smin(d, cap(X, Y, Z, 0.082, -0.030, 0.26, 0.052, -0.052, 0.865, 0.108, 0.064), 0.055)
  const under = -0.118 + 0.020 * sin(t * 6.5) - 0.050 * step(0.75, 1, 1 - t)
  // The lower jaw, and the gap between the two
  const drop = gape * clamp((Z - 0.12) / 0.62), jaw = smin(cap(X, Y, Z, 0.095, -0.165, 0.10, 0.036, -0.158 - gape * 0.92, 0.790, 0.082, 0.046), cap(X, Y, Z, 0, -0.200, 0.12, 0, -0.176 - gape * 0.95, 0.780, 0.090, 0.046), 0.05)
  d = smax(d, under - Y, 0.014)
  d = smin(d, jaw, 0.012 + 0.10 * step(0.34, 0.12, Z))
  if (!watch) d = smax(d, -max(abs(Y - under + 0.006) - 0.010, 0.26 - Z, 0.030 - X * 0.2 - 0.02), 0.014)
  // Folds of a snarl, over the lip
  if (watch) d -= 0.010 * step(0.42, 0.60, Z) * step(0.86, 0.72, Z) * step(-0.05, 0.05, Y) * abs(sin(Z * 34 + Y * 13))
  // Nose
  d = smin(d, ell(X, Y - 0.032, Z - 0.955, 0.082, 0.060, 0.052), 0.018)
  d = smax(d, -cap(X, Y, Z, 0.040, 0.020, 1.030, 0.066, 0.032, 0.965, 0.021, 0.011), 0.010)
  d = smax(d, -max(X - 0.006, abs(Y + 0.035) - 0.05, 0.95 - Z), 0.008)
  // Eyes set deep under the brows, almond shaped
  d = smin(d, cap(X, Y, Z, 0.050, 0.215, 0.315, 0.205, 0.190, 0.205, 0.046, 0.040), 0.045)
  const ex = X - EYE[0], ey = Y - EYE[1], ez = Z - EYE[2], slant = ey - ex * 0.42
  d = smax(d, -ell(ex - 0.004, slant, ez - 0.030, 0.066, 0.040, 0.055), 0.016)
  d = min(d, max(hypot(ex, ey, ez) - EYE[3], abs(slant) - 0.034))
  d = smin(d, cap(X, Y, Z, 0.072, 0.128, 0.372, 0.198, 0.170, 0.262, 0.013, 0.012), 0.010)
  d = smin(d, cap(X, Y, Z, 0.076, 0.086, 0.378, 0.190, 0.106, 0.280, 0.012, 0.010), 0.012)
  // Ears
  const E = watch ? ear(X, Y, Z, [0.190, 0.265, -0.085], [0.262, 0.700, -0.150], 0.150) : ear(X, Y, Z, [0.200, 0.225, -0.140], [0.315, 0.300, -0.560], 0.125)
  d = smin(d, E, 0.035)
  // Ruffs of fur that stand off its cheeks
  for (let i = 0; i < 6; i++) { const a = i / 5, back = 0.02 * rand(i); d = smin(d, cap(X, Y, Z, 0.235 - 0.05 * a, 0.10 - 0.25 * a, -0.02 + 0.05 * a, 0.395 - 0.13 * a + back, 0.02 - 0.42 * a, -0.27 + 0.07 * a, 0.082, 0.010), 0.035) }
  // Teeth
  if (watch) {
    let e = min(cap(X, Y, Z, 0.058, -0.085, 0.838, 0.064, -0.232, 0.852, 0.0235, 0.005), cap(X, Y, Z, 0.043, -0.215 - gape * 0.6, 0.775, 0.050, -0.118 - gape * 0.25, 0.800, 0.0200, 0.005))
    for (let i = 0; i < 5; i++) { const z = 0.42 + i * 0.075; e = min(e, cap(X, Y, Z, 0.088 - i * 0.006, -0.095, z, 0.090 - i * 0.006, -0.165 - 0.012 * (i & 1), z + 0.008, 0.021, 0.006), cap(X, Y, Z, 0.074 - i * 0.006, -0.165 - gape * clamp((z - 0.12) / 0.62), z + 0.035, 0.074 - i * 0.006, -0.125 - gape * 0.62 * clamp((z - 0.12) / 0.62), z + 0.040, 0.019, 0.005)) }
    for (let i = 0; i < 2; i++) e = min(e, cap(X, Y, Z, 0.012 + i * 0.022, -0.085, 0.885, 0.012 + i * 0.022, -0.140, 0.893, 0.011, 0.004), cap(X, Y, Z, 0.010 + i * 0.019, -0.215 - gape * 0.72, 0.818, 0.010 + i * 0.019, -0.165 - gape * 0.72, 0.824, 0.010, 0.004))
    d = min(d, e, max(ell(X, Y + 0.165 + drop * 0.86, Z - 0.52, 0.056, 0.022, 0.25), 0.2 - Z)) // and a tongue
  }
  // Short hair on the face, long behind the cheeks
  const long = step(0.16, -0.16, Z), soft = step(0.62, 0.30, Z) * step(0.0, 0.03, d + 0.03)
  return d - soft * (0.006 + 0.034 * long) * locks(atan2(X, Y + 0.05) * (3.4 + 1.6 * long), -Z * (5.2 - 1.8 * long) - 0.8 * abs(Y))
}

// The head on the end of an arm. Its neck runs into the beam behind it.
export const warg = (x, y, z) => {
  const X = abs(x), r = mix(0.300, 0.335, step(-0.2, -1.1, z)), n = max(box(x, y + 0.055, z + 0.62, r, r * 0.80, 0.62, 0.22), z + 0.08), lock = locks(atan2(X, y + 0.05) * 3.2 + 3, -z * 2.5)
  return smin(head(x, y, z, false), n - 0.055 * lock * step(-0.10, -0.24, z), 0.10) * 0.72
}
// Oak, and stones of light for its eyes
export const wargPaint = (x, y, z) => (hypot(abs(x) - EYE[0], y - EYE[1], z - EYE[2]) < EYE[3] + 0.006 && z > EYE[2] + 0.004 ? 6 : 10)
// Which way the grain runs, for the oak: to the front.
export const wargMore = () => [1, 0.35]

/* The one that sits. About 1.8 high, on a block with runes along its edge. */
const HEAD = [1.335, 0.205, 0.335]
export function wolf(px, y, z) {
  const x = abs(px), Y = y - 0.27
  let d = min(box(px, y - 0.095, z - 0.02, 0.43, 0.105, 0.68, 0.025), box(px, y - 0.235, z - 0.02, 0.375, 0.045, 0.62, 0.018)) + 0.010 * (ridge(px * 5, y * 5, z * 5, 3) - 0.6)
  if (y < 0.24 && y > 0.02) { const u = abs(px) > 0.40 ? z : px, k = u / 0.105, f = (k - floor(k) - 0.5) * 0.105, i = floor(k), slope = (rand(i + 40) - 0.5) * 1.3, rune = min(abs(f) - 0.0065, abs(f - (y - 0.105) * slope * 0.7 - 0.012) - 0.0060); d = max(d, -max(rune, abs(y - 0.100) - 0.052, min(abs(abs(px) - 0.430), abs(abs(z - 0.02) - 0.680)) - 0.011)) }
  // Back, ribs and a deep chest
  let b = cap(px, Y, z, 0, 0.300, -0.270, 0, 0.850, -0.015, 0.195, 0.195)
  b = smin(b, ell(px, Y - 0.640, z - 0.055, 0.190, 0.290, 0.205), 0.10)
  b = smin(b, ell(px, Y - 0.760, z - 0.165, 0.150, 0.235, 0.135), 0.09)
  b = smin(b, ell(x - 0.130, Y - 0.740, z - 0.085, 0.085, 0.195, 0.125), 0.05) // shoulders
  // Hind legs, folded: thigh, knee, and a long foot on the ground
  b = smin(b, ell(x - 0.165, Y - 0.235, z + 0.115, 0.108, 0.225, 0.255), 0.05)
  b = smin(b, cap(x, Y, z, 0.205, 0.225, 0.070, 0.222, 0.100, -0.130, 0.090, 0.052), 0.04)
  let paw = cap(x, Y, z, 0.225, 0.052, -0.160, 0.222, 0.046, 0.175, 0.046, 0.044)
  // Forelegs: straight, lean, with a bone at the wrist
  b = smin(b, cap(x, Y, z, 0.140, 0.560, 0.085, 0.122, 0.300, 0.165, 0.074, 0.052), 0.05)
  b = smin(b, cap(x, Y, z, 0.122, 0.320, 0.160, 0.116, 0.090, 0.225, 0.050, 0.043), 0.03)
  b = smin(b, ell(x - 0.117, Y - 0.150, z - 0.200, 0.049, 0.045, 0.050), 0.02)
  const toes = (cx, cz, k) => { let e = ell(x - cx, Y - 0.048, z - cz, 0.060 * k, 0.048, 0.078 * k); for (let i = 0; i < 4; i++) { const u = (i - 1.5) * 0.0315 * k, w = cz + (0.072 - 0.013 * abs(i - 1.5) ** 1.5) * k; e = smin(e, ell(x - cx - u, Y - 0.032, z - w, 0.0185 * k, 0.031, 0.036 * k), 0.007); e = min(e, cap(x, Y, z, cx + u, 0.026, w + 0.026 * k, cx + u * 1.04, 0.009, w + 0.056 * k, 0.0082, 0.003)) } return e }
  paw = min(smin(paw, toes(0.222, 0.215, 1.0), 0.02), toes(0.116, 0.262, 1.06))
  b = smin(b, paw, 0.022)
  b = smin(b, cap(px, Y, z, 0, 0.840, 0.045, 0, 1.205, 0.150, 0.205, 0.158), 0.09) // the neck, in its mane
  // The tail comes round its side and lies on the ground
  let tail = 9; { const p = [[0.02, 0.150, -0.440], [0.20, 0.095, -0.470], [0.345, 0.080, -0.330], [0.365, 0.075, -0.130], [0.340, 0.066, 0.060]], r = [0.070, 0.088, 0.092, 0.074, 0.022]; for (let i = 0; i < 4; i++) tail = min(tail, cap(px, Y, z, ...p[i], ...p[i + 1], r[i], r[i + 1])) }
  // Its coat: long on the neck and the chest, short on the legs
  const a = atan2(px, z - 0.05 + 0.10 * (Y - 0.6)), mane = step(0.44, 0.74, Y) * step(1.52, 1.30, Y), body = step(0.10, 0.26, Y) * step(0.86, 0.62, Y)
  if (b < 0.09) {
    const drift = 0.35 * noise(px * 5, Y * 4, z * 5)
    b -= 0.042 * mane * locks(a * 3.9 + drift, -Y * 5.0 + 0.5 * cos(a * 2)) + 0.017 * body * locks(a * 6.5 + drift, -Y * 7.5)
    b -= 0.0035 * abs(sin(a * 46 + Y * 9 + drift * 6)) * step(0.05, 0.12, Y)
  }
  b = min(b, tail - 0.020 * locks(atan2(px - 0.33, Y - 0.08) * 2.2, z * 6 + px * 4) * step(0.35, 0.1, abs(z + 0.2)))
  b = smin(b, head(px / HEAD[2], (Y - HEAD[0]) / HEAD[2], (z - HEAD[1]) / HEAD[2], true) * HEAD[2] * 0.8, 0.028)
  return min(d, b - 0.0025 * (ridge(px * 14, y * 14, z * 14, 2) - 0.6)) * 0.78
}
// Where it has hair, and which way it grows: 0 down, 1 to the back.
export const wolfMore = (px, y, z) => { const Y = y - 0.27; return Y < 0.03 ? [0, 0] : [step(0.03, 0.12, Y) * step(0.50, 0.38, z) * (Y > 1.15 ? step(0.30, 0.20, z - 0.1) : 1), Y > 1.12 ? 1 : 0] }
