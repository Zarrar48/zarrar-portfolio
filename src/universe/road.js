import { AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Group, Mesh, ShaderMaterial, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { craft, createFire } from './carve'
import { light, noise } from './glsl'
import { rites } from './rites'
import { createHouse, R } from './houses'
import { curl, flat } from './housekit'
import { many, piece } from './kit'
import { barkMaterial, limb } from './tree'

const v = (x, y, z) => new Vector3(x, y, z)
const up = v(0, 1, 0)
const rnd = (i, k = 1) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }
const ease = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t) }

// The Bifrost: a causeway of old oak on the roots of the World Tree, high over a dark
// sea. Northern light burns under its planks. It leaves the king's ledge and runs
// through one house for each job, level and straight inside, swinging in between.
const halls = [[70, 0.6, 3], [164, 3.6, -10], [258, 6.6, 4], [352, 9.6, -11]]
const turns = [[0.02, 0.06], [-0.05, 0.04], [0.02, -0.06], [-0.06, 0.02]]
export const roadPath = new CatmullRomCurve3([
  v(3.4, -0.55, 1.6), v(18, -0.2, 3.6),
  ...halls.flatMap(([x, y, z], i) => { const [a, b] = turns[i]; return [v(x - 17, y, z - a * 17), v(x, y, z), v(x + 17, y, z + b * 17)] }),
  v(398, 14, -16), v(450, 24, -26),
], false, 'centripetal')
roadPath.arcLengthDivisions = 900
const LONG = roadPath.getLength()
const HALF = 5 // half the width of the planks
const CURB = 0.62

// How far along the road each station stands.
const reachOf = (p) => { let best = 0, near = 1e9; for (let s = 0; s < LONG; s += 0.25) { const d = roadPath.getPointAt(s / LONG).distanceTo(p); if (d < near) { near = d; best = s } } return best }
export const stationAt = halls.map((h) => {
  const s = reachOf(v(...h)), dir = roadPath.getTangentAt(s / LONG).setY(0).normalize()
  return { s, p: v(...h), dir, side: dir.clone().cross(up).normalize() }
})
// Where a visitor's eyes are, s metres down the road: high over the planks outside,
// lower in a hall, and round the thing that stands in the middle.
export const eyeOn = (s, out = v(0, 0, 0)) => {
  roadPath.getPointAt(Math.min(1, Math.max(0, s / LONG)), out)
  let high = 3.3
  stationAt.forEach((q, i) => { const u = s - q.s; high += (i === 2 ? 1.9 : 0.35) * Math.exp(-(((u + 3) / 11) ** 4)); out.addScaledVector(q.side, (i % 2 ? -4.7 : 4.7) * Math.exp(-((u / 5) ** 2))) })
  out.y += high
  return out
}

// Northern light: green, then sea green, then violet.
export const aurora = /* glsl */ `vec3 hue(float x) { x = fract(x * .5) * 2.; x = x > 1. ? 2. - x : x; vec3 c = mix(vec3(.10, .74, .34), vec3(.05, .52, .60), smoothstep(.05, .50, x)); return mix(c, vec3(.36, .20, .78), smoothstep(.52, .96, x)); }`
const POST = 15 // metres from one pair of lanterns to the next
const away = (s) => stationAt.every((q) => Math.abs(s - q.s) > R + 6)

