import { BufferAttribute, BufferGeometry, CatmullRomCurve3, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { light, noise } from './glsl'
import { barkMaterial, limb, sized, weld } from './wood'

export { barkMaterial, limb }

const v = (x, y, z) => new Vector3(x, y, z)
const rnd = (i, k = 1) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }

// A branch and everything that grows from it: smaller branches all around, then
// twigs, then stems with leaves. Writes into out (tubes) and stems (leaves). made: the branch
// itself, when it is there already. onto: what it grows out of.
export function bough(out, stems, pts, r0, { r1 = 0.012, levels = [], low = false, seed = 1, id = 0, from = 0.3, to = 1, along = 60, around = 13, flare = 0, ribs = 4, leaf = 1, free = () => true, size = null, onto = null, made = null, tile = 4.2 } = {}) {
  const D = low ? 0.6 : 1, own = made ?? limb(pts, r0, r1, { along: Math.max(5, Math.round(along * D)), around: Math.max(5, Math.round(around * D)), seed, flare, ribs, id, size, onto, tile })
  if (!made) out.push(own)
  const curve = new CatmullRomCurve3(pts, false, 'catmullrom', 0.5), [next, ...rest] = levels
  if (!next) return own
  const leafy = levels.some((l) => l.stems)
  const count = Math.max(2, Math.round(next.count * (low ? 0.6 : 1)))
  for (let q = 0; q < count; q++) {
    const s = from + (to - from) * ((q + 0.55 + (rnd(q, seed) - 0.5) * 0.5) / count), a = curve.getPointAt(Math.min(1, s)), d = curve.getTangentAt(Math.min(1, s)), turn = q * 2.399 + seed * 1.7
    const side = v(0, 1, 0).cross(d); if (side.lengthSq() < 0.01) side.set(1, 0, 0); side.normalize().applyAxisAngle(d, turn)
    const way = d.clone().multiplyScalar(0.72).addScaledVector(side, 0.85).add(v(0, next.rise ?? 0.22, 0)).normalize(), L = next.reach * (1.15 - s * 0.55) * (0.62 + rnd(q, seed + 1) * 0.70)
    if (!rest.length && next.stems) { // leaves
      for (let k = 0; k < next.stems; k++) {
        const one = { at: a.clone().addScaledVector(way, L * (0.15 + 0.85 * rnd(q * 7 + k, seed + 2))).add(v(rnd(k, q + seed) - 0.5, rnd(k, q + seed + 3) - 0.5, rnd(k, q + seed + 5) - 0.5).multiplyScalar(L * 0.7)), way: way.clone().add(v(rnd(k, q) - 0.5, rnd(k, q + 1) - 0.75, rnd(k, q + 2) - 0.5).multiplyScalar(1.5)), size: leaf * (0.7 + 0.6 * rnd(k, q + seed + 7)) }
        if (free(one.at, one.size)) stems.push(one)
      }
      if (next.bare) continue
    }
    // As thick as its length needs, and never much more than half of what it grows from
    const here = size ? size(s) : r0 + (r1 - r0) * s ** 0.8, r = Math.min(next.thick ?? 9, here * 0.58, L * (next.slim ?? 0.052))
    // It leaves from the skin, not from the middle, so that a thick branch does not swallow it. Then it
    // finds its own way: at every fork it is pushed to the other side, its weight bends it down, and its
    // end turns up to the light.
    const over = way.clone().cross(v(0, 1, 0)); if (over.lengthSq() < 0.01) over.set(1, 0, 0); over.normalize()
    const lift = over.clone().cross(way).normalize(), hand = rnd(q, seed + 4) < 0.5 ? -1 : 1, on = (k, x, y) => a.clone().addScaledVector(way, here + L * k).addScaledVector(over, hand * L * x * (0.6 + 0.8 * rnd(q, seed + 5 + k))).addScaledVector(lift, L * y).add(v(0, L * 0.30 * k * k * k - L * 0.10 * Math.sin(k * 3.1), 0))
    const grow = [a, a.clone().addScaledVector(side, here * 0.8).addScaledVector(d, here * 0.35), on(0.20, 0.035, 0.02), on(0.40, -0.075, -0.02), on(0.60, 0.055, 0.03), on(0.80, -0.085, 0), on(1, 0.05, 0.05)]
    if (new CatmullRomCurve3(grow).getPoints(9).slice(1).some((o) => !free(o, r))) continue
    const stout = Math.min(1, Math.max(0, (r - 1) / 2.5)) // a thick one needs more corners to be round
    bough(out, stems, grow, Math.max(0.008, r), { r1: Math.max(0.004, r * 0.05), levels: rest, low, free, seed: seed * 1.31 + q * 3.7, id, from: 0.30, along: (next.along ?? 22) * (1.2 + stout), around: (next.around ?? 8) * (1 + stout), ribs: 3, leaf, onto: [own.userData.limb], tile })
    // No branch ends bare: its tip is in leaf
    if (leafy) for (let k = 0; k < 3; k++) { const one = { at: grow[6].clone().add(v(rnd(k, q + seed + 11) - 0.5, rnd(k, q + seed + 12) - 0.35, rnd(k, q + seed + 13) - 0.5).multiplyScalar(leaf * 0.7)), way: way.clone().add(v(rnd(k, q + 5) - 0.5, rnd(k, q + 6) - 0.5, rnd(k, q + 7) - 0.5)), size: leaf * (0.65 + 0.5 * rnd(k, q + seed + 14)) }; if (free(one.at, one.size)) stems.push(one) }
  }
  return own
}

