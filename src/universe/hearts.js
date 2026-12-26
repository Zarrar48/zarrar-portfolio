import { Color, ConeGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, InstancedMesh, Mesh, PlaneGeometry, Shape, SphereGeometry, TorusGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createFire } from './carve'
import { flat, lathe, round, wallOf, workshop, patterns } from './housekit'
import { beam, clamp, ease, many, piece, rnd, TAU, v } from './kit'
import { courses, mason, slope } from './mason'
import { createPortal } from './portal'
import { foliage } from './tree'
import { ENDS, surround, yard } from './yard'
import { mill } from './mill'
import { town } from './town'
import { threeDoors } from './doors'
import { slate } from './slate'
import { wheel } from './wheel'
import { shieldHall } from './shieldhall'
import { vault } from './vault'
import { wayside } from './wayside'

// What stands on each stone of the tree: nine places, and every one shows what its
// project does. The real screen is a part of the building. Measures are in metres,
// K of them in one unit of the world. A scene looks along +z, to whoever arrives.
export const K = 2.2

/* 1. LoralaiOps, orders and stock: the oil mill, in mill.js. */

/* 2. and 3. Kaamlo Web and Kaamlo Android, in town.js and doors.js. */

/* 4. to 6. InkRush, NafaFlow and Campus Connect, in slate.js, wheel.js and shieldhall.js. */

/* 7. Fusion Trail, the company website: the gate of a town, laid stone by stone on the
   rim of its rock. Behind it lies everything the company does. The forty free tools are
   carved into four drums that turn in its towers, notch by notch, like a lock. */
const NOTCH = 10
const tools = /* glsl */ `float tool(vec2 p, float id) { vec2 q = vec2(abs(p.x), p.y); float d;
  if (id < .5) d = min(min(line(q, vec2(.28, -.42), vec2(.28, .42)), min(line(q, vec2(0., .42), vec2(.28, .42)), line(q, vec2(0., -.42), vec2(.28, -.42)))), min(line(q, vec2(0., .20), vec2(.15, .20)), min(line(q, vec2(0., .02), vec2(.15, .02)), line(p, vec2(.02, -.20), vec2(.15, -.20))))); // invoice
  else if (id < 1.5) d = min(line(q, vec2(.14, .42), vec2(.24, .30)), min(line(q, vec2(.24, .30), vec2(.24, .10)), min(line(q, vec2(.24, .10), vec2(.36, 0.)), min(line(q, vec2(.36, 0.), vec2(.24, -.10)), min(line(q, vec2(.24, -.10), vec2(.24, -.30)), line(q, vec2(.24, -.30), vec2(.14, -.42))))))); // code
  else if (id < 2.5) d = min(abs(length(p - vec2(0., .22)) - .17), min(line(p, vec2(0., .05), vec2(0., -.44)), min(line(p, vec2(0., -.44), vec2(.17, -.44)), line(p, vec2(0., -.28), vec2(.14, -.28))))); // password
  else if (id < 3.5) d = min(abs(length(p) - .38), min(line(p, vec2(0.), vec2(0., .26)), line(p, vec2(0.), vec2(.17, -.08)))); // time
  else if (id < 4.5) { d = min(abs(box(p, vec2(.30, .42))), line(q, vec2(0., .22), vec2(.15, .22))); for (int i = 0; i < 6; i++) d = min(d, length(p - vec2(float(i % 3) * .16 - .16, -.02 - float(i / 3) * .20)) - .012); } // calculator
  else if (id < 5.5) d = min(abs(length(p - vec2(-.08, .09)) - .25), line(p, vec2(.11, -.10), vec2(.34, -.36)) - .012); // search
  else if (id < 6.5) { vec2 k = p - vec2(0., -.12); d = abs(length(k) - .26); d = k.y > .12 ? min(line(q, vec2(.225, 0.), vec2(0., .44)), 9.) : d; } // colour
  else if (id < 7.5) d = min(line(p, vec2(-.26, -.38), vec2(.26, .38)), min(abs(length(p - vec2(-.20, .24)) - .12), abs(length(p - vec2(.20, -.24)) - .12))); // percent
  else if (id < 8.5) d = min(line(p, vec2(.12, .44), vec2(-.16, -.02)), min(line(p, vec2(-.16, -.02), vec2(.14, .02)), line(p, vec2(.14, .02), vec2(-.10, -.44)))); // automation
  else d = min(min(abs(box(p - vec2(-.21, .21), vec2(.13))), abs(box(p - vec2(.21, .21), vec2(.13)))), min(abs(box(p - vec2(-.21, -.21), vec2(.13))), min(line(p, vec2(.10, -.10), vec2(.32, -.10)), min(line(p, vec2(.20, -.21), vec2(.20, -.34)), line(p, vec2(.33, -.22), vec2(.33, -.34)))))); // code to scan
  return d; }`
