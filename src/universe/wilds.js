import { BufferAttribute, BufferGeometry, CatmullRomCurve3, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, LatheGeometry, Mesh, Object3D, PlaneGeometry, Raycaster, ShaderMaterial, TorusGeometry, Vector2, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { folds, wave } from './beacon'
import { craft, createFire } from './carve'
import { light, noise, skyColour } from './glsl'
import { flat, sheet, tapered } from './housekit'
import { beam, clamp, ease, many, rnd, TAU, v } from './kit'

/* What lies between the places, for those who fly: mountains all round, isles that hang
   in the air, a gate of stone, a ship on the clouds, the serpent in the sea, the horn of
   the watch, and other ravens. None of it is there while somebody walks the page. */

const UP = v(0, 1, 0)
// Where the marks stand. The ship moves, so its mark does too.
export const GATE = { at: v(37, -14, 104), size: 10, turn: 0.30 }
export const HORN = { at: v(25, -7.5, -24), size: 8.2 }
export const WELL = { at: v(-20, -73, 458), size: 13 }
export const WYRM = { at: v(206, 15, -44), size: 13, turn: 0.10 }
const SEA = -11
const COURSE = { at: v(-64, 0, 262), a: 15, b: 62, round: 320 } // the way of the ship: once round in so many seconds

/* ------------------------------------------------------------------ mountains */
function range(low) {
  const cols = low ? 340 : 700, rows = low ? 20 : 38, cx = 175, cz = 172
  const p = new Float32Array((cols + 1) * (rows + 1) * 3), index = []
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const a = ((i % cols) / cols) * TAU, t = j / rows, r = 385 + 270 * t ** 1.35 + 34 * wave(Math.sin(a) * 3 + 7, Math.cos(a) * 3 + 7)
    const x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r, k = 0.0056, rise = ease(t / 0.42)
    const y = -152 + rise * (158 + folds(x * k + 3.7, z * k + 8.3, low ? 5 : 7) * 150 * (0.55 + 0.75 * wave(x * 0.0043 + 2, z * 0.0043 + 5))) - 60 * ease((t - 0.72) / 0.28)
    p.set([x, y, z], (j * (cols + 1) + i) * 3)
    if (j < rows && i < cols) { const q = j * (cols + 1) + i; index.push(q, q + cols + 1, q + 1, q + 1, q + cols + 1, q + cols + 2) }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(p, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  // The seam, where the ring closes
  const n = g.attributes.normal
  for (let j = 0; j <= rows; j++) { const q = j * (cols + 1), w = q + cols, s = v(n.getX(q) + n.getX(w), n.getY(q) + n.getY(w), n.getZ(q) + n.getZ(w)).normalize(); n.setXYZ(q, s.x, s.y, s.z); n.setXYZ(w, s.x, s.y, s.z) }
  return g
}
const mountainMaterial = (uniforms, low) => new ShaderMaterial({
  uniforms,
  vertexShader: 'varying vec3 vP, vN; void main() { vP = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
  fragmentShader: /* glsl */ `varying vec3 vP, vN; uniform float uTime, uMist;
    #define PLAIN
    ${noise} ${light} ${skyColour}
    void main() {
      vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; vec3 N = normalize(vN);
      vec3 q = vP * .085; float s = fbm3(q); vec3 g = vec3(fbm3(q + vec3(.3, 0., 0.)), fbm3(q + vec3(0., .3, 0.)), fbm3(q + vec3(0., 0., .3))) - s; float s2 = vnoise(vP * .55);
      ${low ? '' : 'q = vP * .36; s2 = fbm3(q); g += (vec3(fbm3(q + vec3(.3, 0., 0.)), fbm3(q + vec3(0., .3, 0.)), fbm3(q + vec3(0., 0., .3))) - s2) * .7;'}
      vec3 M = normalize(N - (g - N * dot(g, N)) * 1.9);
      float band = fbm3(vec3(vP.x * .012, vP.y * .10 + s * 2.4, vP.z * .012)); vec3 rock = mix(vec3(.016, .019, .024), vec3(.062, .066, .073), band * .6 + s2 * .4);
      float snow = smoothstep(.40, .62, M.y * .62 + N.y * .30 + (s - .5) * .50 + (s2 - .5) * .20 + smoothstep(-90., 60., vP.y) * .16); vec3 base = mix(rock, vec3(.40, .45, .53), snow) * mix(.5, 1.1, s);
      float key = max(dot(M, normalize(vec3(-.62, .52, -.34))), 0.), warm = pow(max(dot(M, normalize(vec3(-.17, .30, .92))), 0.), 2.), above = max(M.y * .5 + .5, 0.);
      vec3 c = base * (vec3(.62, .80, 1.) * key * 1.15 + uGlow * warm * .34 + vec3(.022, .080, .074) * above * uVeins + vec3(.012, .019, .028));
      // Air between here and there, and mist that fills the valleys
      vec3 air = skyColour(normalize(vec3(-V.x, max(-V.y, .015), -V.z))); air += vec3(.010, .020, .028);
      float mist = smoothstep(uMist + 46., uMist - 6., vP.y + (fbm3(vec3(vP.xz * .012, uTime * .02)) - .5) * 60.);
      c = mix(c, air, 1. - exp(-dist * .00165)); c = mix(c, air * .85 + vec3(.012, .020, .028), mist * .97);
      gl_FragColor = vec4(c, 1.);
    }`,
})

/* ---------------------------------------------------------------------- pines */
// One unit high: a trunk, and whorls of boughs that hang under the snow.
function pine(low, seed) {
  const pos = [], uv = [], rows = low ? 8 : 12, tri = (a, b, c, ua, ub, uc) => { pos.push(...a, ...b, ...c); uv.push(...ua, ...ub, ...uc) }
  for (let j = 0; j < rows; j++) {
    const t = j / (rows - 1), y = 0.15 + 0.80 * t ** 0.92, R = (0.27 * (1 - t) ** 0.8 + 0.022) * (0.86 + 0.28 * rnd(j, seed)), n = Math.round((low ? 7 : 9) - 3 * t), turn = rnd(j, seed + 1) * TAU
    for (let i = 0; i < n; i++) {
      const a = turn + ((i + (rnd(i + j * 9, seed + 2) - 0.5) * 0.5) / n) * TAU, r = R * (0.78 + 0.40 * rnd(i + j * 11, seed + 3)), drop = r * (0.46 + 0.34 * rnd(i, seed + j)), w = (TAU / n) * 0.78
      const at = (q, s, h) => [Math.sin(a + s * w * 0.5) * r * q, y - drop * q ** 1.5 + h, Math.cos(a + s * w * 0.5) * r * q]
      const root = [0, y + 0.018, 0], L = at(0.62, -1, -r * 0.13), M = at(0.60, 0, r * 0.05), Q = at(0.62, 1, -r * 0.13), tip = at(1, 0, 0)
      tri(root, L, M, [0.5, 0], [0, 0.62], [0.5, 0.6]); tri(root, M, Q, [0.5, 0], [0.5, 0.6], [1, 0.62]); tri(L, tip, M, [0, 0.62], [0.5, 1], [0.5, 0.6]); tri(M, tip, Q, [0.5, 0.6], [0.5, 1], [1, 0.62])
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.computeVertexNormals()
  const trunk = new CylinderGeometry(0.004, 0.022, 0.97, 6, 1, true).translate(0, 0.46, 0).toNonIndexed()
  for (let i = 0; i < trunk.attributes.uv.count; i++) trunk.attributes.uv.setXY(i, 2, 0)
  return mergeGeometries([g, trunk])
}

/* ----------------------------------------------------------------------- ship */
const LONG = 11.5
// b: 0 at the keel, 1 at the gunwale. d: out from the planks
const hull = (t, b, d = 0) => {
  const q = Math.abs(t), wide = 2.75 * Math.max(0, 1 - q ** 2.3) ** 0.85, y0 = 3.3 * q ** 4.4, y1 = 2.0 + 2.9 * q ** 3.1, a = b * Math.PI * 0.5
  return [wide * Math.sin(a) ** 0.72 + d * Math.sin(a) + 0.09, y0 + (y1 - y0) * (1 - Math.cos(a)) ** 0.86 - d * Math.cos(a) * 0.6, t * LONG * (0.90 + 0.10 * b)]
}
function createShip(models, craftWith, wood, low) {
  const group = new Group(), n = (x) => Math.round(low ? x * 0.55 : x), ROWS = 9, planks = []
  for (const k of [-1, 1]) for (let i = 0; i < ROWS; i++) {
    const b0 = i / ROWS, b1 = (i + 1.18) / ROWS
    planks.push(sheet((a, b) => { const q = Math.min(1, b0 + (b1 - b0) * b), [x, y, z] = hull(k * (a * 2 - 1) * 0.997, q, 0.10 * (1 - b)); return v(k * x, y, z) }, n(56), 2, (a, b) => [a * 24 + i * 3.7, i + b]))
  }
  const body = new Mesh(flat(planks), craftWith(/* glsl */ `if (!gl_FrontFacing) N = -N; float row = floor(vUv.y), in_ = fract(vUv.y); oak(vec3(vUv.x, vUv.y * .30, row * 3.), vec3(1., 0., 0.), close, N, base, rough); base *= (.42 + .34 * hash(vec3(row, floor(vUv.x / 5.3 + row * .37), 2.))) * (gl_FrontFacing ? 1. : .55); ao = mix(.30, 1., smoothstep(1., .72, in_)) * mix(.5, 1., smoothstep(.0, .06, in_));
    float seam = abs(fract(vUv.x / 5.3 + row * .37) - .5) * 5.3; base *= smoothstep(.0, .03, 2.65 - seam) * .5 + .5; vec2 nail = vec2(mod(vUv.x, .42) - .21, (in_ - .10) * .32); if (length(nail) < .030) { iron(vO * 3., N, base, rough, metal); base *= 1.5; } base = mix(base, vec3(.20, .23, .26), smoothstep(.62, .9, N.y + fbm3(vO * 2.) * .4) * .4);`, { more: { side: DoubleSide } }))
  const oak = craftWith('oak(vO * vec3(1.1), vec3(.25, .25, .95), close, N, base, rough); base *= .62;'), g = []
  // Keel, stem and stern: the stem carries a head, the stern rolls up.
  const arc = (k, pts) => new CatmullRomCurve3(pts.map(([z, y]) => v(0, y, k * z)))
  const bow = arc(1, [[8.6, 1.0], [10.7, 3.1], [11.9, 5.6], [12.35, 7.3], [12.75, 8.05]]), stern = [[8.6, 1.0], [10.7, 3.1], [12.0, 5.9], [12.4, 8.4]]
  for (let i = 0; i <= 11; i++) { const a = i * 0.55, r = 1.25 * Math.exp(-a * 0.16); stern.push([12.4 - 1.25 + Math.cos(a) * r, 8.9 + Math.sin(a) * r]) }
  g.push(tapered(bow, n(40), 10, (t) => 0.34 - 0.10 * Math.sin(t * 2.4) + 0.34 * ease((t - 0.55) / 0.45)), tapered(arc(-1, stern), n(80), 10, (t) => 0.34 * (1 - 0.62 * t)), tapered(new CatmullRomCurve3([-8.6, -5, 0, 5, 8.6].map((z) => v(0, z ** 4 * 0.00018 - 0.05, z))), n(30), 8, () => 0.26))
  // Rail, floor, benches, mast and yard
  for (const k of [-1, 1]) g.push(tapered(new CatmullRomCurve3(Array.from({ length: 15 }, (_, i) => { const [x, y, z] = hull(((i / 14) * 2 - 1) * 0.985, 1); return v(k * x, y + 0.05, z) })), n(60), 7, () => 0.12))
  for (let i = -4; i <= 4; i++) { const t = (i * 1.75) / LONG, w = hull(t, 0.80)[0] * 2, y = hull(t, 0.80)[1]; g.push(new CylinderGeometry(0.5, 0.5, 1, 4, 1).rotateY(Math.PI / 4).scale(w * 1.41, 0.11, 0.62).translate(0, y, i * 1.75)) }
  g.push(sheet((a, b) => { const t = (a * 2 - 1) * 0.86, [x, y, z] = hull(t, 0.46); return v((b * 2 - 1) * x, y + 0.02, z) }, n(24), 2, (a, b) => [a * 9, b * 3]))
  g.push(new CylinderGeometry(0.13, 0.24, 12.6, 10).translate(0, 6.9, -0.4), new CylinderGeometry(0.10, 0.10, 10.4, 8).rotateZ(Math.PI / 2).translate(0, 11.6, 0.05), new CylinderGeometry(0.42, 0.55, 0.7, 10).translate(0, 1.2, -0.4))
  group.add(body, new Mesh(flat(g), oak))
  // Ropes
  const rope = [], line = (a, b, r = 0.026) => { const c = new CylinderGeometry(r, r, a.distanceTo(b), 4); c.applyQuaternion(new Object3D().quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize())); const m = a.clone().add(b).multiplyScalar(0.5); return c.translate(m.x, m.y, m.z) }
  for (const k of [-1, 1]) { rope.push(line(v(0, 12.9, -0.4), v(0, 6.4, k * 12), 0.03)); for (const z of [-3.4, -2.2, 1.2, 2.4]) { const [x, y, q] = hull(z / LONG, 1); rope.push(line(v(0, 12.2, -0.4), v(k * x, y, q))) } rope.push(line(v(k * 5.0, 11.6, 0.05), v(k * 2.5, 2.4, -5.4)), line(v(k * 4.5, 3.6, 1.1), v(k * 2.55, 2.3, -4.2))) }
  group.add(new Mesh(flat(rope), craftWith('base = vec3(.13, .10, .066) * (.6 + .6 * vnoise(vO * 40.)); rough = .95;')))
  // The sail: madder and undyed wool, with the tree on it
  const sail = new Mesh(new PlaneGeometry(9.6, 8.4, n(26), n(20)).translate(0, 7.45, 0.15), craftWith(/* glsl */ `if (!gl_FrontFacing) N = -N; vec2 q = vec2((vUv.x - .5) * 9.6, vUv.y * 8.4 - 4.2); float th = vnoise(vec3(q * 26., 1.)), worn = fbm3(vec3(q * .8, 4.)); vec3 red = vec3(.155, .026, .018), pale = vec3(.35, .29, .205); base = mix(red, pale, smoothstep(-.02, .02, sin(q.x * 3.27))) * (.55 + .45 * th) * (.65 + .6 * worn); rough = .95;
    // Seams, bands of leather that hold the cloth, and the emblem
    float bands_ = min(abs(fract((q.x + q.y) * .42) - .5), abs(fract((q.x - q.y) * .42) - .5)); base *= .72 + .28 * smoothstep(.012, .03, bands_); float side = abs(q.x); vec2 t = vec2(side, q.y + 1.0) * .62; float d = max(t.x - .055 * smoothstep(-.2, 1.7, 1.6 - t.y), abs(t.y - .55) - 1.05);
    for (int i = 0; i < 4; i++) { float f = float(i), h = .30 + f * .34, w = .92 - .13 * f, c = h + .46 * pow(clamp(t.x / w, 0., 1.), .62); d = min(d, max(abs(t.y - c) - .036, t.x - w)); d = min(d, length(t - vec2(w, h + .46)) - .085); } for (int i = 0; i < 2; i++) { float f = float(i), w = .55 + .30 * f, c = -.40 - .02 * f - (.32 - .12 * f) * pow(clamp(t.x / w, 0., 1.), 1.6); d = min(d, max(abs(t.y - c) - .032, t.x - w)); }
    float ring = min(d, abs(length(vec2(q.x, q.y - .05)) - 2.55) - .075); vec3 dark = vec3(.020, .026, .046) * (.6 + .7 * th); base = mix(base, dark, smoothstep(.02, -.02, ring) * (.75 + .25 * worn));
    more += base * uRimCol * .16 * pow(max(dot(-N, uRimDir), 0.), 1.5); /* light through the wool */`, {
    more: { side: DoubleSide },
    vary: 'vec2 u_ = uv * 2. - 1.; float bag = (1. - u_.x * u_.x * .85) * (1. - pow(abs(u_.y * .92 + .08), 2.6)); p.z += bag * (2.15 + .22 * sin(uTime * .7)) + .07 * sin(uTime * 2.1 + position.y * 1.3 + position.x * .7) * (1. - uv.y); p.x *= 1. - .05 * (1. - uv.y); n = normalize(vec3(u_.x * .75 * (1. - u_.y * u_.y), u_.y * .8, 1.)); p = p; ',
  }))
  group.add(sail)
  // Shields along the rail
  const N_ = 9, shield = many(new LatheGeometry([[0, 0.20], [0.10, 0.19], [0.17, 0.12], [0.20, 0.06], [0.52, 0.03], [0.60, 0.0], [0.58, -0.03], [0, -0.03]].map(([x, y]) => new Vector2(Math.max(0.0001, x), y)).reverse(), low ? 16 : 26).rotateX(Math.PI / 2), craftWith(/* glsl */ `float r = length(vO.xy), a = atan(vO.x, vO.y); oak(vO * 1.7 + vT.x * 9., vec3(0., 1., 0.), close, N, base, rough); vec3 dye = vT.y < .34 ? vec3(.150, .024, .016) : vT.y < .67 ? vec3(.022, .050, .105) : vec3(.27, .19, .075); float part = vT.x < .5 ? step(0., sin(a * 2.)) : step(.5, fract(a / 6.28318 * 3. + r * .8)); base = mix(base * .7, dye * (.5 + .7 * vnoise(vO * 9.)), part * .85); if (r < .20 || r > .54) { iron(vO * 3., N, base, rough, metal); base *= 1.6; }`), N_ * 2)
  for (let i = 0; i < N_ * 2; i++) { const k = i % 2 ? 1 : -1, t = ((Math.floor(i / 2) - (N_ - 1) / 2) * 1.42) / LONG, [x, y, z] = hull(t, 0.93, 0.16); shield.userData.tone(i, rnd(i, 3), rnd(i, 4), 0, 0); shield.userData.put(i, (o) => { o.position.set(k * x, y, z); o.rotation.set(0.10, (k * Math.PI) / 2, 0, 'YXZ') }) }
  group.add(shield)
  const head = new Mesh(models.wyrm, wood)
  head.position.set(0, 8.35, 13.15)
  head.rotation.x = 0.12
  head.scale.setScalar(1.75)
  group.add(head)
  return group
}

/* -------------------------------------------------------------------- serpent */
// Its body goes under and comes up again, further and further away.
const coil = () => new CatmullRomCurve3([[0, -5.0, -10.6], [-1.5, -13, -15.5], [2, -24, -20], [10, -33, -23], [21, -31, -25], [31, -20, -26.5], [40, -11.5, -27.5], [50, -15, -28.5], [60, -29, -29.5], [70, -35, -31], [79, -28, -33], [87, -20.5, -35], [95, -24, -37], [104, -35, -39], [112, -33, -41], [118, -27.5, -43], [124, -31, -45], [131, -40, -47]].map((p) => v(...p)), false, 'centripetal')

export function createWilds(models, shared, sky, carved, low) {
  const group = new Group(), uniforms = { ...shared, ...carved }, mist = { value: -13 }
  const craftWith = (body, how) => craft({ ...uniforms }, body, how)
  const stone = craftWith(/* glsl */ `ao = vOpen; float up_ = N.y, far_ = smoothstep(90., 14., dist); vec3 w = vP, r_ = vP * .34; float a_ = fbm3(r_ * .9), b_ = fbm3(r_ * 5.5 + 3.), c_ = vnoise(r_ * 34.); N = bend(N, slope(r_ * 2.6, .24) * 1.15 + slope(r_ * 11., .24) * .8 * far_, 1.35); base = mix(vec3(.046, .050, .056), vec3(.150, .155, .163), a_ * .55 + b_ * .45) * (.82 + .30 * c_); rough = .86;
    base *= 1. - .55 * smoothstep(.030, .0, abs(vnoise(vec3(r_.x * 2.4, r_.y * .8, r_.z * 2.4) + b_ * 1.3) - .5)) * step(.45, a_);
    // Beds of older and younger stone, moss on the shoulders, snow on top
    float bed = fbm3(vec3(w.x * .07, w.y * .62 + fbm3(w * .19) * 2.6, w.z * .07)), n_ = fbm3(w * .55 + 4.); base *= .40 + 1.05 * bed; base = mix(base, base * vec3(.80, .94, 1.12), .6);
    base = mix(base, vec3(.022, .036, .020) * (.6 + n_), smoothstep(.34, .66, up_ + (n_ - .5) * .7) * .55);
    float snow = smoothstep(.62, .80, up_ * .62 + N.y * .42 + (n_ - .5) * .42); base = mix(base, vec3(.40, .45, .54), snow * .92); rough = mix(rough, .7, snow); ao = mix(ao, 1., snow * .5);`, { declare: 'varying float vOpen;', attrs: 'attribute vec4 extra;', vary: 'vOpen = extra.x;' })
  const solid = new Group(), loose = new Group() // what a bird can fly against, and what it can't
  group.add(solid, loose)

  const mountains = new Mesh(range(low), mountainMaterial({ ...shared, ...sky.uniforms, uMist: mist }, low))
  mountains.frustumCulled = false
  mountains.userData.bare = mountains.userData.whole = true
  // Below the clouds there is only mist, out to the foot of the mountains.
  const deep = new Mesh(new CircleGeometry(440, 48).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms: mountains.material.uniforms,
    vertexShader: 'varying vec3 vP; uniform float uMist; void main() { vP = position + vec3(175., uMist - 24., 172.); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }',
    fragmentShader: `varying vec3 vP; uniform float uTime;\n#define PLAIN\n${noise} ${light} ${skyColour} void main() { vec3 V = normalize(cameraPosition - vP); vec3 air = skyColour(normalize(vec3(-V.x, .015, -V.z) + 1e-4)); gl_FragColor = vec4((air * .85 + vec3(.0205, .037, .0518)) * mix(1., .42, smoothstep(.02, .75, V.y)), 1.); }`,
  }))
  deep.frustumCulled = false
  deep.userData.bare = deep.userData.whole = true
  loose.add(deep, mountains)

  /* Isles, each with a root of rock. Pines stand where it is flat enough. */
  const ray = new Raycaster(), down = v(0, -1, 0), probe = {}
  const ground = (name, x, z) => { const m = (probe[name] ??= new Mesh(models[name])); ray.set(v(x, 3, z), down); return ray.intersectObject(m)[0] ?? null }
  const flats = {}
  for (const name of ['crag', 'shelf']) {
    flats[name] = []
    for (let i = 0; i < 90 && flats[name].length < 22; i++) {
      const a = rnd(i, 41) * TAU, r = Math.sqrt(rnd(i, 42)) * 0.86, x = Math.sin(a) * r * (name === 'shelf' ? 1.45 : 1), z = Math.cos(a) * r, hit = ground(name, x, z)
      if (hit && hit.face.normal.y > 0.84 && hit.point.y > -0.12 && flats[name].every((q) => Math.hypot(q.x - x, q.z - z) > 0.13)) flats[name].push(hit.point.clone())
    }
  }
  const isles = []
  const add = (kind, x, y, z, size, turn, more = {}) => isles.push({ kind, at: v(x, y, z), size, turn, ...more })
  for (let i = 0; i < 22; i++) { // on both sides of the way down the tree
    const z = 34 + i * 19.5 + (rnd(i, 21) - 0.5) * 12, k = i % 2 ? 1 : -1, far = 30 + 44 * rnd(i, 22) ** 1.3, x = -2 + k * far
    if (Math.hypot(x - GATE.at.x, z - GATE.at.z) < 34 || (k < 0 && Math.abs(z - COURSE.at.z) < COURSE.b + 14 && far > 34) || Math.hypot(x - WELL.at.x, z - WELL.at.z) < 36) continue
    add(rnd(i, 23) < 0.55 ? 'crag' : 'shelf', x, 3 - z * 0.181 + (rnd(i, 24) - 0.62) * 34, z, 4 + 6.5 * rnd(i, 25), rnd(i, 26) * TAU, { fall: i % 5 === 1 })
  }
  for (let i = 0; i < 12; i++) { // over the sea, away from the bridge
    const x = 46 + i * 31 + (rnd(i, 31) - 0.5) * 12, k = i % 2 ? 1 : -1, z = k * (58 + 46 * rnd(i, 32))
    if (z < 0 && Math.hypot(x, z) < 205) continue // the beacon's own mountains
    if (k < 0 && x > 176 && x < 352 && z > -112) continue // the serpent swims here
    add(rnd(i, 33) < 0.5 ? 'crag' : 'shelf', x, 4 + 30 * rnd(i, 34), z, 11 + 10 * rnd(i, 35), rnd(i, 36) * TAU, { fall: i % 4 === 1 })
  }
  add('shelf', WELL.at.x, WELL.at.y, WELL.at.z, WELL.size, 0.4, { fall: true, well: true })
  add('crag', -34, -9, 26, 6.5, 1.2, { fall: true })
  add('shelf', 37, -6, 44, 7.5, 2.6)
  const o = new Object3D(), place = (q) => { o.position.copy(q.at); o.rotation.set(0, q.turn, 0); o.scale.setScalar(q.size); o.updateMatrix(); return o.matrix }
  for (const kind of ['crag', 'shelf']) {
    const mine = isles.filter((q) => q.kind === kind), m = new InstancedMesh(models[kind], stone, mine.length)
    mine.forEach((q, i) => m.setMatrixAt(i, place(q)))
    m.userData.shape = true // not the box round it, when it is cut into cubes
    solid.add(m)
  }
  const gate = new Mesh(models.arch, stone), needle = new Mesh(models.needle, stone)
  gate.position.copy(GATE.at); gate.rotation.y = GATE.turn; gate.scale.setScalar(GATE.size)
  needle.position.copy(HORN.at); needle.scale.setScalar(HORN.size)
  solid.add(gate, needle)

  const trees = [[], []]
  isles.forEach((q, n) => {
    const m = place(q).clone()
    flats[q.kind].forEach((p, i) => {
      if (rnd(i, n + 51) < (low ? 0.62 : 0.28) || (q.well && Math.hypot(p.x, p.z) < 0.42)) return
      const at = p.clone().applyMatrix4(m), tall = (q.at.z < 30 && q.at.x > 40 ? 5.4 : 3.0) * (0.55 + 0.75 * rnd(i, n + 52))
      trees[(i + n) % 2].push([at.x, at.y - tall * 0.02, at.z, tall, rnd(i, n + 53)])
    })
  })
  trees.forEach((list, k) => {
    const m = many(pine(low, k * 7 + 3), craftWith(/* glsl */ `if (!gl_FrontFacing) N = -N; if (vUv.x > 1.5) { oak(vO * vec3(9., 2., 9.), vec3(0., 1., 0.), close, N, base, rough); base *= .5; } else { float u = abs(vUv.x - .5) * 2., row = vUv.y * 15. + u * 2.2, cut = fract(row); if (u > 1.02 - .40 * cut - .16 * vnoise(vec3(vUv * 40., vT.x * 9.)) && dist < 90.) discard;
      float n_ = vnoise(vec3(vUv * vec2(26., 40.), vT.x * 20.)); base = mix(vec3(.012, .028, .018), vec3(.034, .066, .036), n_) * (.7 + .6 * vT.x); rough = .9; ao = mix(.28, 1., smoothstep(.0, .75, vUv.y)) * (.6 + .4 * cut); float snow_ = smoothstep(.52, .78, N.y * .8 + n_ * .34) * smoothstep(.12, .5, vUv.y); base = mix(base, vec3(.36, .42, .50), snow_ * .72); }`, { more: { side: DoubleSide }, vary: 'p.x += .014 * (position.y * position.y) * length(instanceMatrix[1].xyz) * sin(uTime * .9 + tone.x * 40.);' }), list.length)
    list.forEach(([x, y, z, s, r], i) => { m.userData.tone(i, r, 0, 0, 0); m.userData.put(i, (q) => { q.position.set(x, y, z); q.rotation.y = r * TAU; q.scale.set(s * (0.9 + 0.3 * r), s, s * (0.9 + 0.3 * r)) }) })
    m.userData.slim = 0.5
    solid.add(m)
  })

  /* Water that runs over an edge and is blown to mist before it arrives. */
  const falls = []
  isles.filter((q) => q.fall).forEach((q, n) => {
    let a = q.well ? Math.PI * 0.75 : rnd(n, 61) * TAU, r = 0.4, last = null
    for (; r < 1.7; r += 0.03) { const hit = ground(q.kind, Math.sin(a) * r, Math.cos(a) * r); if (!hit || hit.point.y < -0.16) break; last = hit.point.clone() }
    if (!last) return
    const from = last.applyMatrix4(place(q)), dir = v(Math.sin(a), 0, Math.cos(a)).applyAxisAngle(UP, q.turn), side = dir.clone().cross(UP), W = q.size * 0.13, deep = q.size * (q.well ? 4.2 : 3.4)
    falls.push(sheet((s, b) => { const y = s * s, spread = 1 + 1.9 * s, u = b * 2 - 1; return from.clone().addScaledVector(dir, -0.10 * q.size + q.size * 0.62 * s - 0.05 * q.size * u * u * (1 + s)).addScaledVector(side, u * W * spread).add(v(0, 0.02 * q.size - deep * Math.max(0, y - 0.018), 0)) }, low ? 14 : 26, low ? 3 : 6, (s, b) => [b, s]))
  })
  const water = new Mesh(flat(falls), new ShaderMaterial({
    uniforms: { ...shared }, transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: 'varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vP = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }',
    fragmentShader: `varying vec2 vUv; varying vec3 vP; uniform float uTime; ${noise} ${light} void main() { float s = vUv.y, u = abs(vUv.x * 2. - 1.), t = uTime; float fast = s * (3.4 - 1.2 * s) - t * .62; float n = fbm3(vec3(vUv.x * 9., fast * 2.6, 1.)) * .6 + vnoise(vec3(vUv.x * 34., fast * 5., 5.)) * .4, thin = mix(.18, .62, s); float a = smoothstep(thin - .16, thin + .22, n) * smoothstep(1., .55 - .2 * s, u + (n - .5) * .5) * smoothstep(1., .45, s) * smoothstep(0., .03, s);
      vec3 V = cameraPosition - vP; float dist = length(V); vec3 c = mix(vec3(.16, .21, .26), vec3(.62, .72, .80), n) * (.35 + uKeyCol * .16); gl_FragColor = vec4(haze(c, dist, -V / dist), a * .85); }`,
  }))
  water.renderOrder = 2
  loose.add(water)

  /* The well on the last isle: a ring of stones, and light that comes up from the root. */
  const well = new Group(), rim = ground('shelf', 0, 0)
  well.position.copy(WELL.at).add(v(0, (rim?.point.y ?? 0) * WELL.size - 0.15, 0))
  const ringOf = many(new CylinderGeometry(0.5, 0.56, 1, 7, 2), craftWith('hewn(vO * 1.6 + vT.x * 9., close, N, base, rough); base *= .8; float moss = smoothstep(.45, .7, fbm3(vO * 2. + vT.x * 5.)); base = mix(base, vec3(.036, .056, .020), moss * .7);'), 17)
  for (let i = 0; i < 17; i++) { const a = (i / 17) * TAU; ringOf.userData.tone(i, rnd(i, 71), 0, 0, 0); ringOf.userData.size(i, 0.9, 1.3, 0.7); ringOf.userData.put(i, (q) => { q.position.set(Math.sin(a) * 2.1, 0.45 + 0.12 * rnd(i, 72), Math.cos(a) * 2.1); q.rotation.set(0.08 * (rnd(i, 73) - 0.5), a, 0.10 * (rnd(i, 74) - 0.5)); q.scale.set(0.9, 1.3 + 0.35 * rnd(i, 75), 0.7) }) }
  const spring = { value: 1 }, tint = new Color('#8fe6d8')
  const shine = new Mesh(new CylinderGeometry(1.9, 1.35, 9, low ? 18 : 34, 1, true).translate(0, 5.2, 0), beam({ ...shared, uTint: { value: tint }, uGrow: spring }, 'float n = vnoise(vec3(vUv.x * 18., vUv.y * 3. - uTime * .35, 2.)); c = uTint * pow(face, 2.) * (.06 + .34 * n * n) * pow(max(1. - vUv.y, 0.), 1.7);'))
  const pool = new Mesh(new CylinderGeometry(1.75, 1.75, 0.05, 30).translate(0, 0.85, 0), craftWith('vec2 q = vO.xz; float w = vnoise(vec3(q * 2.2, uTime * .5)), w2 = vnoise(vec3(q * 5., uTime * .8 + 4.)); N = normalize(N + vec3(w - .5, 0., w2 - .5) * .35); base = vec3(.004, .014, .015); rough = .06; float r_ = length(q); glow = vec3(.10, .52, .46) * (.20 + .9 * pow(w * w2 * 2., 2.)) * smoothstep(1.8, .2, r_);'))
  well.add(ringOf, shine, pool)
  shine.material.side = DoubleSide
  loose.add(well)

  /* The horn that is blown when somebody comes over the bridge */
  const horn = new Group(), curve = new CatmullRomCurve3([v(-2.9, 1.10, 0), v(-2.1, 0.55, 0), v(-0.9, 0.30, 0), v(0.6, 0.52, 0), v(1.9, 1.22, 0), v(2.75, 2.15, 0)])
  const wide = (t) => 0.075 + 0.36 * t ** 1.5 + 0.42 * clamp((t - 0.86) / 0.14) ** 2.2
  const tube = tapered(curve, low ? 50 : 110, low ? 16 : 30, wide)
  const bone = craftWith(/* glsl */ `if (!gl_FrontFacing) { N = -N; ao = .25; } float t = (vO.x + 2.9) / 5.65; vec3 q = vO * 1.5; float g_ = fbm3(q * vec3(1., 5., 5.)), f = vnoise(q * vec3(3., 30., 30.)); base = mix(vec3(.30, .23, .145), vec3(.11, .072, .040), smoothstep(.30, .75, g_)) * (.7 + .4 * f); base = mix(base, vec3(.030, .020, .013), smoothstep(.30, .0, t) * .8); rough = .42 + .2 * g_;
    float band = min(min(abs(t - .97) - .035, abs(t - .10) - .035), min(abs(t - .66) - .022, abs(t - .40) - .018)); if (band < 0.) { bronze(vO * 2.4, .9, N, base, rough, metal); ao = mix(.45, ao, smoothstep(0., .010, -band)); }
    else { float n = 16., a_ = t * n; vec2 k = vec2((fract(a_) - .5) * .40, (vO.y - (.30 + .32 * pow(abs(t - .36) * 1.7, 2.) * 2.2)) * 1.1); float cut = smoothstep(.07, .03, rune(k * 3.4, floor(a_) + 5.)) * step(.42, t) * step(t, .92) * step(.72, abs(normalize(vN).z)); base *= 1. - .8 * cut; }`, { more: { side: DoubleSide } })
  const stand = []
  for (const x of [-1.55, 1.15]) { const y = x < 0 ? 0.40 : 0.62; for (const k of [-1, 1]) stand.push(new CylinderGeometry(0.075, 0.105, y + 1.5, 7).translate(0, (y + 1.5) / 2 - 1.1, 0).rotateX(k * 0.30).translate(x, 0, -k * 0.10)); stand.push(new CylinderGeometry(0.10, 0.10, 1.1, 7).rotateX(Math.PI / 2).translate(x, -0.62, 0)) }
  stand.push(new CylinderGeometry(0.09, 0.09, 3.5, 7).rotateZ(Math.PI / 2).translate(-0.2, -0.62, 0))
  const lip = new TorusGeometry(wide(1), 0.05, 7, 34), tip = curve.getTangentAt(1)
  lip.applyQuaternion(new Object3D().quaternion.setFromUnitVectors(v(0, 0, 1), tip)).translate(2.75, 2.15, 0)
  horn.add(new Mesh(tube, bone), new Mesh(flat(stand), craftWith('oak(vO * 2., vec3(0., 1., 0.), close, N, base, rough); base *= .75;')), new Mesh(lip, craftWith('bronze(vO * 2.4, 1., N, base, rough, metal);')))
  horn.position.copy(HORN.at).add(v(0.55, HORN.size * 2.94 + 1.05, 0))
  horn.rotation.y = -0.26
  horn.scale.setScalar(1.05)
  solid.add(horn)

  /* The serpent */
  const scales = (more = '') => /* glsl */ `
    // Scales that lie over each other like tiles, broad ones along the belly
    vec2 k_ = scale_; float row_ = floor(k_.y), part_ = only_; vec2 c_ = vec2(fract(k_.x + .5 * mod(row_, 2.)) - .5, fract(k_.y)); float e_ = c_.y + 1.5 * c_.x * c_.x * 1.6, on_ = smoothstep(1.02, .72, e_), id_ = hash(vec3(floor(k_.x + .5 * mod(row_, 2.)), row_, 3.));
    vec3 A_ = normalize(dFdx(vP) * dFdy(k_.y) - dFdy(vP) * dFdx(k_.y) + 1e-6), B_ = normalize(cross(N, A_)); float far_ = smoothstep(120., 30., dist); N = normalize(N + (B_ * (c_.y - .45) * .75 + A_ * c_.x * .85) * far_ * part_);
    if (only_ > .01) { base = mix(vec3(.010, .026, .030), vec3(.034, .070, .062), id_ * .6 + .4 * fbm3(vO * .7)); base = mix(base, vec3(.105, .115, .080), belly_); base *= mix(1., .30 + .85 * on_, far_ * part_); rough = .30 + .20 * id_; ao *= mix(1., .45 + .55 * on_, far_); float wet_ = vnoise(vO * 1.3); rough = mix(rough, .16, smoothstep(.45, .7, wet_)); } ${more}`
  const beast = new Group(), T = coil(), body = tapered(T, low ? 170 : 360, low ? 14 : 26, (t) => (0.236 + 0.09 * ease(t * 5) - 0.27 * ease((t - 0.45) / 0.55)) * WYRM.size)
  const skin = craftWith(/* glsl */ `vec2 scale_ = vec2(vUv.y * 22., vUv.x * 120.); float belly_ = 0., only_ = 1.; ${scales()} glow += vec3(.02, .22, .20) * smoothstep(.80, 1., vnoise(vec3(vUv.y * 40., vUv.x * 190. - uTime * .3, 3.))) * .20;`, { vary: 'float far_ = smoothstep(.02, .16, uv.x); p.y += far_ * (1.1 * sin(uTime * .42 - uv.x * 22.) + .5 * sin(uTime * .23 + uv.x * 9.));' })
  const hide = headMaterial(uniforms, scales)
  const head = new Mesh(models.wyrm, hide)
  head.scale.setScalar(WYRM.size)
  beast.add(new Mesh(body, skin), head)
  // Thorns along its back
  const L = T.getLength(), spots = []
  for (let s = 7; s < L * 0.93; s += low ? 4.4 : 2.7) { const t = s / L, p = T.getPointAt(t); if (p.y + WYRM.at.y > SEA - 3) spots.push([t, p]) }
  const thorn = many(new ConeGeometry(0.34, 1, 5, 3).scale(0.42, 1, 1).translate(0, 0.42, 0), craftWith('base = mix(vec3(.10, .095, .075), vec3(.020, .030, .030), smoothstep(.75, .1, vO.y)); rough = .4;', { vary: 'p.y += smoothstep(.02, .16, tone.x) * (1.1 * sin(uTime * .42 - tone.x * 22.) + .5 * sin(uTime * .23 + tone.x * 9.));' }), spots.length)
  spots.forEach(([t, p], i) => { const d = T.getTangentAt(t), side = d.clone().cross(UP).normalize(), n = side.clone().cross(d).normalize(), r = (0.236 + 0.09 * ease(t * 5) - 0.27 * ease((t - 0.45) / 0.55)) * WYRM.size, h = r * (0.62 + 0.25 * rnd(i, 81)); thorn.userData.tone(i, t, 0, 0, 0); thorn.userData.put(i, (q) => { q.position.copy(p).addScaledVector(n, r * 0.92); q.quaternion.setFromUnitVectors(UP, n.clone().addScaledVector(d, 0.75).normalize()); q.scale.setScalar(h) }) })
  thorn.userData.thin = true
  beast.add(thorn)
  beast.position.copy(WYRM.at)
  beast.rotation.y = WYRM.turn
  solid.add(beast)
  // Foam where the body breaks the water
  const breaks = []
  for (let i = 1; i < 500; i++) { const a = T.getPointAt((i - 1) / 500), b = T.getPointAt(i / 500); if ((a.y + WYRM.at.y - SEA) * (b.y + WYRM.at.y - SEA) < 0) breaks.push(a.lerp(b, 0.5)) }
  const foam = many(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms: { ...shared }, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec4 tone; varying vec2 vUv; varying vec3 vP; varying float vT; void main() { vUv = uv * 2. - 1.; vT = tone.x; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec2 vUv; varying vec3 vP; varying float vT; uniform float uTime; ${noise} ${light} void main() { float r = length(vUv), a = atan(vUv.x, vUv.y), t = uTime; float n = fbm3(vec3(vP.xz * .42, t * .25)), rings = .5 + .5 * sin(r * 30. - t * 1.6 + n * 6.); float body = smoothstep(.98, .50, r) * smoothstep(.22, .40, r), k = body * smoothstep(.42, .70, n * .75 + .35 * rings * (1. - r) + .30 * smoothstep(.62, .40, r)); vec3 V = cameraPosition - vP; float dist = length(V); gl_FragColor = vec4(haze(vec3(.26, .32, .36) * (.4 + uKeyCol * .16), dist, -V / dist), k * .8); }`,
  }), Math.max(1, breaks.length))
  breaks.forEach((p, i) => { foam.userData.tone(i, i, 0, 0, 0); foam.userData.put(i, (q) => { q.position.set(p.x, SEA - WYRM.at.y + 0.12, p.z); q.scale.set(24, 1, 20) }) })
  foam.position.copy(WYRM.at); foam.rotation.y = WYRM.turn
  foam.renderOrder = 1
  loose.add(foam)

  /* The ship */
  const ship = createShip(models, craftWith, craftWith('oak(vO * 2.6, vec3(0., .2, .98), close, N, base, rough); base *= .85; float m_ = vA_; if (m_ > 1.5) { bronze(vO * 4., .8, N, base, rough, metal); }', { declare: 'varying float vA_;', attrs: 'attribute vec4 extra;', vary: 'vA_ = floor(extra.y * 255. / 16. + .5);' }), low)
  const lamps = createFire(shared, [[0, 4.4, -9.4, 0.42], [0, 13.45, -0.4, 0.34]])
  const wake = new Mesh(new PlaneGeometry(17, 44, 1, 1).rotateX(-Math.PI / 2).translate(0, 0.35, -5), new ShaderMaterial({
    uniforms: { ...shared }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; varying vec3 vP; void main() { vUv = uv * 2. - 1.; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec2 vUv; varying vec3 vP; uniform float uTime; ${noise} ${light} void main() { vec2 q = vUv; float y = q.y * 22. - 5. + 0., t = uTime, n = fbm3(vec3(q.x * 4., -q.y * 5. - t * .22, 2.)); float hull = 1. - pow(clamp(abs((q.y - .23) / .54), 0., 1.), 2.2), edge = abs(q.x) * 8.5 - 2.75 * hull * step(abs(q.y - .23), .54); float a = smoothstep(4.6, .0, edge) * smoothstep(1., .72, abs(q.x)) * smoothstep(-1., -.30, q.y) * smoothstep(.98, .72, q.y) * smoothstep(.25, .75, n + .16); vec3 V = cameraPosition - vP; float dist = length(V); gl_FragColor = vec4(haze(vec3(.10, .125, .16) + uKeyCol * .020 * n, dist, -V / dist), a * .9); }`,
  }))
  wake.renderOrder = 1
  ship.add(lamps.mesh, wake)
  loose.add(ship)

  /* Ravens that go round and round, high over the tree and over the bridge */
  const flocks = [[v(-4, 6, 92), 24, 9, 1.5], [v(2, -34, 292), 30, 12, 1.7], [v(118, 34, -6), 40, 12, 3.0], [v(222, 38, -30), 44, 14, 3.2]], N = low ? 9 : 17
  const wing = new InstancedBufferGeometry(), bp = [], bk = []
  const face = (...pts) => { for (const [x, y, z, k] of pts) { bp.push(x, y, z); bk.push(k) } }
  for (const s of [-1, 1]) { face([0, 0, 0.16, 0], [s * 0.42, 0.02, 0.15, 0.5], [0, 0, -0.10, 0], [0, 0, -0.10, 0], [s * 0.42, 0.02, 0.15, 0.5], [s * 0.40, 0, -0.16, 0.5], [s * 0.42, 0.02, 0.15, 0.5], [s * 0.96, 0, -0.10, 1], [s * 0.40, 0, -0.16, 0.5]); face([0, 0.055, 0.10, 0], [s * 0.055, 0, 0.10, 0], [0, 0, 0.40, 0], [0, 0.055, 0.10, 0], [0, 0.01, -0.28, 0], [s * 0.055, 0, 0.10, 0], [0, 0.01, -0.24, 0], [0, 0.0, -0.52, 0], [s * 0.12, 0, -0.50, 0]) }
  wing.setAttribute('position', new BufferAttribute(new Float32Array(bp), 3)); wing.setAttribute('far', new BufferAttribute(new Float32Array(bk), 1))
  wing.setAttribute('home', new InstancedBufferAttribute(new Float32Array(flocks.flatMap(([c, r]) => Array.from({ length: N }, () => [c.x, c.y, c.z, r]).flat())), 4))
  wing.setAttribute('seed', new InstancedBufferAttribute(new Float32Array(flocks.flatMap(([, , h, s], f) => Array.from({ length: N }, (_, i) => [rnd(i, f * 9 + 91), rnd(i, f * 9 + 92), h * (rnd(i, f * 9 + 93) - 0.5), s * (0.8 + 0.4 * rnd(i, f * 9 + 94))]).flat())), 4))
  wing.instanceCount = N * flocks.length
  const flock = new Mesh(wing, new ShaderMaterial({
    uniforms: { ...shared }, side: DoubleSide,
    vertexShader: 'attribute float far; attribute vec4 home, seed; uniform float uTime; varying vec3 vP; varying float vK; void main() { float r = home.w * (.55 + .75 * seed.y), w = 5.2 / r * (.8 + .5 * seed.x), a = seed.x * 6.28318 + uTime * w, beat = uTime * (6.5 + 3. * seed.y) + seed.x * 40., glide = smoothstep(-.2, .5, sin(uTime * .37 + seed.y * 30.)); vec3 c = home.xyz + vec3(sin(a) * r, seed.z + 1.6 * sin(uTime * .31 + seed.x * 20.), cos(a) * r * .8), f = normalize(vec3(cos(a), 0., -sin(a) * .8)), s = vec3(f.z, 0., -f.x), u = vec3(0., 1., 0.); vec3 p = position; p.y += far * (.34 * sin(beat - far * 1.1) * glide + .10); p.x *= 1. - .10 * far * abs(sin(beat)) * glide; float lean = -.42; p.xy = mat2(cos(lean), sin(lean), -sin(lean), cos(lean)) * p.xy; vec3 q = c + (s * p.x + u * p.y + f * p.z) * seed.w; vP = q; vK = far; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }',
    fragmentShader: `varying vec3 vP; varying float vK; ${noise} ${light} void main() { vec3 V = cameraPosition - vP; float dist = length(V); gl_FragColor = vec4(haze(vec3(.010, .012, .018) + uKeyCol * .006 * vK, dist, -V / dist), 1.); }`,
  }))
  flock.frustumCulled = false
  loose.add(flock)

  const t0 = rnd(1, 5) * TAU, sail = { p: v(COURSE.at.x, -60, COURSE.at.z), turn: 0 }
  return {
    group, solid, ship, head, beast, mountains, mist, sail,
    // Where the ship is. clouds: the height of the sea it sails on.
    // land: how high the clouds lie at any other place.
    tick(time, eye, clouds, land) {
      mist.value = clouds
      const a = t0 + (time / COURSE.round) * TAU, x = COURSE.at.x + Math.sin(a) * COURSE.a, z = COURSE.at.z + Math.cos(a) * COURSE.b
      const own = Math.max(clouds, land(x, z)) // never below the clouds that are seen
      sail.p.set(x, own + (clouds - own) * ease((95 - Math.hypot(eye.x - x, eye.z - z)) / 50) - 0.55 + 0.28 * Math.sin(time * 0.6), z)
      sail.turn = Math.atan2(Math.cos(a) * COURSE.a, -Math.sin(a) * COURSE.b)
      ship.position.copy(sail.p)
      ship.rotation.set(0.022 * Math.sin(time * 0.52), sail.turn, 0.034 * Math.sin(time * 0.41 + 1), 'YXZ')
      ship.visible = eye.distanceTo(sail.p) < 260
      head.rotation.set(0.05 * Math.sin(time * 0.33), 0.10 * Math.sin(time * 0.21), 0.03 * Math.sin(time * 0.27 + 1))
      beast.visible = foam.visible = eye.distanceTo(WYRM.at) < 330
      well.visible = eye.distanceTo(WELL.at) < 190
      horn.visible = eye.distanceTo(HORN.at) < 190
    },
  }
}