// Stems with seven leaflets each, like an ash tree. They catch the light, let it
// through, and are never quite still.
const stem = (() => {
  const pos = [], tag = [], idx = []
  const leaflet = (x, y, turn, long, id) => {
    const c = Math.cos(turn), s = Math.sin(turn), k = pos.length / 3
    for (const [a, b, z] of [[0, 0, 0], [-0.17, 0.42, 0.045], [0, 0.46, -0.02], [0.17, 0.42, 0.045], [0, 1, 0.09]]) { pos.push(x + (a * c + b * s) * long, y + (-a * s + b * c) * long, z * long); tag.push(a * 5.88, id, b) }
    idx.push(k, k + 2, k + 1, k, k + 3, k + 2, k + 1, k + 2, k + 4, k + 2, k + 3, k + 4)
  }
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) leaflet(0, 0.16 + i * 0.27, s * (1.12 - i * 0.14), 0.44 - i * 0.03, (i * 2 + (s > 0 ? 1 : 0)) / 7)
  leaflet(0, 0.86, 0, 0.46, 0.95)
  return { pos: new Float32Array(pos), tag: new Float32Array(tag), idx }
})()
export function foliage(shared, stems, { green = 0.5 } = {}) {
  const g = new InstancedBufferGeometry(), n = stems.length, at = new Float32Array(n * 4), way = new Float32Array(n * 4)
  g.setAttribute('position', new BufferAttribute(stem.pos, 3))
  g.setAttribute('tag', new BufferAttribute(stem.tag, 3))
  g.setIndex(stem.idx)
  stems.forEach((s, i) => { const d = s.way.clone().normalize(); at.set([s.at.x, s.at.y, s.at.z, s.size], i * 4); way.set([d.x, d.y, d.z, rnd(i, 7)], i * 4) })
  g.setAttribute('at', new InstancedBufferAttribute(at, 4))
  g.setAttribute('way', new InstancedBufferAttribute(way, 4))
  g.instanceCount = n
  const mesh = new Mesh(g, new ShaderMaterial({
    uniforms: { ...shared, uGust: { value: 0 }, uGreen: { value: green } }, side: DoubleSide,
    vertexShader: /* glsl */ `attribute vec3 tag; attribute vec4 at, way; uniform float uTime, uGust; varying vec3 vP, vN, vT; varying vec2 vR;
      void main() {
        vec3 Y = normalize(way.xyz), X = normalize(cross(Y, vec3(sin(way.w * 40.), .3, cos(way.w * 40.)))), Z = cross(X, Y); float t = uTime * (.9 + .5 * way.w) + way.w * 30. + at.x * .5; vec3 p = position;
        p.z += (sin(t) * .10 + sin(t * 2.7 + tag.y * 5.) * .05) * (1. + 4. * uGust) * p.y; p.x += sin(t * .7) * .05 * (1. + 5. * uGust) * p.y; p.z -= p.y * p.y * .22;
        vec3 n = normalize(vec3(tag.x * -.45, -.12, 1.)); vT = tag; vR = vec2(way.w, p.y); vec4 q = modelMatrix * vec4(at.xyz + (X * p.x + Y * p.y + Z * p.z) * at.w, 1.); vP = q.xyz; vN = mat3(modelMatrix) * (X * n.x + Y * n.y + Z * n.z); gl_Position = projectionMatrix * viewMatrix * q;
      }`,
    fragmentShader: `varying vec3 vP, vN, vT; varying vec2 vR; uniform float uGreen; ${noise} ${light}
      void main() {
        vec3 V = cameraPosition - vP, N = normalize(vN); float dist = length(V); V /= dist; if (dot(N, V) < 0.) N = -N;
        float patch_ = vnoise(vP * .55), k = clamp(vR.x * .55 + patch_ * .75 - uGreen + .22 + (vT.y - .5) * .14, 0., 1.); vec3 base = mix(vec3(.030, .062, .018), vec3(.115, .135, .028), smoothstep(.0, .42, k)); base = mix(base, vec3(.40, .235, .045), smoothstep(.40, .78, k)); base = mix(base, vec3(.36, .115, .030), smoothstep(.86, 1., k));
        // Each leaf has its own tone, a rib with side veins, and dry spots near the rim.
        float own = fract(sin(dot(vec2(vR.x * 91., vT.y * 47.), vec2(12.9898, 78.233))) * 43758.5453), side = abs(vT.x), near = smoothstep(46., 10., dist);
        base *= (.62 + .5 * vT.y) * (.74 + .52 * own); float vein = smoothstep(.13, .02, side) + .5 * smoothstep(.16, .04, abs(fract((vT.z - side * .22) * 8.) - .5)) * smoothstep(1.05, .3, side); base = mix(base, base * vec3(1.30, 1.36, 1.15) + .004, vein * .55 * near);
        base = mix(base, base * vec3(.62, .40, .30), smoothstep(.56, .74, vnoise(vec3(vP * 9.))) * smoothstep(.2, .9, side) * .7 * near);
        // Deep in the crown little light is left: at the foot of a stem and under a clump.
        float clump = vnoise(vP * 1.15 + 7.), deep = mix(.42, 1., smoothstep(.0, .75, vR.y)) * mix(.42, 1.12, smoothstep(.28, .70, clump)); N = normalize(N + (vec3(vnoise(vP * 5.), vnoise(vP * 5. + 9.), vnoise(vP * 5. + 17.)) - .5) * .5);
        float sun = max(dot(-N, uKeyDir), 0.), back = pow(max(dot(-V, uRimDir) * .5 + .5, 0.), 2.); vec3 c = shade(N, V, base, .46 + .22 * own, 0., deep) + base * vec3(1.2, 1.12, .5) * (uKeyCol * sun * .55 * (1. - .4 * vein) + uRimCol * back * .55) * deep;
        gl_FragColor = vec4(haze(c, dist, -V), 1.);
      }`,
  }))
  mesh.frustumCulled = false
  return mesh
}

