import { BufferAttribute, BufferGeometry, CatmullRomCurve3, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { light, noise } from './glsl'

const v = (x, y, z) => new Vector3(x, y, z)
const rnd = (i, k = 1) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }

// A living limb: a tube along a curve that gets thinner, and has ribs and burls.
// id: which branch it belongs to, so that one branch can light up. tuck: how much
// of both ends sinks into the next piece.
export function limb(points, r0, r1, { along = 60, around = 12, seed = 1, flare = 0, ribs = 5, id = 0, tuck = 0 } = {}) {
  const curve = new CatmullRomCurve3(points, false, 'catmullrom', 0.5)
  const { normals, binormals } = curve.computeFrenetFrames(along)
  const count = (along + 1) * (around + 1), pos = new Float32Array(count * 3), uv = new Float32Array(count * 2), girth = new Float32Array(count * 2), idx = []
  const p = v(0, 0, 0), size = curve.getLength(), wide = Math.max(r0, r1)
  for (let i = 0; i <= along; i++) {
    const t = i / along, w = (t * size) / Math.max(0.05, wide)
    curve.getPointAt(t, p)
    const r = (r0 + (r1 - r0) * t ** 0.8) * (1 + flare * Math.exp(-t * 14)) * (tuck ? 0.45 + 0.55 * Math.sqrt(Math.min(1, Math.min(t, 1 - t) / tuck)) : 1)
    for (let j = 0; j <= around; j++) {
      const a = (j / around) * Math.PI * 2, twist = a * ribs + Math.sin(w * 0.10 + seed) * 1.3 + seed
      const burl = Math.max(0, Math.sin(w * 0.55 + seed * 5) * Math.sin(a * 2 + seed * 3 + w * 0.13)) ** 3
      const q = r * (1 + 0.10 * Math.sin(twist) + 0.05 * Math.sin(twist * 1.7 + 2 + w * 0.6) + 0.06 * Math.sin(w * 0.35 + a + seed * 3) + 0.20 * burl), c = Math.cos(a) * q, s = Math.sin(a) * q
      const k = i * (around + 1) + j, n = normals[i], b = binormals[i]
      pos.set([p.x + n.x * c + b.x * s, p.y + n.y * c + b.y * s, p.z + n.z * c + b.z * s], k * 3)
      uv.set([j / around, (t * size) / 6], k * 2)
      girth.set([wide, id], k * 2)
      if (i < along && j < around) { const d = k + around + 1; idx.push(k, k + 1, d, d, k + 1, d + 1) }
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3))
  g.setAttribute('uv', new BufferAttribute(uv, 2))
  g.setAttribute('girth', new BufferAttribute(girth, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  // close the seam
  const nor = g.attributes.normal
  for (let i = 0; i <= along; i++) { const a = i * (around + 1), b = a + around; const n = v(nor.getX(a) + nor.getX(b), nor.getY(a) + nor.getY(b), nor.getZ(a) + nor.getZ(b)).normalize(); nor.setXYZ(a, n.x, n.y, n.z); nor.setXYZ(b, n.x, n.y, n.z) }
  return g
}

// Old bark: long furrows between plates that are cracked across, with lichen on
// the plates, moss where rain stays, and light deep in the furrows.
export function barkMaterial(shared, low, sap, { moss = 0.75, frost = 0.45 } = {}) {
  return new ShaderMaterial({
    uniforms: { ...shared, uSap: { value: sap }, uFlow: { value: 1 }, uMoss: { value: moss }, uFrost: { value: frost }, uLit: { value: -1 }, uLitK: { value: 0 }, uLitCol: { value: v(1, 1, 1) } },
    vertexShader: 'attribute vec2 girth; varying vec3 vP, vN; varying vec2 vUv, vG; void main() { vUv = uv; vG = girth; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vP, vN; varying vec2 vUv, vG; uniform float uTime, uFlow, uMoss, uFrost, uLit, uLitK; uniform vec3 uSap, uLitCol; ${noise} ${light}
      float bark(vec3 p) {
        float n = (vnoise(vec3(p.x, p.y * .35, p.z) * .8) - .5) * .8; vec3 w = p + vec3(n, 0., -n);
        float a = abs(vnoise(w * vec3(2.5, .34, 2.5)) * 2. - 1.), b = abs(vnoise(w * vec3(5.2, .80, 5.2) + 9.) * 2. - 1.), c = abs(vnoise(w * vec3(1.5, 2.3, 1.5) + 21.) * 2. - 1.);
        return smoothstep(.0, .36, a) * (.62 + .38 * smoothstep(.0, .34, b)) * (.76 + .24 * smoothstep(.0, .15, c)) * .84 + vnoise(p * vec3(12., 2.2, 12.)) * .16;
      }
      void main() {
        vec3 G = normalize(vN), N = G, V = cameraPosition - vP; float dist = length(V); V /= dist;
        float a = vUv.x * 6.28318, f = 2.9 / pow(vG.x, .6); vec3 p = vec3(cos(a) * vG.x, vUv.y * 6., sin(a) * vG.x) * f; float h = bark(p), e = .07, fine = 1. - smoothstep(.30, 1.0, length(fwidth(p.xz)) + fwidth(p.y) * .3);
        vec3 T = normalize(cross(N, vec3(.13, 1., .21))), B = cross(N, T); float hx = bark(p + vec3(-sin(a), 0., cos(a)) * e) - h, hy = bark(p + vec3(0., e, 0.)) - h; N = normalize(N - (T * hx + B * hy) * 4.6 * fine);
        float broad = vnoise(p * .33 + 4.), grain = vnoise(p * vec3(9., 3., 9.));
        vec3 base = mix(vec3(.016, .011, .008), mix(vec3(.098, .070, .050), vec3(.175, .150, .126), broad), smoothstep(.12, .88, h)) * (.72 + .56 * grain); float rough = .88;
        float lichen = smoothstep(.60, .70, vnoise(p * 1.05 + 31.) + .10 * (grain - .5)) * smoothstep(.45, .85, h); base = mix(base, vec3(.205, .225, .175) * (.7 + .6 * grain), lichen * .42);
        float up = G.y + (vnoise(p * .55 + 9.) - .5) * 1.25 + (.5 - h) * .35, soft = smoothstep(.22, .72, up) * uMoss; base = mix(base, mix(vec3(.022, .036, .011), vec3(.098, .122, .030), vnoise(p * 8.) * .7 + .3 * broad), soft); N = normalize(mix(N, G + (vnoise(p * 13.) - .5) * .5, soft * .6)); rough = mix(rough, .97, soft);
        float snow = smoothstep(.86, 1.25, up + .15 * grain) * uFrost; base = mix(base, vec3(.34, .38, .43), snow);
        // Light that runs through the furrows, towards the crown of the tree.
        float deep = pow(1. - clamp(h, 0., 1.), 8.) * (1. - soft * .8), run = pow(.5 + .5 * sin(vUv.y * 5. - uTime * 1.4 + broad * 9.), 5.);
        vec3 glow = uSap * deep * smoothstep(.56, .70, vnoise(p * .21 + 7.)) * (.05 + .85 * run) * uFlow;
        float mine = step(abs(vG.y - uLit), .5) * uLitK; glow += uLitCol * mine * (pow(1. - clamp(h, 0., 1.), 6.) * (.35 + 1.5 * pow(.5 + .5 * sin(vUv.y * 9. - uTime * 6.), 3.)) * (1. - soft * .6) + .008);
        vec3 c = shade(N, V, base, rough, 0., mix(.30, 1., smoothstep(.05, .7, h)));
        gl_FragColor = vec4(haze(c + glow, dist, -V), 1.);
      }`,
  })
}

// A branch and everything that grows from it: smaller branches all around, then
// twigs, then stems with leaves. Writes into out (tubes) and stems (leaves).
export function bough(out, stems, pts, r0, { r1 = 0.012, levels = [], low = false, seed = 1, id = 0, from = 0.3, along = 60, around = 13, flare = 0, ribs = 4, leaf = 1, free = () => true } = {}) {
  const D = low ? 0.6 : 1
  out.push(limb(pts, r0, r1, { along: Math.max(5, Math.round(along * D)), around: Math.max(4, Math.round(around * D)), seed, flare, ribs, id }))
  const curve = new CatmullRomCurve3(pts, false, 'catmullrom', 0.5), [next, ...rest] = levels
  if (!next) return
  const count = Math.max(2, Math.round(next.count * (low ? 0.6 : 1)))
  for (let q = 0; q < count; q++) {
    const s = from + (1 - from) * ((q + 0.55 + (rnd(q, seed) - 0.5) * 0.5) / count), a = curve.getPoint(Math.min(1, s)), d = curve.getTangent(Math.min(1, s)), turn = q * 2.399 + seed * 1.7
    const side = v(0, 1, 0).cross(d); if (side.lengthSq() < 0.01) side.set(1, 0, 0); side.normalize().applyAxisAngle(d, turn)
    const way = d.clone().multiplyScalar(0.72).addScaledVector(side, 0.85).add(v(0, next.rise ?? 0.22, 0)).normalize(), L = next.reach * (1.15 - s * 0.55) * (0.72 + rnd(q, seed + 1) * 0.56)
    if (!rest.length && next.stems) { // leaves
      for (let k = 0; k < next.stems; k++) {
        const one = { at: a.clone().addScaledVector(way, L * (0.15 + 0.85 * rnd(q * 7 + k, seed + 2))).add(v(rnd(k, q + seed) - 0.5, rnd(k, q + seed + 3) - 0.5, rnd(k, q + seed + 5) - 0.5).multiplyScalar(L * 0.7)), way: way.clone().add(v(rnd(k, q) - 0.5, rnd(k, q + 1) - 0.75, rnd(k, q + 2) - 0.5).multiplyScalar(1.5)), size: leaf * (0.7 + 0.6 * rnd(k, q + seed + 7)) }
        if (free(one.at, one.size)) stems.push(one)
      }
      if (next.bare) continue
    }
    const sag = v(0, -0.10 * L, 0), wob = v(rnd(q, seed + 4) - 0.5, rnd(q, seed + 5) - 0.5, rnd(q, seed + 6) - 0.5).multiplyScalar(L * 0.24)
    const r = Math.min(next.thick ?? 9, (r0 + (r1 - r0) * s ** 0.8) * 0.62)
    const grow = [a.clone().addScaledVector(d, -r * 1.4), a.clone().addScaledVector(way, L * 0.33).add(sag), a.clone().addScaledVector(way, L * 0.68).add(wob), a.clone().addScaledVector(way, L).add(wob).add(v(0, L * 0.16, 0))]
    if (new CatmullRomCurve3(grow).getPoints(6).some((o) => !free(o, r))) continue
    bough(out, stems, grow, Math.max(0.008, r), { r1: Math.max(0.004, r * 0.16), levels: rest, low, free, seed: seed * 1.31 + q * 3.7, id, from: 0.32, along: next.along ?? 22, around: next.around ?? 8, ribs: 3, flare: 0.35, leaf })
  }
}

// Stems with seven leaflets each, like an ash tree. They catch the light, let it
// through, and are never quite still.
const stem = (() => {
  const pos = [], tag = [], idx = []
  const leaflet = (x, y, turn, long, id) => {
    const c = Math.cos(turn), s = Math.sin(turn), k = pos.length / 3
    for (const [a, b, z] of [[0, 0, 0], [-0.17, 0.42, 0.045], [0, 0.46, -0.02], [0.17, 0.42, 0.045], [0, 1, 0.09]]) { pos.push(x + (a * c + b * s) * long, y + (-a * s + b * c) * long, z * long); tag.push(a * 5.88, id) }
    idx.push(k, k + 2, k + 1, k, k + 3, k + 2, k + 1, k + 2, k + 4, k + 2, k + 3, k + 4)
  }
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) leaflet(0, 0.16 + i * 0.27, s * (1.12 - i * 0.14), 0.44 - i * 0.03, (i * 2 + (s > 0 ? 1 : 0)) / 7)
  leaflet(0, 0.86, 0, 0.46, 0.95)
  return { pos: new Float32Array(pos), tag: new Float32Array(tag), idx }
})()
export function foliage(shared, stems, { green = 0.5 } = {}) {
  const g = new InstancedBufferGeometry(), n = stems.length, at = new Float32Array(n * 4), way = new Float32Array(n * 4)
  g.setAttribute('position', new BufferAttribute(stem.pos, 3))
  g.setAttribute('tag', new BufferAttribute(stem.tag, 2))
  g.setIndex(stem.idx)
  stems.forEach((s, i) => { const d = s.way.clone().normalize(); at.set([s.at.x, s.at.y, s.at.z, s.size], i * 4); way.set([d.x, d.y, d.z, rnd(i, 7)], i * 4) })
  g.setAttribute('at', new InstancedBufferAttribute(at, 4))
  g.setAttribute('way', new InstancedBufferAttribute(way, 4))
  g.instanceCount = n
  const mesh = new Mesh(g, new ShaderMaterial({
    uniforms: { ...shared, uGust: { value: 0 }, uGreen: { value: green } }, side: DoubleSide,
    vertexShader: /* glsl */ `attribute vec2 tag; attribute vec4 at, way; uniform float uTime, uGust; varying vec3 vP, vN; varying vec2 vT; varying float vR;
      void main() {
        vec3 Y = normalize(way.xyz), X = normalize(cross(Y, vec3(sin(way.w * 40.), .3, cos(way.w * 40.)))), Z = cross(X, Y); float t = uTime * (.9 + .5 * way.w) + way.w * 30. + at.x * .5; vec3 p = position;
        p.z += (sin(t) * .10 + sin(t * 2.7 + tag.y * 5.) * .05) * (1. + 4. * uGust) * p.y; p.x += sin(t * .7) * .05 * (1. + 5. * uGust) * p.y; p.z -= p.y * p.y * .22;
        vec3 n = normalize(vec3(tag.x * -.45, -.12, 1.)); vT = tag; vR = way.w; vec4 q = modelMatrix * vec4(at.xyz + (X * p.x + Y * p.y + Z * p.z) * at.w, 1.); vP = q.xyz; vN = mat3(modelMatrix) * (X * n.x + Y * n.y + Z * n.z); gl_Position = projectionMatrix * viewMatrix * q;
      }`,
    fragmentShader: `varying vec3 vP, vN; varying vec2 vT; varying float vR; uniform float uGreen; ${noise} ${light}
      void main() {
        vec3 V = cameraPosition - vP, N = normalize(vN); float dist = length(V); V /= dist; if (dot(N, V) < 0.) N = -N;
        float patch_ = vnoise(vP * .55), k = clamp(vR * .55 + patch_ * .75 - uGreen + .22 + (vT.y - .5) * .14, 0., 1.); vec3 base = mix(vec3(.030, .062, .018), vec3(.115, .135, .028), smoothstep(.0, .42, k)); base = mix(base, vec3(.40, .235, .045), smoothstep(.40, .78, k)); base = mix(base, vec3(.36, .115, .030), smoothstep(.86, 1., k));
        base *= (.65 + .6 * vT.y) * (1. - .38 * smoothstep(.16, .0, abs(vT.x)));
        float sun = max(dot(-N, uKeyDir), 0.), back = pow(max(dot(-V, uRimDir) * .5 + .5, 0.), 2.); vec3 c = shade(N, V, base, .50, 0., .85) + base * vec3(1.15, 1.1, .6) * (uKeyCol * sun * .40 + uRimCol * back * .55);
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

const DEEP = 22.5 // from a realm down to the middle of the trunk
export const GIRTH = 5

// How the World Tree lies: a trunk along the whole way, deep under the paths, and
// six boughs from it for each realm.
export function layOf(worldAt) {
  const path = worldAt.map((p, i) => v(p.x + (i % 2 ? -1 : 1) * 15, p.y - DEEP - 1.5 * Math.sin(i * 2), p.z + 20))
  path.unshift(v(path[0].x + 4, path[0].y - 24, path[0].z - 90))
  path.push(v(path.at(-1).x - 10, path.at(-1).y - 12, path.at(-1).z + 90))
  const trunk = new CatmullRomCurve3(path, false, 'catmullrom', 0.5), last = path.length - 1
  const boughs = worldAt.map((p, i) => {
    const foot = (k) => trunk.getPoint((i + 0.86 + (k - 2.5) * 0.026) / last), side = Math.sign(foot(2.5).x - p.x)
    return Array.from({ length: 6 }, (_, k) => {
      // Two climb on the near side and lean over the realm, the others pass under
      // the stone and rise on the far side.
      const near = k < 2, a0 = near ? 0.70 + k * 0.12 : 1.10 + (k - 2) * 0.08, a1 = near ? -0.75 - k * 0.45 : 3.0 + (k - 2) * 0.38, R = 7.3 + rnd(k, i + 3) * 1.7, back = 4.5 + rnd(k, i) * 3.5
      const ring = (s, r, z) => { const a = a0 + (a1 - a0) * s; return p.clone().add(v(side * Math.cos(a) * r, -Math.sin(a) * r + 0.5, z)) }
      const start = ring(0, R + 2.2, back + 3)
      return [foot(k), foot(k).lerp(start, 0.5).add(v(0, -0.8, 1)), start, ring(0.30, R + 0.6, back + 1), ring(0.64, R + 0.2, back * 0.75), ring(1, R + 1.6 + rnd(k, 9), back * 0.5)]
    })
  })
  return { trunk, last, boughs }
}

// The World Tree. Its trunk runs along the whole way, and a branch holds each realm.
export function createTree(shared, worldAt, legs, low) {
  const group = new Group()
  const material = barkMaterial(shared, low, v(0.36, 0.95, 1.55))
  const parts = []
  const D = low ? 0.55 : 1
  const n = (x) => Math.max(4, Math.round(x * D))
  const { trunk, last, boughs } = layOf(worldAt)
  // Nothing may grow where people walk.
  const walk = legs.flatMap((c) => c.getSpacedPoints(48)), free = (p, r = 0) => walk.every((q) => p.y < q.y - 0.7 - r || p.y > q.y + 3.2 + r || Math.hypot(p.x - q.x, p.z - q.z) > 1.9 + r)
  worldAt.forEach((p, i) => {
    const t0 = (i + 0.38) / last, t1 = (i + 1.62) / last, steps = 11, stems = []
    const pts = Array.from({ length: steps }, (_, k) => trunk.getPoint(t0 + ((t1 - t0) * k) / (steps - 1)))
    const list = [limb(pts, GIRTH, GIRTH, { along: n(110), around: n(40), seed: i * 2.1, ribs: 7, tuck: 0.085 })]
    for (let k = 0; k < 6; k++) {
      const pt = boughs[i][k]
      bough(list, stems, pt, 1.5 - k * 0.12, { r1: 0.05, low, seed: k + i * 3.1, from: 0.42, along: 64, around: 14, flare: 0.8, leaf: 0.62, free, levels: [{ count: 5, reach: 3.4, along: 20, around: 7 }, { count: 4, reach: 1.5, along: 9, around: 5, stems: 3 }] })
    }
    const m = new Mesh(mergeGeometries(list), material), leaves = foliage(shared, stems, { green: 0.55 })
    list.forEach((g) => g.dispose())
    m.userData = { at: p, far: 150 }
    leaves.userData = { at: p, far: 75 }
    group.add(m, leaves)
    parts.push(m, leaves)
  })
  const drift = falling(shared, low ? 70 : 170, v(0, 0, 0), v(30, 20, 30), 20, true)
  drift.material.uniforms.uMuch.value = 1
  group.add(drift)
  return {
    group, material, parts,
    show(eye) { drift.material.uniforms.uEye.value.copy(eye); for (const m of parts) m.visible = m.userData.at.distanceTo(eye) < m.userData.far },
  }
}

// The same tree from far away, for the first view: it frames the eclipse and
// carries the seven realms.
export function createCanopy(shared, tips, low) {
  const material = barkMaterial(shared, low, v(0.36, 0.95, 1.55))
  const list = [], stems = []
  const n = (x) => Math.max(4, Math.round(x * (low ? 0.55 : 1)))
  const root = v(tips.foot.x, tips.foot.y, tips.foot.z), fork = v(...tips.fork)
  list.push(limb([root, root.clone().lerp(fork, 0.4).add(v(1.0, 0, 0.6)), root.clone().lerp(fork, 0.75).add(v(-0.4, 0, 0)), fork], 1.75, 1.0, { along: n(110), around: n(36), flare: 1.1, ribs: 7 }))
  // One bough for each realm. It leaves the trunk, bends under the weight, holds
  // the stone from below and runs out into twigs behind it.
  tips.at.forEach((tip, i) => {
    const out = Math.sign(tip.x - fork.x) || 1, far = tip.distanceTo(fork), high = Math.min(1, Math.max(0.35, (tip.y - root.y) / (fork.y - root.y) - 0.10)), start = root.clone().lerp(fork, high)
    const pts = [start, start.clone().lerp(tip, 0.30).add(v(0, 0.10 * far, 0.4)), start.clone().lerp(tip, 0.68).add(v(0, -0.02 * far, 0.2)), tip, tip.clone().add(v(out * (0.9 + rnd(i, 4)), 0.10, 0.2)), tip.clone().add(v(out * (2.0 + 1.4 * rnd(i, 4)), 0.75 + rnd(i, 6) * 0.6, 0.5))]
    bough(list, stems, pts, 0.58, { r1: 0.02, low, seed: i * 2.3 + 1, from: 0.22, along: 72, around: 13, flare: 0.4, leaf: 0.40, levels: [{ count: 9, reach: 2.2, along: 16, around: 6, rise: 0.4 }, { count: 4, reach: 0.95, along: 7, around: 4, stems: 3 }] })
  })
  const mesh = new Mesh(mergeGeometries(list), material)
  list.forEach((g) => g.dispose())
  const leaves = foliage(shared, stems, { green: 0.5 })
  mesh.add(leaves)
  return { mesh, material, dispose() { for (const m of [mesh, leaves]) { m.geometry.dispose(); m.material.dispose() } } }
}
