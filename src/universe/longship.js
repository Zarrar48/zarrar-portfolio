/* The longship on the low sea, built the way they were built: strakes that lap over each
   other and are riveted, ribs, a loose deck, chests to sit on, oars, one square sail of wool.
   z runs forwards, x across, y up from the keel, all in metres. */
import { BoxGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, DoubleSide, Group, LatheGeometry, Mesh, Object3D, PlaneGeometry, TorusGeometry, Vector2 } from 'three'
import { flat, lathe, sheet, tapered } from './housekit'
import { ease, many, rnd, TAU, up, v } from './kit'

const LONG = 11.5
export const WATER = 0.95 // how deep it lies in the water
export const LAMP = [0, 4.42, -9.55], CRESSET = [0, 13.62, -0.4]

// t: -1 at the stern, 1 at the bow. b: 0 at the keel, 1 at the gunwale. d: out from the planks
const hull = (t, b, d = 0) => {
  const q = Math.abs(t), wide = 2.75 * Math.max(0, 1 - q ** 2.3) ** 0.85, y0 = 3.3 * q ** 4.4, y1 = 2.0 + 2.9 * q ** 3.1, a = b * Math.PI * 0.5
  return [wide * Math.sin(a) ** 0.72 + d * Math.sin(a) + 0.09, y0 + (y1 - y0) * (1 - Math.cos(a)) ** 0.86 - d * Math.cos(a) * 0.6, t * LONG * (0.90 + 0.10 * b)]
}

/* Every piece of wood knows in metres where one is on it: uv.x runs along the grain, uv.y
   across it, and ten metres further on in uv.y lies the next piece. */
let piece = 0
const own = (g, along, across, id = piece++, turned = false) => { const q = g.attributes.uv; for (let i = 0; i < q.count; i++) { const a = q.getX(i), b = q.getY(i); q.setXY(i, (turned ? b : a) * along, ((turned ? a : b) - 0.5) * across + 10 * id) } return g }
const box = (w, h, d, id = piece++) => {
  const g = new BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, q = g.attributes.uv, size = [w, h, d], long = size.indexOf(Math.max(...size))
  for (let i = 0; i < p.count; i++) { const at = [p.getX(i), p.getY(i), p.getZ(i)], to = [n.getX(i), n.getY(i), n.getZ(i)].findIndex((x) => Math.abs(x) > 0.5), across = [0, 1, 2].find((k) => k !== to && k !== long); q.setXY(i, to === long ? at[(long + 1) % 3] * 0.3 : at[long], at[across] + to * 0.3 + 10 * id) }
  return g
}
const pole = (r0, r1, long, around, id) => own(new CylinderGeometry(r1, r0, long, around, 1), long, TAU * r0, id, true)

const WOOD = /* glsl */ `
  vec3 raise(vec3 N, float h, float k) { vec3 x = dFdx(vP), y = dFdy(vP), a = cross(y, N), b = cross(N, x); float d = dot(x, a); vec3 g = sign(d) * (dFdx(h) * a + dFdy(h) * b) / (abs(d) + 1e-9); return normalize(N - k * g / (1. + .6 * length(g))); }
  // q: metres along and across the grain. more: what is carved into it
  void plank(vec2 q, float id, float dist, float more_, inout vec3 N, out vec3 base, out float rough) {
    float px = length(fwidth(q)), f1 = smoothstep(.034, .010, px), f2 = smoothstep(.0055, .0018, px); vec2 cell = vec2(floor(q.x / 1.9), id); float has = step(.42, hash(vec3(cell, 3.)));
    vec2 kd = (q - vec2((cell.x + .15 + .7 * hash(vec3(cell, 1.))) * 1.9, (hash(vec3(cell, 2.)) - .5) * .24)) * vec2(1., 2.1); float kr = length(kd), y_ = q.y - has * kd.y * .42 * exp(-kr * kr * 70.);
    float warp = fbm3(vec3(q.x * .33, y_ * 1.6, id * 1.7)), ring = mix(.5, vnoise(vec3(q.x * .42, y_ * 24. + warp * 5., id * 3.1)), f1), broad = vnoise(vec3(q.x * .30, y_ * 7. + warp * 3., id * 5.3)), fibre = f2 > 0. ? mix(.5, vnoise(vec3(q.x * 2.6, y_ * 105., id)), f2) : .5;
    float split = smoothstep(.075, .0, abs(vnoise(vec3(q.x * .55, y_ * 15. + warp * 3., id * 7.3)) - .5)) * smoothstep(.50, .68, vnoise(vec3(q.x * .8, y_ * 3., id + 4.))) * f1, knot = has * smoothstep(.085, .03, kr);
    N = raise(N, (ring * .008 - split * .020 - knot * .008) * f1 + broad * .008 + fibre * .006 * f2 + more_, 1.5);
    base = mix(vec3(.028, .018, .012), vec3(.168, .110, .068), ring * .36 + broad * .22 + fibre * .22 + warp * .20); base = mix(base, vec3(dot(base, vec3(.33))) * vec3(1.22, 1.18, 1.12), .30 + .45 * smoothstep(.35, .68, warp));
    base *= (.70 + .55 * hash(vec3(id, 5., 5.))) * (1. - .72 * split) * (1. - .55 * knot); rough = .80 - .10 * fibre;
  }
  // The light of the lantern at the stern
  vec3 lit(vec3 N, vec3 V, vec3 base, float rough, float metal) { return flame(N, V, mat3(modelMatrix) * (vec3(${LAMP.map((x) => x.toFixed(2)).join(', ')}) - vO), base, rough, metal, .55 * (.85 + .15 * sin(uTime * 7. + sin(uTime * 4.3) * 2.))); }`