// Single leaves on their way down. uMuch: how many of them, 0 to 1. With round
// they are always around the visitor.
export function falling(shared, count, middle, reach, drop, round = false) {
  const g = new InstancedBufferGeometry(), at = new Float32Array(count * 4)
  const blade = [], quads = [] // a curled blade; the shader cuts the outline out of it
  for (let j = 0; j <= 3; j++) for (let i = -1; i <= 1; i++) { const y = j / 3; blade.push(i * 0.21, y, 0.20 * y * y - 0.05 * y + Math.abs(i) * 0.075); if (j < 3 && i < 1) { const a = j * 3 + i + 1; quads.push(a, a + 1, a + 3, a + 1, a + 4, a + 3) } }
  g.setAttribute('position', new BufferAttribute(new Float32Array(blade), 3))
  g.setIndex(quads)
  for (let i = 0; i < count; i++) { const a = rnd(i, 1) * 6.283, r = Math.sqrt(rnd(i, 2)); at.set([middle.x + Math.cos(a) * r * reach.x, middle.y + (rnd(i, 3) - 0.5) * reach.y, middle.z + Math.sin(a) * r * reach.z, rnd(i, 4)], i * 4) }
  g.setAttribute('at', new InstancedBufferAttribute(at, 4))
  g.instanceCount = count
  const mesh = new Mesh(g, new ShaderMaterial({
    uniforms: { ...shared, uMuch: { value: 0.12 }, uDrop: { value: drop }, uEye: { value: v(0, 0, 0) }, uBox: { value: reach } }, defines: round ? { ROUND: 1 } : {}, side: DoubleSide,
    vertexShader: `attribute vec4 at; uniform float uTime, uMuch, uDrop; uniform vec3 uEye, uBox; varying vec3 vP, vN; varying vec2 vL; varying float vR; mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
      void main() { float r = at.w, k = fract(uTime * (.035 + .03 * fract(r * 7.)) + r * 13.), t = uTime * (1.1 + fract(r * 5.)) + r * 40.; float big = .20 * smoothstep(0., .06, k) * smoothstep(1., .90, k) * smoothstep(-.10, .02, uMuch - r); vL = position.xy; vec3 p = position * big, n = normalize(vec3(position.x * -2.4, .1 - position.y * .4, 1.)); p.yz = rot(t * 1.3) * p.yz; n.yz = rot(t * 1.3) * n.yz; p.xz = rot(t * .8) * p.xz; n.xz = rot(t * .8) * n.xz;
        vec3 c = at.xyz; c.y -= k * uDrop; c.x += sin(t * .9) * .55 + k * 1.4; c.z += cos(t * .7) * .45;
        #ifdef ROUND
          c = mod(c - uEye + uBox * .5, uBox) - uBox * .5; big = smoothstep(0., .25, .5 - max(abs(c.x / uBox.x), max(abs(c.y / uBox.y), abs(c.z / uBox.z)))) * smoothstep(1.2, 2.6, length(c)); p *= big; c += uEye;
        #endif
        vec4 w = modelMatrix * vec4(c + p, 1.); vP = w.xyz; vN = mat3(modelMatrix) * n; vR = r; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vP, vN; varying vec2 vL; varying float vR; ${noise} ${light} void main() { float y_ = clamp(vL.y, 0., 1.), w_ = .185 * sin(3.1416 * pow(y_, .72)) * (1. - .10 * abs(sin(y_ * 34.))) + .008; if (abs(vL.x) > w_) discard; vec3 V = cameraPosition - vP, N = normalize(vN); float dist = length(V); V /= dist; if (dot(N, V) < 0.) N = -N; vec3 base = mix(vec3(.12, .14, .03), vec3(.44, .24, .05), fract(vR * 9.)) * (.62 + .5 * vnoise(vec3(vL * 22., vR * 9.))) * (1. - .45 * smoothstep(.016, .004, abs(vL.x))) * (.8 + .2 * smoothstep(.02, .05, abs(fract((y_ - abs(vL.x) * 1.2) * 7.) - .5))); gl_FragColor = vec4(haze(shade(N, V, base, .5, 0., 1.) + base * uRimCol * .35, dist, -V), 1.); }`,
  }))
  mesh.frustumCulled = false
  return mesh
}

