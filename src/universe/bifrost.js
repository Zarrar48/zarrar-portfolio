import { BufferAttribute, BufferGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, Matrix4, Mesh, TubeGeometry, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { carvedWood, dragon, mirror, serpents } from './carver'
import { flat } from './housekit'
import { many, piece, rnd, v } from './kit'
import { courses, mason } from './mason'
import { barkMaterial, limb } from './tree'

// The road between the houses, built the way people would build it: planks of oak laid one
// by one on joists, kerbs of squared logs, ropes from post to post, lanterns that hang from
// the jaws of dragons, all on the roots of the World Tree and on piers in the sea.

const PLANK = 0.60, BAY = 3.75 // from one plank, and from one post, to the next
const up = v(0, 1, 0)

// way: { long, half, open: [[from, to]], parts: [[from, to]] with planks, at(s), aurora }
// A post that ropes are tied to, with an iron tip against the rain.
export const stake = (low) => flat([new CylinderGeometry(0.105, 0.135, 1.35, low ? 7 : 10, 3).translate(0, 0.62, 0), new ConeGeometry(0.155, 0.20, low ? 7 : 10).translate(0, 1.44, 0), new CylinderGeometry(0.128, 0.128, 0.07, low ? 7 : 10).translate(0, 1.32, 0), new CylinderGeometry(0.150, 0.150, 0.09, low ? 7 : 10).translate(0, 0.44, 0), ...[1.24, 1.30, 0.80, 0.85].map((y) => new CylinderGeometry(0.135, 0.135, 0.045, low ? 7 : 10).translate(0, y - 0.02, 0))])
export const knob = `oak(vO * vec3(1.7, 1.1, 1.7) + vT.x * 9., vec3(0., 1., 0.), close, N, base, rough); base *= .75 + .4 * vT.x; if (vO.y > 1.33 || abs(vO.y - 1.32) < .04 || abs(vO.y - .44) < .05) { iron(vO * 3. + vT.x, N, base, rough, metal); base *= 1.3; } else if ((vO.y > 1.18 && vO.y < 1.31) || (vO.y > .76 && vO.y < .87)) { float w = abs(fract(vO.y * 46.) - .5) * 2.; base = mix(vec3(.05, .036, .022), vec3(.21, .16, .10), w); rough = .95; }`

export function* layRoad(kit, mine, way, low) {
  const uniforms = { ...kit.outside, ...mine }
  const { long, half, parts, open, curve } = way, group = []
  // The way, measured once: a frame every quarter of a metre
  const N = Math.ceil(long * 4), P = new Float32Array((N + 1) * 9), p = v(0, 0, 0), d = v(0, 0, 0), s_ = v(0, 0, 0), n = v(0, 0, 0)
  for (let i = 0; i <= N; i++) { curve.getPointAt(i / N, p); curve.getTangentAt(i / N, d); s_.crossVectors(d, up).normalize(); n.crossVectors(s_, d).normalize(); P.set([p.x, p.y, p.z, s_.x, s_.y, s_.z, n.x, n.y, n.z], i * 9) }
  const mix = [0, 0, 0, 0, 0, 0, 0, 0, 0]
  const frame = (s) => { const f = Math.min(N - 0.001, Math.max(0, (s / long) * N)), i = Math.floor(f), t = f - i; for (let k = 0; k < 9; k++) mix[k] = P[i * 9 + k] * (1 - t) + P[i * 9 + 9 + k] * t; return mix }
  // u to the right, s down the road, h over the planks
  const on = (u, s, h) => { const m = frame(s); return [m[0] + m[3] * u + m[6] * h, m[1] + m[4] * u + m[7] * h, m[2] + m[5] * u + m[8] * h] }
  const point = (u, s, h) => v(...on(u, s, h))
  const turnAt = (s) => { const t = curve.getTangentAt(Math.min(1, Math.max(0, s / long))); return [Math.atan2(t.x, t.z), -Math.asin(t.y)] }

  // It grows out of the light from here to there, and ends in light far behind the houses.
  const extra = `uniform float uShow, uLamp, uShore; ${way.aurora}
    float seed_ = 0.; float pool(float s, float x) { vec2 q = vec2((fract(s / 15.) - .5) * 15., abs(x) - 4.5); return exp(-dot(q, q) / 7.5) * uLamp; }`
  const appear = (s) => /* glsl */ `{ float s0 = ${s}, ends = smoothstep(${(long * 0.97).toFixed(1)}, ${(long * 0.88).toFixed(1)}, s0) * max(uShore, smoothstep(-.5, 3.5, s0)), gone = hash(floor(vP * 22.)), here = ends * smoothstep(0., .55, uShow * ${(long / 90 + 0.6).toFixed(2)} - s0 / 90.); if (gone > here * 1.05) discard; glow += hue(s0 * .021) * smoothstep(.20, .0, here * 1.05 - gone) * step(here, .98) * 1.6; }`
  const single = { attrs: 'attribute vec2 own;', declare: 'varying vec2 vOwn;', vary: 'vOwn = own;' }

  yield
  /* Planks. Most are two long, some are whole, and none ends where the next one does. */
  const floor = mason(low, 7), look = { bevel: 0.026, deep: 0.10, worn: 0.42 }
  for (const [from, to] of parts) for (let k = Math.ceil(from / PLANK); (k + 1) * PLANK < to; k++) {
    const a = k * PLANK, b = a + PLANK, r = rnd(k, 1), l = -half + 0.02 - 0.16 * rnd(k, 2), e = half - 0.02 + 0.16 * rnd(k, 3), how = { ...look, gap: 0.010 + 0.014 * rnd(k, 4), push: 0.022 * (rnd(k, 5) - 0.5) }
    const cut = r > 0.72 ? null : (Math.floor(rnd(k, 6) * 3) - 1) * 1.55
    if (cut === null) floor.stone(on, l, e, a, b, how)
    else { floor.stone(on, l, cut, a, b, how); floor.stone(on, cut, e, a, b, { ...how, push: 0.022 * (rnd(k, 7) - 0.5) }) }
  }
  group.push(new Mesh(floor.done(), piece(uniforms, /* glsl */ `float id = vOwn.x, lv = vOwn.y, s = vUv.y, x = vUv.x, id2 = fract(id * 17.31), t = uTime; vec3 Rn = N, S = normalize(cross(dFdx(vP) * dFdy(s) - dFdy(vP) * dFdx(s), Rn) + 1e-6); if (dot(S, S) < .5) S = vec3(1., 0., 0.); vec3 T = cross(S, Rn);
      float far_ = smoothstep(30., 5., dist), k = floor(s / ${PLANK.toFixed(2)}), f = (fract(s / ${PLANK.toFixed(2)}) - .5) * ${PLANK.toFixed(2)}, fib = vnoise(vec3(x * 2.1, s * 54., id * 90.));
      vec3 g3 = vec3(x, id * 23., s); oak(g3 * .95, vec3(1., 0., 0.), close, N, base, rough); N = normalize(mix(Rn, N, .8)); base *= .40 + .78 * id2;
      float crack = smoothstep(.034, .0, abs(vnoise(vec3(x * .46, s * 9., id * 40.)) - .5)) * far_; base *= 1. - .78 * crack; N = normalize(N + T * (fib - .5) * .55 * far_);
      vec2 knot = vec2(x * .55 + id * 7., s * 2.0 + id2 * 5.), kc = fract(knot) - .5; float kr = length(kc * vec2(2.6, .9)), has = step(.82, hash(vec3(floor(knot), id * 9.))); base *= 1. - has * (smoothstep(.16, .05, kr) * .7 + .3 * smoothstep(.10, .0, abs(kr - .22)));
      base = mix(base, vec3(.150, .145, .134) * (.42 + .85 * fib), .55 * smoothstep(.42, .72, fbm3(vec3(x * .3, s * .25, 2.)) + .20 * (id - .5)));
      float worn = smoothstep(2.9, .5, abs(x + .5 * sin(s * .13))); base = mix(base, base * 1.35 + .008, worn * .7); rough = mix(rough, .52, worn * .55 * smoothstep(.35, .65, fbm3(vec3(x, s, 7.) * .8)));
      ao = mix(.10, 1., smoothstep(.0, .72, lv)); base = mix(base, base * 1.5 + .006, smoothstep(.40, .62, lv) * smoothstep(1., .78, lv) * .6);
      // Two nails over every joist
      vec2 nail = vec2(abs(abs(abs(x) - 2.35) - 1.05) - 1.05, abs(f) - .14); nail.x = min(abs(nail.x), abs(abs(x) - 4.45)); float r_ = length(nail); if (r_ < .036 && lv > .9) { iron(vec3(x, s, 1.) * 5., N, base, rough, metal); base *= 1.2; N = normalize(N + (S * nail.x + T * nail.y) * 9.); } else base *= mix(1., .55, smoothstep(.09, .036, r_) * far_);
      // Runes, cut into every ninth of them long ago
      float cut = 0.; if (mod(k, 9.) < 1. && abs(x) < 3.1) { float q = x / .60; cut = smoothstep(.070, .035, rune(vec2((fract(q) - .5) * 1.3, -f * 2.3), floor(q) + k)) * smoothstep(.25, .55, vnoise(vec3(x * 3., s * 3., 4.))); base *= 1. - .8 * cut; }
      float wave = pow(.5 + .5 * sin(s * .115 - t * .9), 7.); glow = hue(s * .021) * cut * (.03 + .55 * wave);
      // Light from below comes up between them
      float lit = smoothstep(.40, .78, fbm3(vec3(x * .30, s * .10 - t * .16, 3.))) + .5 * wave; glow += hue(s * .021 + x * .04) * lit * smoothstep(.55, .0, lv) * .22;
      float drift = fbm3(vec3(x * .55, s * .42, 5.)) + smoothstep(2.4, 5.2, abs(x)) * .20 - smoothstep(2.6, .6, abs(x)) * .10 + (vnoise(vec3(x, s, 1.) * 9.) - .5) * .10, snow = smoothstep(.56, .70, drift) * step(.4, lv) * step(.6, Rn.y); base = mix(base, vec3(.36, .39, .43), snow * .86); rough = mix(rough, .85, snow); metal *= 1. - snow; N = normalize(mix(N, Rn + (vec3(vnoise(vP * 14.), vnoise(vP * 14. + 7.), vnoise(vP * 14. + 3.)) - .5) * .35, snow * .8));
      more += base * vec3(1., .52, .20) * pool(s, x) * 3.4 * ao; ${appear('vUv.y')}`, { extra, ...single })))

  yield
  /* Kerbs, joists and bearers. [u, s, h, width, height, length, across (1) or along (0), carved] */
  const beams = []
  for (const [from, to] of parts) {
    const n = Math.max(1, Math.round((to - from) / BAY)), e = (to - from) / n
    for (let i = 0; i < n; i++) {
      const s = from + (i + 0.5) * e
      for (const k of [-1, 1]) beams.push([k * (half + 0.30), s, 0.17, 0.46, 0.44, e - 0.03, 0, 1], [k * (half + 0.30), s, -0.24, 0.36, 0.34, e + 0.1, 0, 0], [k * 3.35, s, -0.66, 0.44, 0.50, e + 0.3, 0, 0])
      for (const q of [0.25, 0.75]) beams.push([0, from + (i + q) * e, -0.30, 2 * half + 2.0 + 0.5 * rnd(i, 8), 0.34, 0.34, 1, 0])
    }
  }
  const beam = many(new RoundedBoxGeometry(1, 1, 1, low ? 1 : 2, 0.045), piece(uniforms, /* glsl */ `bool cross_ = vT.y > .5; vec3 A = cross_ ? vec3(1., 0., 0.) : vec3(0., 0., 1.), Rn = N; float al = cross_ ? vO.x : vO.z, end_ = (cross_ ? vS.x : vS.z) * .5 - abs(al), s = vT.x + (cross_ ? 0. : vO.z), x = cross_ ? vO.x : vT.z; oak(vO * 1.3 + vT.x * 3.1, A, close, N, base, rough); base *= .55 + .6 * fract(vT.x * 7.31); float adze = vnoise(vec3(al * 5., vO.y * 2., vT.x)); N = normalize(N + A * (adze - .5) * .5); base *= .8 + .4 * adze;
      vec3 a_ = abs(vO / vS); bool top_ = a_.y > max(a_.x, a_.z) && vO.y > 0.; if (end_ < .015) { float ring = abs(fract(length(vO.xy * 5. + (vT.x - floor(vT.x))) + fbm3(vO * 5.) * 1.5) - .5); base = mix(vec3(.13, .085, .05), vec3(.06, .04, .026), smoothstep(.2, .45, ring)); }
      if (vT.w > .5 && top_ && end_ > .22) { vec3 T = normalize(mat3(modelMatrix) * vec3(0., 0., 1.)); T = normalize(dFdx(vP) * dFdy(vO.x) - dFdy(vP) * dFdx(vO.x) + 1e-7); vec3 S = normalize(cross(Rn, T)); vec4 b = relief(uBraid, vec2(vO.x / .34 + .5, vO.z / .46), S, T, 1.7, N); base *= .30 + .95 * b.b; ao = .42 + .58 * b.b; }
      if (vT.w > .5 && abs(end_ - .13) < .06) { iron(vO * 2.4 + vT.x, N, base, rough, metal); base *= 1.3; ao = 1.; }
      float snow = smoothstep(.52, .70, fbm3(vP * 1.3 + 3.)) * smoothstep(.5, .9, Rn.y); base = mix(base, vec3(.36, .39, .43), snow * .85); metal *= 1. - snow; rough = mix(rough, .8, snow); ao *= mix(.45, 1., smoothstep(-.9, .2, vT.w > .5 ? 1. : vO.y - .1)); glow = hue(s * .021) * .05 * step(vT.w, .5) * smoothstep(.2, .9, Rn.y); more += base * vec3(1., .52, .20) * pool(s, x) * 3.2; ${appear('s')}`, { extra }), beams.length)
  beams.forEach(([u, s, h, a, b, c, cross, carved], i) => { const [turn, tip] = turnAt(s); beam.userData.size(i, a, b, c); beam.userData.tone(i, s, cross, u, carved); beam.userData.put(i, (o) => { o.position.copy(point(u, s, h)); o.rotation.set(tip, turn, (rnd(i, 4) - 0.5) * 0.02, 'YXZ'); o.scale.set(a, b, c) }) })
  group.push(beam)

  yield
  /* Posts with ropes between them, and every fourth one a tall one with a lantern */
  const stakes = [], tall = []
  const tubes = []
  for (const [from, to] of open) for (const k of [-1, 1]) {
    const high = [], waist = [], first = Math.ceil(from / BAY - 0.5), last = Math.floor(to / BAY - 0.5)
    for (let i = first; i <= last; i++) {
      const s = (i + 0.5) * BAY, big = i % 4 === 1 || i % 4 === -3
      if (s > long * 0.93) break
      ;(big ? tall : stakes).push([s, k])
      for (let q = 0; q < 4 && (i < last || !q); q++) { const f = q / 4, sag = 4 * f * (1 - f); high.push(point(k * (half + 0.30), s + f * BAY, 1.28 - 0.22 * sag)); waist.push(point(k * (half + 0.30), s + f * BAY, 0.82 - 0.17 * sag)) }
    }
    if (high.length > 3) for (const [pts, r] of [[high, 0.050], [waist, 0.036]]) tubes.push(new TubeGeometry(new CatmullRomCurve3(pts, false, 'centripetal'), pts.length * (low ? 1 : 2), r, low ? 5 : 7))
  }
  const place = (m, list, h = 0) => { list.forEach(([s, k], i) => { const [turn] = turnAt(s); m.userData.tone(i, rnd(i, 4), s, 0, 0); m.userData.put(i, (o) => { o.position.copy(point(k * (half + 0.30), s, h)); o.rotation.set((rnd(i, 5) - 0.5) * 0.03, turn + (k > 0 ? 0 : Math.PI), (rnd(i, 6) - 0.5) * 0.03, 'YXZ') }) }); group.push(m) }
  const near = 'vec3 to_ = vO - vec3(-.84, 2.5, 0.); more += base * vec3(1., .50, .19) * 2.0 * uLamp / (.35 + 1.6 * dot(to_, to_)) * ao;'
  const warm = 'more += base * vec3(1., .52, .20) * pool(vT.y, 4.6) * 3.;'
  place(many(stake(low), piece(uniforms, `${knob} float snow = smoothstep(.55, .85, N.y) * step(1.36, vO.y); base = mix(base, vec3(.36, .39, .43), snow * .8); metal *= 1. - snow; ${warm} ${appear('vT.y')}`, { extra }), stakes.length), stakes)
  const rope = new Mesh(mergeGeometries(tubes), piece(uniforms, `float w = fract(vUv.y * 2. + vP.x * 7. + vP.z * 7. + vP.y * 3.), g = abs(w - .5) * 2.; base = mix(vec3(.040, .030, .018), vec3(.215, .165, .105), g) * (.7 + .5 * vnoise(vP * 9.)); ao = .5 + .5 * g; rough = .95; float snow = smoothstep(.55, .72, fbm3(vP * 1.4)) * smoothstep(.4, .9, N.y); base = mix(base, vec3(.36, .39, .43), snow * .7); ${appear('distance(vP.x, 0.)').replace(/ends = .*?\* smoothstep\(-\.5, 3\.5, s0\)/, 'ends = 1.')}`, { extra }))
  group.push(rope)

  yield
  // The lantern post: a foot of stone, a shaft with serpents, and the neck of a dragon
  const foot = mason(true, 31).block([-0.36, 0.36], [-0.5, 0.52], [-0.36, 0.36], { bevel: 0.05, ledge: 0.3 }).done()
  foot.deleteAttribute('own')
  const shaft = flat([new RoundedBoxGeometry(0.40, 2.5, 0.40, 1, 0.05).translate(0, 1.70, 0), new RoundedBoxGeometry(0.54, 0.16, 0.54, 1, 0.04).translate(0, 0.60, 0), new RoundedBoxGeometry(0.52, 0.14, 0.52, 1, 0.04).translate(0, 2.92, 0), foot])
  place(many(shaft, piece(uniforms, `if (vO.y < .521) { hewn(vO * 2. + vT.x * 7., close, N, base, rough); base *= 1.1; float snow = smoothstep(.6, .9, N.y); base = mix(base, vec3(.36, .39, .43), snow * .8); } else { oak(vO * 1.5 + vT.x * 9., vec3(0., 1., 0.), close, N, base, rough); base *= .55 + .3 * vT.x; if (vO.y > 2.84 || vO.y < .69) { iron(vO * 2. + vT.x, N, base, rough, metal); base *= 1.25; } } ${near} ${appear('vT.y')}`, { extra }), tall.length), tall)
  const face = (q) => { const c = Math.round(Math.cos(q)), s = Math.round(Math.sin(q)); return (a, b, o) => { const z = 0.2 + o; return [a * c + z * s, b, -a * s + z * c] } }
  const beast = mirror(dragon(Math.PI / 2, true)).scale(0.31, 0.31, 0.31).translate(0.02, 2.96, 0)
  const wound = flat([...[0, 1, 2, 3].flatMap((q) => (low && q % 2 ? [] : serpents(face((q * Math.PI) / 2), 0.34, 1.98, { loops: 4, body: 0.048, thick: 0.045, low: true }))).map((g) => g.translate(0, 0.78, 0)), beast])
  const carving = carvedWood({ ...kit, heart: near, fade: appear('vT.y'), extra: `${kit.extra.replace(/uShow, ?/, '')} ${extra}` }, { ...kit.outside, ...uniforms }, { dye: 0.45 })
  place(many(wound, carving, tall.length), tall)
  const cage = flat([0, 1, 2, 3, 4, 5].map((k) => new CylinderGeometry(0.015, 0.015, 0.46, 4).translate(0.165, 0, 0).rotateY((k * Math.PI) / 3)).concat([new CylinderGeometry(0.20, 0.20, 0.05, 10).translate(0, -0.24, 0), new CylinderGeometry(0.03, 0.23, 0.18, 10).translate(0, 0.32, 0), new CylinderGeometry(0.012, 0.012, 0.42, 4).translate(0, 0.60, 0)])).translate(-0.84, 2.72, 0)
  place(many(cage, piece(uniforms, `iron(vO * 4., N, base, rough, metal); base *= 1.3; more += base * vec3(1.6, .7, .22) * smoothstep(.34, .10, length(vO - vec3(-.84, 2.68, 0.))); ${appear('vT.y')}`, { extra }), tall.length), tall)
  const flames = tall.map(([s, k]) => { const [turn] = turnAt(s), q = v(-0.84, 2.52, 0).applyAxisAngle(up, turn + (k > 0 ? 0 : Math.PI)).add(point(k * (half + 0.30), s, 0)); return [q.x, q.y, q.z, 0.42] })

  yield
  /* Below: three great roots that wind round each other, and piers of stone in the sea */
  const roots = []
  open.forEach(([from, to], g) => { for (let j = 0; j < 4; j++) { const pts = [], big = j < 2; for (let s = from - 6; s <= to + 6; s += 6) { const a = s * (big ? 0.055 : 0.085) + j * (big ? Math.PI : 2.6) + g; pts.push(point(Math.sin(a) * (big ? 2.1 : 4.4), s, (big ? -2.15 : -1.75) + Math.cos(a) * (big ? 0.65 : 0.95))) } roots.push(limb(pts, big ? 1.05 : 0.40, big ? 0.90 : 0.30, { along: Math.round(((to - from) / 14) * (low ? 9 : 20)), around: low ? 7 : big ? 16 : 10, seed: g * 5 + j, ribs: big ? 5 : 3 })) } })
  group.push(new Mesh(mergeGeometries(roots), barkMaterial(uniforms, low, v(0.36, 0.95, 1.55))))
  yield
  const feet = [], piers = [], struts = [], m = new Matrix4()
  open.forEach(([from, to], g) => {
    const count = Math.max(1, Math.round((to - from) / 38))
    for (let i = 0; i < count; i++) {
      const s = from + ((i + 0.5) / count) * (to - from), at = point(0, s, 0), [turn] = turnAt(s), deep = -at.y - 12.4
      if (s > long * 0.85) continue
      const one = mason(low, 100 + g * 7 + i), body = { bevel: 0.10, gap: 0.02, size: low ? 2.6 : 1.75 }
      for (const [face, a, b] of [[(u, y, o) => [u, y, 1.9 + o], -3.7, 3.7], [(u, y, o) => [3.7 + o, y, -u], -1.9, 1.9], [(u, y, o) => [-u, y, -1.9 - o], -3.7, 3.7], [(u, y, o) => [-3.7 - o, y, u], -1.9, 1.9]]) one.sheet(face, a, b, deep, -1.7, 1, 1).wall(face, a, b, courses(deep, -1.7, low ? 1.5 : 1.0, i + g), body)
      one.block([-4.3, 4.3], [-1.75, -1.0], [-2.45, 2.45], { bevel: 0.09, ledge: 1.1 })
      for (let j = 0; j < (low ? 10 : 22); j++) { const a = (j / (low ? 10 : 22)) * Math.PI * 2, r = 0.55 + 0.95 * rnd(j + i * 40 + g * 7, 12); one.rock(Math.sin(a) * (3.6 + r * 0.6), deep + 1.15 + 0.35 * rnd(j, 13), Math.cos(a) * (2.0 + r * 0.6), r) } // rocks at its foot, in the surf
      const stone = one.done(), q = stone.attributes.position
      for (let j = 0; j < q.count; j++) { const y = q.getY(j), w = y < -1.76 ? 1 + 0.030 * (-1.7 - y) : 1; q.setX(j, q.getX(j) * w); q.setZ(j, q.getZ(j) * w) }
      stone.computeVertexNormals()
      feet.push([at.x, at.z, turn])
      piers.push(stone.applyMatrix4(m.makeRotationY(turn).setPosition(at)))
      for (const k of [-1, 1]) for (const e of [-1, 1]) struts.push([s, k * 3.35, e])
    }
  })
  yield
  const stones = new Mesh(mergeGeometries(piers), kit.stones())
  yield
  group.push(stones)
  const strut = many(new RoundedBoxGeometry(0.34, 0.34, 1, 1, 0.05), piece(uniforms, `oak(vO * 1.2 + vT.x * 9., vec3(0., 0., 1.), close, N, base, rough); base *= .6; ${appear('vT.y')}`, { extra }), struts.length)
  struts.forEach(([s, u, e], i) => { const a = point(u, s + e * 1.9, -4.6), b = point(u, s + e * 5.6, -0.92); strut.userData.tone(i, rnd(i, 3), s, 0, 0); strut.userData.size(i, 1, 1, a.distanceTo(b)); strut.userData.put(i, (o) => { o.position.copy(a).lerp(b, 0.5); o.lookAt(b); o.scale.set(1, 1, a.distanceTo(b)) }) })
  group.push(strut)
  // A sheet of light under the planks, seen only through the gaps
  const pos = [], uv = [], idx = []
  for (const [from, to] of parts) { const c = Math.ceil((to - from) / 2.5); for (let i = 0; i <= c; i++) { const s = from + ((to - from) * i) / c; for (const u of [-half, half]) { pos.push(...on(u, s, -0.13)); uv.push(u, s) } if (i) { const j = pos.length / 3 - 4; idx.push(j, j + 1, j + 2, j + 2, j + 1, j + 3) } } }
  const under = new BufferGeometry()
  under.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); under.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); under.setIndex(idx); under.computeVertexNormals()
  group.push(new Mesh(under, piece(uniforms, `float s = vUv.y, t = uTime, wave = pow(.5 + .5 * sin(s * .115 - t * .9), 7.), flow = fbm3(vec3(vUv.x * .30, s * .10 - t * .16, 3.)), lit = smoothstep(.36, .74, flow) + .55 * wave; base = vec3(.004); rough = 1.; glow = hue(s * .021 + flow * 1.1 - t * .02) * (.02 + .26 * lit * lit) * (.5 + .7 * vnoise(vec3(vUv.x * 3., s * .5, t * .8))); ${appear('vUv.y')}`, { extra })))
  for (const q of group) q.frustumCulled = false
  return { meshes: group, flames, feet, point: (u, s, h) => new Vector3(...on(u, s, h)) }
}
