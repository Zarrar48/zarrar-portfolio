import { abs, atan2, box, cap, clamp, cos, ell, exp, fbm, floor, hypot, max, min, mix, noise, PI, sin, smax, smin, step } from './lib.mjs'
import { T } from './paints.mjs'
const least = (list) => { let d = 9, m = 0; for (const [v, t] of list) if (v < d) { d = v; m = t } return [d, m] }
const part = (f) => [(x, y, z) => least(f(x, y, z))[0], (x, y, z) => least(f(x, y, z))[1]]
const seg = (x, y, ax, ay, bx, by, r1, r2 = r1) => cap(x, y, 0, ax, ay, 0, bx, by, 0, r1, r2)

/* The chest: a breastplate over three bands of steel, over mail, over wool. */
const shape = (x, y, z) => { // the man under it
  const k = clamp((y - 0.93) / 0.45), rx = mix(0.140, 0.186, step(0.05, 0.85, k)), rz = mix(0.104, 0.128, step(0.15, 0.8, k))
  let d = (hypot(x / rx, (z + 0.006) / rz) - 1) * rz
  d = smin(d, ell(abs(x) - 0.074, y - 1.295, z - 0.070, 0.082, 0.070, 0.052), 0.045)
  return smax(d, y - 1.455 + 0.55 * max(0, abs(x) - 0.06), 0.045)
}
// The tree on the breastplate, as lines in gold
const TREE = [[0, 1.222, 0, 1.318, 0.0052, 0.0036], [0, 1.262, 0.030, 1.290, 0.0036, 0.0028], [0.030, 1.290, 0.052, 1.288, 0.0028, 0.0018], [0, 1.284, 0.024, 1.316, 0.0032, 0.0025], [0.024, 1.316, 0.044, 1.326, 0.0025, 0.0016], [0, 1.306, 0.014, 1.338, 0.0028, 0.0016], [0, 1.232, 0.022, 1.216, 0.0040, 0.0028], [0.022, 1.216, 0.046, 1.224, 0.0028, 0.0018], [0, 1.226, 0.012, 1.204, 0.0036, 0.0018]]
const emblem = (x, y) => { const a = abs(x); let d = abs(hypot(a, y - 1.272) - 0.078) - 0.0030; if (a < 0.08) for (const [ax, ay, bx, by, r, q] of TREE) d = min(d, seg(a, y, ax, ay, bx, by, r, q)); return d }
const collar = (x, y, z) => { const t = clamp((1.600 - y) / 0.15), rx = mix(0.0735, 0.118, t ** 1.4), rz = mix(0.0745, 0.108, t ** 1.4), q = (hypot(x / rx, (z + 0.006) / rz) - 1) * 0.074, a = atan2(x, z), top = 1.588 - 0.050 * exp(-((a / 0.62) ** 2)), gap = abs(x) - 0.010 - 0.16 * max(0, y - 1.500)
  const open = max(gap, -z), leather = smax(max(abs(q) - 0.0042, y - top, 1.440 - y), -open, 0.003), rim = max(hypot(max(0, abs(q) - 0.0034), y - top + 0.001) - 0.0040, -open + 0.002)
  return [leather, rim] }
