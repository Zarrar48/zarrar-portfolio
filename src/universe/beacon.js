import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Group, LatheGeometry, Mesh, PlaneGeometry, Points, ShaderMaterial, Vector2, Vector4 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createFire } from './carve'
import { light, noise, skyColour } from './glsl'
import { beam, clamp, ease, piece, rnd, TAU, v } from './kit'

// A bronze bowl on a turned foot, about one unit high.
export const bowlShape = (around = 30) => new LatheGeometry([[0, 0.74], [0.16, 0.76], [0.29, 0.92], [0.33, 0.92], [0.28, 0.72], [0.10, 0.62], [0.07, 0.50], [0.10, 0.20], [0.24, 0.08], [0.26, 0]].map(([x, y]) => new Vector2(Math.max(0.0001, x), y)).reverse(), around)

/* Mountains, worked out from folded noise the way wind and water cut them. */
const lattice = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
export const wave = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * a * (a * (a * 6 - 15) + 10), t = b * b * b * (b * (b * 6 - 15) + 10)
  const p = lattice(i, j), q = lattice(i + 1, j), r = lattice(i, j + 1), w = lattice(i + 1, j + 1)
  return p + (q - p) * s + (r - p) * t + (p - q - r + w) * s * t
}
export const folds = (x, y, steps) => {
  let sum = 0, size = 0.5, part = 1
  for (let k = 0; k < steps; k++) {
    let n = 1 - Math.abs(wave(x, y) * 2 - 1)
    n *= n
    sum += n * size * part
    part = Math.min(1, n * 1.7)
    size *= 0.5
    const u = x * 1.62 - y * 1.22 + 3.1
    y = x * 1.22 + y * 1.62 + 1.7
    x = u
  }
  return sum
}

const smooth_ = (x) => { const t = clamp(x); return t * t * (3 - 2 * t) }
const FACING = Math.PI + 0.24 // the way the visitor looks
const SPREAD = 1.32
const watches = [-0.60, -0.30, -0.08, 0.13, 0.42] // where the answering fires burn

