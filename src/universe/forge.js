import { AdditiveBlending, BufferAttribute, BufferGeometry, Group, Mesh, Points, ShaderMaterial, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { noise } from './glsl'

const TAU = Math.PI * 2
const v = (x, y, z) => new Vector3(x, y, z)
const rnd = (i, k = 1) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }
const ease = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t) }

// Collects lines and faces, then spreads the sparks evenly over all of them.
// go: how a part moves. [1, x, y, speed] turns, [2, phase, speed, 0] pulses,
// [3, size, waves, speed] ripples, [4, phase, 0, 0] floats.
class Drawing {
  constructor() { this.parts = []; this.m = (x, y, z) => [x, y, z]; this.go = [0, 0, 0, 0]; this.hue = 0; this.w = 1 }
  set(o) { Object.assign(this, { go: [0, 0, 0, 0], hue: 0, w: 1 }, o); return this }
  add(size, f) { const { m, go, hue, w } = this; this.parts.push({ size: size * w, f: (u, q) => m(...f(u, q)), go, hue }); return this }
  line(a, b) { return this.add(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]) }
  path(p, shut) { for (let i = 0; i < p.length - (shut ? 0 : 1); i++) this.line(p[i], p[(i + 1) % p.length]); return this }
  arc(x, y, r, a = 0, b = TAU, z = 0) { return this.add(Math.abs(b - a) * r, (u) => [x + Math.cos(a + (b - a) * u) * r, y + Math.sin(a + (b - a) * u) * r, z]) }
  hoop(x, y, z, r, a = 0, b = TAU) { return this.add(Math.abs(b - a) * r, (u) => [x + Math.cos(a + (b - a) * u) * r, y, z + Math.sin(a + (b - a) * u) * r]) }
  face(x, y, w, h, z = 0, k = 5) { return this.add(w * h * k, (u, q) => [x + (u - 0.5) * w, y + (q - 0.5) * h, z]) }
  floor(x, y, z, w, d, k = 5) { return this.add(w * d * k, (u, q) => [x + (u - 0.5) * w, y, z + (q - 0.5) * d]) }
  card(x, y, w, h, r, z = 0) {
    const X = w / 2, Y = h / 2, c = [[X - r, Y - r, 0], [r - X, Y - r, 1], [r - X, r - Y, 2], [X - r, r - Y, 3]]
    c.forEach(([a, b, q]) => this.arc(x + a, y + b, r, (q * TAU) / 4, ((q + 1) * TAU) / 4, z))
    return this.line([x - X + r, y + Y, z], [x + X - r, y + Y, z]).line([x - X + r, y - Y, z], [x + X - r, y - Y, z]).line([x - X, y - Y + r, z], [x - X, y + Y - r, z]).line([x + X, y - Y + r, z], [x + X, y + Y - r, z])
  }
  plate(y, w, d) { const X = w / 2, Z = d / 2; for (const h of [y, y - 0.05]) this.path([[-X, h, -Z], [X, h, -Z], [X, h, Z], [-X, h, Z]], true); return this.floor(0, y, 0, w, d, 3) }
  box(x, y, z, w, h, d) { const X = w / 2, Y = h / 2, Z = d / 2, p = (a, b, c) => [x + a * X, y + b * Y, z + c * Z]; for (const s of [-1, 1]) for (const t of [-1, 1]) this.line(p(-1, s, t), p(1, s, t)).line(p(s, -1, t), p(s, 1, t)).line(p(s, t, -1), p(s, t, 1)); return this }
  drum(x, y, z, r, h) { for (const k of [-0.5, 0, 0.5]) this.hoop(x, y + h * k, z, r); for (let i = 0; i < 6; i++) this.line([x + Math.cos(i * 1.047) * r, y - h / 2, z + Math.sin(i * 1.047) * r], [x + Math.cos(i * 1.047) * r, y + h / 2, z + Math.sin(i * 1.047) * r]); return this.add(r * r * 9, (u, q) => { const a = q * TAU, s = Math.sqrt(u) * r; return [x + Math.cos(a) * s, y + h / 2, z + Math.sin(a) * s] }) }
  sample(count) {
    const sum = this.parts.reduce((a, p) => a + p.size, 0), at = new Float32Array(count * 3), go = new Float32Array(count * 4), hue = new Float32Array(count)
    let i = 0, k = 0
    this.parts.forEach((p, n) => { k += p.size; const end = n === this.parts.length - 1 ? count : Math.round((k / sum) * count); for (; i < end; i++) { at.set(p.f(Math.random(), Math.random()).map((x) => x + (Math.random() - 0.5) * 0.010), i * 3); go.set(p.go, i * 4); hue[i] = p.hue } })
    return { at, go, hue }
  }
}