// The body of the bridge: one cross-section, pulled along the way.
function deck(low) {
  const o = HALF + CURB
  const ring = [[-0.6, -3.1], [-2.9, -2.2], [-4.7, -1.35], [-o, -0.62], [-o, 0.20], [-o + 0.08, 0.28], [-HALF - 0.08, 0.28], [-HALF, 0.20], [-HALF, 0], [HALF, 0], [HALF, 0.20], [HALF + 0.08, 0.28], [o - 0.08, 0.28], [o, 0.20], [o, -0.62], [4.7, -1.35], [2.9, -2.2], [0.6, -3.1], [-0.6, -3.1]]
  const S = ring.length - 1, pos = [], nor = [], at = [], side = [], idx = []
  const cuts = [0, ...stationAt.flatMap((q) => [q.s - R - 0.2, q.s + R + 0.2]), LONG]
  let base = 0
  for (let c = 0; c < cuts.length; c += 2) {
    const from = cuts[c], to = cuts[c + 1], N = Math.ceil((to - from) / (low ? 2.4 : 1.25))
    for (let i = 0; i <= N; i++) {
      const y = from + ((to - from) * i) / N, t = y / LONG, p = roadPath.getPointAt(t), d = roadPath.getTangentAt(t), s = d.clone().cross(up).normalize(), n = s.clone().cross(d).normalize()
      for (let k = 0; k < S; k++) {
        const a = ring[k], b = ring[k + 1], e = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...e), m = [-e[1] / l, e[0] / l]
        ;[a, b].forEach((q) => {
          // The underside is one great root, so it swells and thins.
          const deep = q[1] < -1 ? 0.45 * Math.sin(y * 0.21 + q[0]) + 0.30 * Math.sin(y * 0.53 + q[0] * 2) - (q[1] < -2 ? 0.4 : 0) : 0
          const x = p.clone().addScaledVector(s, q[0]).addScaledVector(n, q[1] + deep), g = s.clone().multiplyScalar(m[0]).addScaledVector(n, m[1])
          pos.push(x.x, x.y, x.z); nor.push(g.x, g.y, g.z); at.push(q[0], q[1] + deep, y); side.push(s.x, s.y, s.z)
        })
        if (i < N) { const j = base + (i * S + k) * 2, u = j + S * 2; idx.push(j, j + 1, u, u, j + 1, u + 1) }
      }
    }
    base += (N + 1) * S * 2
  }
  const g = new BufferGeometry()
  const set = (name, list) => g.setAttribute(name, new BufferAttribute(new Float32Array(list), 3))
  set('position', pos); set('normal', nor); set('deck', at); set('side', side)
  g.setAttribute('uv', new BufferAttribute(new Float32Array((pos.length / 3) * 2), 2))
  g.setIndex(idx)
  return g
}

