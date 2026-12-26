import { CylinderGeometry, Group, Mesh, TorusGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createFire } from './carve'
import { dragon, mirror, serpents } from './carver'
import { flat, lathe, sheet } from './housekit'
import { goods } from './houses'
import { clamp, ease, many, piece, rnd, TAU, v } from './kit'
import { mason } from './mason'
import { ENDS, heads, surround, yard } from './yard'

/* 9. Request Stop, a clothes shop: a stop on the road. Raise the red disc and the trader
   stops: the wagon rolls up, its side folds down, and the clothes come out on a rail.
   The boards on the post are the parts of the page; whoever keeps the shop moves them. */
const X = 7.5, CX = -1.5, BACK = -8.0, FRONT = -3.9, CY = 8.9, W = 12.2, H = 7.2, DISC = '1., .10, .035'

/* A garment, as a soft tube with two sleeves. long: how far the sleeves reach. */
function garment(low, long, hood) {
  const n = low ? 12 : 22, body = (a, b) => {
    const q = a * TAU, up = b * 1.02, sh = clamp((up - 0.80) / 0.22, 0, 1), w = 0.47 + 0.035 * Math.sin(up * 5) - sh * sh * 0.31, d = (0.115 - 0.055 * sh) * (1 + 0.12 * Math.sin(q * 5 + up * 6) * (1 - up))
    return v(Math.sign(Math.sin(q)) * Math.abs(Math.sin(q)) ** 0.75 * w, up - sh * sh * 0.035, Math.cos(q) * d)
  }
  const list = [sheet(body, n * 2, n, (a, b) => [a, b])]
  for (const k of ENDS) list.push(sheet((a, b) => {
    const q = a * TAU * -k, x = 0.36 + b * long * (long > 0.5 ? 0.30 : 0.62), h = 0.87 - b * long * (long > 0.5 ? 0.98 : 0.72), r = 0.125 - 0.045 * b * (long > 0.5 ? 1 : 0.2)
    return v(k * (x + Math.cos(q) * r * 0.85), h + Math.cos(q) * r * 0.42, Math.sin(q) * (0.085 - 0.02 * b))
  }, n, low ? 5 : 10, (a, b) => [a, 2 + b]))
  if (hood) list.push(sheet((a, b) => { const q = (a - 0.5) * Math.PI * 1.25, r = 0.215 * Math.sin(b * Math.PI * 0.94 + 0.10); return v(Math.sin(q) * r, 0.99 + 0.20 * Math.cos(b * Math.PI) * -1 * 0.75, -0.02 + Math.cos(q) * r * -0.55 + 0.03) }, n, low ? 6 : 12, (a, b) => [a, 4 + b]))
  else list.push(new TorusGeometry(0.155, 0.022, 6, low ? 14 : 26).scale(1, 0.55, 0.5).rotateX(-0.35).translate(0, 0.985, 0.0))
  // The hanger of wood, with its hook
  list.push(new RoundedBoxGeometry(0.30, 0.03, 0.03, 1, 0.01).translate(0, 1.04, 0), new CylinderGeometry(0.008, 0.008, 0.16, 5).translate(0, 1.12, 0), new TorusGeometry(0.045, 0.009, 5, 14, Math.PI * 1.4).rotateZ(-0.6).translate(0, 1.24, 0))
  return flat(list)
}
// Cotton with folds, ribs at the hem, and one of seven drawings on the front with its dot.
const cotton = (kit) => piece(kit.outside, /* glsl */ `bool inner_ = false; if (dot(N, V) < 0.) N = -N; vec3 X_ = normalize(mat3(modelMatrix) * vAx), Y_ = normalize(mat3(modelMatrix) * vAy);
  if (vO.y > 1.025 && abs(vO.x) < .17 && vUv.y < 2. && abs(vO.z) < .05 && vT.w < 1.5) { oak(vO * 5., vec3(1., 0., 0.), close, N, base, rough); if (vO.y > 1.06) iron(vO * 6., N, base, rough, metal); }
  else { float c_ = vT.y; vec3 dye = c_ < .5 ? vec3(.016, .017, .019) : c_ < 1.5 ? vec3(.62, .57, .48) : c_ < 2.5 ? vec3(.23, .25, .26) : vec3(.040, .062, .044); float w1 = vnoise(vec3(vO.xy * 210., vT.z * 9.)), w2 = vnoise(vec3(vO.xy * vec2(3.4, 1.5), vT.z * 30.)), th = vnoise(vec3(vO.xy * 28., 2.)); base = dye * (.72 + .28 * w1 + .22 * th); rough = .96;
    float fold = sin(vO.x * 13. + w2 * 7. + vO.y * 2.) * .5 + sin(vO.x * 23. - vO.y * 6. + vT.z * 20.) * .22; N = normalize(N + (X_ * cos(vO.x * 13. + w2 * 7.) * .30 + Y_ * (w2 - .5) * .35) * smoothstep(1.05, .2, vO.y)); base *= 1. + .22 * fold * smoothstep(1., .3, vO.y);
    bool sleeve = vUv.y > 1.99 && vUv.y < 3.01; float cuff = sleeve ? vUv.y - 2. : 1. - vO.y; if (cuff > .925) { base *= .78 + .22 * step(.5, fract(vUv.x * 60.)); }
    float hem_ = sleeve ? smoothstep(.012, .004, abs(cuff - .925)) : smoothstep(.010, .004, abs(vO.y - .075)); base *= 1. - .5 * hem_;
    if (!sleeve && vUv.y < 2. && vO.z > .02) { vec2 p = (vO.xy - vec2(0., .52)) / .56; float ink = 0., id = floor(vT.x + .5), e = .07; vec2 a = abs(p); vec2 dot_ = vec2(.30, .36);
      if (max(a.x, a.y) < .5) {
        if (id < .5) { vec2 g = p * 6. + .5 * step(1., mod(floor(p.y * 6. + 3.), 2.)); vec2 f = fract(p * 5. + .5) - .5; float h = hash(vec3(floor(p * 5. + .5), 3.)); f.x *= h < .5 ? 1. : -1.; ink = smoothstep(.10, .06, min(abs(length(f - .5) - .5), abs(length(f + .5) - .5))); dot_ = vec2(.42, .42); }
        else if (id < 1.5) { vec2 q = p + vec2(.03, .06); q.x *= 1. + .35 * q.y; float r = length(q * vec2(1., .82)); ink = smoothstep(.30, .18, abs(fract(r * 17. + .25 * sin(atan(q.y, q.x) * 2.)) - .5)) * step(.11, r) * step(r, .47); ink = max(ink, r < .11 ? smoothstep(.016, .008, abs(q.y - .01 + abs(abs(q.x) - .05) * .5)) * step(abs(abs(q.x) - .05), .03) : 0.); dot_ = vec2(.33, .40); }
        else if (id < 2.5) { float bend_ = .05 * sin(p.y * 7. + 1.) * exp(-abs(p.x) * 2.) + .035 * sin(p.y * 13. + p.x * 9.); ink = smoothstep(.30, .18, abs(fract((p.x + bend_) * 17.) - .5)); dot_ = vec2(.12, .04); }
        else if (id < 3.5) { vec2 f = fract(p * 4.) - .5; float h = hash(vec3(floor(p * 4.), 7.)); f.x *= h < .5 ? 1. : -1.; float r = min(length(f - .5), length(f + .5)); ink = smoothstep(.30, .18, abs(fract(r * 5.) - .5)); dot_ = vec2(.0, .03); }
        else if (id < 4.5) { vec2 q = vec2(abs(p.x), p.y + .30); float s = max(q.x * 1.15, q.y * .72); ink = q.y > 0. ? smoothstep(.32, .20, abs(fract(log2(max(s, .02)) * 2.4) - .5)) * step(.05, s) * step(s, .5) : smoothstep(.012, .006, abs(q.x + q.y * 2.)) + smoothstep(.012, .006, abs(p.x)) * step(.5, fract(p.y * 9.)); dot_ = vec2(0., -.20); }
        else if (id < 5.5) { float row_ = floor((.5 - p.y) * 9.); vec2 f = vec2(fract(p.x * (18. - row_ * 1.6)) - .5, fract((.5 - p.y) * 9.) - .5); float on_ = step(.12 * max(row_ - 3., 0.), hash(vec3(floor(p.x * (18. - row_ * 1.6)), row_, 5.))); ink = smoothstep(.18, .10, abs(f.x)) * step(abs(f.y), .34) * on_; dot_ = vec2(0., -.44); }
        else { vec2 f = p * 3.; float l = min(abs(fract(f.x * 1. + .5) - .5), 9.); float three = smoothstep(.030, .018, abs(abs(fract(f.x + .5) - .5) - .07)) + smoothstep(.030, .018, abs(fract(f.x + .5) - .5)); float other_ = smoothstep(.030, .018, abs(abs(fract(f.y + .5) - .5) - .07)) + smoothstep(.030, .018, abs(fract(f.y + .5) - .5)); ink = mod(floor(f.x + .5) + floor(f.y + .5), 2.) < 1. ? max(three, other_ * (1. - step(abs(fract(f.x + .5) - .5), .11))) : max(other_, three * (1. - step(abs(fract(f.y + .5) - .5), .11))); dot_ = vec2(.12, -.12); }
      }
      ink = clamp(ink, 0., 1.) * (.82 + .18 * w1); base = mix(base, c_ > .5 && c_ < 2.5 ? vec3(.022) : vec3(.60, .57, .50), ink * .92); float red_ = smoothstep(.050, .042, length(p - dot_)); base = mix(base, vec3(.62, .070, .022), red_); glow = vec3(1., .16, .05) * red_ * (.10 + .8 * vT.w); more += base * vec3(1., .8, .6) * .9 * vT.w; }
    ao *= mix(.55, 1., smoothstep(.0, .14, abs(vO.z))); }
  ${kit.heart} ${kit.fade}`, { extra: kit.extra, declare: 'varying vec3 vAx, vAy;', vary: '\n#ifdef USE_INSTANCING\n vAx = instanceMatrix[0].xyz; vAy = instanceMatrix[1].xyz;\n#else\n vAx = vec3(1., 0., 0.); vAy = vec3(0., 1., 0.);\n#endif\n' })