const gear = (d, x, y, r, n, speed, from = 0, broken = -1) => {
  d.set({ go: [1, x, y, speed] })
  for (let i = 0; i < n; i++) {
    const a = from + (i / n) * TAU, q = TAU / n / 4, p = (g, s) => [x + Math.cos(a + g) * s, y + Math.sin(a + g) * s, 0]
    d.hue = i === broken ? 1 : 0
    d.w = i === broken ? 2.6 : 1.2
    for (const z of [-0.09, 0.09]) d.path([p(-2 * q, r), p(-1.2 * q, r), p(-0.8 * q, r * 1.17), p(0.8 * q, r * 1.17), p(1.2 * q, r), p(2 * q, r)].map(([a1, b1]) => [a1, b1, z]))
  }
  d.hue = 0
  d.w = 1
  for (const z of [-0.09, 0.09]) d.arc(x, y, r * 0.72, 0, TAU, z).arc(x, y, r * 0.24, 0, TAU, z)
  for (let i = 0; i < 5; i++) { const a = from + (i / 5) * TAU; for (const s of [-0.06, 0.06]) d.line([x + Math.cos(a + s * 2) * r * 0.24, y + Math.sin(a + s * 2) * r * 0.24, 0], [x + Math.cos(a + s) * r * 0.72, y + Math.sin(a + s) * r * 0.72, 0]) }
}
const phone = (d, w) => {
  const h = w * 2.05
  d.card(0, 0, w, h, w * 0.13, 0.03).card(0, 0, w, h, w * 0.13, -0.03).card(0, 0, w * 0.92, h * 0.955, w * 0.10, 0.032)
  d.set({ go: d.go, w: 1.3 }).face(0, h * 0.33, w * 0.78, h * 0.16, 0.034, 9)
  for (let i = 0; i < 4; i++) d.card((i % 2 ? 1 : -1) * w * 0.205, h * (0.12 - 0.17 * (i >> 1)), w * 0.36, h * 0.14, w * 0.05, 0.034)
  d.line([-w * 0.38, -h * 0.17, 0.034], [w * 0.2, -h * 0.17, 0.034]).line([-w * 0.38, -h * 0.215, 0.034], [w * 0.05, -h * 0.215, 0.034])
  d.set({ go: d.go, hue: 1, w: 1.4 }).face(0, -h * 0.33, w * 0.76, h * 0.075, 0.036, 14)
}

