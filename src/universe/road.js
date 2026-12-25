import { AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Group, Mesh, ShaderMaterial, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createFire } from './carve'
import { light, noise } from './glsl'
import { rites } from './rites'
import { createHouse, R } from './houses'
import { layRoad } from './bifrost'
import { workshop } from './housekit'

const v = (x, y, z) => new Vector3(x, y, z)
const up = v(0, 1, 0)
const ease = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t) }

// The Bifrost: a causeway of old oak on the roots of the World Tree, high over a dark
// sea. Northern light burns under its planks. It leaves the king's ledge and runs
// through one house for each job, level and straight inside, swinging in between.
const halls = [[70, 0.6, 3], [164, 3.6, -10], [258, 6.6, 4], [352, 9.6, -11]]
const turns = [[0.02, 0.06], [-0.05, 0.04], [0.02, -0.06], [-0.06, 0.02]]
export const roadPath = new CatmullRomCurve3([
  v(3.4, -0.13, 1.6), v(18, 0.0, 3.6),
  ...halls.flatMap(([x, y, z], i) => { const [a, b] = turns[i]; return [v(x - 17, y, z - a * 17), v(x, y, z), v(x + 17, y, z + b * 17)] }),
  v(398, 14, -16), v(450, 24, -26),
], false, 'centripetal')
roadPath.arcLengthDivisions = 900
const LONG = roadPath.getLength()
const HALF = 5 // half the width of the planks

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

// A point beside or below the road, s metres down it.
const beside = (s, x, y) => { const t = Math.min(1, Math.max(0, s / LONG)), p = roadPath.getPointAt(t), q = roadPath.getTangentAt(t).cross(up).normalize(); return p.addScaledVector(q, x).add(v(0, y, 0)) }
// Where the road lies open, between two houses.
const open = () => { const cuts = [6, ...stationAt.flatMap((q) => [q.s - R - 3, q.s + R + 3]), LONG * 0.93], out = []; for (let i = 0; i < cuts.length; i += 2) out.push([cuts[i], cuts[i + 1]]); return out }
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

