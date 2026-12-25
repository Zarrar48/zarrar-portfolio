import { BufferAttribute, BufferGeometry, CylinderGeometry, Matrix4, Quaternion } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { clamp, rnd, v } from './kit'

/* Real feathers for the raven: thin curved blades with a quill, laid over the sculpted
   bird in rows, the way they grow. Paint number 0 tells the material to draw barbs. */

// from, way: where it grows and where it points. up: away from the body. bow: how far
// it bends down. back: also seen from below.
export function plume(from, way, up, long, wide, bow, { N = 5, seed = 0, back = false, lean = 0.7 } = {}) {
  const p = [], e = [], idx = [], side = up.clone().cross(way).normalize(), top = way.clone().cross(side).normalize()
  for (let i = 0; i <= N; i++) {
    const t = i / N, fray = i > 1 && i < N ? 1 - 0.16 * rnd(seed + i, 9) : 1, w = wide * Math.min(1, 0.45 + t * 1.8) * Math.sqrt(Math.max(0, 1 - ((t - 0.35) / 0.66) ** 4)) * 0.5 * fray
    const c = from.clone().addScaledVector(way, long * t).addScaledVector(top, -bow * t * t * long)
    for (const s of [-1, 0, 1]) { const q = c.clone().addScaledVector(side, s * w * (s < 0 ? lean : 1.15)).addScaledVector(top, s === 0 ? wide * 0.06 : 0); p.push(q.x, q.y, q.z); e.push(235, 0, (s + 1) * 127, Math.round(t * 255)) }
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

const bone = (a, b, r0, r1) => {
  const d = b.clone().sub(a), g = new CylinderGeometry(r1, r0, d.length(), 9, 3)
  g.deleteAttribute('uv')
  g.applyMatrix4(new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(v(0, 1, 0), d.normalize())))
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
  const e = new Uint8Array(g.attributes.position.count * 4)
  for (let i = 0; i < e.length; i += 4) { e[i] = 235; e[i + 1] = Math.round((11 * 255) / 16) }
  g.setAttribute('extra', new BufferAttribute(e, 4, true))
  return g
}

export const ARM = 0.19
const HAND = 0.20, UP = v(0, 1, 0)
// An open wing in two parts: the arm, and the hand with ten long fingers.
export function wing(s) {
  const f = (from, way, long, wide, bow, twist, seed) => plume(from, way, UP.clone().applyAxisAngle(way, twist), long, wide, bow, { N: 7, back: true, seed })
  const arm = [bone(v(0, -0.004, 0), v(s * ARM, 0, 0.016), 0.015, 0.009)]
  for (let i = 0; i < 9; i++) { const t = i / 8; arm.push(f(v(s * ARM * (t * 1.02 - 0.04), 0, 0.012 * t), v(s * (0.05 + t * 0.12), -0.02, -1).normalize(), 0.205 - 0.02 * t, 0.046, 0.10, s * 0.12, i)) }
  for (const [row, long] of [[0, 0.115], [1, 0.066]]) for (let i = 0; i < 9; i++) { const t = (i + row * 0.5) / 9; arm.push(f(v(s * ARM * t, 0.007 + row * 0.006, 0.014 + 0.012 * t), v(s * 0.10, 0.02, -1).normalize(), long * (0.9 + rnd(i, row) * 0.2), 0.036, 0.12, s * 0.10, i + 20)) }
  const hand = [bone(v(0, -0.004, 0), v(s * HAND * 0.62, -0.002, 0.002), 0.009, 0.004)]
  for (let i = 0; i < 10; i++) { const t = i / 9, a = -1.42 + 1.24 * t ** 1.15; hand.push(f(v(s * HAND * 0.62 * t, 0.001 * i, 0.006), v(s * Math.cos(a), 0.02, Math.sin(a)), 0.215 + 0.075 * Math.sin(t * 2.5), 0.034 - 0.008 * t, -0.10, s * (0.10 + 0.12 * t), i + 40)) }
  for (const [row, long] of [[0, 0.11], [1, 0.062]]) for (let i = 0; i < 8; i++) { const t = (i + row * 0.5) / 8, a = -1.40 + 1.05 * t; hand.push(f(v(s * HAND * 0.60 * t, 0.007 + row * 0.005, 0.010), v(s * Math.cos(a), 0.02, Math.sin(a)), long, 0.032, 0.05, s * 0.10, i + 60)) }
  return [mergeGeometries(arm), mergeGeometries(hand)]
}

// Lays feathers over a sculpture. rule(p, n) gives [length, width, way, how far apart, lift] or nothing.
function grow(sculpture, rule, N) {
  const P = sculpture.attributes.position, M = sculpture.attributes.normal, list = [], kept = [], count = P.count, stride = 7919
  for (let j = 0; j < count; j++) {
    const i = (j * stride) % count, p = v(P.getX(i), P.getY(i), P.getZ(i)), n = v(M.getX(i), M.getY(i), M.getZ(i)).normalize(), r = rule(p, n)
    if (!r) continue
    const [long, wide, way, apart, lift] = r
    if (kept.some((q) => q.distanceToSquared(p) < apart * apart)) continue
    kept.push(p)
    const along = way.clone().addScaledVector(n, -way.dot(n))
    if (along.lengthSq() < 0.02) continue
    along.normalize().addScaledVector(n, lift).addScaledVector(v(rnd(j, 1) - 0.5, rnd(j, 2) - 0.5, rnd(j, 3) - 0.5), 0.16).normalize()
    list.push(plume(p.clone().addScaledVector(n, 0.0022), along, n, long * (0.85 + 0.3 * rnd(j, 4)), wide * (0.85 + 0.3 * rnd(j, 5)), lift * 1.5, { N, seed: j }))
  }
  return list
}
const mix = (a, b, t) => a + (b - a) * clamp(t)

export function coat(models, low) {
  const N = low ? 3 : 4, thin = low ? 1.5 : 1
  const body = grow(models.raven, (p, n) => {
    const x = Math.abs(p.x), wingAt = (p.z + 0.02) * 0.86 + (p.y - 0.225) * 0.5
    if (p.y < 0.105 || p.z < -0.17 || (p.y > 0.355 && p.z > 0.13)) return null
    if (x > 0.055 && p.z < 0.07 && p.y > 0.12 && p.y < 0.31) { const k = clamp((0.09 - wingAt) / 0.20); return [mix(0.036, 0.092, k), mix(0.021, 0.027, k), v(0, -0.50, -0.86), mix(0.0095, 0.0165, k) * thin, 0.05] } // the folded wing
    if (n.z > 0.15 && p.z > 0) return [0.050, 0.022, v(0, -1, -0.12), 0.0104 * thin, 0.07] // breast
    if (p.y < 0.17) return [0.032, 0.015, v(0, -1, -0.10), 0.0100 * thin, 0.10] // the trousers
    return [mix(0.042, 0.058, (0.06 - p.z) / 0.2), 0.023, v(0, -0.55, -0.84), 0.0112 * thin, 0.05] // the back
  }, N)
  // Long feathers of the folded wings, and the tail
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const t = i / 7; body.push(plume(v(s * mix(0.085, 0.066, t), mix(0.215, 0.158, t), mix(-0.055, -0.080, t)), v(s * mix(-0.10, -0.16, t), mix(-0.52, -0.40, t), -0.86).normalize(), v(s * mix(0.95, 0.80, t), 0.42, -0.10).normalize(), mix(0.165, 0.225, t), 0.030, 0.05, { N: 6, seed: i, back: true })) }
  for (let i = 0; i < 11; i++) { const s = (i - 5) / 5; body.push(plume(v(s * 0.036, 0.170 - 0.010 * s * s, -0.095), v(s * 0.13, -0.46, -0.88).normalize(), v(s * 0.35, 0.88, -0.44).normalize(), 0.250 - 0.034 * s * s, 0.040, 0.03, { N: 6, seed: i + 30, back: true })) }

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
  return { body: mergeGeometries(body), head: mergeGeometries(head) }
}
