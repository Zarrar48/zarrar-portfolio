import { abs, atan2, box, cap, clamp, cos, ell, exp, hypot, max, min, mix, noise, sin, smax, smin, step } from './lib.mjs'
import { T } from './paints.mjs'

/* Hands. A right hand: the wrist is 0, the fingers point down (-y), the palm looks
   along +z and the thumb lies at -x. Mirrored it is the left hand. */
const DEG = Math.PI / 180
const FINGERS = [ // knuckle, lengths, thickness
  { at: [-0.0300, -0.0900, -0.0010], len: [0.0430, 0.0265, 0.0200], r: 0.0098 },
  { at: [-0.0085, -0.0950, -0.0040], len: [0.0475, 0.0300, 0.0215], r: 0.0101 },
  { at: [0.0130, -0.0905, -0.0025], len: [0.0440, 0.0280, 0.0210], r: 0.0096 },
  { at: [0.0325, -0.0800, 0.0015], len: [0.0345, 0.0205, 0.0185], r: 0.0084 },
]
// spread and bend of every joint, in degrees
const POSES = {
  open: { fingers: [[-10, 8, 16, 8], [-1, 13, 20, 10], [7, 19, 24, 12], [17, 24, 26, 14]], thumb: [[-0.0190, -0.0200, 0.0090], [-0.0500, -0.0500, 0.0170], [-0.0730, -0.0730, 0.0250], [-0.0880, -0.0960, 0.0330]] },
  grip: { fingers: [[-3, 62, 86, 42], [0, 66, 88, 44], [2, 70, 88, 46], [5, 74, 86, 48]], thumb: [[-0.0190, -0.0200, 0.0100], [-0.0440, -0.0440, 0.0300], [-0.0420, -0.0610, 0.0580], [-0.0180, -0.0760, 0.0690]] },
}
const joints = ({ at, len }, [s, ...bend]) => {
  const out = [{ p: at }], a = s * DEG; let f = 0, p = at
  bend.forEach((b, i) => { f += b * DEG; const d = [sin(a) * cos(f), -cos(a) * cos(f), sin(f)]; p = p.map((v, k) => v + d[k] * len[i]); out.push({ p, d, b: [sin(a) * sin(f), -cos(a) * sin(f), -cos(f)], s: [cos(a), sin(a), 0] }) })
  return out
}
const nailAt = (x, y, z, tip, r, w = 1) => { // a thin curved plate on the back of the last joint
  const o = [0, 1, 2].map((k) => tip.p[k] - tip.d[k] * 0.0030 + tip.b[k] * (r * 0.80)), q = [x - o[0], y - o[1], z - o[2]], dot = (v) => q[0] * v[0] + q[1] * v[1] + q[2] * v[2]
  const u = dot(tip.s) / w, t = dot(tip.d), h = dot(tip.b) + u * u * 62
  return max(hypot(max(abs(u) - 0.0030, 0), max(abs(t) - 0.0048, 0)) - 0.0024, abs(h) - 0.0011)
}
export function hand(kind) {
  const pose = POSES[kind], bones = FINGERS.map((f, i) => ({ r: f.r, at: f.at, j: joints(f, pose.fingers[i]) })), th = pose.thumb
  const tEnd = (() => { const a = th[2], b = th[3], l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), d = b.map((v, k) => (v - a[k]) / l); let n = kind === 'open' ? [-0.62, 0.05, -0.55] : [-0.35, -0.10, 0.92]; const e = n[0] * d[0] + n[1] * d[1] + n[2] * d[2]; n = n.map((v, k) => v - d[k] * e); const m = hypot(...n); n = n.map((v) => v / m); return { p: b, d, b: n, s: [d[1] * n[2] - d[2] * n[1], d[2] * n[0] - d[0] * n[2], d[0] * n[1] - d[1] * n[0]] } })()
  const nails = (x, y, z) => { let d = nailAt(x, y, z, tEnd, 0.0088, 1.35); for (const b of bones) d = min(d, nailAt(x, y, z, b.j[3], b.r * 0.76, 1)); return d }
  const skin = (x, y, z) => {
    // palm: the bones from wrist to knuckles, the ball of the thumb and the heel of the hand
    let d = cap(x, y, z, 0, 0.030, 0, 0, -0.012, 0.001, 0.0245, 0.0225)
    d = smin(d, ell(x, y + 0.046, z - 0.001, 0.0350, 0.0470, 0.0125), 0.014)
    for (const { at, r } of bones) d = smin(d, cap(x, y, z, at[0] * 0.55, -0.022, -0.001, at[0], at[1] + 0.004, at[2], 0.0112, r * 1.10), 0.011)
    d = smin(d, ell(x + 0.0235, y + 0.0440, z - 0.0125, 0.0165, 0.0290, 0.0125), 0.012)
    d = smin(d, ell(x - 0.0235, y + 0.0480, z - 0.0100, 0.0125, 0.0330, 0.0115), 0.011)
    // tendons and knuckles on the back
    for (const { at } of bones) { d = smin(d, cap(x, y, z, at[0] * 0.42, -0.018, -0.0105, at[0], at[1] + 0.012, at[2] - 0.0085, 0.0020, 0.0026), 0.0065); d = smin(d, ell(x - at[0], y - at[1], z - at[2] + 0.0062, 0.0072, 0.0085, 0.0062), 0.006) }
    let near = 9
    for (const { j, r } of bones) {
      const w = [1, 0.90, 0.80, 0.68]; let f = 9
      for (let i = 0; i < 3; i++) f = smin(f, cap(x, y, z, ...j[i].p, ...j[i + 1].p, r * w[i], r * w[i + 1]), 0.0024)
      // pads under the bones, bony joints over them, and the folds inside each joint
      for (let i = 1; i < 4; i++) { const a = j[i - 1].p, b = j[i].p, m = a.map((v, k) => (v + b[k]) / 2 - j[i].b[k] * r * 0.24); f = smin(f, hypot(x - m[0], y - m[1], z - m[2]) - r * w[i] * 0.94, 0.0050) }
      for (let i = 1; i < 3; i++) { const p = j[i].p, b = j[i].b, k = r * w[i]; f = smin(f, hypot(x - p[0] - b[0] * k * 0.36, y - p[1] - b[1] * k * 0.36, z - p[2] - b[2] * k * 0.36) - k * 0.76, 0.0030); const q = [0, 1, 2].map((c) => p[c] - b[c] * k * 1.06), s = j[i].s; f = smax(f, -cap(x, y, z, q[0] - s[0] * k, q[1] - s[1] * k, q[2] - s[2] * k, q[0] + s[0] * k, q[1] + s[1] * k, q[2] + s[2] * k, 0.0006), 0.0022) }
      near = min(near, f)
    }
    d = smin(d, near, 0.0060)
    let t = smin(cap(x, y, z, ...th[0], ...th[1], 0.0150, 0.0122), cap(x, y, z, ...th[1], ...th[2], 0.0118, 0.0104), 0.0040)
    t = smin(t, cap(x, y, z, ...th[2], ...th[3], 0.0106, 0.0082), 0.0036)
    { const m = th[2].map((v, k) => (v + th[3][k]) / 2 - tEnd.b[k] * 0.0022); t = smin(t, hypot(x - m[0], y - m[1], z - m[2]) - 0.0102, 0.005) }
    d = smin(d, t, kind === 'open' ? 0.0120 : 0.0075)
    if (kind === 'open') { // the lines of the palm: soft folds, not cuts
      const fold = (ax, ay, bx, by, h) => { const t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)); return h * exp(-(((hypot(x - mix(ax, bx, t), y - mix(ay, by, t))) / 0.0013) ** 2)) }
      if (z > 0) d += max(fold(-0.0290, -0.0680, -0.0060, -0.0420, 0.0009), fold(-0.0060, -0.0420, 0.0000, -0.0160, 0.0009), fold(-0.0200, -0.0760, 0.0320, -0.0600, 0.0008), fold(-0.0260, -0.0640, 0.0220, -0.0470, 0.0007))
    }
    return d
  }
  return [(x, y, z) => { const d = skin(x, y, z); return d > 0.02 ? d : min(smax(d, -(nails(x, y, z) - 0.0007), 0.0004), nails(x, y, z)) }, (x, y, z) => (nails(x, y, z) < 0.0006 ? T.nail : T.skin)]
}

