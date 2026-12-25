import { BoxGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Shape, SphereGeometry, TorusGeometry, Vector2 } from 'three'
import { build, flat, tapered } from './housekit'
import { clamp, ease, piece, rnd, TAU, v } from './kit'

// Carvings in the round. Serpents that wind through each other along a face (see
// mason.js), dragon heads for the gables, rune stones. uv: metres along the body, and
// from one side of it to the other. uv.x of 100 and more: gold, of 200 and more: an eye.

const mark = (g, k) => { const t = g.attributes.uv; for (let i = 0; i < t.count; i++) t.setX(i, k); return g }
// A band that lies on a face and follows at(t) = [u, v, out], as wide as wide(t). Domed,
// with a raised line on both edges.
const BODY = [[-1, -0.3], [-0.96, 0.60], [-0.82, 0.76], [-0.66, 0.50], [-0.32, 0.66], [0, 0.72], [0.32, 0.66], [0.66, 0.50], [0.82, 0.76], [0.96, 0.60], [1, -0.3]], PLAIN = [[-1, -0.3], [-0.80, 0.70], [0, 0.72], [0.80, 0.70], [1, -0.3]]
export function ribbon(face, at, wide, N, { thick = 0.08, plain = false } = {}) {
  const pos = [], uv = [], idx = [], cut = plain ? PLAIN : BODY, M = cut.length, e = 0.5 / N
  let long = 0, last = null
  for (let i = 0; i <= N; i++) {
    const t = i / N, [u, h, z] = at(t), a = at(Math.max(0, t - e)), b = at(Math.min(1, t + e)), du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du, dv) || 1, w = wide(t)
    if (last) long += Math.hypot(u - last[0], h - last[1])
    last = [u, h]
    cut.forEach(([x, y], j) => { pos.push(...face(u - (dv / l) * x * w, h + (du / l) * x * w, z + y * thick * Math.min(1, w / 0.06))); uv.push(long, j / (M - 1)) })
    if (i < N) for (let j = 0; j < M - 1; j++) { const p = i * M + j, q = p + M; idx.push(p, q, p + 1, p + 1, q, q + 1) }
  }
  const g = build(pos, new Array(pos.length).fill(0), uv, idx)
  g.computeVertexNormals()
  return g
}
// Two serpents and two thin vines that pass over and under each other, up a panel.
// w, h: its size, from the middle of its foot. loops: how often they meet. heads: at the top.
export function serpents(face, w, h, { loops = 4, thick = 0.075, body = 0.13, low = false, heads = true, seed = 0 } = {}) {
  const list = [], turn = (loops + (heads ? 0.5 : 0)) * Math.PI, A = w / 2 - body * 1.05, B = w / 2 - body * 0.42, lift = thick * 0.42, N = Math.round((low ? 12 : 26) * loops), top = heads ? h - body * 1.6 : h
  const y = (t, a) => top * t - (top / turn) * 0.24 * Math.sin(2 * a)
  for (const s of [0, 1]) {
    const k = s ? -1 : 1
    list.push(ribbon(face, (t) => { const a = turn * t; return [k * A * Math.sin(a) * (1 - 0.18 * (heads ? ease((t - 0.94) / 0.06) : 0)), y(t, a), lift * (1 + k * Math.cos(a))] }, (t) => body * (heads ? 0.22 + 0.78 * ease(t / 0.16) : 1) * (heads ? 1 + 0.55 * Math.sin(Math.PI * clamp((t - 0.925) / 0.085)) - 0.62 * ease((t - 0.965) / 0.035) : 1), N, { thick, plain: low }))
    list.push(ribbon(face, (t) => { const a = turn * t; return [k * B * Math.cos(a), y(t, a + Math.PI / 2) * 0.985 + 0.01, lift * (1 - k * Math.sin(a))] }, (t) => body * 0.36 * (0.5 + 0.5 * Math.min(1, Math.min(t, 1 - t) * 14)), N, { thick: thick * 0.8, plain: true }))
    if (heads) for (const q of [-1, 1]) { const [x, y_, z] = face(k * A * 0.84 + q * body * 0.46, top - (top * 0.052) * 0.55, thick * 1.55); list.push(mark(new SphereGeometry(body * 0.17, 8, 6), 200 + seed).translate(x, y_, z)) }
  }
  return list
}
// Turned inside out, so that its left becomes its right.
export function mirror(g) { const q = g.index ? g.toNonIndexed() : g.clone(); q.scale(-1, 1, 1); for (const k of ['position', 'normal', 'uv']) { const a = q.attributes[k], n = a.itemSize; for (let i = 0; i < a.count; i += 3) for (let j = 0; j < n; j++) { const t = a.array[(i + 1) * n + j]; a.array[(i + 1) * n + j] = a.array[(i + 2) * n + j]; a.array[(i + 2) * n + j] = t } } return q }