export function* createRoad(shared, jobs, carved, icons, low) {
  const group = new Group()
  const uniforms = { ...shared, ...carved, uShow: { value: 0 }, uLamp: { value: 1 }, uShore: { value: 0 } }
  const kit = workshop(shared, carved, new Color('#8fd8c8'), 1, low)
  kit.outside.uShow = uniforms.uShow
  kit.outside.uBurn.value = 0
  const cuts = [0, ...stationAt.flatMap((q) => [q.s - R - 0.2, q.s + R + 0.2]), LONG], parts = []
  for (let i = 0; i < cuts.length; i += 2) parts.push([cuts[i], cuts[i + 1]])
  const road = yield* layRoad(kit, uniforms, { long: LONG, half: HALF, curve: roadPath, open: open(), parts, aurora }, low)
  yield

  const feet = Array.from({ length: 12 }, (_, i) => v(...(road.feet[i] ?? [0, -9999, 0])))
  const water = new Mesh(sea(), new ShaderMaterial({
    uniforms: { ...uniforms, uFeet: { value: feet } }, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec3 deck; varying vec3 vP, vD; void main() { vD = deck; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vP, vD; uniform float uTime, uShow, uShore; uniform vec3 uFeet[12]; ${noise} ${light} ${aurora}
      void main() {
        vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; vec2 p = vP.xz; float t = uTime, near = max(smoothstep(120., 20., dist), uShore * smoothstep(420., 60., dist));
        #define WAVE(o) (vnoise(vec3((p + o) * .16 + vec2(t * .05, 0.), t * .10)) * 1.1 + vnoise(vec3((p + o) * .47 - vec2(0., t * .10), t * .22 + 4.)) * .42 + vnoise(vec3((p + o) * 1.6, t * .5 + 9.)) * .13 * near)
        float h = WAVE(vec2(0.)); vec3 N = normalize(vec3((h - WAVE(vec2(.35, 0.))) * .62, 1., (h - WAVE(vec2(0., .35))) * .62)); float f = .03 + .97 * pow(1. - max(dot(N, V), 0.), 5.);
        vec3 c = vec3(.0035, .0075, .0115) + (uHaze * 2.2 + textureLod(uEnv, reflect(-V, N), 3.).rgb * uAmb * .30) * f;
        c += lamp(N, V, uKeyDir, uKeyCol * .8, vec3(0.), vec3(.03), .035) + lamp(N, V, uRimDir * vec3(1., -1., 1.) + vec3(0., .2, 0.), uRimCol * .5, vec3(0.), vec3(.03), .05);
        // The bridge shines down on it, broken by the waves.
        float x = vD.x + (h - .8) * 9.; float w = pow(.5 + .5 * sin(vD.z * .115 - t * .9), 7.); c += hue(vD.z * .021 + x * .05 - t * .02) * exp(-x * x / 62.) * (.035 + .10 * w + .30 * pow(clamp(h - .72, 0., 1.), 1.5)) * (.4 + 1.4 * f);
        float foam = smoothstep(1.13, 1.32, h) * near, surf = 0., dark_ = 0.;
        // Round the foot of every pier the water breaks, and it mirrors the dark stone.
        for (int i = 0; i < 12; i++) { vec2 o = vP.xz - uFeet[i].xy; if (dot(o, o) > 900.) continue; float cs = cos(uFeet[i].z), sn = sin(uFeet[i].z); vec2 l = vec2(o.x * cs - o.y * sn, o.x * sn + o.y * cs), b = abs(l) - vec2(4.4, 2.6); float d = length(max(b, 0.)) + min(max(b.x, b.y), 0.) + (vnoise(vec3(vP.xz * 1.3, t * .5)) - .5) * 1.3; surf = max(surf, smoothstep(1.9, .2, d) * smoothstep(.30, .72, vnoise(vec3(vP.xz * 2.6, t * .8)) + .35 * smoothstep(1., -.2, d)) + .30 * smoothstep(.5, .0, abs(d - 2.2 - sin(t * .7) * .6)) * vnoise(vec3(vP.xz * 3., t))); vec2 v_ = normalize(cameraPosition.xz - uFeet[i].xy); float along = dot(o, v_), off_ = abs(dot(o, vec2(-v_.y, v_.x))) + (h - .8) * 3.; dark_ = max(dark_, smoothstep(5.2, 3.2, off_) * smoothstep(17., 3., along) * step(0., along)); }
        c *= 1. - .55 * dark_; c += vec3(.16, .19, .21) * surf * near; c += vec3(.045, .055, .065) * foam;
        float a = uShow * smoothstep(168., 70., abs(vD.x)) * smoothstep(190., 70., dist) * smoothstep(-58., -10., vD.z) * smoothstep(1., .985, uShore) + uShore * uShow * .9 * smoothstep(420., 120., dist) * max(surf, .75 * exp(-x * x / 90.) * smoothstep(-58., -4., vD.z) * smoothstep(${LONG.toFixed(1)}, ${(LONG - 50).toFixed(1)}, vD.z)); // from the air the great sea lies there: only the light of the bridge and the foam at its feet are added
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
  group.add(...road.meshes, water, veil)
  const flames = [...road.flames]
  const stations = []
  for (const [i, job] of jobs.slice(0, 4).entries()) {
    const at = stationAt[i], q = yield* createHouse({ ...shared, uShow: uniforms.uShow }, carved, new Color(job.tint), i, low)
    q.group.position.copy(at.p)
    q.group.rotation.y = Math.atan2(at.dir.x, at.dir.z)
    q.settle()
    const first = flames.length
    for (const [list, size] of [[q.fires, 1.0], [q.gate, 1.15]]) for (const f of list) { const p = q.group.localToWorld(f.clone().setY(list === q.gate ? 1.33 : 1.78)); flames.push([p.x, p.y, p.z, size]) }
    for (const [x, y, z, size] of q.candles) { const p = q.group.localToWorld(v(x, y, z)); flames.push([p.x, p.y, p.z, size]) }
    const rite = rites[i % rites.length](q.inside, { low, shared, tell: (k) => dispatchEvent(new CustomEvent('tell', { detail: [i, k] })) })
    rite.group.position.y = 0.62
    rite.group.name = 'hall'
    q.group.add(rite.group)
    group.add(q.group)
    stations.push({ ...q, rite, at, live: 0, lights: [first, flames.length], burning: true })
    yield
  }
  const fire = createFire(shared, flames)
  group.add(fire.mesh)

  const spot = v(0, 0, 0)
  return {
    group, stations, uShow: uniforms.uShow, soft: [water, veil],
    // Names inside a hall: [text, where, chosen]
    names: (n) => stations[n].rite.at.map(([text, p, on]) => [typeof text === 'function' ? text() : text, stations[n].rite.group.localToWorld(spot.copy(p)).clone(), on?.()]),
    poke(n, i) { stations[n].rite.poke(i); stations[n].live = 1 },
    // s: how far down the road the visitor is.
    tick(s, show, eye, time, dt, still, air = 0) {
      uniforms.uShow.value = show
      uniforms.uShore.value = air
      water.position.y = 0.42 * air
      fire.uniforms.uShow.value = ease(show * 2 - 1)
      stations.forEach((q) => {
        const u = s - q.at.s
        q.group.visible = show > 0.02 && u > -170 && u < (air ? 150 : 70)
        if (q.group.visible !== q.burning) { q.burning = q.group.visible; for (let i = q.lights[0]; i < q.lights[1]; i++) fire.at.setW(i, q.burning ? flames[i][3] : 0); fire.at.needsUpdate = true } // no flames without a house
        if (!q.group.visible) return
        q.live = Math.max(q.live * Math.exp(-dt * 0.9), q.rite.flash ?? 0)
        q.tick(dt, u, q.live, still, time, air)
        q.rite.group.visible = Math.abs(u) < 60
        if (Math.abs(u) < 40) q.rite.tick(time, dt, Math.abs(u) < 14, eye, still)
      })
    },
  }
}