export function* createShip(models, craftWith, wood, low) {
  const group = new Group(), n = (x) => Math.round(low ? x * 0.55 : x), ROWS = 10, strakes = []
  piece = 0
  for (const k of [-1, 1]) for (let i = 0; i < ROWS; i++) {
    const b0 = i / ROWS, b1 = (i + 1.16) / ROWS
    strakes.push(sheet((a, b) => { const [x, y, z] = hull(k * (a * 2 - 1) * 0.997, Math.min(1, b0 + (b1 - b0) * b), 0.095 * (1 - b)); return v(k * x, y, z) }, n(56), 2, (a, b) => [a * 24 + i * 3.7 + (k > 0 ? 40 : 0), i + Math.min(b, 0.999)]))
    if (i % 3 === 2) yield
  }
  const body = new Mesh(flat(strakes), craftWith(/* glsl */ `float in_ = fract(vUv.y), row = floor(vUv.y), at_ = vUv.x / 5.3 + row * .37, inner = gl_FrontFacing ? 0. : 1.; if (inner > .5) N = -N;
    // Rivets hold the lap, the caulking is dark, and two planks of a strake meet in a slanting joint.
    vec2 r_ = vec2(mod(vUv.x, .30) - .15, (in_ - .115) * .40); float rivet = smoothstep(.034, .016, length(r_)) * smoothstep(.024, .008, length(fwidth(vUv.x)) + length(fwidth(vUv.y)) * .4), joint = abs(fract(at_ + in_ * .03) - .5) * 5.3;
    plank(vec2(vUv.x, (in_ - .5) * .40), row * 7. + floor(at_ + in_ * .03 + .5) + 3., dist, rivet * .010 - smoothstep(.018, .0, joint) * .012, N, base, rough); ao = mix(.34, 1., smoothstep(1., .74, in_)) * mix(.5, 1., smoothstep(.0, .05, in_)) * mix(.55, 1., smoothstep(.0, .025, joint));
    if (inner > .5) { base *= .82; ao *= mix(.32, 1., smoothstep(.7, 1.9, vO.y - abs(vO.z) * .04)); } else {
      // Tarred, wet up to where the sea reaches, green below that and white with salt above
      float line = vO.y - ${WATER.toFixed(2)} - .10 * fbm3(vec3(vO.z * .9, 1., uTime * .10)) - .09 * vnoise(vec3(vUv.x * 2.3, 7., 1.)); base *= mix(vec3(.62, .60, .58), vec3(1.), smoothstep(.1, 1.2, line)); float wet = smoothstep(.26, .02, line); base = mix(base, base * .42 + vec3(.004, .012, .006) * wet, wet); rough = mix(rough, .22, wet);
      base = mix(base, vec3(.26, .27, .27), smoothstep(.10, .0, abs(line - .36)) * smoothstep(.45, .75, vnoise(vec3(vUv * vec2(5., 9.), 2.))) * .28); }
    if (rivet > .4) { float m_ = metal; iron(vec3(vUv * 7., 1.), N, base, rough, m_); base *= 1.2; metal = m_ * .7; }
    base = mix(base, vec3(.36, .40, .45), smoothstep(.70, .92, N.y + fbm3(vO * 2.) * .35) * .35 * (1. - inner)); more += lit(N, V, base, rough, metal);`, { extra: WOOD, more: { side: DoubleSide } }))
  yield

  /* All that is timber */
  const g = [], arc = (k, pts) => new CatmullRomCurve3(pts.map(([z, y]) => v(0, y, k * z)))
  // Keel, stem and stern: the stem carries a head, the stern rolls up. They are deeper than they are wide.
  const bow = arc(1, [[8.6, 1.0], [10.7, 3.1], [11.9, 5.6], [12.2, 7.1], [12.75, 8.05]]), stern = [[8.6, 1.0], [10.7, 3.1], [12.0, 5.9], [12.4, 8.4]]
  for (let i = 0; i <= 11; i++) { const a = i * 0.55, r = 1.25 * Math.exp(-a * 0.16); stern.push([12.4 - 1.25 + Math.cos(a) * r, 8.9 + Math.sin(a) * r]) }
  const post = (curve, T, radius, slim, id) => { const q = own(tapered(curve, T, low ? 10 : 16, radius), curve.getLength(), 1.7, id), p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * slim(p.getY(i))); q.computeVertexNormals(); return q }
  g.push(post(bow, n(46), (t) => 0.36 - 0.09 * Math.sin(t * 2.4) + 0.125 * ease((t - 0.62) / 0.38), (y) => 0.50 + 0.50 * ease((y - 6) / 2), 90), post(arc(-1, stern), n(90), (t) => 0.36 * (1 - 0.62 * t), (y) => 0.50 + 0.2 * ease((y - 6) / 3), 91))
  piece = 100
  g.push(own(tapered(new CatmullRomCurve3([-8.6, -5, 0, 5, 8.6].map((z) => v(0, z ** 4 * 0.00018 - 0.05, z))), n(30), 8, () => 0.24), 17, 1.5))
  yield
  // The rail: a cap along the edge, and a stringer inside under it
  for (const k of [-1, 1]) for (const [b, d, r] of [[1, 0.02, 0.105], [0.84, -0.17, 0.065]]) g.push(own(tapered(new CatmullRomCurve3(Array.from({ length: 17 }, (_, i) => { const [x, y, z] = hull(((i / 16) * 2 - 1) * 0.985, b, d); return v(k * x, y + (b === 1 ? 0.05 : 0), z) })), n(64), 8, () => r), 24, 0.7))
  // Ribs
  for (let i = -10; i <= 10; i++) {
    const t = (i * 0.98) / LONG, pts = []
    for (let j = -9; j <= 9; j++) { const [x, y, z] = hull(t, Math.max(0.12, Math.abs(j) / 9.4), -0.085); pts.push(v(Math.sign(j) * (j ? x : 0), y, z)) }
    g.push(own(tapered(new CatmullRomCurve3(pts), n(30), 6, () => 0.062), 6.5, 0.4))
    if (i % 5 === 0) yield
  }
  // The deck: loose boards lengthwise, and beams that go across from side to side
  const BOARDS = 11
  for (let i = 0; i < BOARDS; i++) for (const [t0, t1] of [[-0.80, -0.33 + 0.05 * rnd(i, 1)], [-0.33 + 0.05 * rnd(i, 1), 0.27 + 0.07 * rnd(i, 2)], [0.27 + 0.07 * rnd(i, 2), 0.80]]) {
    const lift = 0.018 * rnd(i, t0 * 90), id = piece++
    g.push(sheet((a, b) => { const t = t0 + (t1 - t0) * (0.003 + 0.994 * a), [x, y, z] = hull(t, 0.60); return v((((i + 0.03 + 0.94 * b) / BOARDS) * 2 - 1) * (x - 0.06), y + 0.03 + lift, z) }, n(12), 1, (a, b) => [(t0 + (t1 - t0) * a) * LONG + i * 3.1, (b - 0.5) * 0.42 + 10 * id]))
  }
  for (const i of [-5.2, -3.1, 1.9, 4.0, 6.0]) { const t = i / LONG, [x, y] = hull(t, 0.80); g.push(box(x * 2 - 0.1, 0.13, 0.30).translate(0, y, i)) }
  // The mast stands in a block like a fish; the yard is thick in the middle
  g.push(pole(0.24, 0.12, 12.6, low ? 10 : 16).translate(0, 6.9, -0.4), own(tapered(new CatmullRomCurve3([v(-5.3, 11.6, 0.05), v(0, 11.64, 0.05), v(5.3, 11.6, 0.05)]), n(24), 10, (t) => 0.125 - 0.075 * Math.abs(t * 2 - 1) ** 1.6), 10.6, 0.7))
  g.push(own(tapered(new CatmullRomCurve3([v(0, 1.12, -2.3), v(0, 1.14, -0.4), v(0, 1.12, 1.6)]), n(20), 10, (t) => 0.10 + 0.34 * Math.sin(Math.PI * t) ** 0.8), 3.9, 2))
  // Two stands with the oars on them, and the steering oar at the right side of the stern
  for (const z of [-4.6, 3.0]) g.push(box(0.11, 1.5, 0.11).translate(0.95, 1.6, z), box(0.95, 0.10, 0.12).translate(0.95, 2.34, z))
  for (let i = 0; i < 9; i++) { const x = 0.60 + 0.165 * (i % 5) + (i > 4 ? 0.08 : 0), y = 2.44 + (i > 4 ? 0.10 : 0), z = -0.9 + 0.5 * (rnd(i, 8) - 0.5), a = 0.03 * (rnd(i, 9) - 0.5), k = i % 2 ? 1 : -1, id = piece++; g.push(pole(0.042, 0.036, 8.6, 7, id).rotateX(Math.PI / 2).rotateY(a).translate(x, y, z), box(0.15, 0.022, 1.3, id).rotateY(a).translate(x + a * k * 4.4, y, z + k * 4.4)) }
  { const [x, y, z] = hull(-0.77, 1, 0.16), id = piece++; g.push(pole(0.075, 0.06, 4.6, 9, id).rotateX(-0.20).translate(-x - 0.05, y - 0.55, z), box(0.07, 1.9, 0.62, id).rotateX(-0.20).translate(-x - 0.05, y - 2.5, z + 0.30), box(1.25, 0.07, 0.07).rotateY(-0.12).translate(-x + 0.55, y + 1.45, z - 0.38)) }
  yield
  // Chests to sit on: a box with a rounded lid
  const chests = []
  for (let i = 0; i < (low ? 8 : 12); i++) { const k = i % 2 ? 1 : -1, z = -5.6 + Math.floor(i / 2) * 2.1 + (Math.floor(i / 2) > 1 ? 1.6 : 0), [x, y] = hull(z / LONG, 0.60), a = 0.14 * (rnd(i, 21) - 0.5), id = piece++; chests.push([k * (x - 0.62), y + 0.05, z, a]); for (const q of [box(0.52, 0.34, 0.86, id).translate(0, 0.17, 0), own(new CylinderGeometry(0.262, 0.262, 0.88, low ? 8 : 14, 1, false, 0, Math.PI), 0.88, 0.8, id, true).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).scale(1, 0.55, 1).translate(0, 0.34, 0)]) g.push(q.rotateY(a).translate(k * (x - 0.62), y + 0.05, z)) }
  // Water and ale at the stern
  const casks = [[0.62, -7.0, 0.62], [-0.55, -7.35, 0.56], [0.1, 7.0, 0.52]].map(([x, z, s]) => [x, hull(z / LONG, 0.60)[1] + 0.05, z, s])
  for (const [x, y, z, s] of casks) g.push(own(lathe([[0, 1.02], [0.34, 1.02], [0.35, 1.07], [0.385, 1.07], [0.43, 0.85], [0.455, 0.54], [0.43, 0.22], [0.385, 0], [0, 0]], low ? 12 : 20), 1.07, 2.8, piece++, true).scale(s, s, s).translate(x, y, z))
  group.add(body, new Mesh(flat(g), craftWith(/* glsl */ `float id = floor((vUv.y + 5.) / 10.); vec2 q = vec2(vUv.x, vUv.y - 10. * id); float cut = 0.;
    // On both posts two bands run through each other, cut deep and once painted.
    if (id > 89.5 && id < 91.5) { float s = abs(q.y) - .425, w = sin(q.x * 3.3) * .115, d1 = abs(s - w), d2 = abs(s + w), over = step(0., cos(q.x * 3.3) * sin(q.x * 1.65 + .8)), b1 = smoothstep(.060, .042, d1), b2 = smoothstep(.060, .042, d2), rim_ = smoothstep(.215, .20, abs(s)) * smoothstep(.170, .185, abs(s)); cut = max(max(b1 * (.6 + .4 * over), b2 * (1. - .4 * over)), rim_); }
    plank(q, id, dist, cut * .030, N, base, rough); if (id > 89.5 && id < 91.5) { float in_ = smoothstep(.21, .19, abs(abs(q.y) - .425)); base = mix(base, base * vec3(1.35, .42, .30), cut * in_ * .55); ao *= mix(1., .45 + .55 * cut, in_); }
    ao *= mix(.42, 1., smoothstep(.75, 2.1, vO.y - abs(vO.z) * .05)); base = mix(base, vec3(.36, .40, .45), smoothstep(.80, 1.05, N.y * .8 + fbm3(vO * 1.7) * .5) * .16 * step(vO.y, 9.)); more += lit(N, V, base, rough, metal);`, { extra: WOOD })))
  yield

  /* Ropes, laid from three strands */
  const rope = [], line = (a, b, r = 0.028, sag = 0) => { const long = a.distanceTo(b), cuts = sag ? 8 : 1, c = new CylinderGeometry(r, r, long, low ? 4 : 6, cuts, true), q = c.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, q.getX(i), (q.getY(i) * long) / r); c.applyQuaternion(new Object3D().quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize())); const m = a.clone().add(b).multiplyScalar(0.5), p = c.attributes.position; for (let i = 0; i < p.count; i++) { const t = q.getY(i) / (long / r); p.setY(i, p.getY(i) - sag * 4 * t * (1 - t)) } return c.translate(m.x, m.y, m.z) }
  const loop = (r, thick, at, turn) => { const c = new TorusGeometry(r, thick, low ? 4 : 6, low ? 10 : 18), q = c.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, q.getY(i), (q.getX(i) * TAU * r) / thick); if (turn) turn(c); return c.translate(...at) }
  for (const k of [-1, 1]) {
    rope.push(line(v(0, 12.9, -0.4), v(0, 6.4, k * 12), 0.034, 0.18))
    for (const z of [-3.6, -2.4, 0.9, 2.1]) { const [x, y, q] = hull(z / LONG, 1, 0.10); rope.push(line(v(0, 12.2, -0.4), v(k * x, y + 0.55, q), 0.030), line(v(k * x, y + 0.62, q), v(k * (x + 0.02), y - 0.10, q), 0.045), loop(0.085, 0.030, [k * x, y + 0.58, q], (c) => c.rotateY(Math.PI / 2))) }
    rope.push(line(v(k * 5.2, 11.6, 0.05), v(k * 2.05, 2.7, -7.2), 0.024, 0.35), line(v(k * 4.56, 3.30, 0.75), v(k * 2.55, 2.25, -4.2), 0.030, 0.10), line(v(k * 5.2, 11.62, 0.05), v(0, 13.0, -0.4), 0.024))
  }
  for (let i = 0; i < 21; i++) rope.push(loop(0.15, 0.020, [-4.7 + i * 0.47, 11.6, 0.07], (c) => c.scale(1, 1.1, 1).rotateY(Math.PI / 2 + 0.3)))
  for (let i = 0; i < 4; i++) rope.push(loop(0.30 - 0.02 * i, 0.034, [-0.75, hull(0.1, 0.6)[1] + 0.08 + i * 0.06, 1.2], (c) => c.rotateX(Math.PI / 2)))
  rope.push(line(v(0.14, 11.4, -0.36), v(0.32, 1.5, -1.0), 0.026), loop(0.17, 0.028, [0, 11.52, -0.24], (c) => c.rotateX(Math.PI / 2)), loop(0.21, 0.026, [0, 2.1, -0.4], (c) => c.rotateX(Math.PI / 2)), loop(0.21, 0.026, [0, 2.16, -0.4], (c) => c.rotateX(Math.PI / 2)))
  group.add(new Mesh(flat(rope), craftWith('float lay = fract(vUv.x * 3. + vUv.y * .16), far_ = smoothstep(26., 6., dist), s_ = sin(lay * 3.14159); base = vec3(.150, .112, .068) * (.62 + .6 * vnoise(vO * 9.)) * mix(.8, .40 + .75 * s_, far_) * mix(1., .75 + .5 * vnoise(vO * 90.), far_); N = raise(N, s_ * .010 * far_, 1.); rough = .95; more += lit(N, V, base, rough, metal);', { extra: WOOD })))
  yield

  /* The sail: lengths of wool sewn together, dyed with madder, with the tree on it */
  const bag = 'vec2 u_ = uv * 2. - 1.; float bag = (1. - u_.x * u_.x * .85) * (1. - pow(abs(u_.y * .92 + .08), 2.6)), low_ = 1. - uv.y, breeze = uTime * 1.5; float fold_ = sin(position.x * 5.6 + sin(position.y * .7) * .6) * .045 * smoothstep(.62, 1., uv.y) + sin(uTime * 2.1 + position.y * 1.3 + position.x * .7) * .06 * low_ + sin(position.x * 2.1 - breeze + position.y * .5) * .03; p.z += bag * (2.15 + .18 * sin(uTime * .7)) + fold_; p.x *= 1. - .05 * low_; p.y += (1. - u_.x * u_.x) * .32 * low_ * low_; n = normalize(vec3(u_.x * .75 * (1. - u_.y * u_.y) - cos(position.x * 5.6 + sin(position.y * .7) * .6) * .25 * smoothstep(.62, 1., uv.y), u_.y * .8, 1.));'
  const sail = new Mesh(new PlaneGeometry(9.6, 8.4, n(60), n(28)).translate(0, 7.45, 0.15), craftWith(/* glsl */ `float back_ = gl_FrontFacing ? 0. : 1.; if (back_ > .5) N = -N; vec2 q = vec2((vUv.x - .5) * 9.6, vUv.y * 8.4 - 4.2); float f1 = smoothstep(26., 6., dist), f2 = smoothstep(60., 20., dist);
    // Diamond twill close by; from afar only how it is worn, bleached and stained
    vec2 w = q * 46.; float twill = mix(.5, .5 + .5 * sin(w.x + abs(fract(w.y * .06) - .5) * 26.) * (.6 + .4 * sin(w.y * 2.)), f1), slub = mix(.5, vnoise(vec3(q * vec2(5., 60.), 1.)) * .5 + vnoise(vec3(q * vec2(60., 5.), 2.)) * .5, f2), worn = fbm3(vec3(q * .55, 4.)), spots = fbm3(vec3(q * 1.7 + 3., 9.));
    float cloth = q.x / .82, id = floor(cloth), seam = abs(fract(cloth) - .5) * .82; // 0.41 at the seam
    vec3 red = vec3(.118, .017, .012) * (.75 + .5 * hash(vec3(id, 1., 1.))), pale = vec3(.262, .214, .150) * (.82 + .3 * hash(vec3(id, 2., 1.))); base = mix(red, pale, smoothstep(-.03, .03, sin(q.x * 3.27) + (slub - .5) * .2)); base *= (.58 + .42 * twill * 1.2 + .25 * slub) * (.62 + .62 * worn); base = mix(base, base * vec3(.60, .56, .50), smoothstep(.50, .74, spots) * .7); rough = .95;
    // Tide marks and mildew at the foot, bleached under the yard
    base *= mix(vec3(.62, .62, .60), vec3(1.), smoothstep(-4.2, -2.4, q.y + (worn - .5) * 2.4)); base = mix(base, base * 1.25 + .012, smoothstep(2.2, 4., q.y));
    float stitch = step(.45, fract(q.y * 9.)) * smoothstep(.010, .004, abs(seam - .385)) * f1, bands_ = min(abs(fract((q.x + q.y) * .30) - .5), abs(fract((q.x - q.y) * .30) - .5)) / .30 * .7, strap = smoothstep(.055, .040, bands_);
    float hem = max(abs(q.x) - 4.62, abs(q.y) - 4.04), rope_ = smoothstep(.0, .05, hem), reef = smoothstep(.05, .03, abs(q.y - 1.9)) + smoothstep(.05, .03, abs(q.y - 3.0));
    N = raise(N, (twill * .0015 + slub * .002) * f1 + strap * .012 - smoothstep(.03, .0, .41 - seam) * .010 + spots * .06 + rope_ * .03 + reef * .008, 1.); base *= 1. - .38 * smoothstep(.022, .0, .41 - seam) * f2; base = mix(base, vec3(.055, .034, .020) * (.7 + .6 * slub), strap * .72); base = mix(base, vec3(.30, .26, .19), stitch * .6); base = mix(base, base * .62, clamp(rope_ + reef * .8, 0., 1.));
    float side = abs(q.x); vec2 t = vec2(side, q.y + 1.0) * .62; float d = max(t.x - .075 * smoothstep(-.2, 1.7, 1.7 - t.y) - .03 * smoothstep(-.1, -.5, t.y), abs(t.y - .55) - 1.05);
    for (int i = 0; i < 5; i++) { float f = float(i), h = .22 + f * .29, w_ = .98 - .15 * f, c = h + .46 * pow(clamp(t.x / w_, 0., 1.), .62); d = min(d, max(abs(t.y - c) - .040 * (1.15 - t.x), t.x - w_)); d = min(d, length((t - vec2(w_, h + .47)) * vec2(1., .72)) - .080); vec2 m_ = t - vec2(w_ * .55, h + .46 * .69 + .10); d = min(d, length(m_ * vec2(1., .7)) - .055); }
    for (int i = 0; i < 3; i++) { float f = float(i), w_ = .45 + .24 * f, c = -.36 - .03 * f - (.34 - .10 * f) * pow(clamp(t.x / w_, 0., 1.), 1.6); d = min(d, max(abs(t.y - c) - .034, t.x - w_)); }
    float R_ = length(vec2(q.x, q.y - .05)), ring = min(d, min(abs(R_ - 2.62) - .060, abs(R_ - 2.42) - .022)); vec3 dark = vec3(.014, .018, .030) * (.7 + .5 * twill); base = mix(base, dark, smoothstep(.022, -.012, ring + (slub - .5) * .03) * (.62 + .36 * smoothstep(.25, .55, worn)) * mix(1., .55, back_));
    more += base * (uRimCol * .16 * pow(max(dot(-N, uRimDir), 0.), 1.5) + uKeyCol * .10 * max(dot(-N, uKeyDir), 0.)); /* light through the wool */`, { extra: WOOD, more: { side: DoubleSide }, vary: bag }))
  group.add(sail)

  /* Shields along the rail */
  const N_ = 9, shield = many(new LatheGeometry([[0, 0.20], [0.07, 0.195], [0.13, 0.16], [0.165, 0.09], [0.20, 0.055], [0.22, 0.05], [0.52, 0.03], [0.565, 0.045], [0.60, 0.02], [0.58, -0.03], [0, -0.03]].map(([x, y]) => new Vector2(Math.max(0.0001, x), y)).reverse(), low ? 16 : 30).rotateX(Math.PI / 2), craftWith(/* glsl */ `float r = length(vO.xy), a = atan(vO.x, vO.y), board = floor(vO.x / .125 + 50.); plank(vec2(vO.y, vO.x - (board - 50. + .5) * .125), board + floor(vT.x * 90.) * 9., dist, -smoothstep(.010, .0, .0625 - abs(vO.x - (board - 50. + .5) * .125)) * .01, N, base, rough);
    vec3 dye = vT.y < .40 ? vec3(.135, .016, .011) : vT.y < .74 ? vec3(.016, .038, .072) : vec3(.200, .125, .032); float part = vT.x < .4 ? step(0., sin(a * 2.)) : vT.x < .75 ? step(.5, fract(a / 6.28318 * 3. + r * .8)) : step(.0, sin(r * 21.)), wear = smoothstep(.70, .52, fbm3(vec3(vO.xy * 3.2, vT.x * 40.)) + .20 * vnoise(vec3(vO.xy * 34., vT.x * 9.)) - .10);
    base = mix(base * .8, mix(dye, vec3(.24, .205, .15), 1. - part) * (.55 + .6 * vnoise(vec3(vO.xy * 9., 3.))), wear * .85); if (r < .205) { iron(vO * 3. + vT.x, N, base, rough, metal); base *= 1.35; } else if (r > .535) { base = vec3(.085, .058, .036) * (.6 + .7 * vnoise(vec3(a * 26., 1., vT.x))); rough = .75; } else if (length(vec2(mod(a, .7854) - .3927, (r - .245) * 4.)) < .05) { iron(vO * 9., N, base, rough, metal); }`, { extra: WOOD }), N_ * 2)
  for (let i = 0; i < N_ * 2; i++) { const k = i % 2 ? 1 : -1, t = ((Math.floor(i / 2) - (N_ - 1) / 2) * 1.02) / LONG, [x, y, z] = hull(t, 0.93, 0.17); shield.userData.tone(i, rnd(i, 3), rnd(i, 4), 0, 0); shield.userData.put(i, (o) => { o.position.set(k * x, y + 0.04, z); o.rotation.set(0.10 + 0.05 * (rnd(i, 6) - 0.5), (k * Math.PI) / 2 + 0.10, rnd(i, 5) * 0.5, 'YXZ') }) }
  group.add(shield)
  yield

  /* Iron: the lantern on its arm, the fire basket on the mast, hoops and bands */
  const iron = [], bar = (pts, r, T = 18) => tapered(new CatmullRomCurve3(pts.map((p) => v(...p))), low ? Math.ceil(T / 2) : T, low ? 5 : 7, () => r), ring = (r, thick, x, y, z) => new TorusGeometry(r, thick, 5, low ? 14 : 24).rotateX(Math.PI / 2).translate(x, y, z), [, ly, lz] = LAMP
  iron.push(bar([[0, 5.05, -11.55], [0, 5.32, -11.0], [0, 5.62, -10.2], [0, 5.50, lz], [0, 5.32, lz + 0.18], [0, 5.24, lz + 0.03]], 0.032, 34), bar([[0, 4.35, -11.25], [0, 4.75, -10.95], [0, 5.40, -10.60]], 0.024), ring(0.05, 0.013, 0, 5.18, lz), ring(0.05, 0.013, 0, 5.08, lz))
  iron.push(new ConeGeometry(0.27, 0.24, 6, 1).translate(0, ly + 0.50, lz), new CylinderGeometry(0.035, 0.06, 0.12, 6).translate(0, ly + 0.63, lz), new CylinderGeometry(0.25, 0.21, 0.06, 6).translate(0, ly - 0.17, lz), new CylinderGeometry(0.09, 0.03, 0.10, 6).translate(0, ly - 0.24, lz), ring(0.232, 0.014, 0, ly + 0.12, lz))
  for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * TAU, s = Math.sin(a), c = Math.cos(a); iron.push(bar([[s * 0.21, ly - 0.15, lz + c * 0.21], [s * 0.25, ly + 0.10, lz + c * 0.25], [s * 0.22, ly + 0.40, lz + c * 0.22]], 0.013, 6)) }
  for (const [r, y, z] of [[0.445, 7.98, 12.70], [0.435, 8.16, 12.84]]) iron.push(new TorusGeometry(r, 0.035, 6, low ? 16 : 30).rotateX(Math.PI / 2 + 0.68).translate(0, y, z))
  const [cx, cy, cz] = CRESSET
  iron.push(new CylinderGeometry(0.20, 0.07, 0.16, 10).translate(cx, cy - 0.36, cz), ring(0.27, 0.022, cx, cy + 0.02, cz), ring(0.24, 0.016, cx, cy - 0.15, cz))
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, s = Math.sin(a), c = Math.cos(a); iron.push(bar([[cx + s * 0.12, cy - 0.32, cz + c * 0.12], [cx + s * 0.25, cy - 0.12, cz + c * 0.25], [cx + s * 0.28, cy + 0.10, cz + c * 0.28], [cx + s * 0.34, cy + 0.17, cz + c * 0.34]], 0.014, 8)) }
  for (const [y, r] of [[2.4, 0.232], [2.9, 0.228], [11.2, 0.146], [12.7, 0.132]]) iron.push(new CylinderGeometry(r, r, 0.09, low ? 10 : 16, 1, true).translate(0, y, -0.4))
  for (const [x, y, z, s] of casks) for (const [h, r] of [[0.14, 0.415], [0.34, 0.449], [0.74, 0.447], [0.95, 0.412]]) iron.push(new CylinderGeometry(r * s + 0.008, r * s + 0.008, 0.06 * s, low ? 12 : 20, 1, true).translate(x, y + h * s, z))
  for (const [x, y, z, a] of chests) for (const d of [-0.27, 0.27]) iron.push(new BoxGeometry(0.535, 0.35, 0.045).translate(0, 0.17, d).rotateY(a).translate(x, y, z), new CylinderGeometry(0.270, 0.270, 0.045, low ? 8 : 14, 1, true, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).scale(1, 0.56, 1).translate(0, 0.342, d).rotateY(a).translate(x, y, z))
  group.add(new Mesh(flat(iron), craftWith('if (!gl_FrontFacing) N = -N; iron(vO * 2.2, N, base, rough, metal); base *= .8; more += lit(N, V, base, rough, metal);', { extra: WOOD, more: { side: DoubleSide } })))

  const head = new Mesh(models.wyrm, wood)
  head.position.set(0, 9.02, 14.03) // its neck grows out of the end of the stem
  head.rotation.x = -0.20
  head.scale.setScalar(1.75)
  group.add(head)
  return group
}