// The head of a dragon on its neck, that grows out of the end of a board which comes up at
// `slope`. It looks to +x and is about three metres long. Our own beast, no one else's.
export function dragon(slope, low) {
  const S = low ? 8 : 14, c = Math.cos(slope), s = Math.sin(slope), list = []
  // One part of it: [x, y, half height, half width] along its spine
  const part = (line, N, more = 0) => {
    const curve = new CatmullRomCurve3(line.map(([x, y]) => v(x, y, 0))), pos = [], uv = [], idx = [], T = v(0, 0, 0), P = v(0, 0, 0)
    const size = (t, k) => { const f = t * (line.length - 1), i = Math.min(line.length - 2, Math.floor(f)), q = ease(f - i); return line[i][k] * (1 - q) + line[i + 1][k] * q }
    let long = 0; const was = v(0, 0, 0)
    for (let i = 0; i <= N; i++) {
      const t = i / N; curve.getPoint(t, P); curve.getTangent(t, T); if (i) long += P.distanceTo(was); was.copy(P)
      const hh = size(t, 2), ww = size(t, 3)
      for (let j = 0; j <= S; j++) { const a = (j / S) * TAU, x = Math.sin(a), y = Math.cos(a), sq = 0.82 + 0.18 * Math.abs(Math.sin(2 * a)); pos.push(P.x - T.y * y * hh * sq, P.y + T.x * y * hh * sq, x * ww * sq); uv.push(long + more, j / S); if (i < N && j < S) { const p = i * (S + 1) + j, q = p + S + 1; idx.push(p, p + 1, q, q, p + 1, q + 1) } }
    }
    const g = build(pos, new Array(pos.length).fill(0), uv, idx); g.computeVertexNormals(); return g
  }
  const N = low ? 26 : 54
  list.push(part([[-1.6 * c, -1.6 * s, 0.22, 0.03], [-0.5 * c, -0.5 * s, 0.32, 0.15], [0.62 * c + 0.1, 0.80 * s + 0.05, 0.30, 0.17], [0.98, 1.42, 0.27, 0.17], [1.24, 1.98, 0.30, 0.19], [1.70, 2.27, 0.33, 0.23], [2.12, 2.24, 0.25, 0.20], [2.58, 2.10, 0.16, 0.15], [2.98, 2.16, 0.13, 0.13], [3.20, 2.42, 0.09, 0.09], [3.06, 2.64, 0.05, 0.05]], N))
  list.push(part([[1.52, 1.98, 0.20, 0.15], [1.95, 1.78, 0.15, 0.15], [2.35, 1.62, 0.11, 0.12], [2.70, 1.62, 0.09, 0.10], [2.90, 1.80, 0.06, 0.07], [2.80, 1.92, 0.03, 0.04]], N >> 1))
  list.push(mark(part([[1.80, 1.98, 0.05, 0.07], [2.35, 1.86, 0.04, 0.07], [2.82, 1.90, 0.035, 0.06], [3.12, 2.02, 0.03, 0.05], [3.34, 1.92, 0.025, 0.04], [3.30, 1.76, 0.012, 0.02]], N >> 1), 100))
  for (const k of [-1, 1]) {
    list.push(mark(tapered(new CatmullRomCurve3([[1.82, 2.40, 0.15], [1.50, 2.72, 0.26], [1.08, 2.88, 0.30], [0.70, 2.78, 0.30], [0.55, 2.52, 0.28], [0.72, 2.36, 0.26], [0.86, 2.46, 0.25]].map(([x, y, z]) => v(x, y, z * k))), low ? 16 : 34, low ? 6 : 9, (t) => 0.095 * (1 - 0.72 * t)), 100)) // horns
    list.push(mark(new SphereGeometry(0.078, 12, 9).translate(1.96, 2.33, 0.185 * k), 200), mark(new TorusGeometry(0.105, 0.028, 6, low ? 12 : 20).translate(1.96, 2.33, 0.195 * k), 100))
    for (let i = 0; i < 6; i++) { const x = 2.24 + i * 0.135; list.push(mark(new ConeGeometry(0.034, 0.15 - 0.012 * i, 6).rotateX(Math.PI).translate(x, 1.98 + 0.012 * i, 0.085 * k), 100)); if (i < 5) list.push(mark(new ConeGeometry(0.028, 0.11, 6).translate(x - 0.02, 1.80 + (i > 3 ? 0.04 : 0), 0.070 * k), 100)) }
  }
  // The mane: flames of wood down the back of the neck
  const back = new CatmullRomCurve3([v(-0.9 * c - 0.33 * s, -0.9 * s + 0.33 * c, 0), v(0.28, 0.95, 0), v(0.68, 1.55, 0), v(0.92, 2.10, 0), v(1.36, 2.52, 0)])
  for (let i = 0; i < 9; i++) { const p = back.getPoint(i / 8), q = back.getTangent(i / 8), a = Math.atan2(q.y, q.x) + 1.95, l = 0.42 + 0.20 * Math.sin((i / 8) * Math.PI); list.push(tapered(new CatmullRomCurve3([v(0, 0, 0), v(l * 0.5, 0.02, 0), v(l * 0.9, -0.10, 0), v(l * 1.05, -0.26, 0)]), low ? 6 : 10, 6, (t) => 0.115 * (1 - 0.9 * t), 0.7).rotateZ(a).translate(p.x, p.y, 0)) }
  return flat(list)
}

