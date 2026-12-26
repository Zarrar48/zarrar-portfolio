import { CatmullRomCurve3, CylinderGeometry, Group, Mesh, PlaneGeometry, SphereGeometry, TorusGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createFire } from './carve'
import { serpents } from './carver'
import { flat, lathe, patterns, rake } from './housekit'
import { goods, table } from './houses'
import { clamp, ease, many, piece, rnd, TAU, v } from './kit'
import { courses, mason, slope } from './mason'
import { foliage } from './tree'
import { ENDS, room, surround, yard } from './yard'

/* 8. PrivacyGuard, encryption: a vault. Tags with names come in along a line, pass the
   lens that finds what is private, and go through the wall. On the other side they come
   out in runes. Between the two stands the round door: five rings, one for each cipher,
   that turn until their notches meet. Then the key turns, and the door opens. */
const F = -1.2, C = -4.4, CY = 11.7, W = 11.2, H = 6.6, HALF = 6.4, R = 3.25, DOOR = 4.25, V = 0.92
const RINGS = [2.71, 2.27, 1.83, 1.39, 0.95], RUNES = [36, 30, 24, 18, 12]

export function* vault({ kit, low, hang, shared }) {
  const group = new Group(), y = yard(kit), out = kit.outside, rowH = low ? 0.98 : 0.72
  /* The round tower of stone behind it */
  const girth = (h) => 7.4 + 0.30 * Math.exp(-(h + 0.7) / 1.8), spin = (u, q, d) => { const a = u / 7.4, r = girth(q) + d; return [Math.sin(a) * r, q, C + Math.cos(a) * r] }, from = 1.12 * 7.4, to = (TAU - 1.12) * 7.4
  const slits = [1.75, 2.6, TAU - 2.6, TAU - 1.75]
  y.lay('cut', (m) => {
    m.sheet(spin, from, to, -0.7, 8.4, low ? 28 : 60, 4)
    m.wall(spin, from, to, [[-0.7, 0.05, 0.34], [0.05, 0.62, 0.18], ...courses(0.62, 7.5, rowH, 31), [7.5, 8.0, 0.22], [8.0, 8.4, 0.34]], { cut: (a, b) => slits.filter(() => b > 3.4 && a < 5.4).map((s) => [s * 7.4 - 0.55, s * 7.4 + 0.55]) })
    for (const s of slits) { m.stone(spin, s * 7.4 - 0.8, s * 7.4 + 0.8, 5.0, 5.6, { push: 0.16 }).stone(spin, s * 7.4 - 0.75, s * 7.4 + 0.75, 2.95, 3.4, { push: 0.22 }); for (const e of ENDS) m.stone(spin, s * 7.4 + (e > 0 ? 0.24 : -0.62), s * 7.4 + (e > 0 ? 0.62 : -0.24), 3.4, 5.0, { push: 0.08 }) }
  })
  for (const s of slits) y.pane(Math.sin(s) * 7.44, 4.15, C + Math.cos(s) * 7.44, s, 0.18, 0.55, 0.75)
  yield
  /* Its face: a wall with a round hole, and a ring of cut stones about it */
  const face = (u, q, d) => [u, q, F + d], hole = (q, r) => Math.sqrt(Math.max(0, r * r - (q - DOOR) ** 2)), top = 8.0
  y.lay('cut', (m) => {
    const rows = [[-0.6, 0.05, 0.20], ...courses(0.05, 7.4, rowH, 5), [7.4, top, 0.24]]
    m.wall(face, -HALF, HALF, rows, { cut: (a, b) => { const q = Math.min(Math.abs(a - DOOR), Math.abs(b - DOOR), a < DOOR && b > DOOR ? 0 : 9), w = q < R + V - 0.08 ? Math.sqrt((R + V - 0.08) ** 2 - q * q) : 0; return w ? [[-w, w]] : [] } })
    for (const e of ENDS) m.sheet(face, e > 0 ? R + 0.05 : -HALF, e > 0 ? HALF : -R - 0.05, -0.6, top, 4, 6)
    m.sheet((u, q, d) => { const lo = DOOR + hole(DOOR + u, R); return face(u, lo + (top - lo) * q, d) }, -R - 0.05, R + 0.05, 0, 1, 24, 2)
    m.sheet((u, q, d) => { const hi = DOOR - hole(DOOR + u, R); return face(u, -0.6 + (hi + 0.6) * q, d) }, -R - 0.05, R + 0.05, 0, 1, 24, 2)
    // Stones of the ring, with a bigger one at each quarter
    const N = low ? 16 : 24, bow = (u, q, d) => { const a = u / (R + V / 2); return [Math.sin(a) * q, DOOR + Math.cos(a) * q, F + d] }, step = (TAU * (R + V / 2)) / N
    for (let i = 0; i < N; i++) { const key = i % (N / 4) === 0; m.stone(bow, (i - 0.5) * step, (i + 0.5) * step, R, R + V + (key ? 0.16 : 0), { push: key ? 0.30 : 0.16 }) }
    // The two sides of it, back to the tower, and three steps
    for (const e of ENDS) m.sheet((u, q, d) => [e * (HALF + d), q, F - u], 0, 1.9, -0.6, top, 1, 6).wall(e > 0 ? (u, q, d) => [HALF + d, q, F - u] : (u, q, d) => [-HALF - d, q, F - 1.9 + u], 0, 1.9, rows, { size: 0.95 })
    m.block([-3.0, 3.0], [-0.4, 0.30], [F + 0.2, F + 1.9], { bevel: 0.06, ledge: 0.6 }).block([-2.3, 2.3], [-0.2, 0.62], [F + 0.1, F + 1.1], { bevel: 0.06, ledge: 0.5 })
  })
  // The way through the wall, round as well
  y.lay('cut', (m) => { const L = TAU * R, tube = (u, q, d) => { const a = q / R; return [Math.sin(a) * (R - d), DOOR + Math.cos(a) * (R - d), F - u] }; m.sheet(tube, 0, 1.5, 0, L, 1, 40).wall(tube, 0, 1.5, courses(0, L, rowH, 7), { size: 0.8 }) })
  yield
  /* The timber house on top, with the screen in its front, and a roof like a helmet */
  const back = -7.4, gable = [[7.5, 14.95], [6.3, 16.0], [3.1, 18.7], [0.01, 22.6]], high = (u) => { const a = Math.abs(u); return a > 6.3 ? 15.9 : a > 3.1 ? 18.6 - ((a - 3.1) / 3.2) * 2.7 : 22.5 - (a / 3.1) * 3.9 }
  y.lay('board', (m) => {
    m.boards((u, q, d) => [u, q, F - 0.05 + d], -6.2, 6.2, top, high, { holes: [[0, CY, W / 2 - 0.2, H / 2 - 0.2], [0, 18.2, 0.86, 0.86, 1]] }).boards((u, q, d) => [-u, q, back - d], -6.2, 6.2, 8.4, high, { wide: 0.8 })
    for (const k of ENDS) m.boards(k > 0 ? (u, q, d) => [6.2 + d, q, -u] : (u, q, d) => [-6.2 - d, q, u], k > 0 ? -F : back, k > 0 ? -back : F, 8.2, 15.8)
  })
  for (const k of ENDS) {
    y.beam(k * 6.25, 11.9, F, 0.66, 7.9, 0.66, 1).beam(k * 6.25, 12.0, back, 0.5, 7.6, 0.5, 1, 1)
    for (const g of serpents((u, q, d) => [k * 6.25 + u, q + 8.4, F + 0.33 + d], 0.60, 7.0, { loops: low ? 5 : 8, body: 0.075, thick: 0.07, low, seed: 21 })) y.geo('carve', g)
    for (const q of [8.35, 11.9, 15.7]) y.beam(k * 6.28, q, (F + back) / 2, 0.28, 0.34, F - back + 0.3, 2, 1)
    y.from([k * 6.3, 8.6, F - 0.3], [k * 6.3, 11.7, back + 0.3], 0.2, 0.28).from([k * 6.3, 12.1, back + 0.3], [k * 6.3, 15.5, F - 0.3], 0.2, 0.28).pane(k * 6.30, 13.9, C + 0.2, (k * Math.PI) / 2, 0.26, 0.44)
    for (let i = 0; i < 3; i++) { const p = gable[i], q = i === 2 ? [-0.22, 23.05] : gable[i + 1], [x, r, l, t] = rake([k * p[0], p[1]], [k * q[0], q[1]]); y.beam(x, r + 0.04, F + 1.02 + (k > 0 ? 0.06 : 0), l + 0.1, 0.46, 0.14, 0, 1, 0, t).beam(x, r + 0.04, back - 0.9, l + 0.1, 0.40, 0.12, 0, 0, 0, t) }
  }
  yield
  y.beam(0, top + 0.22, F + 0.08, 13.4, 0.50, 0.62, 0, 2, 1).beam(0, 15.72, F + 0.06, 12.8, 0.42, 0.46, 0, 1, 1).roof(gable, back - 0.85, F + 0.98, {})
  y.beam(0, 22.75, (back + F) / 2, 0.30, 0.34, F - back + 2.3, 2, 1).geo('iron', new TorusGeometry(0.88, 0.08, 6, low ? 20 : 40).translate(0, 18.2, F + 0.10)).pane(0, 18.2, F + 0.02, 0, 0.84, 0.02, 0.9)
  for (let i = 0; i < 4; i++) y.beam(0, 18.2, F + 0.09, 1.7, 0.08, 0.08, 0, 0, 0, (i * Math.PI) / 4)
  for (const [z, q] of [[F + 1.0, 0], [back - 0.9, Math.PI]]) y.at(0, 0, z, q, () => { for (const k of ENDS) y.beam(k * 0.30, 23.35, 0, 0.14, 1.05, 0.12, 1, 0, 0, -k * 0.42) })
  surround(y, W, H, CY, F + 0.12, 0.52)
  // The skirt of shingles between the stone and the timber
  const skirt = slope([[8.35, 7.75], [7.3, 8.65], [5.2, 10.9]])
  y.lay('shake', (m) => m.shakes((a, s, d) => { const [r, h, nx, ny] = skirt.at(s), t = 1.02 + a * (TAU - 2.04), q = r + nx * d; return [Math.sin(t) * q, h + ny * d, C + Math.cos(t) * q] }, skirt.long, (s) => (TAU - 2.04) * skirt.at(s)[0], { dyed: patterns[3], open: true }))
  y.geo('roof', new CylinderGeometry(5.2, 8.35, 3.15, low ? 30 : 60, 1, true, 1.02, TAU - 2.04).translate(0, 9.30, C))
  for (let i = 0; i < 20; i++) { const a = 1.12 + (i / 19) * (TAU - 2.24), s = Math.sin(a), c = Math.cos(a); y.from([s * 7.2, 7.95, C + c * 7.2], [s * 8.3, 7.60, C + c * 8.3], 0.16, 0.24) }
  yield

  /* Where the line runs: a post on either side, and a hood of iron where it goes in */
  const lines = ENDS.map((k) => new CatmullRomCurve3([v(k * 11.0, 6.35, 1.9), v(k * 9.1, 5.75, 1.75), v(k * 7.2, 5.45, 1.5), v(k * 5.75, 5.42, 0.75), v(k * 5.35, 5.45, -0.4), v(k * 5.35, 5.5, -2.0)]))
  for (const k of ENDS) {
    const line = lines[k > 0 ? 1 : 0]
    y.rope(line.getSpacedPoints(low ? 8 : 16).map((p) => [p.x, p.y, p.z]), 0.034, low ? 16 : 40)
    y.lay('cut', (m) => m.block([k * 11.0 - 0.42, k * 11.0 + 0.42], [-0.4, 0.55], [1.9 - 0.42, 1.9 + 0.42], { bevel: 0.05, ledge: 0.24 })).beam(k * 11.0, 3.6, 1.9, 0.36, 6.4, 0.36, 1, 1, 1).from([k * 11.0, 6.55, 1.9], [k * 10.1, 6.75, 1.86], 0.18, 0.20).from([k * 11.0, 5.2, 1.9], [k * 10.35, 6.6, 1.88], 0.12, 0.15)
    y.geo('iron', new TorusGeometry(0.17, 0.05, 6, 18).translate(k * 11.0, 6.45, 2.12)).geo('iron', new CylinderGeometry(0.05, 0.05, 0.4, 8).rotateX(Math.PI / 2).translate(k * 11.0, 6.45, 2.05))
    for (const [x, q, a, b] of [[0, 5.95, 1.24, 0.14], [0, 3.92, 1.24, 0.14], [-0.56, 4.93, 0.14, 2.1], [0.56, 4.93, 0.14, 2.1]]) y.geo('iron', new RoundedBoxGeometry(a, b, 0.42, 1, 0.03).translate(k * 5.35 + x, q, F + 0.22))
  }
  // Plates of iron that hold the door
  for (const q of [-1.55, 1.55]) { y.geo('iron', new RoundedBoxGeometry(1.5, 0.46, 0.16, 1, 0.04).translate(-4.35, DOOR + q, F + 0.20)); for (let i = 0; i < 3; i++) y.geo('iron', new SphereGeometry(0.075, 8, 6).translate(-4.9 + i * 0.36, DOOR + q, F + 0.29)) }
  // Shelves in the treasury
  for (const q of [1.9, 3.5, 5.1]) y.beam(0, q, -7.95, 6.6, 0.16, 0.8, 0)
  for (const x of [-3.2, -1.1, 1.1, 3.2]) y.beam(x, 3.6, -8.1, 0.18, 6.0, 0.5, 1)
  const dark = new Mesh(flat(ENDS.map((k) => new PlaneGeometry(1.0, 1.95).translate(k * 5.35, 4.93, F + 0.20))), piece(out, `bool inner_ = false; base = vec3(.004); rough = 1.; glow = uTint * .05 * smoothstep(1., .1, length((vUv - .5) * 2.)); ${kit.fade}`, { extra: kit.extra }))
  // The lens on the left
  const at = lines[0].getPointAt(0.40), way = lines[0].getTangentAt(0.40), LENS = Math.atan2(way.x, way.z)
  y.lay('cut', (m) => m.block([at.x - 0.55, at.x + 0.55], [-0.4, 0.7], [at.z - 0.55, at.z + 0.55], { bevel: 0.05, ledge: 0.3 })).geo('iron', new CylinderGeometry(0.10, 0.16, at.y - 2.2, 10).translate(at.x, (at.y - 2.2) / 2 + 0.6, at.z))
  y.geo('gold', flat([new TorusGeometry(1.06, 0.105, low ? 8 : 14, low ? 30 : 64), new TorusGeometry(0.90, 0.03, 6, low ? 30 : 64), ...[0, 1, 2, 3].map((i) => new SphereGeometry(0.15, 10, 8).translate(Math.sin((i * TAU) / 4) * 1.10, Math.cos((i * TAU) / 4) * 1.10, 0))]).rotateY(LENS).translate(at.x, at.y - 0.62, at.z))
  const glassy = new Mesh(new PlaneGeometry(1.86, 1.86).rotateY(LENS).translate(at.x, at.y - 0.62, at.z), piece({ ...out, uFind: { value: 0 } }, `vec2 q = (vUv - .5) * 2.; float r = length(q); if (r > 1.) discard; float scan = smoothstep(.05, .0, abs(q.y - sin(uTime * 1.1) * .8)); if (hash(vec3(gl_FragCoord.xy, 3.)) > .10 + .30 * smoothstep(.7, 1., r) + .55 * scan) discard; base = vec3(.02); rough = .1; glow = mix(uTint, vec3(1., .85, .6), .3) * (.25 + 1.2 * scan + uFind * .8);`, { extra: 'uniform float uFind;' }))
  yield

  /* A desk with the ledger, and a frame where the keys hang */
  const inside = [], keysAt = [7.7, 0, 4.7, -0.62]
  table(inside, -7.9, 5.0, 2.7, 0.5, false)
  const desk = kit.wood(out, inside)
  y.lamp(-8.6, 2.25, 5.3)
  y.at(...keysAt, () => {
    for (const k of ENDS) y.beam(k * 1.7, 1.75, 0, 0.26, 3.6, 0.26, 1, 1, 1).lay('cut', (m) => m.block([k * 1.7 - 0.34, k * 1.7 + 0.34], [-0.3, 0.32], [-0.34, 0.34], { bevel: 0.04, ledge: 0.2 })).from([k * 1.7, 2.7, 0], [k * 1.05, 3.4, 0], 0.13, 0.17)
    y.beam(0, 3.35, 0, 3.7, 0.24, 0.24, 0, 1).beam(0, 1.95, 0, 3.3, 0.16, 0.16, 0).roof([[0.80, 3.42], [0.42, 3.78], [0.01, 4.5]], -2.15, 2.15, { turn: Math.PI / 2, row: 0.28 }).beam(0, 4.56, 0, 4.5, 0.15, 0.17, 0, 1)
    y.lay('board', (m) => m.boards((u, q, d) => [u, q, -0.10 + d], -1.55, 1.55, 0.9, 3.2, { wide: 0.34 }).boards((u, q, d) => [-u, q, -0.14 - d], -1.55, 1.55, 0.9, 3.2, { wide: 0.5 }))
  })
  const kept = goods(kit, [['barrel', -9.3, 0, 3.4, 1.15], ['jar', -8.5, 0, 3.3, 0.9], ['barrel', 5.6, 0, 0.6, 1.2], ['barrel', 6.5, 0, 0.2, 1.0], ['jar', -5.0, 0, 0.5, 1.05], ['basket', -6.0, 0, 0.6, 0.8], ['barrel', -1.6, 0.9, -5.6, 1.3], ['jar', 1.4, 0.9, -5.2, 1.2], ['barrel', 2.1, 0.9, -5.8, 1.2]], out)
  const loose = mason(low, 28); for (let i = 0; i < (low ? 14 : 34); i++) { const a = 1.2 + rnd(i, 31) * (TAU - 2.4), s = 0.08 + 0.22 * rnd(i, 32) ** 2, r = 7.95 + rnd(i, 33) * 0.7; loose.rock(Math.sin(a) * r, s * 0.3, C + Math.cos(a) * r, s) }
  y.geo('cut', loose.done())
  for (const k of ENDS) y.geo('iron', new RoundedBoxGeometry(0.08, 0.10, 1.2, 1, 0.02).translate(k * 4.55, 7.15, F + 0.7)).lamp(k * 4.55, 6.0, F + 1.2)
  const a = y.done({ more: 1.3 }), screen = hang({ w: W, h: H })
  screen.group.position.set(0, CY, F + 0.10)
  yield

  /* The door */
  const door = new Group(), hinge = new Group(), bars = low ? 48 : 110
  const plate = (r0, r1, z0, z1, b = 0.035) => lathe([[r0, z0], [r1, z0], [r1, z1 - b], [r1 - b, z1], [r0 + b, z1], [r0, z1 - b], [r0, z0]], bars).rotateX(Math.PI / 2)
  const metalwork = piece({ ...out, uMeet: { value: 0 }, uStir: { value: 0 } }, /* glsl */ `bool inner_ = false; vec3 Zz = normalize(mat3(modelMatrix) * vec3(0., 0., 1.)); float r = length(vO.xy), a = atan(vO.x, vO.y) / 6.28318; vec3 Rr = normalize(mat3(modelMatrix) * vec3(vO.xy / r, 0.)), Tt = normalize(cross(Rr, Zz)); float k = floor((2.93 - r) / .44); bool front = dot(N, Zz) > .7; bool ring_ = k > -.5 && k < 4.5;
    if (ring_ && mod(k, 2.) > .5) { iron(vO * 2.1, N, base, rough, metal); base *= 1.25; } else bronze(vO * 1.9 + k, .62, N, base, rough, metal);
    if (front && ring_) { float n_ = 36. - 6. * k, m_ = 2.71 - .44 * k, s = a * n_, id = floor(s + .5) + k * 41.; vec2 p = vec2((fract(s + .5) - .5) * 6.28318 * m_ / n_, r - m_); float d = rune(p / .265, id), g_ = .02; vec2 dd = vec2(rune((p + vec2(g_, 0.)) / .265, id) - d, rune((p + vec2(0., g_)) / .265, id) - d) / g_; float cut = smoothstep(.085, .045, d), wall_ = smoothstep(.14, .085, d) * (1. - cut);
      float edge = smoothstep(.165, .180, abs(r - m_)) * smoothstep(.200, .185, abs(r - m_)); N = normalize(N - (Tt * -dd.x + Rr * dd.y) * wall_ * .16); base *= (1. - .72 * cut) * (1. + .5 * edge); ao = 1. - .45 * cut - .25 * wall_; metal *= 1. - .6 * cut;
      float notch = smoothstep(.030, .018, abs(a * 6.28318 * r)) * step(abs(r - m_), .205); base *= 1. - .85 * notch; float wave_ = pow(.5 + .5 * sin(uTime * .8 + id * 1.7), 8.); glow = uTint * cut * (.16 + .55 * wave_ + uStir * .9 + uMeet * 1.3) + mix(uTint, vec3(1., .85, .55), .6) * notch * (.3 + 2.6 * uMeet); }
    else if (front && k < 0.) { float s = fract(a * 24. + .5) - .5; vec2 p = vec2(s * 6.28318 * r / 24., r - 3.10); float bolt = smoothstep(.095, .06, length(p)); N = normalize(N + (Tt * -p.x + Rr * p.y) * bolt * 7.); base *= .8 + .7 * bolt; }
    else if (front) { vec2 q = vO.xy - vec2(0., .02); float d = min(length(q - vec2(0., .10)) - .115, max(abs(q.x) - .045 - max(0., .10 - q.y) * .16, abs(q.y + .12) - .22)); float h_ = smoothstep(.012, -.012, d), lip = smoothstep(.05, .0, abs(d - .03)); base = mix(base * (1. + .6 * lip), vec3(.004), h_); metal *= 1. - h_; glow = vec3(1., .72, .36) * h_ * (.10 + 2.6 * uMeet) + uTint * smoothstep(.10, .0, abs(d)) * uMeet * .5; }
    float grime = smoothstep(.40, .72, fbm3(vO * 1.3)); base *= 1. - .45 * grime; rough = mix(rough, .8, grime * .5); float seam = smoothstep(.205, .220, abs(fract((2.93 - r) / .44) * .44 - .22)); if (ring_ && !front) ao *= .5; ao *= 1. - .3 * seam * float(ring_);
    ${kit.heart} ${kit.fade}`, { extra: `${kit.extra} uniform float uMeet, uStir;` })
  const frame = new Mesh(flat([plate(2.94, 3.24, -0.42, 0.20, 0.05), plate(0.01, 2.94, -0.42, -0.06), plate(0.01, 0.72, -0.1, 0.34, 0.10)]), metalwork)
  const rings = RINGS.map((r, i) => new Mesh(plate(r - 0.213, r + 0.213, -0.05, i % 2 ? 0.13 : 0.22, 0.04), metalwork))
  const iron = kit.iron(), arms = new Mesh(flat([...[-1.55, 1.55].flatMap((q) => [new RoundedBoxGeometry(1.35, 0.42, 0.20, 1, 0.05).translate(-3.05, q, -0.18), new CylinderGeometry(0.20, 0.20, 0.72, low ? 10 : 18).translate(-3.62, q, -0.06)])]), iron)
  const bolts = many(new CylinderGeometry(0.115, 0.115, 0.62, low ? 8 : 14), iron, 8)
  const key = new Mesh(flat([new CylinderGeometry(0.055, 0.055, 1.05, 10).rotateX(Math.PI / 2).translate(0, 0, 0.62), new TorusGeometry(0.24, 0.055, 8, 24).translate(0, 0.30, 1.16), new TorusGeometry(0.10, 0.03, 6, 14).translate(0, 0.30, 1.16), new CylinderGeometry(0.085, 0.085, 0.10, 12).rotateX(Math.PI / 2).translate(0, 0, 1.05)]), kit.metal(out, 0.95))
  key.position.set(0, 0.10, 0)
  door.add(frame, ...rings, arms, bolts, key)
  hinge.position.set(-3.62, DOOR, F + 0.10)
  door.position.set(3.62, 0, 0)
  hinge.add(door)
  // What lies behind it
  const den = room(kit, [-3.9, 3.9], [0.6, 7.7], [-8.6, F - 1.2], [0, 2.6, -6.2], 34)
  yield

  /* The tags on the line, and the keys on their pegs */
  const COUNT = low ? 7 : 9, tag = flat([new RoundedBoxGeometry(0.68, 0.94, 0.075, low ? 1 : 2, 0.03).translate(0, -0.86, 0), new CylinderGeometry(0.016, 0.016, 0.42, 5).translate(0, -0.21, 0), new TorusGeometry(0.06, 0.018, 5, 12).rotateY(Math.PI / 2)])
  const tags = many(tag, piece(out, /* glsl */ `bool inner_ = false; vec2 p = vO.xy - vec2(0., -.86); if (vO.y > -.385) { iron(vO * 4., N, base, rough, metal); base *= 1.2; } else { vec3 q_ = vec3(p * 1.4, vO.z + vT.y * 9.); oak(q_, vec3(0., 1., 0.), close, N, base, rough); base = mix(base * 2.1, vec3(.36, .29, .19), .55) * (.8 + .4 * vnoise(vec3(p * 9., vT.y * 20.))); vec2 e = vec2(.34, .47) - abs(p); float in_ = min(e.x, e.y); base *= mix(.45, 1., smoothstep(.0, .05, in_)); float hole_ = smoothstep(.05, .035, length(p - vec2(0., .38))); base *= 1. - .9 * hole_;
      if (abs(vO.z) > .03) { p.x *= sign(vO.z); float ink = 0.; if (vT.x < .5) { for (int i = 0; i < 3; i++) { float yy = .20 - float(i) * .22, len = .10 + .15 * hash(vec3(float(i), vT.y * 40., 2.)); float w_ = .020 * sin(p.x * 78. + float(i) * 2. + vT.y * 30.) + .016 * sin(p.x * 131. + vT.y * 60.); float gap = step(.30, vnoise(vec3(p.x * 13. + vT.y * 30., float(i), 4.))); ink = max(ink, smoothstep(.017, .006, abs(p.y - yy - w_)) * step(p.x, len) * step(-.26, p.x) * gap); } base *= 1. - .86 * ink; glow = vec3(1., .30, .12) * vT.z * (ink * 1.6 + .10); }
        else { float m = 9.; for (int i = 0; i < 4; i++) { vec2 c = vec2(float(i % 2) - .5, .5 - float(i / 2)); m = min(m, rune((p - c * vec2(.30, .38) + vec2(0., .06)) / .31, floor(vT.y * 90.) + float(i) * 7.)); } ink = smoothstep(.095, .045, m); base *= 1. - .80 * ink; glow = uTint * ink * (.35 + 1.5 * vT.z); more += base * uTint * vT.z * .7; } } } ${kit.heart} ${kit.fade}`, { extra: kit.extra }), COUNT * 2 + 21)
  const keyShape = flat([new CylinderGeometry(0.045, 0.045, 0.72, 8).translate(0, -0.62, 0), new TorusGeometry(0.17, 0.042, 8, 20).translate(0, -0.10, 0), new CylinderGeometry(0.07, 0.07, 0.06, 10).translate(0, -0.28, 0), new RoundedBoxGeometry(0.20, 0.10, 0.05, 1, 0.012).translate(0.12, -0.90, 0), new RoundedBoxGeometry(0.14, 0.09, 0.05, 1, 0.012).translate(0.09, -0.74, 0)])
  const keys = many(keyShape, piece(out, `bool inner_ = false; if (vT.x > .5) bronze(vO * 4. + vT.y * 9., .8, N, base, rough, metal); else { iron(vO * 4. + vT.y * 9., N, base, rough, metal); base *= 1.3; } glow = mix(uTint, vec3(1., .75, .4), .4) * vT.z * (.10 + .8 * pow(1. - max(dot(N, V), 0.), 2.)); ${kit.heart} ${kit.fade}`, { extra: kit.extra }), 12)
  // Ivy on the tower
  const stems = []
  for (let i = 0; i < (low ? 60 : 150); i++) { const k = i % 2 ? 1 : -1, up = rnd(i, 42) ** 1.4 * 6.8, s = (1.35 + rnd(i, 41) * 1.1 * (1 - up / 11)) * k, r = girth(up) + 0.2; stems.push({ at: v(Math.sin(s) * r, up + 0.1, C + Math.cos(s) * r), way: v(Math.sin(s) + rnd(i, 44) - 0.5, -0.4 + rnd(i, 45) * 0.6, Math.cos(s)), size: 0.34 + 0.26 * rnd(i, 46) }) }
  const ivy = foliage(shared, stems, { green: 0.7 }), fire = createFire(shared, [...a.candles, [0, 0.9, -6.2, 1.5]])
  group.add(...a.list, dark, glassy, desk, ...kept, screen.group, hinge, den, tags, keys, ivy, fire.mesh)
  const rack = (i, o) => { const [x, , z, t] = keysAt, u = -1.25 + (i % 6) * 0.5, c = Math.cos(t), s = Math.sin(t); o.position.set(x + u * c + 0.12 * s, i < 6 ? 3.08 : 1.86, z - u * s + 0.12 * c); o.rotation.y = t }
  const turn = RINGS.map((_, i) => rnd(i, 8) * TAU), p = v(0, 0, 0)
  let clock = 0
  // What is kept in there: tags that nobody can read without the key
  for (let i = 0; i < 21; i++) { const j = COUNT * 2 + i, r = Math.floor(i / 7); tags.userData.tone(j, 1, rnd(i, 71), 0.55, 1); tags.userData.put(j, (m) => { m.position.set(-2.85 + (i % 7) * 0.95 + (rnd(i, 72) - 0.5) * 0.25, 3.34 + r * 1.6, -7.80); m.rotation.set(-0.16, (rnd(i, 73) - 0.5) * 0.5, (rnd(i, 74) - 0.5) * 0.12); m.scale.setScalar(0.98) }) }
  return {
    group, screen, hearth: v(0, 4, 3), parts: [[screen.back], [glassy], [frame], [a.board, desk]],
    at: [v(0, 16.6, -0.4), v(-8.2, 7.6, 2.0), v(3.4, 8.0, 0.4), v(7.9, 5.2, 4.7)],
    tick(t, o, chosen, eye, dt) {
      /* 0 to 6 s the rings turn, one after the other they stop with the notch on top;
         then the key turns, the bolts slide in and the door swings open for a while. */
      const LONG = 19, one = chosen === 2 ? 1.5 : 1
      clock = o > 0.6 ? (clock + dt * one) % LONG : 0
      const meet = ease(clamp((clock - 6.6) / 0.8)) * (1 - ease(clamp((clock - 16.6) / 0.8))), swing = ease(clamp((clock - 8.0) / 3.0)) * (1 - ease(clamp((clock - 13.2) / 2.8)))
      rings.forEach((m, i) => {
        const stop = 2.6 + i * 0.95, way_ = i % 2 ? -1 : 1, f = clamp(clock / stop), rest = turn[i] + way_ * (1.6 - i * 0.12) * TAU
        const click = clock > stop && clock < stop + 0.35 ? 0.018 * Math.exp(-(clock - stop) * 14) * Math.sin((clock - stop) * 60) : 0
        // Late in the round they loosen again, back to where the next round starts.
        const loose_ = ease(clamp((clock - 16.8) / 2.1))
        m.rotation.z = clock > 0 ? (1 - (1 - (1 - f) ** 3)) * -rest + loose_ * -rest + click : -rest
      })
      metalwork.uniforms.uMeet.value = meet
      metalwork.uniforms.uStir.value = (chosen === 2 ? 0.8 : 0.15) * (clock < 6.4 && clock > 0 ? 1 : 0)
      key.rotation.z = -ease(clamp((clock - 6.7) / 0.9)) * 1.57 * (1 - ease(clamp((clock - 16.4) / 0.8)))
      const drawn = ease(clamp((clock - 7.3) / 0.6)) * (1 - ease(clamp((clock - 16.0) / 0.5)))
      for (let i = 0; i < 8; i++) bolts.userData.put(i, (q) => { const b = ((i + 0.5) / 8) * TAU, r = 3.14 - 0.30 * drawn; q.position.set(Math.sin(b) * r, Math.cos(b) * r, -0.18); q.rotation.z = -b })
      hinge.rotation.y = -swing * 0.92
      let found = 0
      for (let k = 0; k < 2; k++) for (let i = 0; i < COUNT; i++) {
        const s = (t * (chosen === 1 ? 0.030 : 0.021) + i / COUNT) % 1, q = 0.10 + s * 0.90, line = lines[k], j = k * COUNT + i, far = k ? 1 - q : q
        line.getPointAt(clamp(k ? 1 - s * 0.90 : q), p)
        const near = k ? Math.exp(-(((1 - far) - 0.62) ** 2) * 60) : Math.exp(-((far - 0.40) ** 2) * 260); if (!k) found = Math.max(found, near)
        tags.userData.tone(j, k, rnd(i + Math.floor(t * 0.021 + i / COUNT) * 13, 5), (k ? 0.25 + 0.9 * near : near) * ease(o * 2), 1)
        tags.userData.put(j, (m) => { m.position.copy(p); const T = line.getTangentAt(clamp(k ? 1 - s * 0.90 : q)); m.rotation.set(0, k ? Math.atan2(-T.x, T.z) * 0.18 : -Math.atan2(T.x, T.z) * 0.18, 0.07 * Math.sin(t * 1.3 + j * 2.1)); m.scale.setScalar(clamp(Math.min(s, 1.02 - s) * 14, 0.0001, 1)) })
      }
      glassy.material.uniforms.uFind.value = found
      for (let i = 0; i < 12; i++) { keys.userData.tone(i, i % 3 ? 0 : 1, rnd(i, 9), (chosen === 3 ? 1.2 : 0.12) * (0.6 + 0.4 * Math.sin(t * 1.4 + i)), 1); keys.userData.put(i, (q) => { rack(i, q); q.rotation.z = 0.05 * Math.sin(t * 0.9 + i * 1.7) }) }
    },
  }
}