const DEEP = 14.5 // from a realm down to the middle of the bough that holds it
const PARENT = [null, null, 1, null, null, 6, null, 8, null] // which boughs leave the trunk (null), and which fork off another one

// The trunk of the World Tree: it stands in the lower sea, before the rock of the king.
export const FOOT = v(-14, -106, 126)
export const PERCH = v(-4, 112, 58) // the bare bough in front of its crown, where a bird can sit
export const heart = (y) => v(FOOT.x + 3 * Math.sin(y * 0.021), y, FOOT.z - 4 * Math.min(1, Math.max(0, (y + 106) / 200)))
export const STRANDS = 9

// Everything large on the World Tree, seen from the sea up: the heart of the trunk, nine strands
// that come up as roots, wind round it and part into the crown, and a great bough for each
// realm. They are one piece of wood: see wood.js.
// plan: how it stands when it is built closer together, for the map. heart: the middle of its
// trunk, put: where a point of the great tree goes, k: how thick it is, thick: a bough so long.
export function* growTree(worldAt, low, { heart: middle_ = heart, put = (p) => p, k = 1, thick: stout = (far) => 2.7 + far * 0.021 } = {}) {
  const n = (x) => Math.max(6, Math.round(low ? x * 0.6 : x)), TAU = Math.PI * 2
  const about = (y, a, r) => { const turn = a + (y + 100) * 0.0135; return heart(y).add(v(Math.sin(turn) * r, 0, Math.cos(turn) * r)) }
  const middle = [heart(-114), heart(-74), heart(-30), heart(20), heart(66), heart(100)].map(put), core = limb(middle, 15 * k, 2 * k, { size: sized(middle, [17, 15.5, 13.5, 11.5, 8, 2.2].map((x) => x * k)), along: n(72), around: n(34), seed: 3, ribs: 7, rough: 0.7 })
  const strands = []
  for (let i = 0; i < STRANDS; i++) {
    const a = (i / STRANDS) * TAU + 0.3 * (rnd(i, 2) - 0.5), thick = 6.4 + 2.8 * rnd(i, 3), fork = 46 + 34 * (((i * 4) % STRANDS) / STRANDS) + 6 * rnd(i, 4)
    const root = (r, y) => { const t = a - 0.35 + 0.0132 * r * (rnd(i, 5) - 0.5); return v(FOOT.x + Math.sin(t) * r, y, FOOT.z + Math.cos(t) * r) }
    const way = Math.PI + 1.0 + (TAU - 2.0) * ((i + 0.5) / STRANDS) + 0.3 * (rnd(i, 11) - 0.5), far = 66 + 40 * rnd(i, 12), rise = 12 + 26 * rnd(i, 13)
    const out = (k, y) => heart(fork).add(v(Math.sin(way) * far * k, y, Math.cos(way) * far * k * 0.86))
    const pts = [root(94 + 14 * rnd(i, 9), -115), root(66 + 10 * rnd(i, 7), -105 + 5 * rnd(i, 8)), root(44 + 6 * rnd(i, 6), -100), root(27, -88), about(-66, a, 14.5), about(-38, a, 11.4), about(0, a, 10.4), about(fork - 16, a, 8), out(0.14, rise * 0.24), out(0.42, rise * 0.66 + 4), out(0.72, rise * 0.95), out(1, rise * 1.06)].map(put)
    const size = sized(pts, [1.6, 3.4, 5.0, 6.6, thick * 0.98, thick * 0.90, thick * 0.86, thick * 0.76, thick * 0.62, thick * 0.42, thick * 0.24, 0.5].map((x) => x * k))
    strands.push({ pts, size, thick: thick * k, made: limb(pts, thick * k, 0.5 * k, { size, along: n(150), around: n(22), seed: i * 1.7 + 2, ribs: 4 }) })
    yield
  }
  const trunk = [core, ...strands.map((s) => s.made)].map((g) => g.userData.limb)
  for (const g of [core, ...strands.map((s) => s.made)]) { weld(g, trunk, 5 * k); yield }
  // The great boughs. Six of them leave the trunk, each at a height of its own: low ones reach far, high
  // ones stay near. Three more fork off on the way. Under its realm a bough turns up like a wrist, and
  // the hand that holds the stone grows out of it (see realm.js).
  const ways = []
  for (const i of [...worldAt.keys()].sort((a, b) => (PARENT[a] === null ? 0 : 1) - (PARENT[b] === null ? 0 : 1))) {
    const p = worldAt[i], low_ = p.y - DEEP, mother = PARENT[i] === null ? null : ways[PARENT[i]], bears = PARENT.includes(i)
    let from = middle_(low_), start = 0, onto = trunk
    if (mother) { // where it forks off: so far from its realm that it can still rise to it
      const c = new CatmullRomCurve3(mother.pts, false, 'catmullrom', 0.5), all = Math.hypot(p.x - from.x, p.z - from.z), goal = Math.min(38, Math.max(16, all * 0.40)), q = v(0, 0, 0)
      let best = 1e9
      for (let s = 0.12; s < 0.80; s += 0.005) { c.getPointAt(s, q); const d = Math.abs(Math.hypot(p.x - q.x, p.z - q.z) - goal); if (d < best) { best = d; start = s } }
      from = c.getPointAt(start); onto = [mother.made.userData.limb]; mother.fork = start
    }
    const dir = v(p.x - from.x, 0, p.z - from.z), far = dir.length()
    dir.normalize()
    const side = v(dir.z, 0, -dir.x), sway = (i % 2 ? 1 : -1) * Math.min(9, far * 0.085), first = mother ? 0.20 : Math.min(0.5, (17 * k + 2) / far)
    const deep = mother ? 0 : 6 + far * 0.20, on = (s, y, x) => v(from.x, y, from.z).addScaledVector(dir, far * s).addScaledVector(side, sway * x)
    const at = (s) => first + (1 - first) * s, Y = (s) => (mother ? from.y + (low_ - 1.5 - from.y) * s ** 0.85 : low_ - 1.5 - deep * (1 - s) ** 1.25 + 1.6 * Math.sin(s * 9.4 + i))
    const pts = [mother ? from : middle_(low_ - deep - 5), ...(mother ? [] : [on(first, low_ - 1.8 - deep, 0)]), on(at(0.22), Y(0.22), 0.7), on(at(0.45), Y(0.45), -0.55), on(at(0.68), Y(0.68), 0.6), v(p.x, low_ - 1.0, p.z).addScaledVector(dir, -Math.min(9, far * 0.16)), v(p.x, low_ + 0.9, p.z).addScaledVector(dir, -2.0), v(p.x, low_ + 3.4, p.z), v(p.x, low_ + 6.4, p.z)]
    const R = mother ? Math.min(mother.size(start) * 0.74, stout(far) * 0.80) : stout(far) + (bears ? 0.7 * k : 0), wrist = Math.min(1.95, R * 0.72)
    const size = sized(pts, [R * 1.22, ...(mother ? [] : [R * 1.04]), R * 0.92, R * (bears ? 0.86 : 0.78), Math.max(wrist, R * (bears ? 0.60 : 0.64)), Math.max(wrist, R * 0.52), wrist, wrist * 0.96, wrist * 1.12])
    ways[i] = { pts, size, R, dir, mother: mother ? PARENT[i] : null, made: limb(pts, R, wrist, { size, along: n(120 + far * 0.4), around: n(26), seed: i * 2.1 + 0.7, ribs: 5, id: i + 1, onto }) }
    yield
  }
  return { core, strands, ways, trunk, heart: middle_ }
}