// What carved wood looks like: tarred in the depths, worn pale where hands and rain get at
// it, with scales along the body and old paint in its colour.
export function carvedWood(kit, u, { scales = 1, outside = true, dye = 0.5 } = {}) {
  return piece({ ...u, uDyed: { value: dye } }, /* glsl */ `bool inner_ = ${!outside}; if (vUv.x > 150.) { base = vec3(.01); rough = .12; glow = uTint * (.30 + .9 * uLive) + vec3(.5, .22, .05) * .5; }
    else if (vUv.x > 50.) { bronze(vO * 3., .75, N, base, rough, metal); }
    else { vec2 q = vec2(vUv.x / .115, (vUv.y - .5) * 7.); q.x += .5 * mod(floor(q.y), 2.); vec2 f = fract(q) - .5; float r = length(f * vec2(.95, 1.) + vec2(.24, 0.)), scale_ = ${scales.toFixed(1)} * smoothstep(.15, .30, vUv.y) * smoothstep(.85, .70, vUv.y), rim = smoothstep(.66, .52, r), id = hash(vec3(floor(q), 2.)), side_ = min(vUv.y, 1. - vUv.y);
      oak(vO * 1.6 + 3., normalize(vec3(.2, 1., .1)), close, N, base, rough); vec3 T_ = normalize(dFdx(vP) * dFdy(vUv.y) - dFdy(vP) * dFdx(vUv.y) + 1e-7); N = normalize(N + T_ * (r - .4) * .85 * scale_ * close); base *= mix(1., (.42 + .68 * rim) * (.75 + .5 * id), scale_);
      float line_ = smoothstep(.245, .205, side_) * smoothstep(.03, .08, side_), wear = fbm3(vO * 1.7 + 5.); base = mix(base, (vT.x > .5 ? uTint * uTint * .20 : vec3(.150, .034, .020)) * (.55 + .8 * vnoise(vO * 26.)), uDyed * (1. - line_) * smoothstep(.62, .40, wear)); if (line_ > .5) { vec3 b2; float r2, m2; bronze(vO * 2.4, .6, N, b2, r2, m2); float g_ = smoothstep(.70, .44, wear) * .8; base = mix(base * 1.5, b2, g_); rough = mix(rough, r2, g_); metal = m2 * g_; } ao = .38 + .62 * smoothstep(.0, .16, side_); }
    ${outside ? kit.snowy.replace('* .72', '* .5 * step(vUv.x, 50.)') : ''} ${kit.heart} ${kit.fade}`, { extra: `${kit.extra} uniform float uDyed;` })
}