// One drum: two bronze hoops, ten posts, and ten stone tablets that stand between them.
function drum(kit, count, low) {
  const n = low ? 40 : 80, body = lathe([[2.30, 0.95], [2.72, 0.95], [2.80, 0.90], [2.80, 0.74], [2.73, 0.68], [2.60, 0.64], [2.52, 0.62], [2.52, 0], [2.52, -0.62], [2.60, -0.64], [2.73, -0.68], [2.80, -0.74], [2.80, -0.90], [2.72, -0.95], [2.30, -0.95]], n)
  const posts = Array.from({ length: NOTCH }, (_, i) => new RoundedBoxGeometry(0.20, 1.34, 0.26, low ? 1 : 2, 0.05).translate(0, 0, 2.58).rotateY(((i + 0.5) / NOTCH) * TAU))
  return many(flat([body, ...posts]), piece(kit.outside, /* glsl */ `bool inner_ = false; float a = atan(vO.x, vO.z) / 6.28318 * ${NOTCH}.0, s = fract(a + .5) - .5, n_ = mod(floor(a + .5) + 10., 10.), r = length(vO.xz), arc = ${(TAU / NOTCH).toFixed(5)}; vec2 p = vec2(s * arc * 2.52, vO.y); vec3 Rr = normalize(mat3(modelMatrix) * mat3(vAx, vAy, vAz) * vec3(vO.x, 0., vO.z)), Y = vec3(0., 1., 0.), T = normalize(cross(Y, Rr));
    bool post = abs(p.x) > .66 && r > 2.53, hoop = abs(p.y) > .625;
    if (hoop || post) { bronze(vec3(vO.x, vO.y, vO.z) * 1.7, .45, N, base, rough, metal);
      if (hoop && r > 2.74) { float t_ = fract(a * 6.) - .5, h_ = (abs(vO.y) - .82) / .075; float bead = smoothstep(1., .55, length(vec2(t_ * 2.6, h_))); N = normalize(N + (T * t_ * 1.6 + Y * h_ * sign(vO.y) * .5) * bead); ao = mix(.45, 1., bead); base *= .45 + .75 * bead; }
      else ao = .85; if (post && !hoop) { float m_ = smoothstep(.10, .06, abs(abs(p.y) - .40)); base *= 1. - .35 * m_; } }
    else { float id = mod(n_ * (vT.x > 1.5 ? 7. : 3.) + vT.x * 7. + 3., 10.), own = hash(vec3(n_, vT.x, 3.)); rock(vec3(p, own * 9.) * 1.3, .9, N, base, rough); base *= vec3(1.10, 1.02, .92) * (.78 + .5 * own);
      vec2 e = vec2(.55, .54) - abs(p); float in_ = min(e.x, e.y); float lip = smoothstep(.0, .035, in_); ao = mix(.30, 1., smoothstep(-.09, .05, in_)); base *= mix(.42, 1., lip); N = normalize(N + (abs(e.x) < abs(e.y) ? T * sign(p.x) : Y * sign(p.y)) * smoothstep(.05, .0, abs(in_)) * .7);
      vec2 q = p / .98; float d = tool(q, id), g = .012; vec2 dd = vec2(tool(q + vec2(g, 0.), id) - d, tool(q + vec2(0., g), id) - d) / g; float cut = smoothstep(.054, .036, d), wall_ = smoothstep(.078, .056, d) * (1. - cut); N = normalize(N - (T * dd.x + Y * dd.y) * wall_ * 1.1); base *= 1. - .78 * cut; ao *= 1. - .35 * wall_;
      float lit = vT.y * (.30 + .70 * smoothstep(.15, .9, dot(Rr, V))) + vT.z * exp(-pow(s * 2.2, 2.)) * smoothstep(.5, .95, dot(Rr, V)); vec3 gold = mix(uTint, vec3(1., .82, .55), .30); float core = smoothstep(.052, .004, d); glow = gold * cut * lit * (.28 + 1.9 * core * core) * (.72 + .56 * vnoise(vec3(p * 7., uTime * .35))); more += base * gold * exp(-max(d, 0.) * 9.) * lit * 1.1; }
    float grime = smoothstep(.42, .72, fbm3(vec3(vO.x * 1.4, vO.y * .5, vO.z * 1.4) + vT.x * 7.)); base *= 1. - .40 * grime; float snow = smoothstep(.55, .9, N.y) * smoothstep(.35, .6, fbm3(vP * 3.)); base = mix(base, vec3(.36, .39, .44), snow * .8); metal *= 1. - snow; rough = mix(rough, .8, snow);
    vec3 L_ = (uHeart - vP) * uMetre; float d2_ = dot(L_, L_); more += base * max(dot(N, L_ / sqrt(d2_)) * .8 + .2, 0.) * (uTint * .42 + vec3(1., .70, .40) * .68) * 30. * ao / (d2_ + 18.);`, {
    extra: `uniform vec3 uHeart; uniform float uMetre; ${tools}`, declare: 'varying vec3 vAx, vAy, vAz;', vary: '\n#ifdef USE_INSTANCING\n vO = position; vAx = instanceMatrix[0].xyz; vAy = instanceMatrix[1].xyz; vAz = instanceMatrix[2].xyz;\n#endif\n' }), count)
}
function* gatehouse({ kit, low, hang, shared }) {
  const group = new Group(), y = yard(kit), X = 9.2, Z = -3.0, CY = 12.0, n = low ? 24 : 44, SPIN = [5.9, 11.2]
  // How thick a tower is, and how thick the arch in the wall between them.
  const girth = (h) => 2.24 + 0.34 * Math.exp(-(Math.max(-0.75, h) + 0.75) / 2.2), H = low ? 0.98 : 0.74
  const tower = (k) => {
    const m = mason(low, 3 + k), C = 2.4 * Math.PI, spin = (r) => (u, v, d) => { const a = u / 2.4, q = (typeof r === 'number' ? r : r(v)) + d; return [Math.sin(a) * q, v, Math.cos(a) * q] }, face = spin(girth), slits = [2.75, 8.5]
    const cut = (v0, v1) => slits.filter((c) => v1 > c - 0.98 && v0 < c + 0.98).flatMap(() => [[-0.53, 0.53]])
    m.sheet(face, -C, C, -0.75, 14.0, low ? 26 : 48, low ? 8 : 14)
    m.wall(face, -C, C, [[-0.75, 0.02, 0.44], [0.02, 0.78, 0.32], [0.78, 1.28, 0.17], [1.28, 1.73], ...courses(1.73, 3.77, H, 5 + k), ...courses(3.77, 4.52, 0.75, 1), [4.52, 4.95, 0.52, 0.72], [6.85, 7.22, 0.40], [7.22, 7.48], ...courses(7.48, 9.52, H, 9 + k), [9.52, 9.82], [9.82, 10.25, 0.54, 0.72], [12.15, 12.52, 0.40], ...courses(12.52, 13.55, H, 13), [13.55, 14.02, 0.32]], { cut, loop: true })
    for (const c of slits) { // a slit with a stone frame
      m.stone(face, -0.66, 0.66, c - 1.02, c - 0.77, { push: 0.24 }).stone(face, -0.64, 0.64, c + 0.62, c + 1.02, { push: 0.15 })
      for (const e of ENDS) m.stone(face, e > 0 ? 0.21 : -0.55, e > 0 ? 0.55 : -0.21, c - 0.77, c - 0.06, { push: 0.09 }).stone(face, e > 0 ? 0.21 : -0.50, e > 0 ? 0.50 : -0.21, c - 0.06, c + 0.64, { push: 0.07 })
    }
    // Its foot goes over the rim of the rock and ends in rings that get smaller.
    ;[[2.96, -0.75], [2.55, -1.42], [2.05, -2.08], [1.48, -2.72], [0.90, -3.34]].forEach(([r, v], i) => m.wall(spin(r), -C, C, [[v - (i ? 0.64 : 0.67), v, 0, (1.1 * 2.4) / r]], { loop: true, deep: 0.6 }))
    m.sheet((u, v) => { const [r, h] = [[0.05, -4.3], [0.85, -3.98], [0.85, -3.3], [1.42, -3.3], [1.42, -2.70], [2.0, -2.70], [2.0, -2.06], [2.5, -2.06], [2.5, -1.4], [2.9, -1.4], [2.9, -0.7]][Math.round(v)], a = u / 2.4; return [Math.sin(a) * r, h, Math.cos(a) * r] }, -C, C, 0, 10, low ? 16 : 30, 10)
    return m.done()
  }
  const spire = slope([[3.62, 16.45], [2.95, 17.35], [1.90, 19.4], [0.92, 21.8], [0.05, 24.4]])
  for (const k of ENDS) y.at(k * X, 0, Z, 0, () => {
    y.geo('cut', tower(k)).geo('wall', round([[2.60, 13.9], [2.66, 17.0]], n)).geo('roof', round([[3.55, 16.45], [2.90, 17.3], [1.86, 19.4], [0.88, 21.8], [0.02, 24.35]], n)).geo('gold', lathe([[0, 25.9], [0.10, 25.6], [0.22, 25.1], [0.08, 24.8], [0.11, 24.2]], 12))
    y.geo('shake', mason(low, 7 + k).shakes((a, s, d) => { const [r, h, nx, ny] = spire.at(s), t = a * TAU, q = r + nx * d; return [Math.sin(t) * q, h + ny * d, Math.cos(t) * q] }, spire.long, (s) => TAU * spire.at(s)[0], { dyed: patterns[2] }).done())
    // The timber room on top: struts, posts, rails, and a window in every other bay
    for (let i = 0; i < NOTCH; i++) {
      const a = (i / NOTCH) * TAU, b = ((i + 0.5) / NOTCH) * TAU, s = Math.sin(a), c = Math.cos(a), t = Math.sin(b), u = Math.cos(b)
      y.beam(s * 2.72, 15.45, c * 2.72, 0.24, 3.1, 0.24, 1, 0, 0, 0, 0, a).from([s * 2.42, 13.0, c * 2.42], [s * 2.92, 14.02, c * 2.92], 0.22, 0.26).beam(s * 2.66, 14.1, c * 2.66, 0.26, 0.28, 0.95, 2, 0, 0, 0, 0, a)
      for (const [h, w] of [[14.2, 0.26], [14.95, 0.16], [16.35, 0.22]]) y.beam(t * 2.66, h, u * 2.66, 1.72, w, 0.22, 0, 0, 0, 0, 0, b)
      if (i % 2 === (k > 0 ? 0 : 1)) y.pane(t * 2.68, 15.65, u * 2.68, b, 0.22, 0.30, 0.75).beam(t * 2.74 - u * 0.42, 15.65, u * 2.74 + t * 0.42, 0.12, 1.15, 0.12, 1, 0, 0, 0, 0, b).beam(t * 2.74 + u * 0.42, 15.65, u * 2.74 - t * 0.42, 0.12, 1.15, 0.12, 1, 0, 0, 0, 0, b)
    }
    for (const c of [2.75, 8.5]) y.pane(0, c - 0.02, girth(c) + 0.015, 0, 0.17, 0.64, 0.75)
  })
  yield
  // The wall between them, 1.8 thick, with an arch through it
  const w = 12.4, h = 7.2, W = 7.25, R = 3.0, UP = 3.4, V = 0.94, deep = 0.9, top = 7.9
  const wall = () => {
    const m = mason(low, 9), face = (u, v, d) => [u, v, deep + d], half = (v) => (v < UP ? R : Math.sqrt(Math.max(0, (R + V - 0.10) ** 2 - (v - UP) ** 2))), rows = courses(-0.3, 7.48, H, 3), quoin = (r) => (r % 2 ? 0.72 : 1.12)
    m.wall(face, -W, W, rows, { cut: (v0, v1, r) => [v0 < UP - 0.35 ? [-R - quoin(r), R + quoin(r)] : [-Math.max(half(v0), v0 < UP ? R + V - 0.1 : 0), Math.max(half(v0), v0 < UP ? R + V - 0.1 : 0)]] })
    rows.forEach(([v0, v1], r) => { if (v0 < UP - 0.35) for (const e of ENDS) m.stone(face, e > 0 ? R : -R - quoin(r), e > 0 ? R + quoin(r) : -R, v0, v1, { push: 0.09 }) })
    // The stones of the arch, with a keystone
    const from = rows.find(([v0]) => v0 >= UP - 0.35)?.[0] ?? UP, bow = (u, v, d) => { const a = u / 3.4; return [Math.sin(a) * v, UP + Math.cos(a) * v, deep + d] }, N = low ? 11 : 15, step = (Math.PI * 3.4) / N
    for (let i = 0; i < N; i++) m.stone(bow, -Math.PI * 1.7 + i * step, -Math.PI * 1.7 + (i + 1) * step, R, R + V + (i === (N - 1) / 2 ? 0.16 : 0), { push: i === (N - 1) / 2 ? 0.26 : 0.13 })
    if (from < UP) for (const e of ENDS) m.stone(face, e > 0 ? R : -R - V, e > 0 ? R + V : -R, from, UP, { push: 0.11 })
    m.wall(face, -W, W, [[7.48, top, 0.30]], {})
    for (const e of ENDS) m.sheet(face, e > 0 ? R + 0.05 : -W, e > 0 ? W : -R - 0.05, -0.3, top, 4, 6)
    m.sheet((u, v, d) => { const lo = UP + Math.sqrt(Math.max(0, R * R - u * u)); return [u, lo + (top - lo) * v, deep + d] }, -R - 0.05, R + 0.05, 0, 1, 24, 2)
    return m.done()
  }
  const through = () => { // the inside of the arch
    const side = UP + 0.3, L = side * 2 + Math.PI * R, m = mason(low, 12), face = (u, s, d) => { if (s < side) return [R - d, s - 0.3, u]; if (s > L - side) return [d - R, L - s - 0.3, u]; const a = (s - side) / R; return [Math.cos(a) * (R - d), UP + Math.sin(a) * (R - d), u] }
    return m.sheet(face, -deep, deep, 0, L, 2, 40).wall(face, -deep, deep, courses(0, L, H, 6), { size: 0.95 }).done()
  }
  const front = wall()
  y.geo('cut', front.clone().translate(0, 0, Z)).geo('cut', front.rotateY(Math.PI).translate(0, 0, Z)).geo('cut', through().translate(0, 0, Z))
  yield
  // The floor above, in timber, with the screen on it, and windows on the far side
  y.geo('wall', wallOf(2 * W, 7.5, 18).translate(0, 0, Z + 0.5)).geo('wall', wallOf(2 * W, 7.5, 18).rotateY(Math.PI).translate(0, 0, Z - 0.8))
  for (let i = -2; i <= 2; i++) { y.beam(i * 3.2, 12.3, Z - 0.9, 0.42, 8.8, 0.34, 1, i % 2 ? 0 : 1); if (i < 2) { y.from([i * 3.2 + 0.2, 8.2, Z - 0.88], [i * 3.2 + 3.0, 11.6, Z - 0.88], 0.2, 0.26).from([i * 3.2 + 0.2, 11.6, Z - 0.90], [i * 3.2 + 3.0, 8.2, Z - 0.90], 0.2, 0.26).pane(i * 3.2 + 1.6, 14.2, Z - 0.84, Math.PI, 0.32, 0.55, 0.75) } }
  y.beam(0, 12.0, Z - 0.92, 2 * W, 0.36, 0.34, 0, 1).beam(0, 8.1, Z - 0.92, 2 * W, 0.36, 0.34, 0, 1).beam(0, 16.6, Z - 0.92, 2 * W, 0.4, 0.4, 0, 1)
  y.roof([[2.32, 17.2], [1.52, 17.95], [0.70, 19.3], [0.02, 20.95]], -W + 0.1, W - 0.1, { turn: Math.PI / 2, z: Z }).beam(0, 21.05, Z, 2 * W, 0.30, 0.34, 0, 1)
  yield
  for (let i = 0; i < 11; i++) for (const k of ENDS) y.beam(-6 + i * 1.2, 17.35, Z + k * 1.55, 0.18, 0.26, 1.35, 2, 0, 0, 0, k * 0.55)
  y.beam(0, 16.9, Z + 1.1, 2 * W, 0.6, 0.5, 0, 2, 1)
  surround(y, w, h, CY, Z + 0.95, 0.5)
  // Two leaves of oak that follow the arch, on iron straps, and the iron gate above them
  for (const k of ENDS) y.at(k * (R - 0.06), 0, Z + deep + 0.14, k * 1.22, () => {
    const s = new Shape(), rise = (x) => UP + Math.sqrt(Math.max(0, R * R - (R - 0.06 - x) ** 2)) - 0.08
    s.moveTo(0, 0.06); s.lineTo(-k * 2.88, 0.06); for (let i = 12; i >= 0; i--) s.lineTo(-k * 2.88 * (i / 12), rise(2.88 * (i / 12)))
    y.geo('wall', new ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: false }).translate(0, 0, -0.09))
    for (const h_ of [0.75, 2.35, 3.95]) {
      y.geo('iron', new RoundedBoxGeometry(2.35, 0.20, 0.27, 1, 0.03).translate(-k * 1.20, h_, 0)).geo('iron', new CylinderGeometry(0.10, 0.10, 0.42, 10).translate(0, h_, 0))
      for (let i = 0; i < 5; i++) for (const e of ENDS) y.geo('iron', new SphereGeometry(0.055, 7, 5).translate(-k * (0.35 + i * 0.44), h_, e * 0.14))
    }
    for (const e of ENDS) y.geo('iron', new TorusGeometry(0.20, 0.032, 6, 18).translate(-k * 2.52, 2.05, e * 0.15)).geo('iron', new RoundedBoxGeometry(0.16, 0.30, 0.06, 1, 0.02).translate(-k * 2.52, 2.26, e * 0.11))
  }).lamp(k * 5.1, 4.2, Z + 1.95).geo('iron', new RoundedBoxGeometry(0.08, 0.10, 1.25, 1, 0.02).translate(k * 5.1, 6.55, Z + 1.45))
  for (let i = -4; i <= 4; i++) { const x = i * 0.62, lo = 4.55, hi = UP + Math.sqrt(Math.max(0.1, R * R - x * x)); if (hi > lo + 0.2) y.geo('iron', new RoundedBoxGeometry(0.12, hi - lo, 0.12, 1, 0.02).translate(x, (hi + lo) / 2, Z + 0.1)).geo('iron', new ConeGeometry(0.10, 0.34, 4).rotateX(Math.PI).translate(x, lo - 0.16, Z + 0.1)) }
  yield
  for (const v_ of [4.85, 5.45, 6.05]) { const l = Math.sqrt(Math.max(0, R * R - (v_ - UP) ** 2)); y.geo('iron', new RoundedBoxGeometry(l * 2, 0.11, 0.09, 1, 0.02).translate(0, v_, Z + 0.1)) }
  // Stones that fell, and lie along its foot
  const loose = mason(low, 21)
  for (let i = 0; i < (low ? 16 : 34); i++) { const k = i % 2 ? 1 : -1, t = rnd(i, 31), s = 0.10 + 0.24 * rnd(i, 32) ** 2; if (t < 0.45) loose.rock(k * (3.9 + t * 5.6), s * 0.3, Z + 1.15 + rnd(i, 33) * 0.7, s); else { const a = (rnd(i, 34) - 0.5) * 2.6 - k * 0.5, r = 3.0 + rnd(i, 35) * 0.6; loose.rock(k * X + Math.sin(a) * r, s * 0.3, Z + Math.cos(a) * r, s) } }
  y.geo('cut', loose.done())
  const a = y.done(), screen = hang({ w, h })
  yield
  screen.group.position.set(0, CY, Z + 0.90)
  // Ivy that climbs one side of the arch and round the foot of the tower next to it
  const stems = []
  for (let i = 0; i < (low ? 70 : 170); i++) {
    const t = rnd(i, 41), up = rnd(i, 42) ** 1.5, on = i % 3
    if (on) { const x = -7.0 + 2.6 * t * (1 - up * 0.5), q = up * 6.6; stems.push({ at: v(x, q + 0.1, Z + deep + 0.16 + 0.10 * rnd(i, 43)), way: v(rnd(i, 44) - 0.5, -0.5 + rnd(i, 45) * 0.7, 0.55), size: 0.34 + 0.26 * rnd(i, 46) }) } else { const b = 0.25 + 1.0 * t, q = up * 4.0; stems.push({ at: v(-X + Math.sin(b) * (girth(q) + 0.2), q + 0.1, Z + Math.cos(b) * (girth(q) + 0.2)), way: v(Math.sin(b) + rnd(i, 44) - 0.5, -0.4 + rnd(i, 45) * 0.6, Math.cos(b)), size: 0.32 + 0.24 * rnd(i, 46) }) }
  }
  const ivy = foliage(shared, stems, { green: 0.72 })
  // Light in the gate
  const way = new Mesh(new PlaneGeometry(6.1, 6.6).translate(0, 3.2, Z - 0.6), beam({ ...kit.outside, uGrow: { value: 1 } }, 'vec2 q = vO.xy - vec2(0., 2.4); float n_ = fbm3(vec3(q * .7, uTime * .25)); c = mix(uTint, vec3(1., .72, .42), .35) * n_ * smoothstep(3.6, .4, length(q * vec2(1., .85))) * .9;'))
  way.material.side = DoubleSide
  const drums = drum(kit, 4, low), fire = createFire(shared, a.candles)
  group.add(...a.list, screen.group, way, drums, ivy, fire.mesh)
  return {
    group, screen, hearth: v(0, 4, 2), parts: [[screen.back, a.wood], [drums], [way], [a.cut, a.panes]],
    at: [v(0, 17.0, -1.4), v(X, 13.5, 0.6), v(0, 3.4, -1.6), v(-X, 19.0, -0.4)],
    tick(t, o, chosen) {
      for (let i = 0; i < 4; i++) {
        // It turns by one tablet, falls into place, and rests so it can be read.
        const k = i % 2 ? 1 : -1, tier = i > 1 ? 1 : 0, p = t / (chosen === 1 ? 3.4 : 5.6) + i * 0.27, f = clamp((p % 1) / 0.34), go = f * f * (3 - 2 * f), settle = f < 1 ? 0 : Math.exp(-((p % 1) - 0.34) * 34) * Math.sin(((p % 1) - 0.34) * 70) * 0.012
        const turn = ((Math.floor(p) + go) / NOTCH) * TAU * (tier ? 1 : -1) * k + settle + k * -0.10, wake = ease(o * 2.2 - i * 0.25)
        drums.userData.tone(i, i, (chosen === 1 ? 0.95 : 0.42) * wake, (chosen === 1 ? 1.1 : 0.65) * wake * (1 - 0.7 * Math.sin(Math.PI * f)), 1)
        drums.userData.put(i, (q) => { q.position.set(k * X, SPIN[tier], Z); q.rotation.y = turn })
      }
    },
  }
}