// A point beside or below the road, s metres down it.
const beside = (s, x, y) => { const t = Math.min(1, Math.max(0, s / LONG)), p = roadPath.getPointAt(t), q = roadPath.getTangentAt(t).cross(up).normalize(); return p.addScaledVector(q, x).add(v(0, y, 0)) }
// Where the road lies open, between two houses.
const open = () => { const cuts = [6, ...stationAt.flatMap((q) => [q.s - R - 3, q.s + R + 3]), LONG * 0.93], out = []; for (let i = 0; i < cuts.length; i += 2) out.push([cuts[i], cuts[i + 1]]); return out }
// Two younger roots wind round the great one.
function vines(low) {
  const list = []
  open().forEach(([from, to], g) => { for (let j = 0; j < 2; j++) { const pts = []; for (let s = from - 6; s <= to + 6; s += 7) { const a = s * 0.075 + j * 3.1 + g; pts.push(beside(s, Math.sin(a) * 5.1, -2.1 + Math.cos(a) * 1.25)) } list.push(limb(pts, 0.42, 0.34, { along: Math.round(((to - from) / 14) * (low ? 9 : 18)), around: low ? 6 : 10, seed: g * 5 + j, ribs: 3 })) } })
  return mergeGeometries(list)
}
// Curtains of northern light that rise from below the edge.
function veils(low) {
  const pos = [], at = [], idx = [], step = low ? 3 : 1.6
  for (const [from, to] of open()) for (const k of [-1, 1]) {
    const N = Math.ceil((to - from) / step)
    for (let i = 0; i <= N; i++) { const s = from + ((to - from) * i) / N, x = k * (6.3 + 0.5 * Math.sin(s * 0.11 + k)); for (const y of [-1.6, 4.2]) { const p = beside(s, x + (y > 0 ? k * 0.9 : 0), y); pos.push(p.x, p.y, p.z); at.push(k, y > 0 ? 1 : 0, s) } if (i) { const j = pos.length / 3 - 4; idx.push(j, j + 1, j + 2, j + 2, j + 1, j + 3) } }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('deck', new BufferAttribute(new Float32Array(at), 3))
  g.setIndex(idx)
  return g
}

// The sea far below: a wide strip that follows the bridge.
function sea() {
  const wide = [-170, -110, -70, -42, -24, -12, -5, 0, 5, 12, 24, 42, 70, 110, 170], pos = [], at = [], idx = [], C = wide.length
  let i = 0
  for (let s = -60; s <= LONG; s += 12, i++) {
    const t = Math.max(0, s) / LONG, p = roadPath.getPointAt(t), d = roadPath.getTangentAt(t).setY(0).normalize(), q = d.clone().cross(up)
    if (s < 0) p.addScaledVector(d, s)
    wide.forEach((w) => { pos.push(p.x + q.x * w, -11, p.z + q.z * w); at.push(w, 0, s) })
    if (i) for (let k = 0; k < C - 1; k++) { const j = i * C + k; idx.push(j - C, j - C + 1, j, j, j - C + 1, j + 1) }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('deck', new BufferAttribute(new Float32Array(at), 3))
  g.setIndex(idx)
  return g
}

export function createRoad(shared, jobs, carved, icons, low) {
  const group = new Group()
  const uniforms = { ...shared, ...carved, uShow: { value: 0 }, uLamp: { value: 1 } }
  const road = new Mesh(deck(low), craft(uniforms, /* glsl */ `
    vec3 S = normalize(vSide), T = normalize(cross(vec3(0., 1., 0.), S)), U = cross(S, T); T = cross(U, S); vec3 d = vD; float ax = abs(d.x), up_ = dot(N, U), t = uTime;
    // Light that runs along under the wood, and the warm pools below the lanterns.
    float wave = pow(.5 + .5 * sin(d.z * .115 - t * .9), 7.), flow = fbm3(vec3(d.x * .30, d.z * .10 - t * .16, 3.)), lit = smoothstep(.36, .74, flow) + .55 * wave; vec3 own = hue(d.z * .021 + flow * 1.1 - t * .02);
    vec2 far_ = vec2((fract(d.z / ${POST.toFixed(1)}) - .5) * ${POST.toFixed(1)}, ax - 4.7); float pool = exp(-dot(far_, far_) / 7.) * uLamp;
    bool top_ = up_ > .7 && ax < ${HALF.toFixed(2)} - .001 && d.y < .1, edge = ax > 4.28;
    float w = .64, k = d.z / w, id = floor(k), f = fract(k) - .5, r1 = hash(vec3(id, 3., 1.)), r2 = hash(vec3(id, 5., 2.)), gap_ = .046 + .030 * r1, e = (.5 - abs(f)) * w - gap_ * .5;
    vec2 pin = vec2(ax - 4.62, (fract(d.z / 1.28) - .5) * 1.28), nail = vec2(ax - 3.96, abs(f * w) - .13);
    float fe = top_ ? (edge ? 3. * step(length(pin), .11) : 4. * step(length(nail), .034) * step(0., e)) : 2. * step(2.16, abs(fract(d.z / 4.6) - .5) * 4.6);
    float q = d.x / .56, s = d.z / 1.15, cut = 0.; bool rail = !top_ && up_ <= .7 && ax > ${(HALF + 0.3).toFixed(2)} && d.y > -.60;
    if (top_ && !edge && mod(id, 6.) < 1. && ax < 3.3 || rail) cut = smoothstep(.080, .040, rune(rail ? vec2((fract(s) - .5) * 1.5, (d.y + .20) / .52) : vec2((fract(q) - .5) * 1.25, -f * 1.45), rail ? floor(s) : floor(q) + id));
    if (top_ || d.y > -.60) { if (fe > 0.) { iron(d * fe, N, base, rough, metal); base *= 1.3; } else oak(top_ ? (edge ? vec3(d.x, 2., d.z) : vec3(d.x, r1 * 9., d.z)) * .92 : d * .9 + 4., top_ && !edge ? S : T, close, N, base, rough); }
    if (top_) {
      if (edge) { // the long boards at the edge, pinned down with iron
        if (fe > 0.) N = normalize(N + (S * pin.x * sign(d.x) + T * pin.y) * 5.); else base *= .70; float j = min(abs(ax - 4.31), 1.); ao = smoothstep(.0, .10, j); float slit = smoothstep(.045, .015, j); base *= 1. - .9 * slit; glow = own * slit * (.25 + 1.5 * lit);
      } else if (e < 0.) { // the light between two planks
        vec3 ray = own * (.10 + 1.05 * lit * lit); glow = ray * (.55 + .8 * vnoise(vec3(d.x * 3., d.z * .5, t * .8))); base = vec3(.004); ao = 1.; rough = 1.;
      } else {
        if (fe <= 0.) { base *= .42 + .62 * r2; N = normalize(N + T * sign(f) * smoothstep(.10, .0, e) * .75 + S * (r1 - .5) * .05 + T * (r2 - .5) * .10);
          float worn = smoothstep(2.6, .4, abs(d.x + .5 * sin(d.z * .13))) * (.6 + .4 * r1); base = mix(base, base * 1.55 + .012, worn * .7); rough = mix(rough, .46, worn * .6); }
        ao = smoothstep(.0, .07, e) * .6 + .4;
        // Carved into every sixth plank
        base *= 1. - .75 * cut; glow = own * cut * (.12 + 1.5 * wave);
        more += base * own * lit * smoothstep(.14, .0, e) * 2.4;
      }
      float snow = smoothstep(.54, .72, fbm3(vec3(d.xz * vec2(.55, .42), 5.)) + smoothstep(2.2, 5., ax) * .16 - smoothstep(2.6, .6, ax) * .12) * step(0., e + step(4.28, ax)); base = mix(base, vec3(.36, .39, .43), snow * .82); rough = mix(rough, .8, snow); metal *= 1. - snow; more += base * vec3(1., .52, .20) * pool * 3.2;
    } else if (d.y > -.60) { // the carved beam along the edge
      if (fe <= 0.) {
        base *= .85;
        if (up_ > .7) { float c = (ax - ${(HALF + 0.08).toFixed(2)}) / ${(CURB - 0.16).toFixed(2)}; vec4 b = relief(uBraid, vec2(c, d.z / 1.0), S * sign(d.x), T, 1.9, N); vec3 b2; float r2_, m2; bronze(d * 1.1, .6, N, b2, r2_, m2); float g = smoothstep(.52, .64, b.b) * .8; base = mix(base, b2, g) * (.30 + .95 * b.b); rough = mix(rough, r2_, g); metal = m2 * g; ao = .42 + .58 * b.b; }
        base *= 1. - .7 * cut; glow = own * cut * (.12 + 1.6 * wave);
      }
      float snow = smoothstep(.56, .72, fbm3(d * 1.1 + 3.)) * smoothstep(.5, .9, up_); base = mix(base, vec3(.36, .39, .43), snow * .8); metal *= 1. - snow; rough = mix(rough, .75, snow); more += base * vec3(1., .52, .20) * pool * 3.;
    } else { // the root that carries it all
      vec3 q = vec3(d.x * 1.5, d.y * 1.5, d.z * .22); float a = fbm3(q + .7 * vnoise(d * .4)), ridge = 1. - abs(a * 2. - 1.); N = normalize(N + (S * (vnoise(q * 3.1) - .5) + U * (vnoise(q * 3.1 + 9.) - .5)) * 1.1); base = mix(vec3(.018, .013, .010), vec3(.100, .076, .054), smoothstep(.55, .98, ridge)) * (.6 + .6 * vnoise(d * vec3(9., 9., 1.6))); rough = .9; ao = smoothstep(.45, .95, ridge) * .7 + .3; float moss = smoothstep(.52, .70, fbm3(d * .33 + 5.)); base = mix(base, vec3(.030, .046, .016), moss * .6);
      glow = own * (.05 + .55 * lit) * smoothstep(-1.5, -.6, d.y) * smoothstep(.62, .30, ridge); more += base * own * .8;
    }
    float ends = smoothstep(${(LONG * 0.97).toFixed(1)}, ${(LONG * 0.88).toFixed(1)}, d.z) * smoothstep(-.5, 3.5, d.z); float gone = hash(floor(vP * 22.)), here = ends * smoothstep(0., .55, uShow * ${(LONG / 90 + 0.6).toFixed(2)} - d.z / 90.); if (gone > here * 1.05) discard; glow += own * smoothstep(.20, .0, here * 1.05 - gone) * step(here, .98) * 1.6;`,
  { extra: `uniform sampler2D uBraid; uniform float uShow, uLamp; ${aurora}`, declare: 'varying vec3 vD, vSide;', attrs: 'attribute vec3 deck, side;', vary: 'vD = deck; vSide = side;' }))
  road.frustumCulled = false

  const water = new Mesh(sea(), new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec3 deck; varying vec3 vP, vD; void main() { vD = deck; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vP, vD; uniform float uTime, uShow; ${noise} ${light} ${aurora}
      void main() {
        vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; vec2 p = vP.xz; float t = uTime, near = smoothstep(120., 20., dist);
        #define WAVE(o) (vnoise(vec3((p + o) * .16 + vec2(t * .05, 0.), t * .10)) * 1.1 + vnoise(vec3((p + o) * .47 - vec2(0., t * .10), t * .22 + 4.)) * .42 + vnoise(vec3((p + o) * 1.6, t * .5 + 9.)) * .13 * near)
        float h = WAVE(vec2(0.)); vec3 N = normalize(vec3((h - WAVE(vec2(.35, 0.))) * .62, 1., (h - WAVE(vec2(0., .35))) * .62)); float f = .03 + .97 * pow(1. - max(dot(N, V), 0.), 5.);
        vec3 c = vec3(.0035, .0075, .0115) + (uHaze * 2.2 + textureLod(uEnv, reflect(-V, N), 3.).rgb * uAmb * .30) * f;
        c += lamp(N, V, uKeyDir, uKeyCol * .8, vec3(0.), vec3(.03), .035) + lamp(N, V, uRimDir * vec3(1., -1., 1.) + vec3(0., .2, 0.), uRimCol * .5, vec3(0.), vec3(.03), .05);
        // The bridge shines down on it, broken by the waves.
        float x = vD.x + (h - .8) * 9.; float w = pow(.5 + .5 * sin(vD.z * .115 - t * .9), 7.); c += hue(vD.z * .021 + x * .05 - t * .02) * exp(-x * x / 62.) * (.035 + .10 * w + .30 * pow(clamp(h - .72, 0., 1.), 1.5)) * (.4 + 1.4 * f);
        float foam = smoothstep(1.13, 1.32, h) * near; c += vec3(.045, .055, .065) * foam;
        float a = uShow * smoothstep(168., 70., abs(vD.x)) * smoothstep(190., 70., dist) * smoothstep(-58., -10., vD.z);
        gl_FragColor = vec4(haze(c, dist * .8, -V), a);
      }`,
  }))
  water.frustumCulled = false
  water.renderOrder = -1
  const veil = new Mesh(veils(low), new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, premultipliedAlpha: true,
    vertexShader: 'attribute vec3 deck; varying vec3 vP, vD; void main() { vD = deck; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vP, vD; uniform float uTime, uShow; ${noise} ${aurora} void main() { float s = vD.z, h = vD.y, t = uTime, flow = fbm3(vec3(s * .10 - t * .16, 3., vD.x)), ray = vnoise(vec3(s * 1.9 + flow * 3., t * .35, vD.x * 4.)) * .6 + vnoise(vec3(s * 6.5 + flow * 6., t * .6, 2.)) * .4, tall = .35 + .65 * smoothstep(.3, .75, flow); float a = smoothstep(.0, .30, h) * pow(max(0., 1. - h / tall), 1.7) * ray * ray * smoothstep(.34, .70, flow) * smoothstep(1.5, 9., distance(cameraPosition, vP)) * smoothstep(120., 60., distance(cameraPosition, vP)); gl_FragColor = vec4(hue(s * .021 + flow * 1.1 - t * .02 + h * .5) * a * uShow * .62, 0.); }`,
  }))
  veil.frustumCulled = false
  veil.renderOrder = 3
  const vine = new Mesh(vines(low), barkMaterial(uniforms, low, v(0.36, 0.95, 1.55)))
  vine.frustumCulled = false
  group.add(road, water, veil, vine)

  const flames = []
  // Lantern posts, in pairs. The arm rolls up at its end like everything else here.
  const posts = []
  for (let s = POST / 2; s < LONG * 0.9; s += POST) if (s > 10 && away(s)) for (const k of [-1, 1]) posts.push([s, k])
  const wood = flat([new RoundedBoxGeometry(0.30, 3.5, 0.30, 1, 0.05).translate(0, 1.35, 0), new RoundedBoxGeometry(0.46, 0.24, 0.46, 1, 0.05).translate(0, 0.42, 0), new RoundedBoxGeometry(0.42, 0.16, 0.42, 1, 0.04).translate(0, 3.06, 0), curl(0.25, 0.5, 0.26, 0.09, true, 0.3).scale(-1, 1, 1).translate(0, 2.86, 0)])
  const cage = flat([0, 1, 2, 3, 4, 5].map((k) => new CylinderGeometry(0.014, 0.014, 0.46, 4).translate(0.16, 0, 0).rotateY((k * Math.PI) / 3)).concat([new CylinderGeometry(0.19, 0.19, 0.05, 10).translate(0, -0.24, 0), new CylinderGeometry(0.03, 0.22, 0.17, 10).translate(0, 0.31, 0), new CylinderGeometry(0.012, 0.012, 0.30, 4).translate(0, 0.52, 0)])).translate(-0.62, 2.28, 0)
  const gone = 'float show_ = smoothstep(0., .55, uShow * 5. - distance(vP.x, 0.) / 90.); if (hash(floor(vP * 22.)) > show_ * 1.05) discard;'
  const post = many(wood, piece(uniforms, `oak(vO * vec3(1.6, .9, 1.6) + vT.x * 9., vec3(0., 1., 0.), close, N, base, rough); base *= .8; vec3 a_ = abs(normalize(vN)); if (vO.y > .62 && vO.y < 2.6 && a_.y < .5 && abs(vO.x) < .17) { bool z_ = abs(vO.z) > abs(vO.x); vec3 X = normalize(cross(vec3(0., 1., 0.), N)); vec4 b = relief(uBraid, vec2((z_ ? vO.x : vO.z) / .27 + .5, vO.y / .37), X, vec3(0., 1., 0.), 1.7, N); base *= .3 + .95 * b.b; ao = .4 + .6 * b.b; } if (abs(vO.y - 2.98) < .07 || abs(vO.y - .56) < .05) { bronze(vO * 1.4, .6, N, base, rough, metal); ao = 1.; } if (vO.y > 3.1) { base = mix(base, vec3(.36, .39, .43), smoothstep(.3, .8, N.y)); } more += base * vec3(1., .5, .18) * 1.6 * exp(-dot(vO - vec3(-.62, 2.2, 0.), vO - vec3(-.62, 2.2, 0.)) * .8); ${gone}`, { extra: 'uniform float uShow;' }), posts.length)
  const lamp = many(cage, piece(uniforms, `iron(vO * 4., N, base, rough, metal); base *= 1.3; more += base * vec3(1.6, .7, .22) * smoothstep(.34, .10, length(vO - vec3(-.62, 2.24, 0.))); ${gone}`, { extra: 'uniform float uShow;' }), posts.length)
  posts.forEach(([s, k], i) => {
    const p = beside(s, k * (HALF + CURB / 2), 0), d = roadPath.getTangentAt(s / LONG), turn = Math.atan2(-d.z, d.x) + (k > 0 ? Math.PI / 2 : -Math.PI / 2) + Math.PI
    for (const m of [post, lamp]) { m.userData.tone(i, rnd(i, 4), 0, 0, 0); m.userData.put(i, (o) => { o.position.copy(p); o.rotation.y = turn }) }
    const f = v(-0.62, 2.08, 0).applyAxisAngle(up, turn).add(p)
    flames.push([f.x, f.y, f.z, 0.42])
  })
  post.frustumCulled = lamp.frustumCulled = false
  group.add(post, lamp)
  const stations = jobs.slice(0, 4).map((job, i) => {
    const at = stationAt[i], q = createHouse({ ...shared, uShow: uniforms.uShow }, carved, new Color(job.tint), i, low)
    q.group.position.copy(at.p)
    q.group.rotation.y = Math.atan2(at.dir.x, at.dir.z)
    q.settle()
    for (const [list, size] of [[q.fires, 1.0], [q.gate, 1.15]]) for (const f of list) { const p = q.group.localToWorld(f.clone().setY(list === q.gate ? 1.33 : 1.78)); flames.push([p.x, p.y, p.z, size]) }
    for (const [x, y, z, size] of q.candles) { const p = q.group.localToWorld(v(x, y, z)); flames.push([p.x, p.y, p.z, size]) }
    const rite = rites[i % rites.length](q.inside, { low, shared, tell: (k) => dispatchEvent(new CustomEvent('tell', { detail: [i, k] })) })
    rite.group.position.y = 0.62
    rite.group.name = 'hall'
    q.group.add(rite.group)
    group.add(q.group)
    return { ...q, rite, at, live: 0 }
  })
  const fire = createFire(shared, flames)
  group.add(fire.mesh)

  const spot = v(0, 0, 0)
  return {
    group, stations, uShow: uniforms.uShow,
    // Names inside a hall: [text, where, chosen]
    names: (n) => stations[n].rite.at.map(([text, p, on]) => [typeof text === 'function' ? text() : text, stations[n].rite.group.localToWorld(spot.copy(p)).clone(), on?.()]),
    poke(n, i) { stations[n].rite.poke(i); stations[n].live = 1 },
    // s: how far down the road the visitor is.
    tick(s, show, eye, time, dt, still) {
      uniforms.uShow.value = show
      fire.uniforms.uShow.value = ease(show * 2 - 1)
      stations.forEach((q) => {
        const u = s - q.at.s
        q.group.visible = show > 0.02 && u > -170 && u < 70
        if (!q.group.visible) return
        q.live = Math.max(q.live * Math.exp(-dt * 0.9), q.rite.flash ?? 0)
        q.tick(dt, u, q.live, still, time)
        q.rite.group.visible = Math.abs(u) < 60
        if (Math.abs(u) < 40) q.rite.tick(time, dt, Math.abs(u) < 14, eye, still)
      })
    },
  }
}