// A stone set up at the road, with a serpent along its edge that carries the runes.
export function runeStone(low) {
  const line = [[-0.92, -0.6], [-0.98, 0.9], [-0.86, 2.2], [-0.52, 3.05], [0.06, 3.34], [0.56, 3.02], [0.88, 2.1], [0.94, 0.8], [0.86, -0.6]], slab = new ExtrudeGeometry(new Shape(new CatmullRomCurve3(line.map(([x, y]) => v(x, y, 0))).getPoints(low ? 20 : 44).map((p) => new Vector2(p.x, p.y))), { depth: 0.34, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.09, bevelOffset: -0.05, bevelSegments: low ? 1 : 3, curveSegments: 1 }).translate(0, 0, -0.17)
  const way = new CatmullRomCurve3([[-0.30, 0.42], [-0.62, 0.62], [-0.72, 1.5], [-0.62, 2.3], [-0.28, 2.82], [0.10, 2.96], [0.44, 2.66], [0.64, 2.0], [0.68, 1.2], [0.48, 0.62], [0.12, 0.72], [-0.10, 1.10], [0.08, 1.52], [0.30, 1.86], [0.06, 2.24], [-0.20, 1.98], [-0.34, 1.62]].map(([x, y]) => v(x, y, 0)))
  const face = (x, y, d) => [x, y, -0.255 - d], turned = (x, y, d) => face(-x, y, d)
  return { slab, snake: ribbon(turned, (t) => { const p = way.getPointAt(t); return [p.x, p.y, 0.012 + 0.018 * Math.sin(t * 14)] }, (t) => 0.125 * (0.35 + 0.65 * ease(t / 0.10)) * (1 + 0.45 * Math.sin(Math.PI * clamp((t - 0.90) / 0.10)) - 0.6 * ease((t - 0.95) / 0.05)), low ? 60 : 140, { thick: 0.05 }) }
}

// One link of the pierced comb that runs along a ridge.
export function comb(low) {
  const s = low ? 10 : 18
  return flat([new BoxGeometry(0.62, 0.07, 0.10).translate(0, 0.02, 0), new TorusGeometry(0.155, 0.034, 6, s).translate(0, 0.23, 0), new ConeGeometry(0.065, 0.34, 7).translate(0, 0.55, 0), ...[-1, 1].flatMap((k) => [new TorusGeometry(0.10, 0.026, 5, s, Math.PI * 1.35).rotateZ(k > 0 ? -0.6 : Math.PI * 0.85).translate(k * 0.23, 0.15, 0)]), new SphereGeometry(0.05, 8, 6).translate(0, 0.23, 0)])
}

// Split firewood, piled up. [x, y, z] of its left foot, how long and how high the pile is.
export function woodpile(long, high, seed = 0) {
  const list = []
  let y = 0.16
  for (let r = 0; y < high; r++) { let x = (r % 2) * 0.14; while (x < long) { const k = seed + list.length, q = 0.12 + 0.06 * rnd(k, 1); list.push([x + q, y + 0.03 * (rnd(k, 2) - 0.5), 0.12 * (rnd(k, 3) - 0.5), q, rnd(k, 4)]); x += q * 1.92 } y += 0.265 }
  return list
}
export const log = (low) => new CylinderGeometry(1, 1.04, 1, low ? 7 : 11, 1).rotateX(Math.PI / 2)