function* range(low) {
  const cols = low ? 150 : 300, rows = low ? 38 : 76
  const p = new Float32Array((cols + 1) * (rows + 1) * 3), index = []
  const peaks = watches.map((a) => ({ a, y: -99, at: null }))
  for (let j = 0; j <= rows; j++) { if (j % 3 === 2) yield; for (let i = 0; i <= cols; i++) {
    const a = (i / cols * 2 - 1) * SPREAD, r = 34 * (1 + j / rows * 0.4 + (j / rows) ** 1.7 * 3.6), way = FACING + a
    const x = Math.sin(way) * r, z = Math.cos(way) * r, far = clamp((r - 34) / 110)
    // At its ends it goes down into the mist: from the air one can see round it.
    const down = Math.max(smooth_((Math.abs(a) - 1.02) / (SPREAD - 1.02)), smooth_((j / rows - 0.88) / 0.12))
    const y = -13.5 - 6 * (1 - far) + folds(x * 0.021 + 4.3, z * 0.021 + 9.1, low ? 5 : 7) * (13 + 35 * far) * (1 - 0.8 * down) + (wave(x * 0.008, z * 0.008) - 0.5) * 12 - 34 * down
    p.set([x, y, z], (j * (cols + 1) + i) * 3)
    if (j < rows && i < cols) { const k = j * (cols + 1) + i; index.push(k, k + cols + 1, k + 1, k + 1, k + cols + 1, k + cols + 2) }
    for (const w of peaks) if (Math.abs(a - w.a) < 0.075 && r > 58 && r < 128 && y / r > w.y) { w.y = y / r; w.at = v(x, y, z) }
  } }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(p, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return { g, peaks: peaks.map((w) => w.at) }
}

// The last place: the king beside a bowl of fire. When it burns, fires answer on
// the mountains one after another.
export function* createBeacon(shared, sky, carved, low) {
  const group = new Group()
  const { g, peaks } = yield* range(low)
  yield
  // A cairn under every fire
  const stones = peaks.flatMap((p, i) => [0, 1, 2].map((k) => { const c = new CylinderGeometry(0.62 - k * 0.13, 0.86 - k * 0.14, 0.85, 7); c.rotateY(i + k * 0.7); c.translate(p.x + (rnd(i, k) - 0.5) * 0.2, p.y + 0.1 + k * 0.78, p.z); c.deleteAttribute('uv'); return c }))
  const land = mergeGeometries([g, ...stones])
  const lit = { value: peaks.map((p) => new Vector4(p.x, p.y + 3.0, p.z, 0)) }
  // uAir: seen from the air there is no mist at its foot, but the sea that breaks on it.
  const uAir = { value: 0 }, uniforms = { ...shared, ...sky.uniforms, uLit: lit, uAir }
  const mountains = new Mesh(land, new ShaderMaterial({
    uniforms, transparent: true,
    vertexShader: 'varying vec3 vP, vN; void main() { vP = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */ `varying vec3 vP, vN; uniform float uTime, uAir, uDusk; uniform vec4 uLit[${peaks.length}];
      #define PLAIN
      ${noise} ${light} ${skyColour}
      void main() {
        vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; vec3 N = normalize(vN);
        vec3 q = vP * .55; float s = fbm3(q); vec3 g = vec3(fbm3(q + vec3(.3, 0., 0.)), fbm3(q + vec3(0., .3, 0.)), fbm3(q + vec3(0., 0., .3))) - s; q = vP * 2.3; float s2 = fbm3(q); g += (vec3(fbm3(q + vec3(.3, 0., 0.)), fbm3(q + vec3(0., .3, 0.)), fbm3(q + vec3(0., 0., .3))) - s2) * .6;
        vec3 M = normalize(N - (g - N * dot(g, N)) * 1.7);
        float band = fbm3(vec3(vP.x * .05, vP.y * .7 + s * 2.4, vP.z * .05)); vec3 rock = mix(vec3(.020, .023, .028), vec3(.070, .074, .080), band * .6 + s2 * .4);
        // Snow lies where it is not too steep, and is blown off the ridges.
        float snow = smoothstep(.36, .60, M.y * .6 + N.y * .3 + (s - .5) * .45 + (s2 - .5) * .22 + smoothstep(-6., 14., vP.y) * .12); vec3 base = mix(rock, vec3(.40, .45, .53), snow) * mix(.55, 1.1, s);
        // The moon behind, the northern lights above.
        float moon = max(dot(M, normalize(vec3(-.72, .40, .10))), 0.), above = max(M.y * .5 + .5, 0.);
        vec3 c = base * (vec3(.62, .80, 1.) * moon * moon * 1.25 + vec3(.022, .085, .078) * above+ vec3(.012, .019, .028)) * mix(vec3(1.), vec3(.38, .25, .20), uDusk);
        for (int i = 0; i < ${peaks.length}; i++) { vec3 L = uLit[i].xyz - vP; float d2 = dot(L, L); c += base * vec3(9., 3.3, .85) * uLit[i].w * (max(dot(M, L / sqrt(d2)), 0.) + .06) / (d2 * .32 + 1.4); }
        // Air between here and there, and mist that fills the valleys.
        if (uAir > 0.) { // wet and dark where the tide goes, bare above it, and foam in the cracks
          float tide = vP.y + 11. + (s2 - .5) * 1.8; c *= mix(1., mix(.34, 1., smoothstep(.1, 2.2, tide)), uAir); float wild = smoothstep(.38, .70, fbm3(vec3(vP.x * .11, vP.z * .11, uTime * .03))); c = mix(c, vec3(.19, .24, .28) * (.4 + 1.1 * s2), uAir * smoothstep(.35 + 1.3 * wild, .0, tide - (.15 + .4 * wild) * sin(uTime * .8 + vP.x * .2 + vP.z * .15)) * smoothstep(.60 - .26 * wild, .84 - .22 * wild, s2) * mix(.25, 1., wild) * mix(.12, .8, smoothstep(.97, .82, N.y))); }
        vec3 air = skyColour(normalize(vec3(-V.x, max(-V.y, .015), -V.z))); float mist = smoothstep(-1., -13., vP.y + (fbm3(vec3(vP.xz * .045, uTime * .035)) - .5) * 9.);
        mist *= 1. - uAir; air += vec3(.012, .030, .038) * smoothstep(.0, 150., dist) * (1. - .85 * uDusk); c = mix(c, air * mix(1.05, .85, uAir), 1. - exp(-dist * mix(.0040, .0017, uAir))); c = mix(c, air * .8 + vec3(.012, .027, .034), mist * .96);
        gl_FragColor = vec4(c, 1.);
      }`,
  }))
  mountains.userData.bare = true
  mountains.renderOrder = -3 // see-through material: after everything solid and the black hole, before the fires
  mountains.name = 'land'
  mountains.frustumCulled = false
  const far = createFire(shared, peaks.map((p) => [p.x, p.y + 2.1, p.z, 0.001]))
  far.mesh.renderOrder = 1
  group.add(mountains, far.mesh)

  /* The bowl beside the king */
  const near = new Group()
  const top = 1.02 // how high the coals are
  const u = { ...shared, ...carved, uTint: { value: new Color('#ffb35c') }, uGrow: { value: 0 }, uScale: { value: 0.5 }, uBurn: { value: 0 }, uFire: { value: [v(0, 0, 0), v(0, 0, 0)] }, uHue: { value: new Color('#8fd3ff') } }
  const shape = bowlShape(low ? 40 : 72)
  yield
  shape.scale(1.18, 1.10, 1.18)
  const bowl = new Mesh(shape, piece(u, /* glsl */ `
    float r = length(vO.xz), a = atan(vO.z, vO.x), rim = smoothstep(.80, .83, vO.y) * step(.26, r); bronze(vO * 2.6, .45, N, base, rough, metal);
    vec3 T = normalize(vec3(-vO.z, 0., vO.x)), B = normalize(cross(T, N));
    if (vO.y > .76 && vO.y < 1.0 && r > .335) { vec4 b = relief(uBraid, vec2((vO.y - .76) / .24, a * 1.9), B, T, 1.6, N); base *= .30 + 1.05 * b.b; ao = .4 + .6 * b.b; }
    if (vO.y > .16 && vO.y < .56) { float n = 9.; vec2 q = vec2((fract(a / 6.28318 * n) - .5) * 6.28318 / n * .13, (vO.y - .37)) * 5.6; float k = smoothstep(.075, .035, rune(q, floor(a / 6.28318 * n) + 20.)); base *= 1. - k * .7; glow = uHue * k * 1.4 * uGrow; }
    float coal = smoothstep(.36, .28, r) * smoothstep(.80, .84, vO.y) * step(0., N.y); glow += mix(vec3(.9, .10, .01), vec3(3.4, 1.1, .16), vnoise(vO * 34. + vec3(0., uTime * .5, 0.))) * coal * vnoise(vO * 15.) * uBurn;`, { extra: 'uniform vec3 uHue; uniform float uGrow;' }))
  // What burns: a few split logs
  const logs = mergeGeometries([0, 1, 2, 3, 4].map((i) => { const c = new CylinderGeometry(0.036, 0.046, 0.44, 9); c.rotateZ(Math.PI / 2 - 0.42 - rnd(i) * 0.22); c.translate(0.09, 0, 0); c.rotateY(i * TAU / 5 + rnd(i, 3)); c.translate(0, top + 0.045 + rnd(i, 2) * 0.03, 0); return c }))
  const wood = new Mesh(logs, piece(u, 'oak(vO * 2., vec3(1., 0., 0.), 1., N, base, rough); float burnt = fbm3(vO * 22.); base *= .30; glow = vec3(3.2, .75, .08) * smoothstep(.50, .72, burnt + .10 * sin(uTime * 1.3 + vO.x * 20.)) * uBurn * .9;'))
  const fire = createFire(shared, [[0, top + 0.02, 0, 0.36], [0.07, top + 0.02, 0.06, 0.27], [-0.09, top + 0.01, 0.02, 0.24]])
  near.add(bowl, wood, fire.mesh)

  // The light that carries the picture: a cone out of the fire, and a ring of runes.
  const cone = new CylinderGeometry(0.40, 0.13, 0.62, low ? 28 : 48, 1, true)
  cone.translate(0, top + 0.44, 0)
  const rays = new Mesh(cone, beam(u, 'float a = atan(vO.z, vO.x), ray = vnoise(vec3(cos(a) * 5., sin(a) * 5., uTime * .5)); c = uTint * pow(face, 1.4) * (.10 + .34 * ray * ray) * smoothstep(1., .15, vUv.y) * smoothstep(0., .12, vUv.y);', { uTint: u.uHue }))
  const plate = new PlaneGeometry(1.1, 1.1)
  plate.rotateX(-Math.PI / 2)
  plate.translate(0, top + 0.30, 0)
  const ring = new Mesh(plate, beam(u, /* glsl */ `vec2 q = vUv * 2. - 1.; float r = length(q) * 1.1, a = atan(q.y, q.x) / 6.28318 + uTime * .012; float n = 18., i = floor(a * n); vec2 k = vec2((fract(a * n) - .5) * 6.28318 * r / n, r - .80) * 5.4;
    float d = 1e3; { vec2 p = k; float id = mod(i, n) + 3.; d = min(length(p - vec2(0., clamp(p.y, -.42, .42))), 9.); float s = floor(hash(vec3(id, 2., 5.)) * 3.) + 1.; for (int j = 0; j < 3; j++) if (float(j) < s) { float y = .40 - float(j) * .24; vec2 A = vec2(0., y - .18), D = vec2(.26, .18) * vec2(hash(vec3(id, float(j), 1.)) > .5 ? 1. : -1., 1.), Q = p - A; d = min(d, length(Q - D * clamp(dot(Q, D) / dot(D, D), 0., 1.))); } }
    float lines = smoothstep(.007, .002, abs(r - .69)) + smoothstep(.007, .002, abs(r - .91)) * .8; c = uTint * (smoothstep(.10, .03, d) * 1.1 + exp(-max(d, 0.) * 9.) * .12 * step(abs(r - .80), .11) + lines * .7);`, { uTint: u.uHue }))
  ring.material.side = rays.material.side = 2
  near.add(rays, ring)

  // Sparks that rise and turn into the picture.
  const count = low ? 70 : 170
  const seeds = new Float32Array(count * 3)
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random()
  const sg = new BufferGeometry()
  sg.setAttribute('position', new BufferAttribute(seeds, 3))
  const su = { uTime: shared.uTime, uPx: { value: 1 }, uGrow: { value: 0 }, uHue: u.uHue }
  const sparks = new Points(sg, new ShaderMaterial({
    uniforms: su, transparent: true, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
    vertexShader: `uniform float uTime, uPx, uGrow; uniform vec3 uHue; varying vec3 vC; void main() { float life = fract(position.x + uTime * (.16 + .22 * position.y)), a = position.z * 6.283 + uTime * (.6 + position.y) + life * 3.; float r = (.05 + .30 * life * (.4 + position.z)); vec3 p = vec3(cos(a) * r, ${top.toFixed(2)} + life * (1.0 + position.y * .6), sin(a) * r); vec4 m = modelViewMatrix * vec4(p, 1.); vC = mix(vec3(3.2, 1.05, .16), uHue * 1.5, smoothstep(.25, .75, life)) * smoothstep(0., .06, life) * smoothstep(1., .55, life) * uGrow; gl_PointSize = max(1., uPx * (.0035 + .0055 * position.z) / -m.z); gl_Position = projectionMatrix * m; }`,
    fragmentShader: 'varying vec3 vC; void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vC * smoothstep(.5, .08, d), 0.); }',
  }))
  sparks.frustumCulled = false
  near.add(sparks)
  group.add(near)
  group.visible = false

  let burn = 0
  let since = 0
  return {
    group, near, top, hearths: far.mesh, uniforms: { ...u, uAir }, peaks,
    get burn() { return burn },
    // on: 0 to 1, how much the visitor is here. px: pixels per unit, one unit away.
    tick(time, dt, on, px, still) {
      const want = on > 0.55 ? 1 : 0
      burn = still ? want : burn + (want - burn) * (1 - Math.exp(-dt * (want ? 1.9 : 3.2)))
      since = burn > 0.3 ? since + dt : 0
      const flick = still ? 1 : 0.90 + 0.07 * Math.sin(time * 11.3) * Math.sin(time * 6.1) + 0.05 * Math.sin(time * 23.7)
      near.updateMatrixWorld()
      u.uFire.value[0].set(0, top + 0.26, 0).applyMatrix4(near.matrixWorld)
      u.uFire.value[1].set(0.02, top + 0.46, 0.04).applyMatrix4(near.matrixWorld)
      u.uBurn.value = burn * flick * 0.55
      u.uGrow.value = su.uGrow.value = burn
      su.uPx.value = px
      fire.uniforms.uShow.value = burn
      peaks.forEach((p, i) => {
        const k = still ? want : ease((since - 0.7 - Math.abs(i - 2) * 0.75 - (i % 2) * 0.3) / 1.1) * (want ? 1 : burn)
        lit.value[i].w = k * (still ? 1 : 0.86 + 0.14 * Math.sin(time * 7.1 + i * 9) * Math.sin(time * 4.3 + i * 5))
        far.at.array[i * 4 + 3] = Math.max(0.001, k * 4.4)
      })
      far.at.needsUpdate = true
      return burn * flick
    },
  }
}
