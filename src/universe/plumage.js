import { BufferAttribute, BufferGeometry, CylinderGeometry, Matrix4, Quaternion } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { clamp, rnd, v } from './kit'

/* Real feathers for the raven: thin curved blades with a quill, laid over the sculpted
   bird in rows, the way they grow. Paint number 0 tells the material to draw barbs. */

// from, way: where it grows and where it points. up: away from the body. bow: how far
// it bends down. back: also seen from below. lean, trail: how wide its two sides are.
export function plume(from, way, up, long, wide, bow, { N = 5, seed = 0, back = false, lean = 0.7, trail = 1.15, kind = 0, ridge = 0.06 } = {}) {
  const p = [], e = [], idx = [], side = up.clone().cross(way).normalize(), top = way.clone().cross(side).normalize()
  for (let i = 0; i <= N; i++) {
    const t = i / N, fray = i > 1 && i < N ? 1 - 0.16 * rnd(seed + i, 9) : 1, w = wide * Math.min(1, 0.45 + t * 1.8) * Math.sqrt(Math.max(0, 1 - ((t - 0.35) / 0.66) ** 4)) * 0.5 * fray
    const c = from.clone().addScaledVector(way, long * t).addScaledVector(top, -bow * t * t * long)
    for (const s of [-1, 0, 1]) { const q = c.clone().addScaledVector(side, s * w * (s < 0 ? lean : trail)).addScaledVector(top, s === 0 ? wide * ridge : 0); p.push(q.x, q.y, q.z); e.push(235, kind, (s + 1) * 127, Math.round(t * 255)) }
    if (i < N) for (const k of [0, 1]) { const a = i * 3 + k; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4) }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3))
  g.setAttribute('extra', new BufferAttribute(new Uint8Array(e), 4, true))
  g.setIndex(idx)
  g.computeVertexNormals()
  const n = g.attributes.normal
  if (n.getX(1) * top.x + n.getY(1) * top.y + n.getZ(1) * top.z < 0) { for (let i = 0; i < idx.length; i += 3) g.index.setXYZ(i, idx[i], idx[i + 2], idx[i + 1]); g.computeVertexNormals() }
  if (!back) return g
  const under = g.clone(), m = under.attributes.normal, was = g.index
  for (let i = 0; i < was.count; i += 3) under.index.setXYZ(i, was.getX(i), was.getX(i + 2), was.getX(i + 1))
  for (let i = 0; i < m.count; i++) m.setXYZ(i, -m.getX(i), -m.getY(i), -m.getZ(i))
  return mergeGeometries([g, under])
}

const mix = (a, b, t) => a + (b - a) * clamp(t)
const bone = (a, b, r0, r1, cuts = 3) => {
  const d = b.clone().sub(a), g = new CylinderGeometry(r1, r0, d.length(), 10, cuts)
  g.deleteAttribute('uv')
  g.applyMatrix4(new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(v(0, 1, 0), d.normalize())))
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
  const e = new Uint8Array(g.attributes.position.count * 4)
  for (let i = 0; i < e.length; i += 4) { e[i] = 235; e[i + 1] = Math.round((11 * 255) / 16) }
  g.setAttribute('extra', new BufferAttribute(e, 4, true))
  return g
}

