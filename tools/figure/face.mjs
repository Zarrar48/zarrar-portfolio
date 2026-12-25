import { abs, box, cap, clamp, ell, fbm, hypot, max, min, mix, noise, ridge, sin, cos, smax, smin, step, atan2, exp } from './lib.mjs'
// Zarrar's face, measured from the portrait: 1 px = 0.4257 mm, y = 0 on the eye line.
const bump = (v, a, b) => exp(-(((v - a) / b) ** 2))
// Where the hair ends: over the forehead, down the temples, and never on the ears.
export const hairline = (x) => 0.0665 - 0.054 * (min(x, 0.074) / 0.07) ** 5 + 0.002 * sin(x * 160)
// 2D distance to the hair on the face, negative inside
const seg = (x, y, ax, ay, bx, by, r1, r2) => cap(x, y, 0, ax, ay, 0, bx, by, 0, r1, r2)
export const brow = (x, y) => min(seg(x, y, 0.0105, 0.0148, 0.030, 0.0198, 0.0046, 0.0056), seg(x, y, 0.030, 0.0198, 0.047, 0.0178, 0.0056, 0.0038), seg(x, y, 0.047, 0.0178, 0.0570, 0.0122, 0.0038, 0.0020))
const EDGE = [[-0.015, 0.0705], [-0.025, 0.0668], [-0.035, 0.0622], [-0.0450, 0.0560], [-0.0550, 0.0487], [-0.0650, 0.0415], [-0.0750, 0.0360], [-0.0850, 0.0275], [-0.0920, 0.0190], [-0.0975, 0.0100], [-0.099, -0.02]]
export function beard(x, y) { // cheek line, soul patch, moustache
  let e = 0; for (let i = 1; i < EDGE.length; i++) if (y >= EDGE[i][0] || i === EDGE.length - 1) { const [y0, a] = EDGE[i - 1], [y1, b] = EDGE[i]; e = mix(a, b, clamp((y - y0) / (y1 - y0))); break }
  return min(max((e - x) * 0.75, y + 0.012, -0.134 + 11 * x * x - y), lipHair(x, y))
}
export function lipHair(x, y) {
  const soul = seg(x, y, 0, -0.0905, 0, -0.104, 0.0098, 0.017)
  const tash = max(min(seg(x, y, 0.0080, -0.0560, 0.0195, -0.0612, 0.0062, 0.0058), seg(x, y, 0.0195, -0.0612, 0.0300, -0.0712, 0.0056, 0.0024)), 0.0010 - x)
  return min(soul, tash)
}
export const lips = (x, y) => max(abs(x) - 0.0215, y - (-0.0640 - 0.0012 * bump(x, 0, 0.003) + 0.0008 * bump(x, 0.006, 0.004) - 0.0055 * (x / 0.0215) ** 2), -(y - (-0.0808 + 0.0100 * (x / 0.0215) ** 2)))

