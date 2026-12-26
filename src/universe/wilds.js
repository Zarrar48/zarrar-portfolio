import { BufferAttribute, BufferGeometry, CatmullRomCurve3, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, LatheGeometry, Mesh, Object3D, PlaneGeometry, Raycaster, ShaderMaterial, TorusGeometry, Vector2, Vector3 } from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { folds, wave } from './beacon'
import { craft, createFire } from './carve'
import { light, noise, skyColour } from './glsl'
import { under } from './ground'
import { createShip, CRESSET, LAMP, WATER } from './longship'
import { brink, edge, HIGH, LOW, veil } from './ocean'
import { FOOT } from './tree'
import { flat, sheet, tapered } from './housekit'
import { beam, clamp, ease, many, rnd, TAU, v } from './kit'

/* What lies between the places, for those who fly: mountains all round, isles that hang
   in the air, a gate of stone, a ship, the serpent in the sea, the horn of
   the watch, and other ravens. None of it is there while somebody walks the page. */

const UP = v(0, 1, 0)
// Where the marks stand. The ship moves, so its mark does too.
export const GATE = { at: v(-74, -14, 16), size: 10, turn: 0.50 }
export const HORN = { at: v(25, -7.5, -24), size: 8.2 }
export const WELL = { at: v(72, -64, 250), size: 13 }
export const WYRM = { at: v(206, 15, -44), size: 13, turn: 0.10 }
const SEA = HIGH
// The way of the ship: once round in so many seconds, well outside the roots of the tree
export const COURSE = { at: v(-66, 0, 292), a: 46, b: 34, round: 320 }