const torsoParts = (x, y, z) => {
  const ax = abs(x), s = shape(x, y, z), out = []
  // breastplate: pointed at the bottom, cut out for neck and arms
  const low = y - (1.172 + 0.32 * ax * ax * 10 * 0.35 + 0.05 * ax), neck = -(hypot(x / 0.092, (y - 1.500) / 0.105) - 1) * 0.09, arm = -(hypot((ax - 0.232) / 0.070, (y - 1.355) / 0.125) - 1) * 0.07, edge = max(-low, neck, arm)
  const ridge = 0.0062 * exp(-((x / 0.016) ** 2)) * step(1.17, 1.22, y) * (z > 0 ? 1 : 0), em = z > 0 && y > 1.15 && y < 1.39 && ax < 0.1 ? emblem(x, y) : 9
  let plate = smax(abs(s - 0.0080 - ridge * (em < 0.09 ? 0.25 : 1)) - 0.0034, edge, 0.0022); if (z < -0.02 && y > 1.40) plate = max(plate, 1.40 - y)
  out.push([plate, T.steel])
  out.push([max(hypot(max(0, abs(s - 0.0095) - 0.0030), edge + 0.0040) - 0.0050, -9), T.gold])
  if (em < 9) out.push([smax(em, abs(s - 0.0105) - 0.0036, 0.0012), T.gold])
  for (let i = 0; i < 9; i++) { const u = (i - 4) * 0.036, v = 1.172 + 1.12 * u * u + 0.05 * abs(u) + 0.0150; if (z > 0) out.push([hypot(x - u, y - v, s - 0.0120) - 0.0036, T.steel]) }
  // bands below it, each one over the next
  const q = (1.196 + 0.55 * ax * ax - y) / 0.058, n = floor(q), t = q - n
  if (y < 1.21) { const lip = 0.0055 * t, band = smax(abs(s - 0.0015 - lip) - 0.0026, y - 1.20, 0.002); out.push([max(band, n > 3 ? 9 : -9, 0.955 - y), T.steel]); if (n >= 0 && n < 4) out.push([max(hypot(max(0, abs(s - 0.0068) - 0.0018), (t - 0.95) * 0.058) - 0.0024, 0.95 - y), T.gold]); if (n >= 0 && n < 4) out.push([hypot(ax - 0.112, (t - 0.62) * 0.058, s - 0.0070) - 0.0040, T.gold]) }
  // mail and wool under it, up to the neck
  out.push([smax(s - 0.0015, 0.945 - y, 0.004), T.mail])
  const f = 0.0030 * sin(atan2(x, z) * 9 + y * 60) + 0.006 * (noise(x * 40, y * 40, z * 40) - 0.5)
  out.push([max(ell(x, y - 1.452, z + 0.006, 0.158, 0.088, 0.118) + f, y - 1.545), T.wool])
  const [c, rim] = collar(x, y, z); out.push([c, T.leather], [rim, T.gold])
  return out
}
export const torso = part(torsoParts)
export const trunk = (x, y, z) => { // the quick version, for cloth to fall on
  let d = shape(x, y, z) - 0.012
  d = min(d, ell(x, y - 1.44, z, 0.23, 0.10, 0.14)); d = min(d, max((hypot(x / 0.166, z / 0.131) - 1) * 0.131, abs(y - 0.950) - 0.036))
  return d
}
export const solid = (x, y, z) => min(trunk(x, y, z), legs[0](x, y, z))

/* A broad belt with a round buckle and plaques. */
const BX = 0.1575, BZ = 0.1215
const beltParts = (x, y, z) => {
  const q = (hypot(x / BX, (z + 0.004) / BZ) - 1) * BZ, Y = y - 0.952 + 0.006 * z / BZ, a = atan2(x / BX, (z + 0.004) / BZ), out = [[max(abs(q) - 0.0058, abs(Y) - 0.0330) , T.leather]]
  out.push([max(abs(q - 0.0020) - 0.0064, abs(abs(Y) - 0.0315) - 0.0032), T.gold])
  const w = a / 0.349, i = Math.round(w), u = (w - i) * 0.349 * 0.150
  if (abs(i) > 0) { const pl = box(u, Y, q - 0.0072, 0.0150, 0.0185, 0.0030, 0.002), kn = min(abs(hypot(u, Y) - 0.0090) - 0.0016, hypot(u, Y) - 0.0040); out.push([min(pl, max(kn, abs(q - 0.0110) - 0.0022)), T.gold]) }
  const bz = z + 0.004 - BZ - 0.0060 + x * x * 2.2, r = hypot(x, Y), th = atan2(x, Y), leaf = 0.0480 + 0.0012 * cos(th * 16)
  out.push([max(r - leaf, abs(bz) - 0.0060 + 0.0030 * step(0.030, 0.046, r)), T.gold])
  // three loops that run through each other around the stone
  for (let k = 0; k < 3; k++) { const c = k * 2.0944, px = sin(c) * 0.0165, py = cos(c) * 0.0165; out.push([hypot(hypot(x - px, Y - py) - 0.0165, bz - 0.0075 - 0.0016 * sin(3 * (atan2(x - px, Y - py) - c))) - 0.0026, T.gold]) }
  out.push([hypot(hypot(r - 0.0405, 0), bz - 0.0066) - 0.0030, T.gold], [ell(x, Y, bz - 0.0070, 0.0102, 0.0102, 0.0078), T.rune])
  return out
}
export const belt = part(beltParts)