const wheelShape = (r, low) => {
  const n = low ? 28 : 56, list = [lathe([[r - 0.13, -0.09], [r - 0.02, -0.09], [r - 0.02, 0.09], [r - 0.13, 0.09], [r - 0.13, -0.09]], n).rotateX(Math.PI / 2), lathe([[r - 0.02, -0.07], [r + 0.02, -0.07], [r + 0.02, 0.07], [r - 0.02, 0.07], [r - 0.02, -0.07]], n).rotateX(Math.PI / 2), lathe([[0.001, -0.24], [0.12, -0.24], [0.17, -0.10], [0.17, 0.10], [0.12, 0.26], [0.001, 0.28]], low ? 12 : 22).rotateX(Math.PI / 2)]
  for (let i = 0; i < 12; i++) list.push(new CylinderGeometry(0.038, 0.050, r - 0.22, 7).translate(0, (r - 0.22) / 2 + 0.12, 0).rotateZ((i / 12) * TAU))
  return flat(list)
}

export function* wayside({ kit, low, hang, shared }) {
  const group = new Group(), y = yard(kit), cart = yard(kit), out = kit.outside, stock = []
  /* The shelter: a floor of stone, posts with serpents, a wall of boards, and a long
     roof whose front hangs over the bench. The screen is the timetable in it. */
  y.at(CX, 0, 0, 0, () => {
    y.lay('cut', (m) => m.block([-X - 0.5, X + 0.5], [-0.6, 0.42], [BACK - 0.3, FRONT + 0.9], { bevel: 0.07, ledge: 0.9 }).block([-3.2, 3.2], [-0.4, 0.20], [FRONT + 0.8, FRONT + 1.8], { bevel: 0.06, ledge: 0.6 }))
    y.lay('board', (m) => m.boards((u, q, d) => [u, q, BACK + 0.35 + d], -X, X, 0.4, 13.2, { wide: 0.46 }).boards((u, q, d) => [-u, q, BACK - 0.05 - d], -X, X, 0.4, 13.4, { wide: 0.7 }))
    for (const k of ENDS) {
      // The ends are closed halfway, with a window over it
      y.lay('board', (m) => { for (const [f, e] of [[0.12, 1], [-0.12, -1]]) m.boards(k * e > 0 ? (u, q, d) => [k * X + k * f + d, q, -u] : (u, q, d) => [k * X + k * f - d, q, u], k * e > 0 ? -FRONT - 0.3 : BACK, k * e > 0 ? -BACK : FRONT + 0.3, 0.4, 5.2, { wide: 0.44 }) })
      y.beam(k * X, 5.35, (BACK + FRONT) / 2, 0.42, 0.34, FRONT - BACK + 0.3, 2, 1).beam(k * X, 9.6, (BACK + FRONT) / 2, 0.30, 0.30, FRONT - BACK, 2).beam(k * X, 13.0, (BACK + FRONT) / 2, 0.44, 0.44, FRONT - BACK + 0.8, 2, 1)
      for (let i = 1; i < 4; i++) y.beam(k * X, 9.2, BACK + ((FRONT - BACK) * i) / 4, 0.16, 7.6, 0.16, 1)
      y.from([k * X, 9.8, BACK + 0.4], [k * X, 12.8, FRONT - 0.6], 0.2, 0.26)
      // The two great posts in front
      y.beam(k * X, 6.7, FRONT, 0.72, 12.8, 0.72, 1).beam(k * X, 0.86, FRONT, 1.02, 0.52, 1.02, 1).beam(k * X, 12.55, FRONT, 1.06, 0.42, 1.06, 1).beam(k * X, 6.7, BACK, 0.56, 13.2, 0.56, 1, 0, 1)
      for (const g of serpents((u, q, d) => [k * X + u, q + 1.3, FRONT + 0.36 + d], 0.66, 10.8, { loops: low ? 7 : 12, body: 0.080, thick: 0.075, low, seed: 31 })) y.geo('carve', g)
      y.from([k * X - k * 0.3, 10.3, FRONT], [k * X - k * 2.4, 12.6, FRONT], 0.26, 0.36, 1).from([k * X, 10.6, FRONT + 0.3], [k * X, 12.2, FRONT + 1.9], 0.22, 0.30)
    }
    y.beam(0, 12.95, FRONT, 2 * X + 1.6, 0.62, 0.62, 0, 2, 1).beam(0, 13.35, BACK, 2 * X + 1.2, 0.46, 0.46, 0)
  })
  yield
  const z0 = (BACK + FRONT) / 2 + 0.1, roof = [[4.35, 11.95], [3.0, 12.95], [1.45, 14.9], [0.01, 17.7]]
  y.at(CX, 0, 0, 0, () => {
    y.roof(roof, -X - 1.5, X + 1.5, { turn: Math.PI / 2, z: z0 }).beam(0, 17.82, z0, 2 * X + 3.4, 0.32, 0.34, 0, 1)
    heads(y, X + 1.5, 17.78, z0, 0.74, low, 0.45)
    for (const k of ENDS) {
      y.lay('board', (m) => m.boards(k > 0 ? (u, q, d) => [X + 0.75 + d, q, z0 - u] : (u, q, d) => [-X - 0.75 - d, q, z0 + u], -2.9, 2.9, 13.0, (u) => { const a = Math.abs(u); return a > 1.45 ? 14.8 - ((a - 1.45) / 1.55) * 1.95 : 17.55 - (a / 1.45) * 2.75 }, { wide: 0.38 }))
      for (const e of ENDS) for (let i = 0; i < 3; i++) { const p = roof[i], q = i === 2 ? [-0.2, 18.1] : roof[i + 1]; y.from([k * (X + 1.58), p[1] + 0.05, z0 + e * p[0]], [k * (X + 1.58), q[1] + 0.05, z0 + e * q[0]], 0.13, 0.46, 1) }
      for (const e of ENDS) { const g = dragon(0.55, low).scale(0.40, 0.40, 0.40).rotateY(-e * 1.15); y.geo('carve', (k > 0 ? g : mirror(g)).translate(k * (X + 1.5), 11.98, z0 + e * 4.35)) }
      y.pane(k * (X + 0.86), 14.6, z0, (k * Math.PI) / 2, 0.30, 0.40)
    }
    for (let i = 0; i <= 15; i++) y.from([-X - 1.2 + i * ((2 * X + 2.4) / 15), 11.86, z0 + 4.3], [-X - 1.2 + i * ((2 * X + 2.4) / 15), 13.6, z0 + 2.35], 0.15, 0.24)
    y.beam(0, 11.92, z0 + 4.33, 2 * X + 3.0, 0.30, 0.16, 0, 1)
    // The bench under the timetable, and the rail for the clothes
    for (let i = 0; i < 3; i++) y.beam(0, 1.28, BACK + 1.15 + i * 0.36, 12.6, 0.12, 0.32, 0)
    for (let i = -2; i <= 2; i++) y.beam(i * 2.9, 0.85, BACK + 1.5, 0.22, 0.80, 0.92, 1)
    for (const k of ENDS) y.beam(k * 6.0, 2.45, FRONT + 0.15, 0.24, 4.2, 0.24, 1, 0, 1).from([k * 6.0, 3.6, FRONT + 0.15], [k * 5.3, 4.42, FRONT + 0.15], 0.12, 0.15).lamp(k * 6.75, 9.0, FRONT + 0.75)
    y.geo('turned', new CylinderGeometry(0.075, 0.075, 12.6, low ? 8 : 14).rotateZ(Math.PI / 2).translate(0, 4.50, FRONT + 0.15))
  })
  y.at(CX, 0, 0, 0, () => surround(y, W, H, CY, BACK + 0.95, 0.46))
  yield

  /* The post with the red disc on a long arm, and the boards that can change places */
  const P = [-10.4, 3.6], loose = mason(low, 33)
  y.at(P[0], 0, P[1], 0.42, () => {
    y.lay('cut', (m) => m.block([-0.85, 0.85], [-0.5, 0.42], [-0.85, 0.85], { bevel: 0.06, ledge: 0.4 }).block([-0.55, 0.55], [0.3, 0.86], [-0.55, 0.55], { bevel: 0.05, ledge: 0.28 }))
    y.beam(0, 5.4, 0, 0.42, 9.6, 0.42, 1, 1, 1).beam(0, 10.25, 0, 0.62, 0.20, 0.62, 1).geo('gold', lathe([[0, 11.1], [0.07, 10.9], [0.17, 10.65], [0.08, 10.45], [0.14, 10.3], [0, 10.28]], 14))
    for (const g of serpents((u, q, d) => [u, q + 0.95, 0.21 + d], 0.38, 2.5, { loops: low ? 3 : 5, body: 0.055, thick: 0.05, low, seed: 41 })) y.geo('carve', g)
    y.geo('iron', new CylinderGeometry(0.13, 0.13, 0.72, 14).rotateX(Math.PI / 2).translate(0, 9.35, 0.05))
  })
  for (let i = 0; i < (low ? 16 : 40); i++) { const a = rnd(i, 31) * TAU, s = 0.07 + 0.2 * rnd(i, 32) ** 2; if (i % 3) loose.rock(CX + (rnd(i, 33) - 0.5) * 17, s * 0.3, (i % 2 ? FRONT + 1.3 : BACK - 0.8) + (rnd(i, 34) - 0.5) * 0.7, s); else loose.rock(P[0] + Math.sin(a) * 1.2, s * 0.3, P[1] + Math.cos(a) * 1.2, s) }
  // A milestone beside the road
  loose.stone((u, q, d) => [-7.9 + u, q, 6.5 + d], -0.52, 0.52, -0.2, 1.7, { push: 0.22, deep: 0.3, bevel: 0.10 }).stone((u, q, d) => [-7.9 - u, q, 6.5 - d], -0.52, 0.52, -0.2, 1.7, { push: 0.22, deep: 0.3, bevel: 0.10 })
  loose.stone((u, q, d) => [-7.9 + 0.52 + d, q, 6.5 - u], -0.24, 0.24, -0.2, 1.66, { deep: 0.2 }).stone((u, q, d) => [-7.9 - 0.52 - d, q, 6.5 + u], -0.24, 0.24, -0.2, 1.66, { deep: 0.2 }).stone((u, q, d) => [-7.9 + u, 1.68 + d, 6.5 - q], -0.5, 0.5, -0.22, 0.22, { deep: 0.2 })
  y.geo('cut', loose.done())
  yield

  /* The wagon. It stands along x: its front looks to the left, its open side to us. */
  const LONG = 5.6, DEEP = 2.5, FLOOR = 1.55, HIGH = 5.1, big = 1.02, small = 0.86
  cart.lay('deck', (m) => m.boards((u, q, d) => [q, FLOOR + d, u], -DEEP / 2, DEEP / 2, -LONG / 2, LONG / 2, { wide: 0.34 }))
  cart.lay('board', (m) => {
    m.boards((u, q, d) => [q, u, -DEEP / 2 - d], FLOOR, FLOOR + 1.0, -LONG / 2, LONG / 2, { wide: 0.32 }).boards((u, q, d) => [q, -u, -DEEP / 2 + 0.1 + d], -FLOOR - 1.0, -FLOOR, -LONG / 2, LONG / 2, { wide: 0.32 })
    for (const k of ENDS) m.boards(k > 0 ? (u, q, d) => [LONG / 2 + d, q, -u] : (u, q, d) => [-LONG / 2 - d, q, u], -DEEP / 2, DEEP / 2, FLOOR, FLOOR + 1.05, { wide: 0.34 })
  })
  for (const e of ENDS) {
    cart.beam(0, FLOOR - 0.16, e * (DEEP / 2 - 0.12), LONG + 0.5, 0.26, 0.24, 0, 1, 1)
    for (const k of ENDS) cart.beam(k * (LONG / 2 - 0.02), (FLOOR + HIGH) / 2 - 0.35, e * DEEP / 2, 0.22, HIGH - FLOOR - 0.5, 0.22, 1, 1)
    cart.beam(0, HIGH - 0.75, e * DEEP / 2, LONG + 0.3, 0.20, 0.20, 0, 1)
  }
  for (const x of [-1.75, 1.75]) cart.beam(x, x < 0 ? small : big, 0, 0.24, 0.24, DEEP + 0.9, 2).beam(x, FLOOR - 0.42, 0, 0.30, 0.34, DEEP - 0.2, 2)
  for (const e of ENDS) cart.from([-2.7, 1.25, e * 0.55], [-5.9, 0.62, e * 0.42], 0.13, 0.16)
  cart.beam(-5.8, 0.62, 0, 0.13, 0.13, 1.1, 2)
  for (const e of ENDS) { const g = dragon(0.85, low).scale(0.52, 0.52, 0.52); cart.geo('carve', mirror(g).translate(-LONG / 2 - 0.02, FLOOR + 1.0, e * (DEEP / 2 - 0.05))) }
  for (let i = 0; i < 5; i++) { const x = -LONG / 2 + (i * LONG) / 4, pts = Array.from({ length: 11 }, (_, j) => { const a = (j / 10) * Math.PI; return [x, HIGH - 0.75 + Math.sin(a) * 1.05, -Math.cos(a) * (DEEP / 2 + 0.02)] }); cart.rope(pts, 0.045, 20) }
  cart.geo('turned', new CylinderGeometry(0.05, 0.05, LONG + 0.2, 10).rotateZ(Math.PI / 2).translate(0, HIGH - 1.0, 0.55)).lamp(-LONG / 2 - 0.45, HIGH - 1.75, 0.95).geo('iron', new RoundedBoxGeometry(0.55, 0.05, 0.05, 1, 0.01).translate(-LONG / 2 - 0.25, HIGH - 0.72, 0.95))
  for (let r = 0; r < 2; r++) cart.beam(0, FLOOR + 0.95 + r * 0.9, -DEEP / 2 + 0.35, LONG - 0.3, 0.07, 0.55, 0)
  const body = cart.done(), wagon = new Group()
  yield
  // Its cover of sailcloth, and the side that folds down as an awning
  const canvas = piece(out, /* glsl */ `bool inner_ = false; if (dot(N, V) < 0.) N = -N; float th = vnoise(vec3(vUv.x * 90., vUv.y * 90., 1.)) * .5 + vnoise(vec3(vUv.x * 11., vUv.y * 9., 2.)) * .5; bool odd = mod(floor(vUv.x / .70), 2.) < 1.; base = odd ? vec3(.42, .37, .28) : vec3(.030, .031, .034); base *= .55 + .7 * th; float seam = smoothstep(.030, .010, abs(fract(vUv.x / .70) - .02) * .70); base *= 1. - .35 * seam; float dirt = smoothstep(.42, .72, fbm3(vec3(vUv * vec2(.9, .7), 6.))); base = mix(base, base * .45 + vec3(.012, .010, .006), dirt * .7); rough = .95; float sag = vnoise(vec3(vUv * 2.2, 3.)); N = normalize(N + vec3(0., sag - .5, 0.) * .35); float snow = smoothstep(.70, .92, N.y) * smoothstep(.45, .65, fbm3(vP * 2.)); base = mix(base, vec3(.36, .39, .44), snow * .6); more += base * vec3(1., .60, .28) * .35 * smoothstep(.0, -.2, dot(N, V) - 1.); ${kit.heart} ${kit.fade}`, { extra: kit.extra })
  canvas.side = 2
  const cover = new Mesh(sheet((a, b) => { const q = b * Math.PI * 0.86 + Math.PI * 0.14, x = (a - 0.5) * (LONG + 0.5), dip = 0.045 * Math.cos(a * 4 * TAU) - 0.05; return v(x, HIGH - 0.72 + Math.sin(q) * (1.12 + dip), Math.cos(q) * (DEEP / 2 + 0.10 + dip)) }, low ? 16 : 48, low ? 10 : 26, (a, b) => [a * (LONG + 0.5), b * 4.0]), canvas)
  const flap = new Group(), fold = new Mesh(sheet((a, b) => v((a - 0.5) * (LONG + 0.4), -b * 2.55, 0.05 * Math.sin(b * Math.PI) + 0.03 * Math.sin(a * 24) * b), low ? 16 : 48, low ? 6 : 14, (a, b) => [a * (LONG + 0.4), 4 + b * 2.55]), canvas), rod = new Mesh(new CylinderGeometry(0.05, 0.05, LONG + 0.7, 8).rotateZ(Math.PI / 2).translate(0, -2.55, 0), kit.metal(out, 0.3))
  flap.add(fold, rod)
  flap.position.set(0, HIGH - 0.30, DEEP / 2 + 0.05)
  const props = many(new CylinderGeometry(0.035, 0.035, 1, 7).translate(0, 0.5, 0), kit.iron(), 2)
  const wheelwood = piece(out, `bool inner_ = false; float r = length(vO.xy), a = atan(vO.x, vO.y); if (r > .97 * vS.x || abs(vO.z) > .17) { iron(vO * 2.2, N, base, rough, metal); base *= 1.2; } else { oak(vec3(r * 1.4, a * 2., vO.z) + vT.x * 7., vec3(0., 1., 0.), close, N, base, rough); base *= .85; } float mud = smoothstep(.45, .75, fbm3(vO * 2.) + .25 * smoothstep(.6, 1.05, r)); base = mix(base, vec3(.045, .034, .022), mud * .7); ${kit.heart} ${kit.fade}`, { extra: kit.extra })
  const wheels = many(wheelShape(1, low), wheelwood, 4)
  for (let i = 0; i < 4; i++) wheels.userData.size(i, 1, 1, 1)
  wagon.add(...body.list, cover, flap, props, wheels)
  yield

  /* The clothes: on the rail of the shelter, in the wagon, and on the rail that slides out */
  const tee = garment(low, 0.34, false), hoodie = garment(low, 0.86, true), cloth_ = cotton(kit)
  cloth_.side = 2
  const LOOKS = [[0, 0, 1], [4, 1, 0], [1, 2, 0], [2, 0, 0], [3, 3, 1], [5, 1, 0], [4, 2, 0], [0, 1, 0], [3, 0, 1], [6, 3, 0]]
  const RAIL = 6, IN = 4, tees = [], hoods = []
  for (let i = 0; i < RAIL + IN; i++) (LOOKS[i][2] ? hoods : tees).push(i)
  const racks = [[tees, many(tee, cloth_, tees.length)], [hoods, many(hoodie, cloth_, hoods.length)]]
  const sliding = new Mesh(flat([new CylinderGeometry(0.055, 0.055, LONG - 0.4, 10).rotateZ(Math.PI / 2), ...ENDS.map((k) => new CylinderGeometry(0.04, 0.04, 2.0, 8).rotateX(Math.PI / 2).translate(k * (LONG / 2 - 0.3), 0, -1.0))]), kit.metal(out, 0.5))
  // The disc on its arm
  const arm = new Group(), disc_ = new Mesh(flat([lathe([[0, -0.07], [0.98, -0.07], [1.02, -0.03], [1.02, 0.03], [0.98, 0.07], [0, 0.07]], low ? 32 : 64).rotateX(Math.PI / 2).translate(0, 3.0, 0), new TorusGeometry(1.03, 0.07, 8, low ? 32 : 64).translate(0, 3.0, 0)]), piece({ ...out, uCall: { value: 0 } }, `bool inner_ = false; vec2 q = vO.xy - vec2(0., 3.); float r = length(q); if (r > .97) { iron(vO * 3., N, base, rough, metal); base *= 1.4; } else { float chip = smoothstep(.62, .72, fbm3(vO * 3.4)), worn = vnoise(vO * 34.); rock(vO * 2., .2, N, base, rough); base = mix(vec3(.52, .040, .014) * (.7 + .5 * worn), vec3(.060, .040, .028), chip * .85); rough = .55; float ring_ = smoothstep(.030, .018, abs(r - .80)); base = mix(base, vec3(.62, .56, .46), ring_ * (1. - chip)); glow = vec3(${DISC}) * uCall * (.35 + .35 * smoothstep(.9, .0, r)) * (1. - chip); more += base * uCall * .8; } ${kit.heart} ${kit.fade}`, { extra: `${kit.extra} uniform float uCall;` }))
  const bar = kit.wood(out, [[0, 1.05, 0, 0.17, 2.3, 0.15, 1, 1, 1], [0, -0.55, 0, 0.30, 0.55, 0.24, 1, 0, 1]])
  arm.add(disc_, bar)
  const post = new Group()
  post.position.set(P[0], 0, P[1])
  post.rotation.y = 0.42
  arm.position.set(0, 9.35, 0.46)
  // The boards on the post, each with a line that says what it is
  const planks = many(new RoundedBoxGeometry(3.3, 0.74, 0.14, low ? 1 : 2, 0.04).translate(0.55, 0, 0), piece(out, /* glsl */ `bool inner_ = false; vec2 p = vec2(vO.x - .55, vO.y); oak(vO * vec3(.9, 1., 1.) + vT.x * 7., vec3(1., 0., 0.), close, N, base, rough); base *= 1.25; float tip_ = 1.65 - abs(p.y) * .62; if (p.x > tip_ - .02) discard; float e = min(min(tip_ - p.x, p.x + 1.65), .37 - abs(p.y)); base *= mix(.45, 1., smoothstep(.0, .06, e)); float id = floor(vT.x + .5), m = 9.; vec2 q = p + vec2(1.05, 0.);
    if (vO.z > .05) { m = rune(q / .52, id * 5. + 2.) * .52; for (int i = 0; i < 5; i++) if (float(i) < 3. + mod(id, 3.)) m = min(m, rune((p - vec2(-.42 + float(i) * .36, 0.)) / .40, id * 11. + float(i) * 3.) * .40); float bar_ = abs(p.x + .70) - .012; m = min(m, max(bar_, abs(p.y) - .22) + .012); float cut = smoothstep(.034, .016, m); base *= 1. - .8 * cut; glow = mix(uTint, vec3(1., .8, .5), .45) * cut * (.10 + 1.6 * vT.y); more += base * uTint * vT.y * .5; } ${kit.heart} ${kit.fade}`, { extra: kit.extra }), 4)
  post.add(arm, planks)
  // Crates and rolls that get stacked beside the wagon
  const crates = many(new RoundedBoxGeometry(1, 1, 1, low ? 1 : 2, 0.03), piece(out, /* glsl */ `bool inner_ = false; vec3 q_ = vO * vS; vec3 a_ = abs(vO); bool top_ = a_.y > max(a_.x, a_.z) - .001; vec2 p = top_ ? q_.xz : vec2(a_.x > a_.z ? q_.z : q_.x, q_.y); vec2 s_ = top_ ? vS.xz : vec2(a_.x > a_.z ? vS.z : vS.x, vS.y); float b = (p.y + 3.) / .235, id = hash(vec3(floor(b), vT.x * 9., 1.)); oak(vec3(p.x, p.y, id * 7. + vT.x * 5.), vec3(1., 0., 0.), close, N, base, rough); base *= (.75 + .5 * id) * smoothstep(.5, .45, abs(fract(b) - .5)); vec2 e = s_ * .5 - abs(p); float rim = min(e.x, e.y); if (rim < .11) { base *= .72; ao = mix(.6, 1., smoothstep(.09, .11, rim) + smoothstep(.09, .06, rim)); } if (length(vec2(e.x - .055, e.y - .055)) < .025) { iron(q_ * 3., N, base, rough, metal); base *= 1.5; }
    if (!top_ && rim > .11) { float m = rune(p / .46, floor(vT.x * 30.)); float cut = smoothstep(.09, .045, m); base = mix(base, vec3(${DISC}) * .30, cut * .8); glow = vec3(${DISC}) * cut * vT.z; } more += base * vec3(1., .75, .45) * vT.z * .8; ${kit.heart} ${kit.fade}`, { extra: kit.extra }), 9)
  for (const [k, x, z, s, q = 0] of [['barrel', CX + 8.9, FRONT + 0.6, 1.35], ['bucket', CX + 9.7, FRONT + 1.3, 0.62], ['barrel', CX - 8.9, FRONT + 0.2, 1.2], ['basket', CX - 5.6, BACK + 1.5, 0.75, 1.34], ['sack', CX + 5.4, BACK + 1.5, 0.75, 1.34], ['jar', CX - 6.6, FRONT + 0.4, 0.9, 0.42]]) stock.push([k, x, q, z, s])
  const a = y.done({ more: 1.0 }), screen = hang({ w: W, h: H })
  screen.group.position.set(CX, CY, BACK + 0.92)
  const fire = createFire(shared, a.candles), own = createFire(shared, body.candles)
  wagon.add(own.mesh)
  group.add(...a.list, screen.group, ...goods(kit, stock, out), post, wagon, ...racks.map(([, m]) => m), sliding, crates, fire.mesh)
  const STOP = v(6.2, 0, 4.9), TURN = -0.30, seat = [0, 1, 2, 3], from_ = [0, 1, 2, 3], c = Math.cos(TURN), s = Math.sin(TURN), wp = v(0, 0, 0)
  let swap = 0, pair = 0
  return {
    group, screen, hearth: v(CX, 5, 1), parts: [[screen.back], [planks], racks.map(([, m]) => m), [crates, body.board]],
    at: [v(CX, 13.4, -0.6), v(P[0], 7.4, P[1] + 0.6), v(CX + 2.6, 5.0, FRONT + 0.8), v(8.6, 6.6, 4.6)],
    tick(t, o, chosen, eye, dt) {
      const call = ease(clamp(o * 2.4)), roll = ease(clamp((o - 0.14) / 0.52)), unfold = ease(clamp((o - 0.62) / 0.24)), slide = ease(clamp((o - 0.76) / 0.24))
      arm.rotation.z = 2.05 * (1 - call) + 0.012 * Math.sin(t * 1.3) * call
      disc_.material.uniforms.uCall.value = call * (0.75 + 0.25 * Math.sin(t * 2.2))
      // It rolls in from the edge of the road, and rocks once when it stands.
      const gone = (1 - roll) * 3.4, rock_ = roll >= 1 ? 0 : 0.008 * Math.sin(gone * 9)
      wagon.position.set(STOP.x + c * gone, 0, STOP.z - s * gone)
      wagon.rotation.set(0, TURN, rock_)
      ;[[-1.75, 1], [-1.75, -1], [1.75, 1], [1.75, -1]].forEach(([x, e], i) => { const r = x < 0 ? small : big; wheels.userData.tone(i, i, 0, 0, 1); wheels.userData.put(i, (q) => { q.position.set(x, r, e * (DEEP / 2 + 0.30)); q.rotation.set(0, e < 0 ? Math.PI : 0, (e < 0 ? -1 : 1) * (gone / r + i)); q.scale.set(r, r, 1) }) })
      // The side folds up into an awning on two props.
      const lift = unfold * 1.92
      flap.rotation.x = -lift
      for (let i = 0; i < 2; i++) props.userData.put(i, (q) => { const k = ENDS[i], a0 = v(k * (LONG / 2 - 0.05), FLOOR + 1.1, DEEP / 2 + 0.05), b0 = v(k * (LONG / 2 - 0.05), HIGH - 0.30 - Math.cos(lift) * 2.5, DEEP / 2 + 0.05 + Math.sin(lift) * 2.5), d = b0.clone().sub(a0); q.position.copy(a0); q.quaternion.setFromUnitVectors(v(0, 1, 0), d.clone().normalize()); q.scale.set(1, unfold > 0.05 ? d.length() : 0.0001, 1) })
      wagon.updateMatrix()
      const outward = 0.55 + slide * 1.35
      sliding.position.copy(wp.set(0, HIGH - 1.55, outward).applyMatrix4(wagon.matrix))
      sliding.rotation.y = TURN
      for (const [list, m] of racks) list.forEach((n, j) => {
        const [look, dye] = LOOKS[n], lively = 0.045 * Math.sin(t * 0.9 + n * 1.9) + 0.02 * Math.sin(t * 2.1 + n)
        m.userData.tone(j, look, dye, rnd(n, 3), (chosen === 2 ? 0.55 : 0) + 0.12 * o)
        m.userData.put(j, (q) => {
          if (n < RAIL) { q.position.set(CX - 4.95 + n * 1.98, 4.50, FRONT + 0.15); q.rotation.set(0, lively * 1.6 + 0.10 * Math.sin(n * 2.3), 0); q.scale.setScalar(1.70) }
          else { const i = n - RAIL; q.position.copy(wp.set(-1.98 + i * 1.32, HIGH - 1.55, outward).applyMatrix4(wagon.matrix)); q.rotation.set(0, TURN + lively + 0.35 * (1 - slide), 0); q.scale.setScalar(1.24) }
          q.translateY(-1.285 * q.scale.x)
        })
      })
      // Two boards change places, now and then; faster when somebody asks about it.
      swap += dt * (chosen === 1 ? 0.75 : 0.32) * (o > 0.8 ? 1 : 0)
      if (swap > 1.9) { swap = 0; pair = (pair + 1 + Math.floor(rnd(Math.floor(t), 4) * 2)) % 3; for (let i = 0; i < 4; i++) from_[i] = seat[i]; const p = seat.indexOf(pair), q = seat.indexOf(pair + 1); seat[p] = pair + 1; seat[q] = pair }
      const go = ease(clamp(swap))
      for (let i = 0; i < 4; i++) {
        const h = from_[i] + (seat[i] - from_[i]) * go, moving = from_[i] !== seat[i] ? Math.sin(Math.PI * go) : 0, side = i % 2 ? -1 : 1
        planks.userData.tone(i, i, 0.22 * o + 0.9 * moving + (chosen === 1 ? 0.5 : 0), 0, 1)
        planks.userData.put(i, (q) => { q.position.set(0, 6.55 - h * 0.92, 0.32 + moving * (seat[i] > from_[i] ? 0.95 : 0.35)); q.rotation.y = side < 0 ? 0.10 : -0.08 })
      }
      // The crates arrive one after the other, and leave together when the pile is full.
      const beat = (t * (chosen === 3 ? 0.13 : 0.075)) % 1
      for (let i = 0; i < 9; i++) {
        const f = clamp((beat * 11.5 - i) / 0.8), away = clamp((beat - 0.94) / 0.05), layer = i < 5 ? 0 : i < 8 ? 1 : 2, x = [[0, 1.12, 2.2, 0.5, 1.75], [0.5, 1.6, 1.1], [1.0]][layer][i - [0, 5, 8][layer]], z = [[0, 0.05, 0, 1.05, 1.1], [0.2, 0.3, 1.1], [0.5]][layer][i - [0, 5, 8][layer]]
        crates.userData.size(i, 0.98, 0.86, 0.92)
        crates.userData.tone(i, rnd(i, 6), 0, (f < 1 && f > 0 ? 0.9 * (1 - f) : 0) + (chosen === 3 ? 0.35 : 0.05), 1)
        crates.userData.put(i, (q) => { q.position.set(10.0 + x * 0.62 - z * 0.62, 0.45 + layer * 0.87 + (1 - ease(f)) * 1.6, 0.3 + z * 0.9 + x * 0.55); q.rotation.y = -0.55 + (rnd(i, 7) - 0.5) * 0.22; q.scale.set(0.98, 0.86, 0.92).multiplyScalar(Math.max(0.0001, ease(clamp(f * 2.2)) * (1 - away))) })
      }
    },
  }
}