// What the fire becomes for each service, in the order of the services.
const shapes = [
  (d) => { // an app: interface on an API on a database
    d.plate(0.80, 2.5, 1.5).plate(0.02, 2.5, 1.5).plate(-0.76, 2.5, 1.5)
    d.set({ w: 1.6 }).path([[-1.05, 0.84, -0.5], [1.05, 0.84, -0.5], [1.05, 0.84, -0.32], [-1.05, 0.84, -0.32]], true)
    ;[0.18, 0.34, 0.26, 0.46, 0.38].forEach((h, i) => { d.set({ w: 2, hue: i === 3 ? 1 : 0 }).box(-0.86 + i * 0.22, 0.82 + h / 2, 0.16, 0.13, h, 0.13) })
    d.set({ w: 1.5 }).path([[0.35, 0.84, -0.12], [1.02, 0.84, -0.12], [1.02, 0.84, 0.5], [0.35, 0.84, 0.5]], true)
    for (let i = 0; i < 4; i++) d.line([0.43, 0.84, 0.0 + i * 0.13], [0.94, 0.84, 0.0 + i * 0.13])
    d.set({ w: 1.5 }); for (const [x, z] of [[-0.8, 0], [0, 0], [0.8, 0]]) d.box(x, 0.17, z, 0.36, 0.26, 0.36)
    d.set({ w: 1.5, go: [2, 0, 1.2, 0], hue: 1 }).line([-0.62, 0.17, 0], [-0.18, 0.17, 0]).line([0.18, 0.17, 0], [0.62, 0.17, 0])
    d.set({ w: 1.3 }); for (const x of [-0.75, 0, 0.75]) d.drum(x, -0.55, 0, 0.26, 0.36)
    ;[-0.75, 0, 0.75].forEach((x, i) => { d.set({ w: 2.2, hue: 1, go: [2, i * 0.33, 1, 0] }).line([x, -0.36, 0], [x, 0.04, 0]).line([x, 0.30, 0], [x, 0.80, 0]) })
  },
  (d) => { // a hub, and the services it talks to
    d.set({ w: 1.8 }).box(0, 0, 0, 0.66, 0.66, 0.66).set({ w: 1.6, hue: 1 }).box(0, 0, 0, 0.36, 0.36, 0.36)
    const at = [[-1.45, 0.68], [1.45, 0.68], [-1.62, -0.35], [1.62, -0.35], [-0.62, -1.02], [0.62, -1.02]]
    at.forEach(([x, y], i) => { const n = Math.hypot(x, y), a = [(x / n) * 0.42, (y / n) * 0.42, 0], b = [x * 0.80, y * 0.80, 0], o = [(-y / n) * 0.05, (x / n) * 0.05]; d.set({ w: 0.9 }); for (const s of [-1, 1]) d.line([a[0] + o[0] * s, a[1] + o[1] * s, 0], [b[0] + o[0] * s, b[1] + o[1] * s, 0]); d.set({ w: 1.8, hue: 1, go: [2, i / 6, 0.9, 0] }).line(a, b) })
    d.set({ w: 1.7 }).card(-1.52, 0.74, 0.62, 0.40, 0.06).face(-1.52, 0.82, 0.62, 0.08, 0, 14).line([-1.76, 0.64, 0], [-1.5, 0.64, 0]) // a card
    d.path([[1.18, 0.88, 0], [1.52, 1.06, 0], [1.86, 0.88, 0]], true).line([1.18, 0.54, 0], [1.86, 0.54, 0]); for (let i = 0; i < 4; i++) d.line([1.27 + i * 0.165, 0.58, 0], [1.27 + i * 0.165, 0.85, 0]) // a bank
    d.drum(-1.76, -0.38, 0, 0.20, 0.34) // storage
    d.arc(1.78, -0.36, 0.24).add(1.4, (u) => [1.78 + Math.cos(u * TAU) * 0.11, -0.36 + Math.sin(u * TAU) * 0.24, 0]).line([1.54, -0.36, 0], [2.02, -0.36, 0]).line([1.58, -0.25, 0], [1.98, -0.25, 0]).line([1.58, -0.47, 0], [1.98, -0.47, 0]) // the web
    d.card(-0.68, -1.12, 0.50, 0.34, 0.04).path([[-0.92, -0.97, 0], [-0.68, -1.14, 0], [-0.44, -0.97, 0]]) // mail
    d.card(0.68, -1.14, 0.26, 0.48, 0.05).line([0.62, -1.33, 0], [0.74, -1.33, 0]) // a phone
  },
  (d) => { // a room where everybody sees the same thing at once
    for (let i = 0; i < 6; i++) d.set({ w: 1, go: [3, 0.055, 5, 2.6], hue: i % 2 }).hoop(0, -0.92, 0, 0.30 + i * 0.30)
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + 0.22, c = Math.cos(a), s = Math.sin(a), X = c * 1.45, Z = s * 1.1
      d.m = (x, y, z) => [X + x * -s + z * c, y - 0.28 + 0.05 * Math.sin(i * 2), Z + x * c + z * s]
      d.set({ w: 1.7, go: [4, i, 0, 0] }).arc(0, 0.16, 0.13).arc(0, -0.26, 0.24, 0, Math.PI).line([-0.24, -0.26, 0], [0.24, -0.26, 0])
      if (i % 2) d.set({ w: 1.2, hue: 1, go: [4, i, 0, 0] }).card(0, 0, 0.72, 0.76, 0.08)
      d.m = (x, y, z) => [x, y, z]
      d.set({ w: 1.1, hue: 1, go: [2, i / 7, 0.8, 0] }).line([X * 0.82, -0.3, Z * 0.82], [0, 0.2, 0])
    }
    d.set({ w: 1.8, go: [4, 0, 0, 0] }).card(0, 0.52, 1.24, 0.76, 0.07).add(2.6, (u) => [-0.5 + u, 0.52 + 0.20 * Math.sin(u * 11) * Math.sin(u * 3.1), 0.02])
  },
  (d) => { // phones
    const put = (x, y, z, r) => { d.m = (a, b, c) => [x + a * Math.cos(r) + c * Math.sin(r), y + b, z - a * Math.sin(r) + c * Math.cos(r)] }
    put(0, 0.02, 0.35, 0); d.set({ w: 1.5, go: [4, 0, 0, 0] }); phone(d, 1.02)
    put(-1.18, -0.04, -0.12, 0.5); d.set({ go: [4, 2, 0, 0] }); phone(d, 0.84)
    put(1.18, -0.04, -0.12, -0.5); d.set({ go: [4, 4, 0, 0] }); phone(d, 0.84)
    d.m = (x, y, z) => [x, y, z]
  },
  (d) => { // a machine that is being repaired
    gear(d, -0.70, -0.16, 0.80, 16, 0.32)
    gear(d, 0.74, 0.42, 0.62, 12, -0.4267, 0.1, 2)
    gear(d, 0.74, -0.72, 0.38, 8, -0.64, 0.2)
    d.set({ hue: 1, w: 2.2, go: [2, 0, 0.7, 0] }).arc(0.74, 0.42, 0.98, -0.5, 1.5)
  },
  (d) => { // servers, and the cloud above
    ;[-1.05, 0, 1.05].forEach((x, i) => {
      d.set({ w: 1.5 }).box(x, -0.52, 0, 0.78, 1.30, 0.62)
      for (let k = 0; k < 6; k++) { const y = -1.02 + k * 0.20; d.set({ w: 0.9 }).card(x, y, 0.66, 0.15, 0.025, 0.315); d.set({ w: 3.4, hue: 1, go: [2, rnd(k, i + 2), 0.9 + rnd(k, i), 0] }).line([x + 0.14, y, 0.32], [x + 0.27, y, 0.32]); d.set({ w: 0.8 }).line([x - 0.27, y, 0.32], [x - 0.02, y, 0.32]) }
      d.set({ w: 1.6, hue: 1, go: [2, i / 3, 0.9, 0] }).line([x, 0.14, 0], [x * 0.55, 0.56, 0])
    })
    d.set({ w: 1.8, go: [4, 1, 0, 0] }).arc(-0.62, 0.74, 0.23, 1.5, 4.71).arc(-0.24, 0.93, 0.31, 0.7, 3.25).arc(0.26, 0.86, 0.33, -0.35, 2.25).arc(0.64, 0.71, 0.20, -1.57, 1.35).line([-0.62, 0.51, 0], [0.64, 0.51, 0])
    d.set({ w: 0.7, go: [4, 1, 0, 0] }).face(-0.02, 0.74, 1.1, 0.36, 0, 4)
  },
]