const made = { loralaiops: mill, 'kaamlo-web': town, 'kaamlo-android': threeDoors, inkrush: slate, nafaflow: wheel, 'campus-connect': shieldHall, 'fusion-trail': gatehouse, privacyguard: vault, 'request-stop': wayside }

// parts: the pieces that belong to each layer of the project. at: where the name of
// each layer goes. screen: the real screen, that can be stepped into.
export function* createHeart(id, uniforms, { low, loadMap, project, shot, step, index, shared }) {
  const own = { ...uniforms, uMetre: { value: K }, uHeart: { value: v(0, 0, 0) }, uLive: { value: 0 }, uShow: { value: 1 } }
  const kit = workshop(shared, {}, new Color(project.color), index % 4, low, own)
  const hang = (look) => createPortal(own, project, shot, step, loadMap, low, look)
  const heart = yield* made[id]({ kit, low, hang, shared, project })
  heart.group.scale.setScalar(1 / K)
  heart.group.traverse((o) => { if (o instanceof InstancedMesh) o.frustumCulled = false })
  const eye = v(0, 0, 0), on = heart.parts.map(() => 0)
  return {
    ...heart, own,
    tick(time, dt, open, chosen, camera, inside, flare) {
      own.uLive.value = 0.3 + 0.5 * ease(open * 2) + flare + 0.25 * inside
      own.uMetre.value = K / (uniforms.uScale.value || 1)
      heart.parts.forEach((list, i) => { on[i] += ((i === chosen && inside > 0.5 ? 1 : 0) - on[i]) * Math.min(1, dt * 5); for (const m of list) if (m?.material.uniforms.uOn) m.material.uniforms.uOn.value = on[i] })
      heart.group.worldToLocal(eye.copy(camera))
      heart.group.localToWorld(own.uHeart.value.copy(heart.hearth))
      heart.tick(time, open, chosen, eye, dt, inside)
    },
  }
}
