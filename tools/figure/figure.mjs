import { abs, box, cap, clamp, ell, fbm, floor, hypot, max, mix, min, noise, sin, cos, smax, smin, step, atan2, exp } from './lib.mjs'
// Materials: 1 steel, 2 gold, 3 cloak, 4 tunic, 5 dark, 6 eyes, 7 rock
export const T = { steel: 1, gold: 2, cloak: 3, tunic: 4, dark: 5, eye: 6 }
const HY = 1.70, HZ = 0.03, ca = cos(0.13), sa = sin(0.13)
const toHead = (x, y, z) => { const a = y - HY, b = z - HZ; return [x, a * ca + b * sa, -a * sa + b * ca] }
function mask(px, y, z) {
  const x = abs(px)
  let d = ell(x, y, z, 0.092, 0.135, 0.110)
  const pl = (a, b, c, o) => a * x + b * y + c * z - o
  const k = 0.010
  d = smax(d, pl(0.800, -0.10, 0.59, 0.0905), k)
  d = smax(d, pl(0.60, -0.62, 0.50, 0.1165), k)
  d = smax(d, pl(0.0, -0.72, 0.69, 0.1345), k)
  d = smax(d, pl(0.30, 0.50, 0.81, 0.1070), k)
  d = smax(d, pl(0.12, 0.05, 0.99, 0.1010), k)
  // sunken eyes under a heavy, slanted brow
  d = smax(d, -cap(x, y, z, 0.016, 0.004, 0.112, 0.064, 0.020, 0.092, 0.0165, 0.013), 0.012)
  d = smin(d, cap(x, y, z, 0.004, 0.020, 0.0985, 0.070, 0.049, 0.070, 0.0095, 0.006), 0.012)
  // nose
  d = smin(d, cap(x, y, z, 0, 0.018, 0.097, 0, -0.040, 0.111, 0.0075, 0.0125), 0.010)
  // cheekbones
  d = smin(d, cap(x, y, z, 0.030, -0.030, 0.092, 0.070, -0.004, 0.070, 0.008, 0.007), 0.016)
  // mouth plate and vents
  d = smax(d, -box(x, y + 0.080, z - 0.100, 0.031 - (y + 0.080) * 0.4, 0.0140, 0.0215, 0.003), 0.004)
  const s = abs(((x + 0.0055) % 0.011) - 0.0055)
  d = min(d, max(box(x, y + 0.080, z - 0.078, 0.032, 0.0160, 0.0085, 0.002), 0.0021 - s))
  // rivets
  for (const [a, b, c] of [[0.0745, 0.044, 0.062], [0.0705, -0.036, 0.058], [0.0425, -0.099, 0.074], [0.044, 0.086, 0.079]]) d = min(d, max(hypot(x - a, y - b) - 0.0042, d - 0.0024))
  // back of the head stays hidden in the hood
  return max(d, -z - 0.05)
}
// The mask comes in seven plates: crest, nose, two brows, two cheeks, jaw.
const side = (y) => (y > 0.046 ? 0.027 + (y - 0.052) * 0.24 : 0.0190 + max(0, -(y + 0.02)) * 0.25)
const jaw = (x) => -0.056 + 0.30 * max(0, x - 0.02)
const PL = {
  crest: (x, y) => max(0.046 - y, x - side(y)),
  nose: (x, y) => max(y - 0.046, -0.056 - y, x - side(y)),
  brow: (x, y) => max(0.010 - y, side(y) - x),
  cheek: (x, y) => max(y - 0.010, side(y) - x, jaw(x) - y),
  jaw: (x, y) => y - jaw(x),
}
export const plate = (name, dir) => (px, py, pz) => {
  const [a, y, z] = toHead(px, py, pz), x = abs(a), m = mask(a, y, z)
  let d = max(m, -(m + 0.0058), -z - 0.012)
  d = smax(d, -max(seg2(x, y, 0.0215, 0.0045, 0.0560, 0.0150, 0.0058, 0.0044), 0.04 - z), 0.002)
  d = smax(d, PL[name](x, y) + 0.0011, 0.0022)
  return dir ? max(d, -a * dir) : d
}
const seg2 = (x, y, ax, ay, bx, by, r1, r2) => cap(x, y, 0, ax, ay, 0, bx, by, 0, r1, r2)
export const platePaint = (px, py, pz) => { const [a, b, c] = toHead(px, py, pz); return inlay(a, b, c) < 0 ? T.gold : T.steel }
export const at = (x, y, z) => [x, HY + y * ca - z * sa, HZ + y * sa + z * ca]
const eyes = (px, y, z) => { const x = abs(px); return cap(x, y, z, 0.027, 0.0065, 0.0855, 0.052, 0.0150, 0.0745, 0.0072, 0.0048) }
const inlay = (x, y, z) => box(x, y - 0.088, z - 0.085, 0.0042 + (y - 0.088) * 0.05, 0.042, 0.03, 0.001)
function hood(x, y, z) {
  const a = atan2(x, z)
  const wob = noise(a * 1.7 + 5, y * 7, z * 5) - 0.5, wob2 = noise(x * 21 + 3, y * 17, z * 21) - 0.5
  const low = step(0.10, -0.20, y), back = step(0.06, -0.08, z)
  // long folds that gather at the neck, and creases that hang around the face
  const long = 1 - 2 * abs(sin(a * 4.5 + wob * 3.4 + y * 5)), drape = 1 - 2 * abs(sin((y + 0.5 * z) * 27 + abs(a) * 1.6 + wob * 5))
  const f = 0.0105 * long * (0.22 + low) * (0.45 + 0.55 * abs(sin(a * 0.5 + 0.3))) + 0.0062 * drape * back * step(-0.22, -0.02, y) + 0.009 * wob + 0.0035 * wob2
  let d = ell(x, y - 0.014, z + 0.032, 0.139, 0.188, 0.172)
  d = smin(d, ell(x * (1 + 0.6 * step(0.12, 0.2, y)), y - 0.140, z - 0.018, 0.058, 0.062, 0.122), 0.08)
  d = smin(d, ell(x, y - 0.02, z + 0.12, 0.085, 0.13, 0.11), 0.08)
  // drape onto the shoulders
  const t = clamp((-0.09 - y) / 0.17), rx = mix(0.125, 0.235, t * t), rz = mix(0.120, 0.170, t * t)
  const c = max((hypot(x / rx, (z + 0.02) / rz) - 1) * rz, y + 0.09, -0.26 - y)
  d = smin(d, c, 0.07) + f
  const shell = max(d, -(d + 0.0135))
  // the opening for the face, with a rolled edge
  const w = 0.094 - max(0, y - 0.02) * 0.34 + 0.004 * sin(y * 40 + 1) + 0.003 * sin(y * 71) * (x > 0 ? 1 : -1), e = (hypot(x / w, (y + 0.006) / 0.150) - 1) * 0.095
  const cutter = max(e, 0.012 - z)
  let h = smax(shell, -cutter, 0.006)
  h = min(h, max(hypot(e - 0.003, max(abs(d + 0.005) - 0.004, 0)) - 0.0085, 0.0 - z))
  return h
}
const lerpT = (tab, y) => { for (let i = 1; i < tab.length; i++) if (y >= tab[i][0]) { const p = tab[i - 1], q = tab[i], t = clamp((y - q[0]) / (p[0] - q[0])); return [mix(q[1], p[1], t), mix(q[2], p[2], t)] } return [tab.at(-1)[1], tab.at(-1)[2]] }
const CL = [[1.53, 0.10, 0.10], [1.47, 0.205, 0.150], [1.41, 0.262, 0.182], [1.32, 0.296, 0.205], [1.05, 0.325, 0.235], [0.7, 0.385, 0.30], [0.3, 0.50, 0.41], [0.08, 0.62, 0.53], [-0.02, 0.76, 0.67]]
const edge = (y) => [mix(0.95, 0.30, step(0.85, 1.36, y)) + 0.10 * step(0.6, 0, y), mix(0.62, 0.26, step(0.7, 1.36, y)) + 0.05 * sin(y * 5)] // where the cloak stops: right hand side, left hand side
const sway = (y) => { const k = max(0, 1.42 - y); return [0.115 * k * k, -0.13 * k * k] }
let lastEdge = 1
function cloak(x, y, z) {
  const [sx, sz] = sway(y); x -= sx; z -= sz
  const [rx, rz] = lerpT(CL, y), th = atan2(x / rx, z / rz)
  const A = mix(0.012, 0.115, step(1.42, 0.05, y))
  const q = th + 0.12 * sin(th * 3 + y * 1.7) + 0.05 * noise(th * 3 + 9, y * 2, 1)
  const fold = 0.55 * (1 - 2 * abs(sin(q * 5.5 + 0.6))) + 0.30 * sin(q * 17 + 1 + y * 1.1) + 0.2 * sin(q * 29 - y * 2.2)
  const rr = hypot(x / rx, z / rz)
  const d = (rr - 1 - A * fold) * min(rx, rz) / (1 + A * 1.6)
  let s = abs(d) - 0.0085
  const [er, el] = edge(y), side = th < 0 ? -th - er : th - el // positive on cloth
  lastEdge = side * rx
  s = smax(s, -lastEdge * 0.8, 0.006)
  s = max(s, y - 1.50, 0.006 + 0.02 * sin(th * 7) - y)
  return s
}
function mantle(x, y, z) { // a short cape over the shoulders
  const t = clamp((1.52 - y) / 0.26), [rx, rz] = [mix(0.13, 0.330, Math.pow(t, 0.62)), mix(0.115, 0.232, Math.pow(t, 0.62))]
  const th = atan2(x / rx, z / rz), wb = noise(th * 2.3 + 4, y * 6, 2) - 0.5, f = t * (0.042 * (1 - 2 * abs(sin(th * 5.5 + wb * 3))) + 0.026 * sin(th * 17 + wb * 6) + 0.012 * sin(th * 37 + y * 30)) + 0.03 * wb
  const d = (hypot(x / rx, (z + 0.004) / rz) - 1 - f) * rz
  const hem = y - (1.285 + 0.045 * abs(th) * 0.55 + 0.010 * sin(th * 13))
  let s = max(abs(d) - 0.0085, y - 1.53, -hem)
  return smax(s, -(abs(th) - 0.13 - t * 0.17) * rx * 0.8, 0.006)
}
function armour(x, y, z) {
  const ax = abs(x)
  const k = clamp((y - 0.93) / 0.45), rx = mix(0.146, 0.192, step(0.1, 0.8, k)), rz = mix(0.112, 0.140, step(0.2, 0.8, k))
  let d = (hypot(x / rx, z / rz) - 1) * rz
  d = smax(d, y - 1.44, 0.05); d = max(d, 0.92 - y)
  d = smin(d, ell(ax - 0.075, y - 1.30, z - 0.085, 0.085, 0.075, 0.055), 0.03)
  if (y < 1.235 && y > 1.0) { const b = abs((((y - 0.02 * ax) * 22) % 1) - 0.5) / 22; d = max(d, 0.0045 - b + 0.0) } // bands
  d = max(d, 0.0035 - ax - (y < 1.23 ? 1 : 0))
  return d
}
const belt = (x, y, z) => min(max((hypot(x / 0.160, z / 0.126) - 1) * 0.126, abs(y - 0.955) - 0.026), box(x, y - 0.955, z - 0.128, 0.038, 0.034, 0.013, 0.006))
function tunic(x, y, z) {
  const t = clamp((0.95 - y) / 0.52), rx = mix(0.150, 0.235, t), rz = mix(0.118, 0.185, t), th = atan2(x / rx, z / rz)
  const d = (hypot(x / rx, z / rz) - 1 - 0.10 * t * (sin(th * 11 + sin(th * 3)) * 0.7 + 0.5 * sin(th * 19))) * rz * 0.85
  return max(abs(d) - 0.008, y - 0.955, 0.42 + 0.02 * sin(th * 5) - y)
}
function legs(x, y, z) {
  const ax = abs(x), s = x > 0 ? 0.03 : -0.02
  let d = cap(ax, y, z, 0.085, 0.92, 0, 0.115, 0.50, 0.035 + s, 0.085, 0.062)
  d = min(d, cap(ax, y, z, 0.115, 0.50, 0.035 + s, 0.130, 0.12, s, 0.060, 0.046))
  d = smin(d, ell(ax - 0.115, y - 0.51, z - 0.055 - s, 0.055, 0.062, 0.042), 0.012)
  d = smin(d, max(ell(ax - 0.137, y - 0.03, z - 0.055 - s, 0.058, 0.085, 0.140), -y), 0.03)
  return max(d, -(abs(((y * 9) % 1) - 0.5) / 9) + 0.003 - (y > 0.42 ? 1 : 0) * 0 - 0.002 * 0, -y)
}
const E = [-0.300, 1.075, 0.10], W = [-0.165, 1.110, 0.365]
function arm(x, y, z) {
  let d = cap(x, y, z, -0.215, 1.35, 0.0, ...E, 0.062, 0.050)
  d = smin(d, ell(x + 0.300, y - 1.075, z - 0.095, 0.058, 0.055, 0.058), 0.01)
  let f = cap(x, y, z, ...E, ...W, 0.053, 0.036)
  const t = ((x - E[0]) * (W[0] - E[0]) + (y - E[1]) * (W[1] - E[1]) + (z - E[2]) * (W[2] - E[2])) / 0.0897
  f = max(f - 0.008 * step(0.42, 0.12, t), 0.003 - abs(((t * 5) % 1) - 0.5) * 0.06)
  d = min(d, f)
  // open palm
  const hx = x - W[0] - 0.008, hy = y - W[1] - 0.012, hz = z - W[2] - 0.055
  let h = box(hx, hy + hx * 0.10, hz, 0.043, 0.0135, 0.050, 0.013)
  for (const [i, L] of [[-1.5, 0.036], [-0.5, 0.043], [0.5, 0.041], [1.5, 0.032]]) {
    const a = i * 0.0205, s = i * 0.006
    h = smin(h, cap(hx, hy, hz, a, 0.002, 0.045, a + s, 0.012, 0.045 + L, 0.0112, 0.0100), 0.004)
    h = min(h, cap(hx, hy, hz, a + s, 0.012, 0.045 + L, a + s * 1.6, 0.044, 0.050 + L * 1.62, 0.0100, 0.0068))
  }
  h = smin(h, cap(hx, hy, hz, 0.036, 0.000, -0.020, 0.074, 0.018, 0.012, 0.0145, 0.0115), 0.012)
  h = min(h, cap(hx, hy, hz, 0.074, 0.018, 0.012, 0.082, 0.050, 0.036, 0.0110, 0.0072))
  return smin(d, h, 0.012)
}
const clasp = (px, y, z) => { const x = abs(px) - 0.112, b = y - 1.408, r = hypot(x, b), a = atan2(x, b), face = z - 0.190 + 0.35 * x * x / 0.03 + 0.25 * x
  let d = max(r - 0.030 - 0.0012 * sin(a * 12), abs(face) - 0.0065 + 0.0022 * step(0.021, 0.024, r) - 0.0012 * abs(sin(a * 6)) * (r < 0.021 ? 1 : 0))
  return min(d, hypot(r, face - 0.006) - 0.0085) }