// An open wing, stretched out straight along x from the shoulder: upper arm, forearm, and
// the hand with its ten long feathers. The skeleton bends it, and bends it softly, so no
// joint ever shows. Angles are seen from above: 0 points away from the body, minus a
// quarter turn points to the tail.
export const BONES = [0.088, 0.108, 0.088]
const UP = v(0, 1, 0), OPEN = [-0.36, 0.24, -0.20], ELBOW = BONES[0], WRIST = BONES[0] + BONES[1], TIP = WRIST + BONES[2]
export function wing(s, low) {
  // One feather that grows at x. open, shut: where it points. rise: how far it stands off,
  // under: it lines the wing from below. Its root is written down, because it turns there
  // when the wing folds.
  const put = (x, y, z, open, shut, long, wide, bow, twist, seed, { rise = -0.015, under = false, ...look } = {}) => {
    const b = x < ELBOW ? 0 : x < WRIST ? 1 : 2, from = v(s * x, y, z), a = open - OPEN[b], way = v(s * Math.cos(a), rise, Math.sin(a)).normalize(), up = (under ? UP.clone().negate() : UP.clone()).applyAxisAngle(way, s * twist)
    const g = plume(from, way, up, long, wide, bow, { N: 4, seed, kind: 2, ...look }), n = g.attributes.position.count, root = new Float32Array(n * 4)
    for (let i = 0; i < n; i++) root.set([from.x, from.y, from.z, 10 * (b + 1) + shut - [-1.32, 1.40, -1.52][b] - a], i * 4)
    g.setAttribute('root', new BufferAttribute(root, 4))
    list.push(g)
  }
  const list = [], N = low ? 7 : 11, thick = (x) => mix(1.7, 0.55, clamp(x / TIP) ** 0.7)
  // The skin between shoulder and wrist fills the bend of the elbow, so the front edge of
  // the wing is one long curve.
  const front = (x) => 0.024 * Math.sin(Math.PI * clamp((x + 0.02) / (WRIST + 0.03))) ** 0.8
  // Which way the feathers point, all along the wing without a break
  const fan = (x) => (x < ELBOW ? -1.52 + 0.04 * (x / ELBOW) : x < WRIST ? -1.48 + 0.22 * ((x - ELBOW) / BONES[1]) : -1.26 + 1.12 * ((x - WRIST) / BONES[2]) ** 1.12)
  // The arm itself, hidden by feathers
  const arm = bone(v(s * 0.004, 0, 0), v(s * TIP * 0.97, 0, 0), 0.024, 0.004, 14), q = arm.attributes.position
  for (let i = 0; i < q.count; i++) { const x = q.getX(i) * s; q.setY(i, q.getY(i) * 0.7); q.setZ(i, q.getZ(i) + front(x) * 0.45) }
  arm.setAttribute('root', new BufferAttribute(new Float32Array(q.count * 4), 4))
  list.push(arm)
  // The long feathers: each a little higher than the one before, and tilted like a shingle.
  // The first of them grow out of the side of the body. None begins further in: its end would
  // come out at the back when the wing is lifted.
  const flight = (i) => ({ N, back: true, lean: 0.86 - 0.05 * i, trail: 1.05, ridge: 0.10 })
  for (let i = 0; i < 7; i++) { const t = i / 6, x = mix(0.016, 0.082, t); put(x, -0.002 - 0.002 * t, mix(-0.022, -0.004, clamp(t * 1.6)), -1.62 + 0.12 * t, -1.50, 0.088 + 0.078 * t, 0.042, 0.13, 0.20, i, flight(0)) }
  for (let i = 0; i < 10; i++) { const t = i / 9; put(ELBOW + BONES[1] * (0.02 + 0.95 * t), -0.005 + 0.0007 * i, -0.003, -1.48 + 0.18 * t + 0.03 * (rnd(i, 3) - 0.5), -1.52, 0.172 - 0.008 * t + 0.008 * rnd(i, 4), 0.034, 0.11, 0.22, i + 10, flight(1)) }
  for (let i = 0; i < 10; i++) { const t = i / 9; put(WRIST + BONES[2] * (0.04 + 0.94 * t), -0.003 + 0.0010 * i, -0.001, -1.24 + 1.10 * t ** 1.12, -1.54, 0.196 + 0.076 * Math.sin(t * 2.4), 0.040 - 0.010 * t, -0.07, 0.20 + 0.10 * t, i + 40, flight(2 + i)) }
  // Rows of small ones over the arm and the roots of the long ones, above and below: tiny
  // on the front edge, longer and longer towards the back.
  const step = low ? 0.021 : 0.0125, rows = low ? [[0.014, 0.004, 0.030, 0.016], [0.004, 0.0135, 0.046, 0.022], [-0.012, 0.0125, 0.066, 0.026], [-0.030, 0.0085, 0.086, 0.030]] : [[0.0165, 0.001, 0.020, 0.0105], [0.0130, 0.0075, 0.025, 0.0120], [0.0060, 0.0125, 0.032, 0.0140], [-0.0040, 0.0140, 0.041, 0.0165], [-0.0150, 0.0130, 0.053, 0.0190], [-0.0270, 0.0105, 0.069, 0.0225], [-0.0400, 0.0070, 0.086, 0.0260]]
  const n = Math.round((TIP + 0.02) / step)
  for (const under of [false, true]) rows.forEach(([z, y, long, wide], r) => {
    for (let i = 0; i < n; i++) {
      const seed = i + r * 131 + (under ? 1977 : 0), x = -0.02 + ((TIP + 0.012) * (i + (r % 2) * 0.5 + (rnd(seed, 1) - 0.5) * 0.7)) / n, k = 0.82 + 0.36 * rnd(seed, 2), hand = clamp((x - WRIST) / BONES[2]), deep = r / (rows.length - 1)
      if (under && x < 0.022) continue
      put(x, (under ? -y * 0.80 - 0.003 : y) * thick(x), z * mix(1.1, 0.62, hand) + front(x) * (1 - deep), fan(x) * mix(0.62, 1, Math.min(1, deep * 1.7)) + (rnd(seed, 3) - 0.5) * 0.22, -1.50 + (rnd(seed, 4) - 0.5) * 0.10, long * k * (1 - 0.35 * hand), wide * k * mix(1.08, 0.86, x / TIP), 0.16, (rnd(seed, 5) - 0.5) * 0.5, seed, { rise: (under ? -1 : 1) * (0.11 + 0.10 * rnd(seed, 6)), under, N: low ? 3 : r > 3 ? 5 : 4, ridge: 0.10 })
    }
  })
  // From the back and the side of the body over the joint; below only outside of the body
  for (const under of [false, true]) for (let j = under ? 3 : 0; j < 4; j++) for (let i = 0; i < (low ? 5 : 8); i++) { const t = i / (low ? 4 : 7), seed = 2600 + j * 20 + i + (under ? 200 : 0), k = 0.88 + 0.24 * rnd(seed, 2); put(-0.040 + 0.020 * j + 0.006 * rnd(seed, 7), under ? -0.020 - 0.004 * j : 0.034 - 0.0075 * j, mix(0.046, -0.078, t), mix(-1.28, -1.62, t) + 0.10 * j + (rnd(seed, 3) - 0.5) * 0.16, -1.50, mix(0.056, 0.104, t) * k, mix(0.021, 0.030, t) * k, 0.18, (rnd(seed, 5) - 0.5) * 0.4, seed, { rise: under ? 0.06 : -0.10, under, N: 5, ridge: 0.10 }) }
  for (let i = 0; i < 4; i++) put(WRIST + 0.003 + 0.005 * i, 0.011 + 0.001 * i, 0.012, -0.46 - 0.17 * i, -1.42, 0.066 - 0.010 * i, 0.016, 0.06, 0.16, i + 1900, { back: true, N: 5, rise: 0.05 }) // the thumb
  return mergeGeometries(list)
}