// The sculpted head: scales, horn, an eye that glows, a dark mouth.
function headMaterial(uniforms, scales) {
  return craft({ ...uniforms }, /* glsl */ `float kind = floor(vKind + .5); vec2 scale_ = vec2(atan(vO.x, vO.y + .1) * 7.5, vO.z * 19.); float belly_ = smoothstep(-.12, -.26, vO.y - .35 * min(vO.z, 0.)), only_ = step(kind, 1.5); ao = vOpen; ${scales()}
    if (kind == 2.) { float s = fbm3(vO * vec3(8., 8., 30.)); base = mix(vec3(.28, .245, .175), vec3(.075, .060, .042), s) * mix(.35, 1., vOpen); rough = .34; }
    if (kind == 3.) { vec2 q = vec2((vO.z - .180) / .042, (vO.y - .076) / .026); float slit = smoothstep(.10, .20, abs(q.x) + .10 * q.y * q.y), r = length(q); base = vec3(.01); rough = .08; glow = mix(vec3(2.6, 1.05, .10), vec3(.9, .16, .02), smoothstep(.2, 1., r)) * slit * smoothstep(1.35, .8, r) * 1.5; }
    if (kind == 4.) { base = mix(vec3(.095, .018, .020), vec3(.030, .006, .010), vnoise(vO * 30.)) * mix(.4, 1., vOpen); rough = .28; }`, { declare: 'varying float vOpen; flat varying float vKind;', attrs: 'attribute vec4 extra;', vary: 'vOpen = extra.x; vKind = extra.y * 255. / 16.;' })
}