const chain = (x, y, z) => { const t = clamp(abs(x) / 0.112), Y = 1.368 + 0.034 * t * t, Z = 0.222 - 0.030 * t * t, k = x * 95, link = floor(k), u = (k - link - 0.5) / 95, odd = link & 1; const p = hypot(u * 0.62, odd ? y - Y : z - Z), q = odd ? z - Z : y - Y; return abs(x) > 0.108 ? 9 : hypot(p - 0.0042, q) - 0.0017 }

const skull = (x, y, z) => { const [a, b, c] = toHead(x, y, z); return min(hood(a, b, c), max(ell(a, b, c + 0.05, 0.110, 0.155, 0.095), c + 0.030)) }
export function headMap(x, y, z) { let d = y > 1.36 ? skull(x, y, z) : 9; if (y < 1.60) for (const [f] of list) d = min(d, f(x, y, z)); return d }
export function headPaint(x, y, z) { if (y < 1.60) { const s = y > 1.36 ? skull(x, y, z) : 9; let d = 9; for (const [f] of list) d = min(d, f(x, y, z)); if (d < s) return bodyPaint(x, y, z) } const [a, b, c] = toHead(x, y, z); return hood(a, b, c) < 0.006 ? T.cloak : T.dark }
const list = [[mantle, T.cloak], [cloak, T.cloak], [armour, T.steel], [belt, T.gold], [tunic, T.tunic], [legs, T.steel], [arm, T.steel], [clasp, T.gold], [chain, T.gold]]
export function bodyMap(x, y, z) { let d = 9; for (const [f] of list) d = min(d, f(x, y, z)); if (y > 1.36) d = min(d, skull(x, y, z)); return d }
export function bodyPaint(x, y, z) { let d = 9, m = 3; for (const [f, t] of list) { const v = f(x, y, z); if (v < d) { d = v; m = t } } if (m === T.cloak && d === cloak(x, y, z) && y > 0.02) { cloak(x, y, z); if (lastEdge < 0.019 && lastEdge > 0.005) return T.gold } return m }