/* Legs: wool trousers, wrapped shins, boots of leather. */
const legParts = (x, y, z) => {
  const s = x > 0 ? 1 : -1, ax = abs(x), dz = s > 0 ? 0.040 : -0.022, toe = 0.24
  const kx = 0.112, fx = 0.132
  let thigh = cap(ax, y, z, 0.080, 0.93, -0.004, kx, 0.500, 0.028 + dz, 0.090, 0.066)
  const wr = 0.0040 * sin(y * 95 + 3 * sin(atan2(ax - 0.1, z) * 2)) * exp(-(((y - 0.50) / 0.10) ** 2)) + 0.006 * (noise(x * 24, y * 22, z * 24) - 0.5)
  thigh = smin(thigh, cap(ax, y, z, kx, 0.500, 0.028 + dz, fx, 0.100, dz - 0.006, 0.0610, 0.0430), 0.020)
  thigh = smin(thigh, ell(ax - 0.122, y - 0.345, z - dz + 0.022, 0.054, 0.095, 0.056), 0.03) + wr
  // foot turned outwards
  const c = cos(toe), si = sin(toe), X0 = ax - fx, Z0 = z - dz, X = X0 * c - Z0 * si, Z = X0 * si + Z0 * c
  let boot = cap(X, y, Z, 0, 0.330, -0.010, 0, 0.085, -0.012, 0.0660, 0.0480)
  boot = smin(boot, cap(X, y, Z, 0, 0.060, -0.022, 0, 0.044, 0.105, 0.0460, 0.0340), 0.035)
  boot = smin(boot, ell(X - 0.004, y - 0.034, Z - 0.118, 0.0440, 0.0360, 0.0560), 0.030)
  boot += 0.0030 * sin(y * 120 + 5 * X) * exp(-(((y - 0.125) / 0.045) ** 2)) * step(-0.03, 0.03, Z)
  boot = max(boot, y - 0.340, -y + 0.002)
  const sole = max(min(hypot(X / 0.0470, (Z - 0.108) / 0.0780) - 1, hypot(X / 0.0400, (Z + 0.020) / 0.0560) - 1, max(abs(X) - 0.0360, abs(Z - 0.04) - 0.07) * 20) * 0.04, abs(y - 0.0080) - 0.0085)
  // straps that cross on the shin, a band under the knee, a rim of fleece
  const a = atan2(X, Z + 0.012), pitch = 0.074, w1 = abs(((y / pitch + a / (2 * PI)) % 1 + 1) % 1 - 0.5) * pitch, w2 = abs(((y / pitch - a / (2 * PI) + 0.5) % 1 + 1) % 1 - 0.5) * pitch
  const strap = max(abs(boot - 0.0022) - 0.0028, min(w1, w2) - 0.0070, abs(y - 0.215) - 0.088), cuff = max(abs(boot - 0.003) - 0.0046, abs(y - 0.306) - 0.0100), fleece = (hypot((hypot(X, Z + 0.010) - 0.0680) / 1.05, (y - 0.338) / 1.4) - 0.0145 - 0.012 * (fbm(x * 70, y * 70, z * 70, 2) - 0.4)) * 0.75
  const buckle = max(abs(max(abs(X), abs(y - 0.306)) - 0.0130) - 0.0026, abs(boot - 0.0085) - 0.0030, -Z)
  return [[max(thigh, 0.20 - y), T.wool], [boot, T.leather], [sole, T.dark], [strap, T.dark], [cuff, T.leather], [fleece, T.fur], [buckle, T.gold]]
}
export const legs = part(legParts)

/* The staff: a branch of ash as tall as the king and more, bound with gold and
   carved with runes. Its roots at the top hold a stone. y = 0 is the ground. */