// Where a great bough turns up to its realm, others go on: one ahead and two round the back, with the
// twigs and leaves that stand behind the place. None of them comes near its stone.
function onwards(p, i, way) {
  const curve = new CatmullRomCurve3(way.pts, false, 'catmullrom', 0.5), long = curve.getLength(), { dir } = way
  const back = v(0, 0, 1), left = v(-1, 0, 0), aim = [dir.clone().addScaledVector(back, 0.35), back.clone().addScaledVector(left, 0.75), back.clone().addScaledVector(left, -0.75)]
  return aim.map((d, k) => {
    d.normalize()
    const s = 1 - (k ? 13 + k * 4 : 10.5) / long, a = curve.getPointAt(Math.max(0.3, s)), over = v(d.z, 0, -d.x).multiplyScalar(rnd(i, k + 4) < 0.5 ? -1 : 1), far = (k ? 19 : 25) * (0.85 + 0.35 * rnd(i, k))
    const on = (q, x, y) => v(p.x, a.y, p.z).lerp(a, Math.max(0, 1 - q * 3)).addScaledVector(d, far * q).addScaledVector(over, far * x).add(v(0, y, 0)), up = (k ? 17 : 13) * (0.8 + 0.4 * rnd(i, k + 7))
    return [a, on(0.22, 0.03, -0.6), on(0.45, -0.07, up * 0.10), on(0.66, 0.05, up * 0.36), on(0.84, -0.04, up * 0.70), on(1, 0.05, up)]
  })
}