// Lays feathers over a sculpture. rule(p, n) gives [length, width, way, how far apart, lift] or nothing.
function grow(sculpture, rule, N) {
  const P = sculpture.attributes.position, M = sculpture.attributes.normal, list = [], kept = [], count = P.count, stride = 7919
  for (let j = 0; j < count; j++) {
    const i = (j * stride) % count, p = v(P.getX(i), P.getY(i), P.getZ(i)), n = v(M.getX(i), M.getY(i), M.getZ(i)).normalize(), r = rule(p, n)
    if (!r) continue
    const [long, wide, way, apart, lift, kind = 0] = r
    if (kept.some((q) => q.distanceToSquared(p) < apart * apart)) continue
    kept.push(p)
    const along = way.clone().addScaledVector(n, -way.dot(n))
    if (along.lengthSq() < 0.02) continue
    along.normalize().addScaledVector(n, lift).addScaledVector(v(rnd(j, 1) - 0.5, rnd(j, 2) - 0.5, rnd(j, 3) - 0.5), 0.16).normalize()
    list.push(plume(p.clone().addScaledVector(n, 0.0022), along, n, long * (0.85 + 0.3 * rnd(j, 4)), wide * (0.85 + 0.3 * rnd(j, 5)), lift * 1.5, { N, seed: j, kind }))
  }
  return list
}