/* The forearm: elbow at 0, wrist at -y. A leather bracer with steel splints. */
export const L1 = 0.290, L2 = 0.255
const limbR = (y) => { const t = clamp(-y / L2); return [mix(0.0480, 0.0325, step(0.15, 1, t)) + 0.006 * exp(-(((t - 0.26) / 0.2) ** 2)), mix(0.0490, 0.0270, step(0.15, 1, t)) + 0.005 * exp(-(((t - 0.26) / 0.2) ** 2))] }
const round = (x, y, z, more = 0) => { const [a, b] = limbR(y); return (hypot(x / (a + more), z / (b + more)) - 1) * min(a, b) }
const bracer = (x, y, z) => {
  const top = -0.052 - 0.016 * cos(atan2(x, -z)), low = -0.232
  let leather = max(round(x, y, z) - 0.0085, y - top, low - y)
  leather = smax(leather, -(hypot(x / 1, (z - 0.05)) - 0.0065 - (abs(x) < 0.02 ? 0 : 9)), 0.002) // the lacing gap on the inside
  // splints on the back, ridged, riveted at both ends
  const a = atan2(x, -z), out = round(x, y, z) - 0.0085; let steel = 9
  for (const c of [-0.95, -0.32, 0.32, 0.95]) { const u = (a - c) * limbR(y)[0], half = 0.0088 - 0.020 * max(0, -0.10 - y) * 0.35, end = hypot(u, max(0, abs(y + 0.1425) - 0.066)); steel = min(steel, max(abs(u) - half, end - half * 1.02, abs(out - 0.0020 + abs(u) * 0.22) - 0.0026)); for (const p of [-0.082, -0.203]) steel = min(steel, hypot(u, y - p, out - 0.0040) - 0.0026) }
  let gold = min(max(abs(y - top + 0.006) - 0.0068, abs(out - 0.0010) - 0.0034), max(abs(y - low - 0.007) - 0.0078, abs(out - 0.0010) - 0.0034))
  gold = min(gold, max(abs(abs(y - low - 0.007) - 0.0070) - 0.0013, abs(out - 0.0022) - 0.0036), max(abs(abs(y - top + 0.006) - 0.0060) - 0.0013, abs(out - 0.0022) - 0.0036))
  let lace = 9
  for (let i = 0; i < 7; i++) { const c = -0.078 - i * 0.0215; lace = min(lace, cap(x, y, z, -0.012, c, limbR(c)[1] + 0.0098, 0.012, c - 0.0215, limbR(c - 0.0215)[1] + 0.0098, 0.0016), cap(x, y, z, 0.012, c, limbR(c)[1] + 0.0098, -0.012, c - 0.0215, limbR(c - 0.0215)[1] + 0.0098, 0.0016)) }
  return [leather, steel, gold, lace]
}
const sleeve = (x, y, z) => { // wool that bunches under the bracer and shows at the wrist
  const a = atan2(x, z), f = 0.0022 * sin(a * 7 + 40 * y) + 0.0018 * sin(y * 210 + 2 * sin(a * 3)) + 0.004 * (noise(x * 60, y * 60, z * 60) - 0.5)
  const top = max(min(max(round(x, y, z) - 0.0050 - f, y), hypot(x, y - 0.002, z) - 0.0535 - f), -0.085 - y), cuff = max(abs(round(x, y, z) - 0.0040 - 0.0020 * sin(a * 9 + 1)) - 0.0022, -0.2480 - 0.0025 * sin(a * 5) - y, y + 0.225)
  return min(top, cuff)
}
const couter = (x, y, z) => { // the cup over the elbow
  const p = hypot(x / 0.056, (y + 0.004) / 0.062, (z + 0.006) / 0.062), shell = max(abs((p - 1) * 0.057) - 0.0026, z - 0.004 + abs(y) * 0.25)
  const rib = max(hypot(max(0, abs((p - 1) * 0.057 - 0.0035) - 0.0016), x) - 0.0032, z + 0.012)
  return [min(shell, rib), max(abs((p - 1) * 0.057 - 0.0012) - 0.0036, abs(z - 0.001 + abs(y) * 0.25) - 0.0034), hypot(x, y + 0.004, z + 0.0690) - 0.0052]
}
const foreParts = (x, y, z) => { const [leather, steel, gold, lace] = bracer(x, y, z); return [[leather, T.leather], [steel, T.steel], [gold, T.gold], [lace, T.dark], [sleeve(x, y, z), T.wool]] }
const cupParts = (x, y, z) => { const [cup, rim, stud] = couter(x, y, z); return [[cup, T.steel], [rim, T.gold], [stud, T.gold]] }
const least = (list) => { let d = 9, m = 0; for (const [v, t] of list) if (v < d) { d = v; m = t } return [d, m] }
export const cup = [(x, y, z) => least(cupParts(x, y, z))[0], (x, y, z) => least(cupParts(x, y, z))[1]]
export const fore = [(x, y, z) => least(foreParts(x, y, z))[0], (x, y, z) => least(foreParts(x, y, z))[1]]

/* The upper arm: shoulder at 0, elbow at -y. A sleeve of mail over wool. */
const upperParts = (x, y, z) => {
  const t = clamp(-y / L1), a = atan2(x, z), r = mix(0.064, 0.0545, t) + 0.004 * exp(-(((t - 0.35) / 0.22) ** 2)), hang = 0.0026 * sin(a * 5 + y * 30) + 0.0030 * sin(y * 95 + 1.6 * sin(a * 2)) * step(0.3, 0.9, t)
  const q = (hypot(x, z) - r - hang) * 0.9, hem = -0.236 - 0.006 * abs(sin(a * 9))
  const ring = max(abs(q - 0.0015) - 0.0032, abs(y + 0.232) - 0.0048)
  const under = max(min(max((hypot(x, z) - 0.0495 - 0.0026 * sin(a * 6 + y * 80)) * 0.9, -L1 - y), hypot(x, y + L1, z) - 0.0505), y + 0.10)
  return [[max(abs(q) - 0.0030, y - 0.05, hem - y), T.mail], [ring, T.gold], [under, T.wool]]
}
export const upper = [(x, y, z) => least(upperParts(x, y, z))[0], (x, y, z) => least(upperParts(x, y, z))[1]]