/* The ear, in millimetres on its own plane: u to the back, v up, w outwards. */
const loop = (pts, n) => Array.from({ length: n }, (_, i) => { const m = pts.length, t = (i / n) * m, k = Math.floor(t), f = t - k, p = [-1, 0, 1, 2].map((o) => pts[(k + o + m) % m]); return [0, 1].map((c) => 0.5 * (2 * p[1][c] + (p[2][c] - p[0][c]) * f + (2 * p[0][c] - 5 * p[1][c] + 4 * p[2][c] - p[3][c]) * f * f + (3 * p[1][c] - p[0][c] - 3 * p[2][c] + p[3][c]) * f ** 3)) })
const RIM = loop([[-10, 8], [-10.5, 18], [-6, 27], [3, 31], [12, 28.5], [17.5, 20], [18, 8], [14.5, -5], [9.5, -16], [4.5, -25], [-2.5, -29], [-8, -25.5], [-9.5, -16], [-9.5, -4]], 48)
const rim2 = (u, v) => { let d = 1e9, s = 1; for (let i = 0, j = RIM.length - 1; i < RIM.length; j = i++) { const [ax, ay] = RIM[i], [bx, by] = RIM[j], ex = bx - ax, ey = by - ay, wx = u - ax, wy = v - ay, t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey)), dx = wx - ex * t, dy = wy - ey * t; d = min(d, dx * dx + dy * dy); const c1 = v >= ay, c2 = v < by, c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s } return s * Math.sqrt(d) }
const line = (u, v, w, pts, r) => { let d = 1e9; for (let i = 1; i < pts.length; i++) d = min(d, cap(u, v, w, ...pts[i - 1], ...pts[i], r[i - 1], r[i])); return d }
const HELIX = [[-3.5, 1.5, -1.5], [-8.5, 6, 0.6], [-10, 16, 2.2], [-5.6, 25.4, 3.2], [3, 29.2, 3.8], [11.6, 26.8, 4], [16.2, 19.4, 4], [16.6, 8, 3.8], [13.6, -4, 3.4], [9.6, -13.5, 2.6]], HR = [1.5, 2, 2.3, 2.5, 2.5, 2.5, 2.5, 2.3, 2, 1.4]
const ANTI = [[9.6, 17.5, 0.6], [10.4, 9, 1.9], [9.6, 0, 2.2], [6.2, -9, 2], [0.8, -14.8, 2], [-3.2, -15.4, 2.2]], AR = [1.4, 2.2, 2.5, 2.5, 2.3, 2]
const CRUS = [[10, 11, 1.4], [4.5, 16.4, 0.4], [-3, 18, -0.6]], CR_ = [2, 1.7, 1.1]
const OX = 0.0705, OY = -0.0265, OZ = -0.0030, UU = [0.64, 0.05, -0.767], VV = [0.03, 0.985, -0.170]
const norm = (q) => q.map((c) => c / hypot(...q)), Uu = norm(UU), Vd = VV[0] * Uu[0] + VV[1] * Uu[1] + VV[2] * Uu[2], Vv = norm(VV.map((c, i) => c - Vd * Uu[i])), Ww = [Vv[1] * Uu[2] - Vv[2] * Uu[1], Vv[2] * Uu[0] - Vv[0] * Uu[2], Vv[0] * Uu[1] - Vv[1] * Uu[0]].map((c) => -c)
export function ear(x, y, z) {
  const X = x - OX, Y = y - OY, Z = z - OZ, far = hypot(X, Y, Z); if (far > 0.052) return far - 0.044
  const u = (X * Uu[0] + Y * Uu[1] + Z * Uu[2]) * 1000, v = (X * Vv[0] + Y * Vv[1] + Z * Vv[2]) * 1000, w = (X * Ww[0] + Y * Ww[1] + Z * Ww[2]) * 1000
  const e = rim2(u, v), deep = -1.2 + 1.5 * step(-9, 0, e) // hollow in the middle
  let d = smax(e + 0.6, abs(w - deep) - 1.25, 1.2)
  d = smin(d, line(u, v, w, HELIX, HR), 1.3)
  d = smax(d, -line(u, v, w, HELIX.slice(3).map(([a, b, c]) => [a * 0.80 + 0.8, b * 0.86 + 0.6, c + 0.4]), HR.map((r) => r * 0.42)), 1.2) // the groove along the rim
  d = smin(d, line(u, v, w, ANTI, AR), 1.6)
  d = smin(d, line(u, v, w, CRUS, CR_), 1.5)
  d = smax(d, -ell(u + 0.6, v + 3.4, w - 1.8, 7.6, 9.6, 5.0), 2.0) // concha
  d = smin(d, line(u, v, w, [[-3.5, 1.5, -1.6], [-8.5, 5, 0.2]], [1.3, 1.8]), 1.4)
  d = smin(d, ell(u + 9.6, v + 4.6, w - 1.2, 3.4, 5.4, 2.9), 2.2) // tragus
  d = smin(d, ell(u + 2.2, v + 21.8, w - 0.4, 6.6, 6.9, 2.9), 2.4) // lobe
  d = smin(d, cap(u, v, w, 0, 4, -4.5, 1, -6, -5, 9, 8), 2.5) // its back, on the skull
  return d * 0.001 * 0.92
}