// The armour as loose pieces, for the hall where it is put on.
export const kit = {
  chest: [(x, y, z) => min(armour(x, y, z), clasp(x, y, z), chain(x, y, z)), (x, y, z) => (min(clasp(x, y, z), chain(x, y, z)) < armour(x, y, z) ? T.gold : T.steel), [-0.24, 0.90, -0.17], [0.24, 1.46, 0.26], 0.0036, 16000],
  belt: [(x, y, z) => min(belt(x, y, z), max(tunic(x, y, z), 0.62 - y)), (x, y, z) => (belt(x, y, z) < tunic(x, y, z) ? T.gold : T.tunic), [-0.27, 0.60, -0.22], [0.27, 1.0, 0.22], 0.0045, 9000],
  arm: [arm, () => T.steel, [-0.38, 1.0, -0.09], [-0.03, 1.45, 0.52], 0.0036, 16000],
  legs: [legs, () => T.steel, [-0.22, -0.01, -0.12], [0.22, 1.02, 0.22], 0.0050, 14000],
  cape: [cloak, (x, y, z) => { cloak(x, y, z); return y > 0.02 && lastEdge < 0.019 && lastEdge > 0.005 ? T.gold : T.cloak }, [-0.95, -0.03, -1.05], [1.15, 1.52, 0.62], 0.0085, 14000],
}

export const parts = list.map(([f, t], i) => [f, t, ['mantle', 'cloak', 'armour', 'belt', 'tunic', 'legs', 'arm', 'clasp', 'chain'][i]])