export const TALL = 2.10
const bend = (y) => [0.010 * sin(y * 2.1 + 0.4) + 0.004 * sin(y * 5.3), 0.008 * sin(y * 1.7 + 2.0) + 0.003 * sin(y * 6.1 + 1)]
const G0 = bend(1.26) // straight where the hand holds it
const claws = [0, 1, 2, 3, 4].map((i) => { const a = i * 1.2566 + 0.35, r = (R, y, t = 0) => [sin(a + t) * R, y, cos(a + t) * R]; const p = [r(0.010, 1.800), r(0.030, 1.865, 0.25), r(0.0560, 1.930, 0.55), r(0.0600, 1.995, 0.85), r(0.0410, 2.050, 1.15), r(0.0170 + 0.008 * (i % 2), 2.078 + 0.018 * (i % 3), 1.5)]; return p })
const staffParts = (x, y, z) => {
  const [bx, bz] = bend(min(y, 1.8)), X = x - (bx - G0[0]), Z = z - (bz - G0[1]), a = atan2(X, Z), r = hypot(X, Z), out = []
  const rad = mix(0.0148, 0.0205, step(0.1, 1.75, y)) + 0.0022 * (fbm(a * 1.2 + 4, y * 5, 2, 3) - 0.4) + 0.0060 * step(1.72, 1.86, y) + 0.0040 * exp(-(((y - 0.62) / 0.03) ** 2)) * (1 + sin(a)) * 0.5 + 0.0050 * exp(-(((y - 1.545) / 0.035) ** 2)) * (1 + sin(a + 2)) * 0.5
  const held = step(0.10, 0.075, abs(y - 1.26)), groove = 0.0030 * exp(-(((((a / (2 * PI) + y * 3.4) % 1 + 1) % 1 - 0.5) / 0.055) ** 2)) * (1 - held) * step(0.20, 0.26, y) * step(1.70, 1.64, y)
  out.push([smax((r - mix(rad, 0.0185, held) + groove) * 0.85, max(0.03 - y, y - 1.845), 0.004), T.wood])
  if (held > 0) out.push([max(abs(r - 0.0180 - 0.0011 * abs(sin(y * 330 + a))) - 0.0016, abs(y - 1.26) - 0.088), T.leather]) // where the hand lies
  out.push([max(r - mix(0.004, 0.0195, clamp(y / 0.10)), y - 0.115, -y), T.steel])
  for (const [p, h, R] of [[0.118, 0.0060, 0.0215], [1.160, 0.0060, 0.0230], [1.360, 0.0060, 0.0230], [1.700, 0.0075, 0.0262], [1.790, 0.0075, 0.0285]]) out.push([max(hypot(max(0, r - R + 0.003), max(0, abs(y - p) - h)) - 0.0032, 0.012 - r), T.gold])
  // a sleeve of gold with runes cut through it
  if (y > 1.68 && y < 1.81) { const n = 7, u = ((a / (2 * PI)) * n % 1 + 1) % 1 - 0.5, id = floor((a / (2 * PI)) * n + 9) % n, U = u * 0.0235, V = (y - 1.745) , c = min(abs(U) - 0.0012, 9), cut = max(min(max(c, abs(V) - 0.026), seg(U, V, 0, 0.026 - (id % 3) * 0.010, 0.0085, 0.014 - (id % 3) * 0.010, 0.0012), seg(U, V, 0, (id % 2) * 0.012 - 0.004, id % 2 ? 0.0085 : -0.0085, (id % 2) * 0.012 - 0.016, 0.0012)), -9)
    out.push([smax(max(abs(r - 0.0245) - 0.0022, abs(V) - 0.042), -cut, 0.0008), T.gold], [max(abs(r - 0.0230) - 0.0012, abs(V) - 0.040), T.rune]) }
  // roots that close around the stone
  if (y > 1.76) { let d = 9; for (const p of claws) for (let i = 0; i < 5; i++) d = smin(d, cap(x - (bx - G0[0]), y, z - (bz - G0[1]), ...p[i], ...p[i + 1], mix(0.0135, 0.0030, i / 5), mix(0.0135, 0.0030, (i + 1) / 5)), 0.005); out.push([d - 0.0016 * sin(y * 240 + a * 3) * 0.5, T.wood])
    // the stone: a long crystal
    const Y = y - 1.985; let c = -9; for (let i = 0; i < 6; i++) { const n = i * 1.0472 + 0.3, u = X * sin(n) + Z * cos(n); c = max(c, u - 0.0300, u * 0.80 + abs(Y) * 0.60 - 0.0470 - (Y < 0 ? 0.004 : 0)) } out.push([c, T.rune]) }
  return out
}
export const staff = part(staffParts)
