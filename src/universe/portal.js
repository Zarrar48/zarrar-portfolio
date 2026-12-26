import { DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, Mesh, Object3D, PlaneGeometry, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { canvas } from './easel'
import { noise } from './glsl'
import { panel, piece } from './kit'

const block = new RoundedBoxGeometry(1, 1, 1, 2, 0.05)

// Beams of carved oak around a picture w wide and h high. t: how thick they are.
export function carvedFrame(uniforms, w, h, t, { low = false, more = '', extra = '' } = {}) {
  const list = [ // x, y, width, height, depth
    [-w / 2 - t / 2, -t * 0.1, t, h + t * 2.9, t * 0.92], [w / 2 + t / 2, -t * 0.1, t, h + t * 2.9, t * 0.92],
    [0, h / 2 + t / 2, w + t * 3.5, t, t * 0.80], [0, -h / 2 - t / 2, w + t * 2.6, t, t * 0.80],
  ]
  const g = block.clone(), m = new InstancedMesh(g, null, list.length), o = new Object3D()
  const size = new Float32Array(12), tone = new Float32Array(16)
  list.forEach(([x, y, a, b, c], i) => { o.position.set(x, y, 0); o.scale.set(a, b, c); o.updateMatrix(); m.setMatrixAt(i, o.matrix); size.set([a, b, c], i * 3); tone.set([i / 4, i > 1 ? 1 : 0, t, 0], i * 4) })
  g.setAttribute('size', new InstancedBufferAttribute(size, 3))
  g.setAttribute('tone', new InstancedBufferAttribute(tone, 4))
  m.material = piece(uniforms, /* glsl */ `
    float t = vT.z, flat_ = vT.y; vec3 X = normalize(mat3(modelMatrix) * vec3(1., 0., 0.)), Y = normalize(mat3(modelMatrix) * vec3(0., 1., 0.)), along = flat_ > .5 ? vec3(1., 0., 0.) : vec3(0., 1., 0.);
    oak(vO / t * .8 + vT.x * 20., along, 1., N, base, rough); base *= 1.25; vec3 e = vS * .5 - abs(vO); float front = step(e.z, min(e.x, e.y) + .001);
    float c = (flat_ > .5 ? vO.y : vO.x) / (t * .33), a = (flat_ > .5 ? vO.x : vO.y), far = (flat_ > .5 ? vS.x : vS.y) * .5 - abs(a);
    if (front > .5 && abs(c) < 1. && far > t * .55) { vec4 b = flat_ > .5 ? relief(uBraid, vec2(c * .5 + .5, a / t / 1.32), Y, X, 1.7, N) : relief(uBraid, vec2(c * .5 + .5, a / t / 1.32), X, Y, 1.7, N); base *= .35 + .95 * b.b; ao = .45 + .55 * b.b; }
    // Iron where two beams meet
    float near = flat_ > .5 ? abs(far - t * (vT.x > .6 ? 1.3 : 1.75)) : 9.; if (near < t * .62 && flat_ > .5) { vec3 b2; float r2, m2; iron(vO / t, N, b2, r2, m2); base = b2 * 1.2; rough = r2; metal = m2; vec2 s = vec2(mod(near, t * .5) - t * .25, abs(vO.y) - t * .28); float nail = smoothstep(t * .085, t * .06, length(s)) * front; base *= 1. + nail * .7; N = normalize(N + (X * s.x + Y * s.y) / t * 6. * nail); ao = 1.; }
    ${more}`, { extra })
  m.frustumCulled = false
  m.userData.low = low
  return m
}

// How a sail or a banner stands in the wind. Both the cloth and the picture on it
// follow the same line. vFold: how far it turns away from the light.
const wind = /* glsl */ `uniform float uSway; uniform vec2 uCloth; vec3 blow(vec3 p) { vec2 q = clamp(p.xy / uCloth, -1., 1.); float belly = (1. - q.x * q.x) * (1. - q.y * q.y * .8), a = p.x * .85 + uTime * 1.15 + p.y * .35, b = p.y * 1.1 - uTime * .8; p.z += uSway * (belly * (1. + .05 * sin(uTime * .7)) + .085 * sin(a) * (1. - .6 * q.y) + .04 * sin(b)); vFold = uSway * (-2. * q.x / uCloth.x * (1. - q.y * q.y) + .16 * cos(a)); return p; }`

// The way into a project: its real screen as a painting. It is drawn and painted
// while you watch. Under the pointer the paint gives way to the sharp picture.
// look: how big it is, in metres, whether it is painted on cloth that sways, or
// stands in a door with round corners.
export function createPortal(given, project, shot, step, loadMap, low, { w, h, sway = 0, sx = 1, sy = 1, cloth = false, round = 0, rim = 0, shot: other = null, paints = true, metre = 2.2 }) {
  const group = new Group(), own = { uSway: { value: sway }, uCloth: { value: new Vector2(sx, sy) } }
  const uniforms = { ...given, ...own, uUp: { value: 1 }, uLit: { value: 1 }, map: { value: null }, uPart: { value: new Vector4(0, 0, 1, 1) }, uPaint: { value: null }, uWork: { value: 0 }, uClear: { value: 0 }, uLens: { value: new Vector3(0.5, 0.5, 0) } }
  loadMap(other ? `/work/${project.id}/${other}-s.webp` : shot.medium ?? shot.full, (m) => { uniforms.map.value = m })
  const tall = other ? h / w : shot.h / shot.w, part = Math.min(1, h / w / tall)
  uniforms.uPart.value.set(0, 1 - part, 1, part)
  // The picture keeps its true colours, like the screens in the hall.
  const glass = new Mesh(new PlaneGeometry(w, h, cloth ? 28 : 1, cloth ? 16 : 1), new ShaderMaterial({
    uniforms: { ...uniforms, uSize: { value: new Vector2(w / metre, h / metre) }, uRound: { value: round / metre } }, vertexShader: `varying vec2 vUv; varying float vFold; uniform float uTime; ${wind} void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(blow(position), 1.); }`,
    fragmentShader: `varying vec2 vUv; varying float vFold; uniform sampler2D map, uPaint; uniform vec4 uPart; uniform vec2 uSize; uniform float uUp, uWork, uClear, uLit, uSway, uRound; uniform vec3 uLens; ${noise} ${canvas}
      void main() {
        vec2 size = uSize, at = uPart.xy + vUv * uPart.zw, e = min(vUv, 1. - vUv) * size; if (uRound > 0. && length(max(uRound - e, 0.)) > uRound) discard; vec3 pic = texture2D(map, at, -.7).rgb, c = pic;
        float rough = vnoise(vec3(vUv * size * 3.2, 5.)) - .5, lens = 1. - smoothstep(uLens.z - .22, uLens.z, length((vUv - uLens.xy) * size) + rough * .42), clear = max(uClear, lens * step(.05, uLens.z));
        if (clear < .999) { vec4 p = painted(uPaint, vUv, size); vec3 art = p.a > .01 ? p.rgb : sketched(map, at, vUv, size, uWork * 5.); c = mix(art, pic, clear); }
        c *= mix(vec3(.74, .70, .63), vec3(.80), clear) * mix(.55, 1., smoothstep(0., .10, min(e.x, e.y))) * uLit; if (uSway > 0.) c *= clamp(1. - vFold * 1.5, .55, 1.12) * (.94 + .06 * smoothstep(.0, .02, abs(fract(vUv.x * 7.) - .5))); gl_FragColor = vec4(c, .004);
      }`,
  }))
  glass.renderOrder = 1
  // What the picture is on: striped sailcloth, or a board in the frame of a door
  const back = cloth
    ? new Mesh(new PlaneGeometry(sx * 2, sy * 2, 30, 18).translate(0, 0, -0.05), piece({ ...given, ...own }, 'if (dot(N, V) < 0.) N = -N; vec2 p = vO.xy; float th = vnoise(vec3(p * vec2(24., 5.), 1.)) * .5 + vnoise(vec3(p * vec2(5., 24.), 2.)) * .5, s = abs(fract(p.x / 1.9) - .5); vec2 e = uCloth - abs(p); float edge = min(e.x, e.y); vec3 wool = vec3(.30, .255, .185), dye = uTint * uTint * .16 + vec3(.045, .010, .006); base = mix(wool, dye, smoothstep(.24, .26, s)); if (edge < .34) { base = dye * .7; float k = (abs(p.x) > uCloth.x - .34 ? p.y : p.x), z = abs(fract(k * 1.7) - .5); if (abs(edge - .17) < .10 && z > .22) base = wool; } if (edge < .05) base = wool * .7; base *= .55 + .75 * th; N = normalize(N + mat3(modelMatrix) * vec3(vFold * .9, 0., 0.)); rough = .95;', { extra: 'uniform vec2 uCloth;', declare: 'varying float vFold;', attrs: wind, vary: 'p = blow(p);', more: { side: DoubleSide } }))
    : new Mesh(round ? panel(w + rim * 2, h + rim * 2, 0.5, round + rim).translate(0, 0, -0.29) : new RoundedBoxGeometry(w + 0.2, h + 0.2, 0.3, 1, 0.03).translate(0, 0, -0.2), piece(given, 'bronze(vO * 1.1, .7, N, base, rough, metal); glow = uTint * uOn * .25;'))
  group.add(back, glass)
  const aim = { on: false, x: 0.5, y: 0.5 }
  let work = 0
  return {
    group, uniforms, glass, back, w, h, tall, aim, paints,
    // seen: the picture is where the visitor can see it.
    paint(easel, dt, seen, still) {
      const map = uniforms.map.value, u = uniforms
      glass.visible = Boolean(map)
      if (!map) return
      if (still || !easel || !paints) { u.uClear.value = 1; return }
      if (seen && easel.owner !== group) { easel.start(group, map, [0, 1 - part, 1, part], w / h); work = 0 }
      const mine = easel.owner === group
      u.uPaint.value = easel.texture
      u.uClear.value = !mine ? 1 : work < 1 ? 0 : Math.min(0.94, u.uClear.value + dt * 0.7) // the paint dries, and the picture is sharp
      if (mine && work < 1) { work = Math.min(1, work + dt / 3.1); u.uWork.value = work; easel.paint(Math.max(0, work - 0.10) / 0.90) }
      const to = aim.on ? 1.05 : 0, k = 1 - Math.exp(-dt * 6), l = u.uLens.value
      if (l.z < 0.1) l.set(aim.x, aim.y, l.z)
      l.set(l.x + (aim.x - l.x) * k * 1.6, l.y + (aim.y - l.y) * k * 1.6, l.z + (to - l.z) * k)
      aim.on = false
    },
  }
}