export function* coat(models, low) {
  const N = low ? 3 : 4, thin = low ? 1.5 : 1
  const flank = (p) => { const x = Math.abs(p.x); return x > 0.055 && p.z < 0.07 && p.z > -0.17 && p.y > 0.12 && p.y < 0.31 }
  const body = grow(models.raven, (p, n) => {
    const x = Math.abs(p.x)
    if (p.y < 0.105 || p.z < -0.17 || (p.y > 0.355 && p.z > 0.13)) return null
    if (flank(p)) return x > 0.075 && low ? null : [0.040, 0.022, v(0, -0.62, -0.78), 0.0135 * thin, 0.03] // what the folded wing covers
    if (n.z > 0.15 && p.z > 0) return [0.050, 0.022, v(0, -1, -0.12), 0.0104 * thin, 0.07] // breast
    if (p.y < 0.17) return [0.032, 0.015, v(0, -1, -0.10), 0.0100 * thin, 0.10] // the trousers
    return [mix(0.042, 0.058, (0.06 - p.z) / 0.2), 0.023, v(0, -0.55, -0.84), 0.0112 * thin, 0.05] // the back
  }, N)
  yield
  // The folded wings, which are put away when the real ones open, and the tail
  const fold = [-1, 1].map((s) => grow(models.raven, (p) => { if (p.x * s < 0 || !flank(p)) return null; const k = clamp((0.09 - (p.z + 0.02) * 0.86 - (p.y - 0.225) * 0.5) / 0.20); return [mix(0.036, 0.092, k), mix(0.021, 0.027, k), v(0, -0.50, -0.86), mix(0.0095, 0.0165, k) * thin, 0.075, 2] }, N))
  for (const s of [-1, 1]) {
    const side = fold[(s + 1) / 2], lay = (list, seed, how) => list.forEach(([a, b, long, wide], r) => { const n = how(r); for (let i = 0; i < n; i++) { const t = (i + 0.5 * (r % 2)) / (n - 1), q = seed + r * 40 + i, k = 0.9 + 0.2 * rnd(q, 2); side.push(plume(v(s * mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)), v(s * -0.13 + (rnd(q, 3) - 0.5) * 0.06, -0.50 + 0.10 * t + (rnd(q, 4) - 0.5) * 0.08, -0.86).normalize(), v(s * 0.90, 0.42, -0.10).normalize(), long * k, wide * k, 0.05, { N: long > 0.12 ? 8 : 5, seed: q, back: long > 0.12, kind: 2, ridge: 0.10, lean: 0.6 })) } })
    // The long feathers lie one over the other, and two rows of shorter ones cover their roots
    lay([[[0.083, 0.232, -0.040], [0.068, 0.156, -0.078], 0.182, 0.026]], 0, () => (low ? 7 : 11))
    lay([[[0.088, 0.252, -0.022], [0.077, 0.158, -0.050], 0.088, 0.023], [[0.091, 0.262, -0.002], [0.084, 0.160, -0.024], 0.062, 0.020]], 100, () => (low ? 6 : 9))
  }
  yield
  // The tail: twelve long feathers, the middle ones on top and longest, so it ends in a
  // wedge. Small ones cover their roots above and below. Each turns on its own root.
  const tail = [], hang = (s, x, y, z, drop, long, wide, seed, look = {}) => {
    const from = v(x, y, z), out = v(s * 0.10, -0.46 + drop, -0.88).normalize(), up = v(s * 0.42, look.under ? -0.88 : 0.88, look.under ? 0.46 : -0.46).normalize(), g = plume(from, out, up, long, wide, 0.05, { kind: 1, seed, ridge: 0.11, ...look }), n = g.attributes.position.count, root = new Float32Array(n * 4)
    for (let i = 0; i < n; i++) root.set([x, y, z, -s], i * 4)
    g.setAttribute('root', new BufferAttribute(root, 4))
    tail.push(g)
  }
  for (let i = 0; i < 12; i++) { const s = (i - 5.5) / 5.5, a = Math.abs(s); hang(s, s * 0.022, 0.166 - 0.012 * a, -0.098, 0, 0.268 - 0.070 * a ** 1.4, 0.032, i + 30, { N: low ? 7 : 11, back: true, lean: s < 0 ? 0.62 : 1.05, trail: s < 0 ? 1.05 : 0.62 }) }
  for (const under of [false, true]) for (const [r, n, long, wide] of [[0, 9, 0.105, 0.028], [1, 8, 0.075, 0.026], [2, 7, 0.052, 0.024]]) for (let i = 0; i < n; i++) { const s = (i - (n - 1) / 2) / ((n - 1) / 2), q = 400 + r * 20 + i + (under ? 90 : 0), k = 0.88 + 0.24 * rnd(q, 2); hang(s * 0.9, s * (0.026 + 0.008 * r), (under ? 0.150 - 0.006 * r : 0.176 + 0.007 * r) - 0.012 * s * s, -0.094 + 0.014 * r, (under ? -0.09 : 0.09), long * k, wide * k, q, { under, N: 5 }) }
  // The rump: from the back it gets narrower and runs into the tail without a step.
  for (const under of [false, true]) for (let r = 0; r < 5; r++) for (let i = 0; i < 8 - r; i++) { const n = 8 - r, s = (i - (n - 1) / 2) / ((n - 1) / 2), q = 700 + r * 20 + i + (under ? 130 : 0), k = 0.88 + 0.24 * rnd(q, 2), t = r / 4; hang(s * 0.5, s * mix(0.050, 0.024, t), (under ? mix(0.128, 0.146, t) + 0.010 * s * s : mix(0.226, 0.186, t) - 0.022 * s * s), mix(-0.040, -0.098, t), under ? -0.16 : mix(0.02, 0.10, t), mix(0.072, 0.112, t) * k, mix(0.026, 0.030, t) * k, q, { under, N: 5 }) }
  // The sculpture's own tail is drawn in under them.
  const q = models.raven.attributes.position
  if (!models.raven.userData.docked) { models.raven.userData.docked = true; for (let i = 0; i < q.count; i++) { const z = q.getZ(i), k = clamp((-0.105 - z) / 0.05); if (k > 0) q.setXYZ(i, q.getX(i) * (1 - 0.55 * k), mix(q.getY(i), 0.160, k * 0.8), Math.max(z, -0.105 - 0.055 * (1 - Math.exp((z + 0.105) * 14)))) } }

  yield
  const head = grow(models.ravenHead, (p, n) => {
    const x = Math.abs(p.x)
    if (p.z > 0.050 || Math.hypot(x - 0.036, p.y - 0.046, p.z - 0.032) < 0.0125) return null
    if (x > 0.018 && Math.abs(p.y - 0.046) < 0.013 && p.z > 0.034) return [0.0075, 0.0060, v(0, -0.32, -1), 0.0036 * thin, 0.02] // short in front of the eye
    if (p.y < 0.012 && p.z > -0.02) return [0.034, 0.0095, v(0, -1, 0.10), 0.0074 * thin, 0.24] // the beard under the beak
    if (p.y < 0.004) return [0.044, 0.018, v(0, -0.95, -0.30), 0.0084 * thin, 0.09]
    return [mix(0.018, 0.034, (0.045 - p.z) / 0.08), mix(0.0088, 0.0125, (0.045 - p.z) / 0.06), v(n.x * 0.2, -0.32, -1), mix(0.0044, 0.0062, (0.045 - p.z) / 0.06) * thin, 0.035]
  }, low ? 2 : 3)
  // Bristles over the nostrils
  for (const s of [-1, 1]) for (let i = 0; i < (low ? 5 : 9); i++) head.push(plume(v(s * (0.004 + 0.0013 * i), 0.0585 - 0.0022 * i, 0.044 + 0.0006 * i), v(s * 0.10, -0.16 - 0.02 * i, 1).normalize(), v(s * (0.2 + 0.08 * i), 1, 0.1).normalize(), 0.030 + 0.006 * rnd(i, 3), 0.0036, 0.12, { N: 3, seed: i }))
  return { body: mergeGeometries(body), tail: mergeGeometries(tail), head: mergeGeometries(head), fold: fold.map((f) => mergeGeometries(f)) }
}