const WIND = 0.62 // seconds to lift the hammer
const FALL = 0.82 // and until it lands

// An anvil in the middle of the rock, before the throne. Every blow of the hammer melts the last shape
// and throws sparks that gather into the next one.
export const FORGE = v(0, 0, -4.4)
export function* createForge(models, citadel, shared, low) {
  const group = new Group()
  const place = FORGE.clone()
  place.y = citadel.ground(place.x, place.z)
  group.position.copy(place)
  const anvil = new Mesh(models.anvil, citadel.steel)
  anvil.rotation.y = 0.35
  const top = 1.0
  const heat = { value: 0.8 }
  const ingot = new Mesh(new RoundedBoxGeometry(0.34, 0.085, 0.15, 4, 0.03), new ShaderMaterial({
    uniforms: { ...shared, uHot: heat },
    vertexShader: 'varying vec3 vO, vN, vP; void main() { vO = position; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vO, vN, vP; uniform float uHot, uTime; ${noise} void main() { float n = fbm3(vO * 26. + uTime * .06), crust = smoothstep(.50, .74, n); vec3 c = mix(vec3(3.4, .95, .16), vec3(.20, .030, .008), crust) * uHot * (.6 + .4 * max(dot(normalize(vN), normalize(cameraPosition - vP)), 0.)); gl_FragColor = vec4(c, 1.); }`,
  }))
  ingot.position.y = top + 0.045
  ingot.rotation.y = 0.35
  group.add(anvil, ingot)

  const count = low ? 9000 : 22000
  const made = []
  const shape = (n) => { if (!made[n]) { const d = new Drawing(); shapes[n](d); made[n] = d.sample(count) } return made[n] }
  const g = new BufferGeometry()
  const first = shape(0)
  const buffers = { position: new BufferAttribute(first.at.slice(), 3), go: new BufferAttribute(first.go.slice(), 4), hue: new BufferAttribute(first.hue.slice(), 1), from: new BufferAttribute(first.at.slice(), 3), fromGo: new BufferAttribute(first.go.slice(), 4), seed: new BufferAttribute(Float32Array.from({ length: count * 4 }, () => Math.random()), 4) }
  yield
  for (const [k, b] of Object.entries(buffers)) g.setAttribute(k, b)
  const uniforms = { uTime: shared.uTime, uSince: { value: 9 }, uPx: { value: 1 }, uShow: { value: 0 }, uTop: { value: v(0, top + 0.08, 0) }, uAt: { value: v(0, 2.42, 0) }, uSize: { value: 0.86 }, uFace: { value: 0 } }
  const sparks = new Points(g, new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
    vertexShader: /* glsl */ `attribute vec4 go, fromGo, seed; attribute vec3 from; attribute float hue; uniform float uTime, uSince, uPx, uShow, uSize, uFace; uniform vec3 uTop, uAt; varying vec3 vC; ${noise}
      float pulse;
      vec3 move(vec3 p, vec4 g) {
        pulse = 0.;
        if (g.x > .5 && g.x < 1.5) { float a = uTime * g.w, s = sin(a), c = cos(a); p.xy -= g.yz; p.xy = mat2(c, s, -s, c) * p.xy + g.yz; }
        else if (g.x > 1.5 && g.x < 2.5) pulse = pow(fract(g.y + length(p) * .55 - uTime * g.z * .6), 5.);
        else if (g.x > 2.5 && g.x < 3.5) { float r = length(p.xz); p.y += g.y * sin(r * g.z - uTime * g.w); }
        else if (g.x > 3.5) p.y += .035 * sin(uTime * 1.1 + g.y);
        float c = cos(uFace), s = sin(uFace); p.xz = mat2(c, -s, s, c) * p.xz;
        return uAt + p * uSize;
      }
      void main() {
        float t = uSince - ${FALL}; vec3 p; float hot, size = 1., alive = 1.;
        if (t < 0.) { // sinking back into the metal
          float k = smoothstep(0., 1., clamp((uSince / ${FALL}) * 1.5 - seed.x * .5, 0., 1.)); p = mix(move(from, fromGo), uTop + (seed.xyz - .5) * vec3(.26, .02, .10), k * k); hot = .4 + k; size = 1. - k * .4;
        } else { // thrown out, then drawn together
          float a = seed.x * 6.2832, s_ = mix(.10, 1., pow(seed.y, .8)), v_ = .5 + 4.6 * seed.z * seed.z * (.6 + .4 * seed.w), up = s_ * v_, out_ = sqrt(1. - s_ * s_) * v_, k = smoothstep(0., 1., clamp((t - .12 - seed.w * .45) / 1.0, 0., 1.)); vec3 fly = uTop + vec3(cos(a) * out_ * t, max(up * t - 2.9 * t * t, -.04), sin(a) * out_ * t);
          vec3 goal = move(position, go); p = mix(fly, goal, k); p += (vec3(vnoise(p * 2.6 + uTime * .7), vnoise(p * 2.6 + 9. - uTime * .6), vnoise(p * 2.6 + 23.)) - .5) * .55 * sin(k * 3.14159); hot = 1.7 * exp(-t * 1.5) + .15 * (1. - k); size = 1. + exp(-t * 3.) * .8;
          alive = 1.;
        }
        p += (seed.xyz - .5) * .012 * sin(uTime * (2. + seed.w * 3.) + seed.x * 40.);
        float flick = .62 + .38 * sin(uTime * (1.4 + seed.y * 3.2) + seed.z * 50.);
        vec3 gold = mix(vec3(1.35, .52, .10), vec3(1.5, .86, .34), seed.w), rune = vec3(.42, 1.02, 1.6);
        vC = (mix(gold, rune, hue) * (.42 + 1.9 * pulse) * flick + vec3(2.6, 1.15, .36) * hot * (.35 + .65 * seed.w)) * alive * uShow;
        vec4 m = viewMatrix * modelMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(uPx * size * (.62 + .75 * seed.w * seed.w) * 11. / max(-m.z, .3), 1., 14.);
      }`,
    fragmentShader: 'varying vec3 vC; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * (exp(-d * d * 5.) + .06 * (1. - d)) * step(d, 1.), 0.); }',
  }))
  sparks.frustumCulled = false
  group.add(sparks)

  let shown = 0
  let since = 9
  let next = null
  let hit = false
  const strike = (n = shown) => { if (since < 1.9) { next = n; return } since = 0; from = angle; gripFrom.copy(grip); hit = false; next = null; buffers.from.array.set(buffers.position.array); buffers.fromGo.array.set(buffers.go.array); buffers.from.needsUpdate = buffers.fromGo.needsUpdate = true; shown = n }
  // The hammer turns around the end of its shaft, like in a smith's hands.
  const h = citadel.hammer
  h.geometry.computeBoundingBox()
  const LONG = 1.0, HEAD = 0.082, FACE = -h.geometry.boundingBox.min.x, YAW = -0.40
  const STAND = -Math.PI / 2, RAISED = 2.0 - Math.PI * 2, DOWN = -Math.PI * 2 // from the ground, back and over the top, down
  const way = v(-Math.cos(YAW), 0, Math.sin(YAW)) // from the ingot to the hand
  const hitAt = v(0, top + 0.040 + FACE, 0).addScaledVector(way, LONG - HEAD)
  const standAt = way.clone().multiplyScalar(1.02)
  standAt.y = citadel.ground(place.x + standAt.x, place.z + standAt.z) - place.y + LONG
  const highAt = hitAt.clone().addScaledVector(way, 0.12).add(v(0, 0.34, 0))
  const grip = standAt.clone(), gripFrom = standAt.clone()
  const swing = { raise: 0, fall: 0, back: 1 } // for the hand that leads it
  let angle = STAND, from = STAND
  const p = v(0, 0, 0)
  const q = v(0, 0, 0)
  const clamp = (x) => Math.min(1, Math.max(0, x))
  return {
    group, uniforms, strike, place, middle: v(place.x, place.y + 1.95, place.z), heat,
    swing,
    get shown() { return shown },
    // show 0 to 1: how much of the forge can be seen. Returns the force of a blow.
    tick(time, dt, show, n, eye, px, still) {
      since += dt
      if (still) { since = 9; if (n !== shown) { shown = n; const s = shape(n); buffers.position.array.set(s.at); buffers.go.array.set(s.go); buffers.hue.array.set(s.hue); for (const k of ['position', 'go', 'hue']) buffers[k].needsUpdate = true } } else if (n !== shown && next === null) strike(n)
      if (next !== null && since >= 1.9) strike(next)
      let blow = 0
      if (!hit && since >= FALL) { hit = true; blow = 1; const s = shape(shown); buffers.position.array.set(s.at); buffers.go.array.set(s.go); buffers.hue.array.set(s.hue); for (const k of ['position', 'go', 'hue']) buffers[k].needsUpdate = true }
      uniforms.uSince.value = since
      uniforms.uShow.value = show
      uniforms.uPx.value = px
      uniforms.uFace.value = Math.atan2(eye.x - place.x, eye.z - place.z) + 0.28 * Math.sin(time * 0.24) + 0.18
      heat.value = 0.55 + 0.12 * Math.sin(time * 3.1) + 1.8 * Math.exp(-Math.max(0, since - FALL) * 1.6) * (since > FALL ? 1 : 0)
      // The hammer stands beside the anvil. A slow swing back and over the top, a
      // fast blow, a short stop in the metal, two small bounces, and back to the ground.
      const after = since - FALL, u = clamp((since - WIND) / (FALL - WIND)), free = Math.max(0, after - 0.05)
      swing.raise = ease(since / WIND)
      swing.fall = u
      swing.back = ease((after - 0.75) / 1.0)
      if (since < WIND) { angle = from + (RAISED - from) * swing.raise; grip.lerpVectors(gripFrom, highAt, swing.raise) } else if (after < 0) { angle = RAISED + (DOWN - RAISED) * u ** 2.2; grip.lerpVectors(highAt, hitAt, u ** 1.5) } else {
        const over = Math.sin(swing.back * Math.PI)
        angle = 0.17 * Math.abs(Math.sin(free * 9.5)) * Math.exp(-free * 6.5) * (1 - swing.back) + STAND * swing.back
        grip.lerpVectors(hitAt, standAt, swing.back).addScaledVector(way, 0.34 * over)
        grip.y += 0.40 * over
      }
      const θ = Math.PI / 2 + angle
      p.copy(grip)
      h.rotation.set(after > 0 && !still ? 0.035 * Math.sin(after * 95) * Math.exp(-after * 13) : 0, YAW, θ)
      // from the hand down the shaft to the foot of the head
      h.position.copy(p).add(place).addScaledVector(q.set(-Math.sin(θ) * Math.cos(YAW), Math.cos(θ), Math.sin(θ) * Math.sin(YAW)), -LONG)
      h.visible = true
      return blow
    },
  }
}