/* Where hair grows, in metres to its edge, negative inside: [distance, is it beard]. */
const between = (list, y) => { for (let i = 1; i < list.length; i++) if (y >= list[i][0]) { const [y0, a] = list[i - 1], [y1, b] = list[i]; return mix(a, b, clamp((y - y0) / (y1 - y0))) } return list.at(-1)[1] }
const CHEEK = [[0.030, 0.0300], [0.004, 0.0315], [-0.006, 0.0335], [-0.014, 0.0375], [-0.022, 0.0440], [-0.030, 0.0520], [-0.038, 0.0590], [-0.048, 0.0650], [-0.058, 0.0700]]
const BACK = [[0.03, 0.0095], [-0.034, 0.0095], [-0.048, 0.0040], [-0.064, -0.0020], [-0.082, 0.0000], [-0.11, 0.0060]]
export function hairAt(px, y, z) {
  const x = abs(px), low = step(-0.034, -0.054, y)
  const cheek = z - between(CHEEK, y) // in front of the ear the edge runs up and down
  const edge = mix(cheek, (between(EDGE, y) - x) * 0.75, low) // one line, from the sideburn to the corner of the mouth
  const front = min(max(edge, -0.134 + 11 * x * x - y), lipHair(x, y)), side = smax(smax(edge, between(BACK, y) - z, 0.006), -0.071 - 0.80 * (z + 0.004) - y, 0.022)
  let b = z > 0.052 ? front : max(side, -0.134 + 11 * x * x - y)
  if (z > 0.040 && z <= 0.052) b = mix(b, front, (z - 0.040) / 0.012)
  if (y > 0.012) b = max(b, y - 0.030)
  const h = min(hairline(x) - y, max(mix(-0.034, -0.068, step(-0.028, -0.075, z)) - y, z + 0.018))
  const e = ear(x, y, z), gap = 0.0030 - e
  return [max(min(b, h), gap), b < h ? 1 : 0]
}
const EX = 0.0315, EZ = 0.0635, ER = 0.0122
const lidU = (u) => 0.0036 * (1 - (abs(u) / 0.0142) ** 2.3), lidD = (u) => -0.0044 * (1 - (abs(u + 0.001) / 0.0142) ** 2.2)
export const eyeball = (px, y, z) => hypot(abs(px) - EX, y, z - EZ) - ER
export function skin(px, y, z) {
  const x = abs(px)
  let d = ell(x, y - 0.028, z + 0.014, 0.0735, 0.098, 0.1015)
  d = smin(d, ell(x, y + 0.034, z - 0.012, 0.0600, 0.074, 0.0690), 0.030)
  // jaw: it tapers from the ear to a rounded chin, measured from the outline on the photo
  d = smin(d, cap(x, y, z, 0.0480, -0.034, 0.000, 0.0325, -0.074, 0.022, 0.0100, 0.0095), 0.016)
  d = smin(d, cap(x, y, z, 0.0325, -0.074, 0.022, 0.0090, -0.1040, 0.0660, 0.0095, 0.0110), 0.016)
  d = smin(d, ell(x, y + 0.1010, z - 0.0660, 0.0195, 0.0160, 0.0190), 0.014)
  d = smin(d, ell(x, y + 0.070, z - 0.030, 0.036, 0.034, 0.048), 0.016)
  // cheeks: full and even, no hollow under the bone
  d = smin(d, ell(x - 0.0315, y + 0.0430, z - 0.0445, 0.0275, 0.0315, 0.0275), 0.018)
  // brow bone, cheekbones, temples
  d = smin(d, cap(x, y, z, 0.006, 0.0175, 0.0790, 0.048, 0.0200, 0.0600, 0.0085, 0.0090), 0.016)
  d = smin(d, ell(x - 0.0465, y + 0.0215, z - 0.0475, 0.0190, 0.0150, 0.0185), 0.026)
  d = smax(d, -ell(x - 0.0885, y - 0.030, z - 0.040, 0.0150, 0.030, 0.028), 0.026)
  // eye sockets
  d = smax(d, -ell(x - 0.0305, y - 0.0005, z - 0.0890, 0.0205, 0.0125, 0.0165), 0.012)
  // nose: straight bridge, rounded tip, soft wings
  d = smin(d, cap(x, y, z, 0, 0.0120, 0.0755, 0, -0.0320, 0.0935, 0.0078, 0.0100), 0.010)
  d = smin(d, ell(x, y + 0.022, z - 0.0720, 0.0150, 0.030, 0.0185), 0.010)
  d = smin(d, ell(x, y + 0.0355, z - 0.0965, 0.0128, 0.0108, 0.0120), 0.006)
  d = smin(d, ell(x - 0.0132, y + 0.0398, z - 0.0850, 0.0066, 0.0074, 0.0102), 0.0085)
  d = smax(d, -ell(x - 0.0066, y + 0.0480, z - 0.0915, 0.0036, 0.0034, 0.0058), 0.0025)
  // mouth
  d = smin(d, ell(x, y + 0.066, z - 0.0590, 0.0330, 0.0260, 0.0325), 0.022)
  d = smin(d, ell(x - 0.0060, y + 0.0668, z - 0.0865, 0.0150, 0.0044, 0.0088), 0.0045)
  d = smin(d, ell(x, y + 0.0755, z - 0.0860, 0.0165, 0.0055, 0.0092), 0.0050)
  d = smax(d, -cap(x, y, z, 0, -0.0702, 0.0972, 0.0130, -0.0700, 0.0915, 0.0010, 0.0010), 0.0028)
  d = smax(d, -cap(x, y, z, 0.0130, -0.0700, 0.0915, 0.0215, -0.0703, 0.0830, 0.0006, 0.0002), 0.0026)
  d = smax(d, -cap(x, y, z, 0, -0.0510, 0.0950, 0, -0.0610, 0.0965, 0.0015, 0.0020), 0.0050)
  d = smin(d, ear(x, y, z), 0.0035)
  // neck
  d = smin(d, cap(x, y, z, 0, -0.080, -0.012, 0, -0.200, -0.020, 0.0505, 0.056), 0.012)
  d = smin(d, cap(x, y, z, 0.0490, -0.050, -0.018, 0.0190, -0.185, 0.0290, 0.0095, 0.0085), 0.014) // the long muscle from ear to collarbone
  d = smin(d, ell(x, y + 0.1420, z - 0.0330, 0.0110, 0.0170, 0.0125), 0.014)
  return d
}
const lid = (px, y, z) => {
  const x = abs(px), u = x - EX, r = hypot(u, y, z - EZ)
  let d = r - ER - 0.0016
  const open = max(y - lidU(u), lidD(u) - y) // negative between the lids
  d = smax(d, -max(open, 0.060 - z), 0.0008)
  return max(d, abs(u) - 0.019)
}
export function face(px, y, z) {
  const x = abs(px)
  let d = skin(px, y, z)
  if (hypot(x - EX, y, z - 0.07) < 0.030) {
    d = smin(d, lid(px, y, z), 0.0042)
    const u = x - EX, r = hypot(u, y, z - EZ)
    // the crease over the lid and the soft line under the eye
    d = smax(d, -(hypot(y - (0.0078 - 13 * u * u - 0.03 * u), max(0, abs(u) - 0.013), (z - 0.0772) * 0.35) - 0.0008), 0.0030)
    const open = max(y - lidU(u), lidD(u) - y)
    d = max(d, -max(open, ER + 0.0002 - r - 0.0 , 0.062 - z)) // nothing in front of the eyeball
    d = min(d, r - ER)
  }
  if (d > 0.03) return d
  // Hair has some body of its own; the strands grow out of it.
  if (z > 0.03 && y < 0.03) { const w = step(0.0012, -0.0025, brow(x, y)); if (w > 0) d -= w * (0.0011 + 0.0010 * (noise(px * 700 + y * 900, y * 260, 3) - 0.4)) }
  if (y < -0.13 || (z > 0.056 && y > -0.03 && y < 0.04)) return d
  const [e, isBeard] = hairAt(px, y, z), top = step(0.045, 0.100, y)
  if (e > 0.004) return d
  if (isBeard) { const k = step(0.0030, -0.0055, e) * step(0.02, -0.055, y); return d - k * (0.0028 + 0.0020 * step(-0.070, -0.100, y) + 0.0004 * (ridge(px * 330 + sin(y * 90), y * 120, z * 260, 2) - 0.5)) }
  const k = step(0.0025, mix(-0.010, -0.016, top), e), a = atan2(px, z + 0.014), flow = a * 0.055 + 0.25 * y
  const lock = ridge(flow * 95 + 2.2 * noise(px * 30, y * 30, z * 30), (y - 0.9 * z) * 15, 3, 2), big = fbm(px * 32 + 4, y * 26, z * 20, 3)
  d -= k * (mix(0.0028, 0.0125, top) + mix(0.0010, 0.0100, top) * (big - 0.35) + mix(0.0005, 0.0062, top) * (lock - 0.45))
  return d
}

// For the shader: how deep in the hair a point lies (0.5 is the edge), and what grows there.
export const growth = (x, y, z) => { if (hypot(abs(x) - 0.0315, y, z - 0.0635) < 0.016) return [0, 0]; const [e, b] = hairAt(x, y, z); return [0.5 - e / 0.020, b] }