/* ------------------------------------------------------------------ mountains */
const BAY = Math.atan2(-187, 363) // there they make room for the World Tree
function* range(low) {
  const cols = low ? 340 : 700, rows = low ? 20 : 38, cx = 175, cz = 172
  const p = new Float32Array((cols + 1) * (rows + 1) * 3), index = []
  for (let j = 0; j <= rows; j++) { if (j % 3 === 2) yield; for (let i = 0; i <= cols; i++) {
    const a = ((i % cols) / cols) * TAU, t = j / rows, bay = Math.exp(-((Math.atan2(Math.sin(a - BAY), Math.cos(a - BAY)) / 0.42) ** 4)), r = 385 + 105 * bay + (270 - 60 * bay) * t ** 1.35 + 34 * wave(Math.sin(a) * 3 + 7, Math.cos(a) * 3 + 7)
    const x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r, k = 0.0056, rise = ease(t / 0.42)
    const y = -152 + rise * (158 + folds(x * k + 3.7, z * k + 8.3, low ? 5 : 7) * 150 * (0.55 + 0.75 * wave(x * 0.0043 + 2, z * 0.0043 + 5))) - 60 * ease((t - 0.72) / 0.28)
    p.set([x, y, z], (j * (cols + 1) + i) * 3)
    if (j < rows && i < cols) { const q = j * (cols + 1) + i; index.push(q, q + cols + 1, q + 1, q + 1, q + cols + 1, q + cols + 2) }
  } }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(p, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  yield
  // The seam, where the ring closes
  const n = g.attributes.normal
  for (let j = 0; j <= rows; j++) { const q = j * (cols + 1), w = q + cols, s = v(n.getX(q) + n.getX(w), n.getY(q) + n.getY(w), n.getZ(q) + n.getZ(w)).normalize(); n.setXYZ(q, s.x, s.y, s.z); n.setXYZ(w, s.x, s.y, s.z) }
  return g
}
const mountainMaterial = (uniforms, low) => new ShaderMaterial({
  uniforms,
  vertexShader: 'varying vec3 vP, vN; void main() { vP = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
  fragmentShader: /* glsl */ `varying vec3 vP, vN; uniform float uTime, uDusk;
    #define PLAIN
    ${noise} ${light} ${skyColour} ${edge} ${veil}
    void main() {
      vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; vec3 N = normalize(vN);
      vec3 q = vP * .085; float s = fbm3(q); vec3 g = vec3(fbm3(q + vec3(.3, 0., 0.)), fbm3(q + vec3(0., .3, 0.)), fbm3(q + vec3(0., 0., .3))) - s; float s2 = vnoise(vP * .55);
      ${low ? '' : 'q = vP * .36; s2 = fbm3(q); g += (vec3(fbm3(q + vec3(.3, 0., 0.)), fbm3(q + vec3(0., .3, 0.)), fbm3(q + vec3(0., 0., .3))) - s2) * .7;'}
      vec3 M = normalize(N - (g - N * dot(g, N)) * 1.9);
      float band = fbm3(vec3(vP.x * .012, vP.y * .10 + s * 2.4, vP.z * .012)); vec3 rock = mix(vec3(.016, .019, .024), vec3(.062, .066, .073), band * .6 + s2 * .4);
      float round_ = atan(vP.x - 175., vP.z - 172.) * 440., bend_ = (fbm3(vP * .018) - .5) * 60.; // along the wall
      // Gullies that run down to the water. Snow slides down in them, stones lie between them.
      float gully = 1. - abs(vnoise(vec3((round_ + bend_) * .060, vP.y * .010, 1.)) * 2. - 1.), rill = 1. - abs(vnoise(vec3((round_ + bend_ * .6) * .19, vP.y * .022, 5.)) * 2. - 1.); gully = gully * gully * .7 + rill * rill * .3;
      float level = vP.z < brink(vP.x) ? ${HIGH.toFixed(1)} : ${LOW.toFixed(1)}, high = vP.y - (level * .55 - 18.);
      rock *= .62 + .75 * (1. - gully) + .25 * (band - .5);
      // Snow lies where the ground is flat enough to hold it, and slides into the gullies. On a steep wall only the ledges of the beds carry a line of it.
      float drift = vnoise(vec3((round_ + bend_ * .3) * .34, vP.y * .045, 9.)), beds = fbm3(vec3(vP.x * .016, vP.y * .17 + s * 1.6, vP.z * .016)), steep = smoothstep(.60, .26, N.y + (s - .5) * .24), fine_ = smoothstep(620., 160., dist);
      float lie_ = M.y * .55 + N.y * .34 + (drift - .5) * .16 + (s2 - .5) * .16 + (gully - .42) * .42 + smoothstep(-55., 85., high) * .30 - .06, wall_ = M.y * 1.05 + (gully - .40) * .55 + (beds - .5) * .5 + (s2 - .5) * .22 + smoothstep(-20., 130., high) * .22 + .10;
      float snow = mix(smoothstep(.42, .66, lie_), smoothstep(.46, .84, wall_) * .80, steep);
      // The bare rock shows its beds, cracks and wet streaks.
      float crack = smoothstep(.06, .0, abs(vnoise(vec3((round_ + bend_) * .11, vP.y * .035, 3.)) - .5)) + .7 * smoothstep(.05, .0, abs(beds - .5)); rock *= (.55 + .95 * beds) * (.72 + .6 * s2) * (1. - .45 * crack * fine_); rock = mix(rock, rock * vec3(1.18, 1.02, .86), smoothstep(.45, .7, s));
      // Dark woods on the lower slopes
      float wood = smoothstep(.46, .60, fbm3(vP * .035 + 9.) + (N.y - .55) * .5 - gully * .22) * smoothstep(38., -8., high + (s - .5) * 50.) * smoothstep(5., 14., vP.y - level), tops = vnoise(vP * vec3(.95, .42, .95)); rock = mix(rock, mix(vec3(.0035, .008, .0065), vec3(.017, .032, .024), tops), wood * .92); snow *= 1. - wood * (.86 - .25 * tops); float tide = vP.y - level + (s2 - .5) * 3.; snow *= smoothstep(3., 9., tide + (s - .5) * 8.); vec3 base = mix(rock, vec3(.40, .45, .53) * (.86 + .22 * drift * fine_), snow) * mix(.62, 1.06, s) * mix(.38, 1., smoothstep(.2, 4.5, tide));
      float key = max(dot(M, normalize(vec3(-.62, .52, -.34))), 0.), warm = pow(max(dot(M, normalize(vec3(-.17, .30, .92))), 0.), 2.), above = max(M.y * .5 + .5, 0.);
      vec3 c = base * (vec3(.62, .80, 1.) * key * 1.15 + uGlow * warm * .34 + vec3(.022, .080, .074) * above * uVeins + vec3(.012, .019, .028)) * mix(vec3(1.), vec3(.38, .25, .20), uDusk);
      // The sea breaks at its foot, and a thin breath of spray stands over it.
      float wild = smoothstep(.40, .72, fbm3(vec3(vP.x * .030, vP.z * .030, uTime * .025))), surf = smoothstep(1. + 3.6 * wild, .1, tide - (.3 + 1.2 * wild) * sin(uTime * .7 + vP.x * .06 + vP.z * .05)) * smoothstep(-5., -2., tide); c = mix(c, vec3(.20, .25, .29) * (.4 + 1.1 * s2), surf * smoothstep(.62 - .30 * wild, .80 - .20 * wild, s2) * wild * mix(.12, .8, smoothstep(.97, .82, N.y)));
      c = mix(c, vec3(.040, .058, .074), .30 * exp(-max(tide, 0.) * .07)); gl_FragColor = vec4(veil(c, dist, V), 1.);
    }`,
})

/* ---------------------------------------------------------------------- pines */
// One unit high: a trunk, and whorls of boughs (painted once, see tools/nature) that are
// bent: the lower ones hang, the upper ones reach up. A card is only as wide as its bough.
function pine(low, seed) {
  const pos = [], nor = [], uv = [], rows = low ? 9 : 14, cuts = low ? [0, 0.4, 1] : [0, 0.26, 0.60, 1], half = (q) => (q < 0.26 ? mix(0.07, 0.40, q / 0.26) : q < 0.60 ? mix(0.40, 0.36, (q - 0.26) / 0.34) : mix(0.36, 0.13, (q - 0.60) / 0.40))
  for (let j = 0; j < rows; j++) {
    const t = j / (rows - 1), y = 0.11 + 0.87 * t ** 0.82, R = 0.31 * (1 - t) ** 0.85 + 0.048, n = Math.round((low ? 6 : 7) - 3 * t), turn = j * 2.4 + rnd(j, seed + 1)
    for (let i = 0; i < n; i++) {
      const a = turn + ((i + (rnd(i + j * 9, seed + 2) - 0.5) * 0.55) / n) * TAU, r = R * (0.74 + 0.46 * rnd(i + j * 11, seed + 3)), s = Math.sin(a), c = Math.cos(a), kind = (i + j) % 2, wide = 0.86 + 0.3 * rnd(i + j * 5, seed + 4)
      const rise = mix(-0.10, 0.42, t ** 1.6) + 0.22 * (rnd(i + j * 3, seed + 5) - 0.5), sag = mix(0.62, 0.20, t)
      const at = (q, k) => { const h = half(q) * k * r * wide; return [s * r * q + c * h, y + r * (rise * q - sag * q ** 1.7 + 0.12 * q ** 4) - Math.abs(k) * half(q) * r * 0.26, c * r * q - s * h] }
      const to = (q, k) => { const m = [s * 0.5 * q + c * k * 0.35, 0.80, c * 0.5 * q - s * k * 0.35], l = Math.hypot(...m); return m.map((x) => x / l) }
      const put = (q, k) => { pos.push(...at(q, k)); nor.push(...to(q, k)); uv.push(kind + 0.5 + half(q) * k, 0.012 + 0.95 * q) }
      for (let e = 0; e < cuts.length - 1; e++) { const p = cuts[e], q = cuts[e + 1]; for (const [k0, k1] of [[0, -1], [1, 0]]) { put(p, k0); put(p, k1); put(q, k1); put(p, k0); put(q, k1); put(q, k0) } }
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  const trunk = new CylinderGeometry(0.003, 0.020, 1.0, low ? 5 : 8, 1, true).translate(0, 0.46, 0).toNonIndexed()
  for (let i = 0; i < trunk.attributes.uv.count; i++) trunk.attributes.uv.setXY(i, 4, 0)
  return mergeGeometries([g, trunk])
}

/* -------------------------------------------------------------------- serpent */
// Its body goes under and comes up again, further and further away.
const coil = () => new CatmullRomCurve3([[0, -5.0, -10.6], [-1.5, -13, -15.5], [2, -24, -20], [10, -33, -23], [21, -31, -25], [31, -20, -26.5], [40, -11.5, -27.5], [50, -15, -28.5], [60, -29, -29.5], [70, -35, -31], [79, -28, -33], [87, -20.5, -35], [95, -24, -37], [104, -35, -39], [112, -33, -41], [118, -27.5, -43], [124, -31, -45], [131, -40, -47]].map((p) => v(...p)), false, 'centripetal')

const smooth = (a, b, x) => ease((x - a) / (b - a)), mix = (a, b, t) => a + (b - a) * t

export function* createWilds(models, shared, sky, carved, low) {
  const group = new Group(), uniforms = { ...shared, ...carved }
  const craftWith = (body, how) => craft({ ...uniforms }, body, how)
  // Stone that broke along its beds: blocks of three sizes with sharp edges, cracks between them, lichen, moss
  // on the shoulders and snow on top. The relief is worked out from how the height changes across the picture.
  const quarry = (open) => /* glsl */ `ao = ${open}; vec3 w = vP, warp = vec3(fbm3(w * .10), fbm3(w * .13 + 5.), fbm3(w * .11 + 9.)) * 5.; float n_ = fbm3(w * .55 + 4.), up_ = N.y, far_ = smoothstep(130., 22., dist), near_ = smoothstep(42., 9., dist);
    vec3 b1 = (w + warp) * vec3(.24, .46, .24), b2 = (w + warp * .8 + n_ * 1.2) * vec3(.62, 1.05, .62) + 7., b3 = (w + warp * .5 + n_) * vec3(2.3, 3.1, 2.3) + 3.; float h1 = blocky(b1), h2 = blocky(b2), h3 = far_ > 0. ? blocky(b3) : .5, grit = near_ > 0. ? fbm3(w * 4.7) : .5, fine = close > 0. ? vnoise(w * 17.) * .6 + vnoise(w * 41.) * .4 : .5, lam = fbm3(vec3(w.x * .14, (w.y + warp.y * .9) * .85, w.z * .14));
    float gap1 = grooves(b1), gap2 = grooves(b2) * far_, h = h1 * 1.25 + h2 * .50 * far_ + h3 * .11 * far_ + grit * .06 * near_ + (fine - .5) * .028 * close + lam * .42 + n_ * .35 - gap1 * .14 - gap2 * .06;
    N = relief(N, h, 1.); N = bend(N, slope(w * .85, .24) * .5 + slope(w * 3.4, .24) * .55 * near_, 1.);
    base = mix(vec3(.030, .031, .035), vec3(.148, .146, .144), lam * .50 + h2 * .28 + h1 * .22) * (.62 + .50 * n_ + .24 * h3) * (.86 + .3 * grit) * (1. + (fine - .5) * .9 * close); base = mix(base * vec3(.94, 1., 1.08), base * vec3(1.08, 1., .88), smoothstep(.45, .8, h1) * .7); rough = .88; ao *= (1. - .50 * gap1) * (1. - .32 * gap2) * (.62 + .55 * smoothstep(.15, .7, h1 * .6 + h2 * .4));
    float spots = smoothstep(.70, .78, vnoise(w * 2.9)) * smoothstep(.5, .7, n_) * far_ * smoothstep(-.3, .3, up_); base = mix(base, mix(vec3(.17, .18, .14), vec3(.20, .12, .035), step(.5, vnoise(w * .7))), spots * .6);
    base = mix(base, vec3(.020, .036, .015) * (.6 + n_ + .4 * grit), smoothstep(.30, .62, up_ + (n_ - .5) * .7) * .62);
    float snow = smoothstep(.50, .64, up_ * .80 + clamp(N.y, 0., 1.) * .10 + (n_ - .5) * .42 + (h2 - .5) * .10); float tide = vP.y - (vP.z < brink(vP.x) ? ${HIGH.toFixed(1)} : ${LOW.toFixed(1)}) + (n_ - .5) * 2.4; snow *= smoothstep(1.6, 5., tide); base *= mix(.34, 1., smoothstep(.2, 2.8, tide)); rough = mix(.35, rough, smoothstep(.2, 2.8, tide));
    if (snow > .01) { vec3 soft_ = bend(normalize(vN), slope(w * .5, .24) * .30 + slope(w * 1.9, .24) * .22 * near_, 1.); N = normalize(mix(N, soft_, snow)); base = mix(base, vec3(.42, .47, .56) * (.93 + .12 * grit), snow * .95); glow += vec3(.5, .6, .8) * step(.992, hash(floor(w * 60.))) * snow * near_ * smoothstep(4., 11., dist) * pow(max(dot(reflect(-V, N), uKeyDir), 0.), 14.); } rough = mix(rough, .7, snow); ao = mix(ao, 1., snow);`
  const ledges = /* glsl */ `${edge}
    float blocky(vec3 p) { vec3 i = floor(p), f = p - i; return vnoise(i + smoothstep(.28, .72, f)); }
    float grooves(vec3 p) { vec3 d = abs(fract(p) - .5); return smoothstep(.085, .0, min(d.x, min(d.y, d.z))) * smoothstep(.34, .62, vnoise(p * .8 + 11.)); }
    vec3 relief(vec3 N, float h, float k) { vec3 x = dFdx(vP), y = dFdy(vP), a = cross(y, N), b = cross(N, x); float d = dot(x, a); vec3 g = sign(d) * (dFdx(h) * a + dFdy(h) * b) / (abs(d) + 1e-9); return normalize(N - k * g / (1. + .55 * length(g))); }`
  const stone = craftWith(quarry('vOpen'), { declare: 'varying float vOpen;', extra: ledges, attrs: 'attribute vec4 extra;', vary: 'vOpen = extra.x;' })
  const solid = new Group(), loose = new Group() // what a bird can fly against, and what it can't
  group.add(solid, loose)

  const mountains = new Mesh(yield* range(low), mountainMaterial({ ...shared, ...sky.uniforms, }, low))
  yield
  mountains.frustumCulled = false
  mountains.userData.bare = mountains.userData.whole = true
  loose.add(mountains)

  /* Isles, each with a root of rock. Pines stand where it is flat enough. */
  const ground = (name, x, z) => { const q = under(models[name], x, z, 3); return q && { point: v(x, q.y, z), up: q.up } }
  const flats = {}
  for (const name of ['crag', 'shelf']) {
    flats[name] = []
    for (let i = 0; i < 90 && flats[name].length < 22; i++) {
      const a = rnd(i, 41) * TAU, r = Math.sqrt(rnd(i, 42)) * 0.86, x = Math.sin(a) * r * (name === 'shelf' ? 1.45 : 1), z = Math.cos(a) * r, hit = ground(name, x, z)
      if (hit && hit.up > 0.84 && hit.point.y > -0.12 && flats[name].every((q) => Math.hypot(q.x - x, q.z - z) > 0.13)) flats[name].push(hit.point.clone())
    }
  }
  yield
  // A brook runs over the top of every isle, from a pool to the edge (see tools/figure/wilds.mjs).
  const RUN = { crag: Math.PI * 0.30, shelf: Math.PI * 0.75 }
  const bank = (kind, q) => { const s = Math.sin(RUN[kind]), c = Math.cos(RUN[kind]), l = -0.055 * Math.sin(q * 7.5) * smooth(0.2, 0.5, q); return [q * s + l * c, q * c - l * s, l] }
  const wet = (kind, x, z) => { const s = Math.sin(RUN[kind]), c = Math.cos(RUN[kind]), q = x * s + z * c; return q > 0.12 && Math.hypot(x - bank(kind, q)[0], z - bank(kind, q)[1]) < (Math.abs(q - 0.33) < 0.16 ? 0.17 : 0.07) }
  const isles = []
  // None stands in the great falls: what is as low as the brink keeps off it, on its own side.
  const add = (kind, x, y, z, size, turn, more = {}) => {
    const off = z - brink(x), room = size * (kind === 'shelf' ? 1.55 : 1.15) + (off > 0 ? 9 : 3)
    if (y - size * 1.5 < HIGH && Math.abs(off) < room) z = brink(x) + (off > 0 ? room : -room)
    isles.push({ kind, at: v(x, y, z), size, turn, ...more })
  }
  for (let i = 0; i < 24; i++) { // round the World Tree: small ones deep under its boughs, larger ones further out
    const low_ = i % 3 === 0, a = ((i + 0.5) / 24 - 0.5) * 4.7 + (rnd(i, 21) - 0.5) * 0.16, far = low_ ? 58 + 44 * rnd(i, 22) : 142 + 120 * rnd(i, 22), x = FOOT.x + Math.sin(a) * far, z = FOOT.z + Math.cos(a) * far
    if (z < brink(x) + 16 || Math.hypot(x - WELL.at.x, z - WELL.at.z) < 40 || (Math.abs(x - COURSE.at.x) < COURSE.a + 26 && Math.abs(z - COURSE.at.z) < COURSE.b + 22)) continue
    add(rnd(i, 23) < 0.55 ? 'crag' : 'shelf', x, low_ ? -78 + 24 * rnd(i, 24) : -62 + 74 * rnd(i, 24), z, low_ ? 3.6 + 2.6 * rnd(i, 25) : 6 + 7 * rnd(i, 25), rnd(i, 26) * TAU, { fall: i % 4 !== 2 })
  }
  for (let i = 0; i < 12; i++) { // over the sea, away from the bridge
    const x = 46 + i * 31 + (rnd(i, 31) - 0.5) * 12, k = i % 2 ? 1 : -1, z = k * (58 + 46 * rnd(i, 32))
    if (z < 0 && Math.hypot(x, z) < 205) continue // the beacon's own mountains
    if (z > 0 && x < 190) continue // from the throne the whole tree is in sight
    if (k < 0 && x > 176 && x < 352 && z > -112) continue // the serpent swims here
    add(rnd(i, 33) < 0.5 ? 'crag' : 'shelf', x, 4 + 30 * rnd(i, 34), z, 11 + 10 * rnd(i, 35), rnd(i, 36) * TAU, { fall: i % 4 === 1 })
  }
  add('shelf', WELL.at.x, WELL.at.y, WELL.at.z, WELL.size, 0.4, { fall: true, well: true })
  add('crag', -34, -9, 26, 6.5, 1.2, { fall: true })
  add('shelf', 52, -6, 40, 7.5, 2.6)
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
      if (rnd(i, n + 51) < (low ? 0.62 : 0.28) || (q.well && Math.hypot(p.x, p.z) < 0.42) || wet(q.kind, p.x, p.z)) return
      const at = p.clone().applyMatrix4(m), tall = (q.at.z < 30 && q.at.x > 40 ? 5.4 : 3.0) * (0.55 + 0.75 * rnd(i, n + 52))
      trees[(i + n) % 2].push([at.x, at.y - tall * 0.02, at.z, tall, rnd(i, n + 53)])
    })
  })
  const boughs = { value: null }, needles = craftWith(/* glsl */ `if (vUv.x > 2.5) { if (!gl_FrontFacing) N = -N; oak(vO * vec3(9., 2., 9.), vec3(0., 1., 0.), close, N, base, rough); base *= .5; } else {
      vec4 m = texture2D(boughs, vec2(vUv.x * .5, vUv.y)); float px = length(fwidth(vUv)) * 512.; if (m.a < mix(.45, .22, smoothstep(1.5, 9., px))) discard;
      float out_ = clamp(length(vO.xz) / (.32 * max(1.02 - vO.y, 0.) + .03), 0., 1.), n_ = vnoise(vP * 1.3), under_ = gl_FrontFacing ? 0. : 1.; N = normalize(N * vec3(1., 1. - under_ * 1.5, 1.) + (vec3(m.g, m.r, n_) - .4) * .5);
      base = mix(vec3(.006, .018, .012), mix(vec3(.050, .098, .044), vec3(.078, .100, .040), m.g), m.r) * (.75 + .5 * vT.x) * mix(1.15, .95, under_); rough = .82; float snow_ = sqrt(m.b) * (1. - under_) * smoothstep(.10, .34, n_ + .22 * out_ + .2 * (vT.x - .5)); base = mix(base, vec3(.44, .49, .58) * (.45 + .55 * m.r), snow_); ao = mix(.20, 1., smoothstep(.05, .8, out_)) * mix(1., .75, under_); }`,
  { extra: 'uniform sampler2D boughs;', more: { side: DoubleSide }, vary: 'p.x += .014 * (position.y * position.y + .3 * length(position.xz)) * length(instanceMatrix[1].xyz) * sin(uTime * .9 + tone.x * 40. + position.y * 2.);' })
  needles.uniforms.boughs = boughs
  trees.forEach((list, k) => {
    const m = many(pine(low, k * 7 + 3), needles, list.length)
    list.forEach(([x, y, z, s, r], i) => { m.userData.tone(i, r, 0, 0, 0); m.userData.put(i, (q) => { q.position.set(x, y, z); q.rotation.y = r * TAU; q.scale.set(s * (0.9 + 0.3 * r), s, s * (0.9 + 0.3 * r)) }) })
    m.userData.slim = 0.5
    solid.add(m)
  })
  yield

  /* What lies and grows on them: boulders that broke off, dry grass that looks out of the
     snow, and ice that hangs from the edge. */
  const boulders = [[], []], tufts = [], icicles = []
  isles.forEach((q, n) => {
    const m = place(q).clone(), on = (x, z) => ground(q.kind, x, z), wide = q.kind === 'shelf' ? 1.45 : 1
    for (let i = 0; i < (low ? 16 : 34); i++) {
      const a = rnd(i, n + 201) * TAU, r = Math.sqrt(rnd(i, n + 202)) * 0.92, x = Math.sin(a) * r * wide, z = Math.cos(a) * r, hit = on(x, z), stone_ = i % 4 === 0
      if (!hit || hit.point.y < -0.12 || hit.up < (stone_ ? 0.6 : 0.86) || wet(q.kind, x, z) || (q.well && Math.hypot(x, z) < 0.40)) continue
      const at = hit.point.applyMatrix4(m), big = q.size * 0.030 * (0.5 + 1.6 * rnd(i, n + 203) ** 2)
      if (stone_) for (let k = 0; k < 1 + 3 * rnd(i, n + 211); k++) { const f = k ? 0.16 + 0.34 * rnd(i, n + k * 5 + 212) : 1, b = rnd(i, n + k * 7 + 204) * TAU, d = k ? big * (1.0 + 1.3 * rnd(i, n + k * 3 + 213)) : 0; boulders[(i + k) % 2].push([at.x + Math.sin(b) * d, at.y - big * f * 0.12, at.z + Math.cos(b) * d, big * f, rnd(i, n + k + 205)]) }
      else tufts.push([at.x, at.y - 0.02, at.z, 0.34 + 0.34 * rnd(i, n + 206), rnd(i, n + 207)])
    }
    // Along the edge, seen from the middle, in groups
    for (let i = 0; i < (low ? 60 : 210); i++) {
      const a = ((i + 0.7 * rnd(i, n + 214)) / (low ? 60 : 210)) * TAU, some = wave(Math.sin(a) * 3 + n * 5, Math.cos(a) * 3 + 2)
      if (some < 0.50) continue
      let last = null
      for (let r = 0.55; r < 1.8; r += 0.02) { const hit = on(Math.sin(a) * r, Math.cos(a) * r); if (!hit || hit.point.y < -0.16) break; last = hit.point }
      if (!last) continue
      const at = last.clone().applyMatrix4(m), long = q.size * (0.02 + 0.17 * (some - 0.50)) * (0.35 + 1.1 * rnd(i, n + 208))
      icicles.push([at.x, at.y - 0.012 * q.size, at.z, long, 0.017 * Math.sqrt(q.size) * (0.6 + 0.9 * rnd(i, n + 209)), rnd(i, n + 210)])
    }
  })
  const lump = (seed) => { // a stone with flat sides, half sunk
    const g = new IcosahedronGeometry(1, low ? 1 : 3), q = g.attributes.position, faces = Array.from({ length: 11 }, (_, i) => { const y = 2 * rnd(i, seed) - 1, a = rnd(i, seed + 1) * TAU, r = Math.sqrt(1 - y * y); return [Math.sin(a) * r, y, Math.cos(a) * r, 0.62 + 0.26 * rnd(i, seed + 2)] })
    for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i); let r = 1; for (const [a, b, c, d] of faces) { const k = x * a + y * b + z * c; if (k > 0.05) r = Math.min(r, d / k) } r *= 0.94 + 0.12 * wave(x * 2 + seed, z * 2 + y * 2); q.setXYZ(i, x * r * 1.2, y * r * 0.85, z * r) }
    g.deleteAttribute('uv'); g.deleteAttribute('normal'); const h = mergeVertices(g, 1e-4); h.computeVertexNormals(); return h
  }
  boulders.forEach((list, k) => {
    const m = many(lump(k * 9 + 300), craftWith(quarry('mix(.45, 1., smoothstep(-.4, .5, vO.y))'), { extra: ledges }), list.length)
    list.forEach(([x, y, z, s, r], i) => { m.userData.tone(i, r, 0, 0, 0); m.userData.put(i, (o_) => { o_.position.set(x, y, z); o_.rotation.set(0.4 * (r - 0.5), r * 40, 0.5 * (rnd(i, 3) - 0.5)); o_.scale.set(s * (0.8 + 0.6 * rnd(i, 4)), s * (0.7 + 0.5 * rnd(i, 5)), s) }) })
    loose.add(m)
  })
  yield
  const blades = (() => {
    const p = [], uv = [], n = low ? 7 : 15
    for (let i = 0; i < n; i++) { const a = rnd(i, 401) * TAU, d = 0.16 * rnd(i, 402), out = 0.18 + 0.55 * rnd(i, 403), h = 0.55 + 0.45 * rnd(i, 404), s = Math.sin(a), c = Math.cos(a), w = 0.024, at = (t) => [s * (d + out * t * t), h * (t - 0.18 * t * t), c * (d + out * t * t)]
      for (const [t0, t1] of [[0, 0.5], [0.5, 1]]) { const [x0, y0, z0] = at(t0), [x1, y1, z1] = at(t1), w0 = w * (1 - 0.35 * t0), w1 = w * (t1 === 1 ? 0.12 : 0.8), A = [x0 - c * w0, y0, z0 + s * w0], B = [x0 + c * w0, y0, z0 - s * w0], C = [x1 + c * w1, y1, z1 - s * w1], D = [x1 - c * w1, y1, z1 + s * w1]; p.push(...A, ...B, ...C, ...A, ...C, ...D); uv.push(i, t0, i, t0, i, t1, i, t0, i, t1, i, t1) } }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.computeVertexNormals(); return g
  })()
  const grass = many(blades, craftWith('if (!gl_FrontFacing) N = -N; N = normalize(N + vec3(0., .9, 0.)); base = mix(vec3(.070, .055, .026), vec3(.190, .150, .070), vUv.y * .7 + .3 * fract(vUv.x * .37 + vT.x)) * (.7 + .6 * vT.x); base = mix(base, vec3(.36, .40, .46), smoothstep(.72, 1., vUv.y) * step(.5, fract(vUv.x * .61 + vT.x * 7.)) * .7); rough = .9; ao = mix(.35, 1., vUv.y);', { more: { side: DoubleSide }, vary: 'p.xz += .10 * uv.y * uv.y * size.x * vec2(sin(uTime * 1.7 + p.x * .6 + tone.x * 9.), cos(uTime * 1.3 + p.z * .6));' }), tufts.length)
  tufts.forEach(([x, y, z, s, r], i) => { grass.userData.tone(i, r, 0, 0, 0); grass.userData.size(i, s, s, s); grass.userData.put(i, (o_) => { o_.position.set(x, y, z); o_.rotation.y = r * TAU; o_.scale.setScalar(s) }) })
  grass.userData.bare = true
  const drop_ = new ConeGeometry(1, 1, low ? 4 : 6, low ? 1 : 3, true).rotateX(Math.PI).translate(0, -0.5, 0), dq = drop_.attributes.position
  for (let i = 0; i < dq.count; i++) { const y = dq.getY(i), k = 1 + 0.35 * Math.sin(y * 17) * (1 + y); dq.setX(i, dq.getX(i) * k); dq.setZ(i, dq.getZ(i) * k) }
  const ice = many(drop_, craftWith('float g_ = vnoise(vec3(vP.x * 9., vP.y * 3., vP.z * 9.)); N = normalize(N + (g_ - .5) * .5); base = vec3(.10, .15, .19) * (.6 + .8 * g_); rough = .12; float rim_ = pow(1. - max(dot(N, V), 0.), 2.); more = vec3(.16, .24, .31) * rim_ * (.4 + .6 * g_) + vec3(.02, .035, .045);'), icicles.length)
  icicles.forEach(([x, y, z, l, w, r], i) => { ice.userData.tone(i, r, 0, 0, 0); ice.userData.size(i, w, l, w); ice.userData.put(i, (o_) => { o_.position.set(x, y, z); o_.rotation.y = r * TAU; o_.scale.set(w, l, w) }) })
  ice.userData.bare = true
  loose.add(grass, ice)
  yield

  /* Water: a pool that spills over, the brook, and the fall at its end, which arrives in the
     sea where that is near, and is blown to mist where it is not. */
  const falls = [], brooks = []
  isles.filter((q) => q.fall || rnd(q.size, 62) < 0.45).forEach((q) => {
    const m = place(q).clone(), line = []
    for (let r = 0.17; r < 1.8; r += 0.02) { const [x, z] = bank(q.kind, r), hit = ground(q.kind, x, z); if (!hit || hit.point.y < -0.16) break; line.push([r, x, z, hit.point.y]) }
    if (line.length < 8) return
    // Water stands level in the pool and never runs uphill.
    let level = Math.max(...line.filter(([r]) => r < 0.5).map((e) => e[3])) + 0.004
    const rows = line.map(([r, x, z, y]) => { level = r < 0.42 ? level : Math.min(level, y + 0.016); return [r, x, z, Math.max(level, y + 0.008)] }), s_ = Math.sin(RUN[q.kind]), c_ = Math.cos(RUN[q.kind]), last = rows.at(-1)
    const wide = (r) => Math.max(0.045 * smooth(0.18, 0.24, r), Math.sqrt(Math.max(0, 0.15 ** 2 - (r - 0.33) ** 2)) * 1.05)
    brooks.push(sheet((t, b) => { const k = Math.min(rows.length - 1.001, t * (rows.length - 1)), i = Math.floor(k), f = k - i, [r0, x0, z0, y0] = rows[i], [r1, x1, z1, y1] = rows[i + 1], w = wide(r0 + (r1 - r0) * f) * (b * 2 - 1); return v(x0 + (x1 - x0) * f + c_ * w, y0 + (y1 - y0) * f, z0 + (z1 - z0) * f - s_ * w).applyMatrix4(m) }, rows.length, low ? 2 : 6, (t, b) => [b, t * rows.length * 0.02 * q.size]))
    const from = v(last[1], last[3], last[2]).applyMatrix4(m), dir = v(s_, 0, c_).applyAxisAngle(UP, q.turn), side = dir.clone().cross(UP), W = 0.05 * q.size, sea = from.y - (from.z + dir.z * q.size * 0.4 < brink(from.x + dir.x * q.size * 0.4) ? HIGH : LOW), deep = Math.min(sea, q.size * 4.6), ends = sea > deep ? 1 : 0
    falls.push(sheet((s, b) => { const y = s ** 1.8, u = b * 2 - 1; return from.clone().addScaledVector(dir, q.size * (-0.03 + 0.36 * s ** 0.9 - 0.02 * u * u)).addScaledVector(side, u * W * (1 + 2.0 * s * ends + 0.7 * s)).add(v(0, -deep * y, 0)) }, low ? 14 : 30, low ? 3 : 8, (s, b) => [b, s + 2 * ends]))
  })
  yield
  const run_ = 'varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vP = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }'
  const water = new Mesh(flat(falls), new ShaderMaterial({
    uniforms: { ...shared }, transparent: true, depthWrite: false, side: DoubleSide, vertexShader: run_,
    fragmentShader: `varying vec2 vUv; varying vec3 vP; uniform float uTime; ${noise} ${light} void main() { float ends = step(1.5, vUv.y), s = vUv.y - 2. * ends, u = abs(vUv.x * 2. - 1.), t = uTime, w = vUv.x; vec3 V = cameraPosition - vP; float dist = length(V), far_ = smoothstep(220., 40., dist); V /= dist;
      float q = sqrt(s) * 6., big = fbm3(vec3(w * 2.2, q * .7 - t * .8, 1.)), mid = fbm3(vec3(w * 8. + big * 2., q * 1.5 - t * 1.9, 6.)), fine = mix(.5, fbm3(vec3(w * 22. + mid * 2., q * 3.1 - t * 3.6, 9.)), far_), n = big * .34 + mid * .38 + fine * .28;
      float a = smoothstep(.30 + .16 * s + .18 * s * ends, .64 + .10 * s, n + .34 * smoothstep(.16, .0, s)) * smoothstep(1., .45, u + (mid - .5) * .8) * mix(1., smoothstep(1., .45, s), ends) * smoothstep(0., .02, s);
      vec3 c = mix(vec3(.05, .10, .12), vec3(.62, .72, .80), smoothstep(.0, .22, s) * .4 + n * .75) * (.30 + uKeyCol * .15); gl_FragColor = vec4(haze(c, dist, -V), a * .92); }`,
  }))
  const pools = new Mesh(flat(brooks), new ShaderMaterial({
    uniforms: { ...shared, ...sky.uniforms }, transparent: true, depthWrite: false, vertexShader: run_,
    fragmentShader: `varying vec2 vUv; varying vec3 vP; uniform float uTime; ${noise} ${light} ${skyColour} void main() { float u = abs(vUv.x * 2. - 1.), t = uTime; vec3 V = cameraPosition - vP; float dist = length(V), near_ = smoothstep(60., 12., dist); V /= dist;
      float n = fbm3(vec3(vP.xz * 2.2, vUv.y * 1.4 - t * .9)), m = mix(.5, fbm3(vec3(vP.xz * 7. - t * .3, t * .6)), near_); vec3 g = rise(vec3(vP.xz * 1.6, vUv.y * 1.2 - t * .8)) + rise(vec3(vP.xz * 5., t * 1.1)) * .6 * near_, N = normalize(vec3(-g.x * .8, 1., -g.y * .8)); float F = .03 + .97 * pow(1. - max(dot(N, V), 0.), 5.);
      vec3 R = reflect(-V, N); R.y = abs(R.y) + .02; vec3 c = mix(vec3(.006, .026, .030) + vec3(.010, .040, .040) * (1. - u), skyColour(normalize(R)) * 1.6 + .01, F) + uKeyCol * pow(max(dot(R, uKeyDir), 0.), 60.) * .5;
      float foam = smoothstep(.62, .95, u + (n - .5) * .5) * .5 + smoothstep(.60, .74, n * .6 + m * .4) * .55; c = mix(c, vec3(.34, .42, .49), foam); gl_FragColor = vec4(haze(c, dist, -V), smoothstep(1., .90, u + (m - .5) * .12) * .97); }`,
  }))
  water.renderOrder = 2
  pools.renderOrder = 1
  loose.add(water, pools)
  yield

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
  yield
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
  yield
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
  const ship = yield* createShip(models, craftWith, craftWith('oak(vO * 2.6, vec3(0., .2, .98), close, N, base, rough); base *= .85; float m_ = vA_; if (m_ > 1.5) { bronze(vO * 4., .8, N, base, rough, metal); }', { declare: 'varying float vA_;', attrs: 'attribute vec4 extra;', vary: 'vA_ = floor(extra.y * 255. / 16. + .5);' }), low)
  const lamps = createFire(shared, [[LAMP[0], LAMP[1] - 0.12, LAMP[2], 0.33], [CRESSET[0], CRESSET[1] - 0.10, CRESSET[2], 0.40]])
  ship.add(lamps.mesh)
  loose.add(ship)

  /* Ravens that go round and round, high over the tree and over the bridge */
  const flocks = [[v(-14, 92, 34), 44, 14, 2.6], [v(2, -34, 292), 30, 12, 1.7], [v(118, 34, -6), 40, 12, 3.0], [v(222, 38, -30), 44, 14, 3.2]], N = low ? 9 : 17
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

  // Where the raven sits down to watch: on the needle beside the horn, on top of the gate, on
  // the head of the ship, on the back of the serpent and on the rim of the well. Each gives
  // the spot under its claws, and the side the view opens to.
  const touch = (o, x, z, high = 60) => { o.updateWorldMatrix(true, true); return new Raycaster(v(x, high, z), v(0, -1, 0)).intersectObject(o, true)[0]?.point ?? null }
  const best = (points) => points.reduce((a, p) => (p && (!a || p.y > a.y) ? p : a), null)
  const roost = {}
  {
    const by = touch(needle, HORN.at.x - 0.7, HORN.at.z - 1.5) ?? HORN.at.clone().add(v(0, HORN.size * 2.94, 0)), to = v(1, 0, 0.35).normalize()
    roost['view-horn'] = () => ({ at: by, away: to })
    const arch = best([-1.5, -1, -0.5, 0, 0.5, 1, 1.5].map((q) => touch(gate, GATE.at.x + Math.cos(GATE.turn) * q, GATE.at.z - Math.sin(GATE.turn) * q))) ?? GATE.at, through = v(Math.sin(GATE.turn), 0, Math.cos(GATE.turn))
    roost['view-gate'] = () => ({ at: arch, away: through })
    const bow = best(Array.from({ length: 16 }, (_, i) => touch(ship, 0, 12.2 + i * 0.16))) ?? v(0, 9, 14), deck = v(0, 0, 0), fore = v(0, 0, 0)
    roost['view-ship'] = () => ({ at: deck.copy(bow).applyMatrix4(ship.matrixWorld), away: fore.set(Math.sin(ship.rotation.y), 0, Math.cos(ship.rotation.y)) })
    let t = 0.1, top = -1e9
    for (let i = 20; i < 160; i++) { const q = i / 200, y = T.getPointAt(q).y; if (y > top) { top = y; t = q } }
    const r = (0.236 + 0.09 * ease(t * 5) - 0.27 * ease((t - 0.45) / 0.55)) * WYRM.size, back = T.getPointAt(t).add(v(0, r * 0.98, 0)).applyAxisAngle(UP, WYRM.turn).add(WYRM.at), over = v(0, 0, 0), along = v(-1, 0, 0.45).normalize()
    roost['view-wyrm'] = () => { const s = shared.uTime.value; return { at: over.copy(back).setY(back.y + 1.1 * Math.sin(s * 0.42 - t * 22) + 0.5 * Math.sin(s * 0.23 + t * 9)), away: along } }
    const tree = v(FOOT.x - WELL.at.x, 0, FOOT.z - WELL.at.z).normalize(), side = Math.round((Math.atan2(-tree.x, -tree.z) / TAU) * 17), a = (side / 17) * TAU, rim_ = touch(ringOf, well.position.x + Math.sin(a) * 2.1, well.position.z + Math.cos(a) * 2.1) ?? well.position
    roost['view-well'] = () => ({ at: rim_, away: tree })
  }
  const t0 = rnd(1, 5) * TAU, sail = { p: v(COURSE.at.x, LOW, COURSE.at.z), turn: 0 }
  return {
    group, solid, ship, head, beast, mountains, sail, roost,
    wear(map) { boughs.value = map }, // the painted boughs, once they are here
    // Where the ship is: on the low sea.
    tick(time, eye) {
      const a = t0 + (time / COURSE.round) * TAU, x = COURSE.at.x + Math.sin(a) * COURSE.a, z = COURSE.at.z + Math.cos(a) * COURSE.b
      sail.p.set(x, LOW - WATER + 0.09 * Math.sin(time * 0.6), z)
      sail.turn = Math.atan2(Math.cos(a) * COURSE.a, -Math.sin(a) * COURSE.b)
      ship.position.copy(sail.p)
      ship.rotation.set(0.014 * Math.sin(time * 0.52), sail.turn, 0.030 * Math.sin(time * 0.41 + 1), 'YXZ')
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