// The World Tree close to the realms: what holds the stone, with twigs and leaves. The whole of
// it stands in worldtree.js. wood: what growTree has made.
export function* createTree(shared, worldAt, legs, low, wood, material, homes = []) {
  const group = new Group(), parts = []
  // Nothing may grow where people walk.
  const walk = legs.flatMap((c) => c.getSpacedPoints(Math.ceil(c.getLength() / 1.4))), free = (p, r = 0) => homes.every((h) => p.y < h.at.y - 1 || p.y > h.at.y + 7 || Math.hypot(p.x - h.at.x, p.z - h.at.z) > h.r + 0.4 + r) && walk.every((q) => p.y < q.y - 0.7 - r || p.y > q.y + 3.2 + r || Math.hypot(p.x - q.x, p.z - q.z) > 1.9 + r)
  for (const [i, p] of worldAt.entries()) {
    const way = wood.ways[i], stems = [], list = [], onto = [way.made.userData.limb]
    // Twigs on the great bough itself
    bough(list, stems, way.pts, way.R, { made: way.made, size: way.size, low, seed: i * 2.1, from: 0.70, to: 0.90, leaf: 0.95, free, levels: [{ count: 6, reach: 8, along: 18, around: 8 }, { count: 6, reach: 3.0, along: 8, around: 5, stems: 6 }] })
    for (const [k, pt] of onwards(p, i, way).entries()) {
      yield
      bough(list, stems, pt, Math.min(1.25, way.R * 0.40) - k * 0.14, { r1: 0.05, low, id: i + 1, seed: k + i * 3.1, from: 0.34, along: 64, around: 14, leaf: 0.80, free: (o, r = 0) => free(o, r) && Math.hypot(o.x - p.x, o.z - p.z) > (o.y > p.y - 7 ? 8.6 : 0) + r, onto, tile: 2.6, levels: [{ count: 9, reach: 9.5, along: 18, around: 7 }, { count: 6, reach: 3.6, along: 9, around: 5, stems: 6 }] })
    }
    yield
    const m = new Mesh(mergeGeometries(list), material), leaves = foliage(shared, stems, { green: 0.55 })
    list.forEach((g) => g.dispose())
    m.userData = { at: p, far: 150 }
    leaves.userData = { at: p, far: 75 }
    group.add(m, leaves)
    parts.push(m, leaves)
    yield
  }
  yield
  const drift = falling(shared, low ? 70 : 170, v(0, 0, 0), v(30, 20, 30), 20, true)
  drift.material.uniforms.uMuch.value = 1
  group.add(drift)
  return {
    group, material, parts, drift,
    show(eye) { drift.material.uniforms.uEye.value.copy(eye); for (const m of parts) m.visible = m.userData.at.distanceTo(eye) < m.userData.far },
  }
}
