import { BufferAttribute, CylinderGeometry, LatheGeometry, Mesh, NormalBlending, PlaneGeometry, ShaderMaterial, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { craft } from './carve'
import { noise } from './glsl'
import { rnd } from './kit'

// What lies around the king: the corner of the smith with his coals, bellows, barrel and tools,
// shields and spears on racks, and a woven runner up to the throne. All of it is one mesh.
const OAK = 0, IRON = 1, BRONZE = 2, STONE = 3, HIDE = 4, COAL = 5, WATER = 6, SHIELD = 7
export const COALS = [-1.95, -5.65]

export function createSmithy(citadel, shared, carved, fires, hush, near, low) {
  const parts = [], floor = (x, z) => citadel.ground(x, z)
  // stuff: which way the grain runs, and what it is made of
  const put = (g, kind, { at = [0, 0, 0], turn = [0, 0, 0], grain = [0, 1, 0], frame } = {}) => {
    if (g.index) g = g.toNonIndexed()
    const way = new Vector3(...grain), n = g.attributes.position.count, stuff = new Float32Array(n * 4)
    g.rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]).translate(...at)
    if (frame) { g.rotateY(frame[3]).translate(frame[0], frame[1], frame[2]); way.applyAxisAngle(new Vector3(0, 1, 0), frame[3]) }
    for (let i = 0; i < n; i++) stuff.set([way.x, way.y, way.z, kind], i * 4)
    g.setAttribute('stuff', new BufferAttribute(stuff, 4)); parts.push(g)
  }
  const seg = low ? 8 : 16, block = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, low ? 1 : 2, r), pole = (r, l, r2 = r) => new CylinderGeometry(r2, r, l, low ? 6 : 10)
  const spot = (x, z, turn = 0, sink = 0.02) => [x, floor(x, z) - sink, z, turn]

  // The coals: two rings of rough stones, and the fire bed between them
  const H = spot(...COALS, 0.3)
  for (let c = 0; c < 2; c++) for (let i = 0; i < 9; i++) { const a = ((i + c * 0.5) / 9) * 6.2832, w = 0.36 + 0.05 * rnd(i, c + 1); put(block(w, 0.25 + 0.03 * rnd(i, c + 3), 0.20, 0.045), STONE, { at: [Math.sin(a) * 0.50, 0.12 + c * 0.24, Math.cos(a) * 0.50], turn: [0.05 * (rnd(i, 7 + c) - 0.5), a + 0.10 * (rnd(i, 5 + c) - 0.5), 0], frame: H }) }
  for (let i = 0; i < (low ? 16 : 34); i++) { const a = i * 2.4, r = 0.40 * Math.sqrt((i + 0.5) / (low ? 16 : 34)), s = 0.055 + 0.035 * rnd(i, 11); put(new SphereGeometry(s, 6, 4).scale(1, 0.75, 0.9), COAL, { at: [Math.sin(a) * r, 0.43 + 0.07 * (1 - r / 0.4) + 0.02 * rnd(i, 13), Math.cos(a) * r], turn: [rnd(i, 1) * 3, rnd(i, 2) * 3, 0], frame: H }) }
  put(new CylinderGeometry(0.42, 0.42, 0.04, seg), COAL, { at: [0, 0.40, 0], frame: H })
  // Two irons lie in it
  for (const [a, l] of [[0.9, 0.95], [1.5, 0.80]]) put(pole(0.016, l), IRON, { at: [Math.sin(a) * 0.42, 0.56, Math.cos(a) * 0.42], turn: [1.36, a, 0], frame: H })

  // The bellows on their stand, with the nose in the coals
  { const a = Math.atan2(COALS[0] + 3.02, COALS[1] + 6.35), B = spot(-3.02, -6.35, a), drop = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - 0.62 * Math.max(0, p.getZ(i)) / 0.46)); g.computeVertexNormals(); return g }
    for (const [y, tip] of [[0.40, 0], [0.66, -0.16]]) put(drop(new SphereGeometry(1, seg, 6).scale(0.31, 0.022, 0.46)), OAK, { at: [0, y, 0], turn: [tip, 0, 0], grain: [0, 0, 1], frame: B })
    put(drop(new SphereGeometry(1, low ? 12 : 26, low ? 6 : 12).scale(0.285, 0.145, 0.435)), HIDE, { at: [0, 0.52, 0], turn: [-0.08, 0, 0], frame: B })
    put(pole(0.045, 0.42, 0.020), IRON, { at: [0, 0.43, 0.62], turn: [1.5708, 0, 0], frame: B }); put(pole(0.020, 0.40), OAK, { at: [0, 0.71, -0.58], turn: [1.70, 0, 0], grain: [0, 0, 1], frame: B })
    for (const x of [-0.17, 0.17]) for (const z of [-0.24, 0.20]) put(pole(0.028, 0.42), OAK, { at: [x, 0.20, z], turn: [0, 0, x * 0.4], frame: B }) }

  // A barrel to cool the iron in, and a bucket of coal
  const cask = (F, r, h, water) => { put(new LatheGeometry([[r * 0.87, 0], [r * 0.97, h * 0.25], [r, h * 0.5], [r * 0.97, h * 0.75], [r * 0.88, h], [r * 0.80, h], [r * 0.80, h * 0.6]].map(([x, y]) => new Vector2(x, y)), low ? 12 : 22), OAK, { frame: F }); for (const q of [0.10, 0.36, 0.66, 0.92]) put(new CylinderGeometry(r * (1.012 - 0.55 * (q - 0.5) ** 2), r * (1.012 - 0.55 * (q - 0.5) ** 2), 0.035, low ? 12 : 22, 1, true), IRON, { at: [0, h * q, 0], frame: F }); put(new CylinderGeometry(r * 0.82, r * 0.82, 0.01, seg), water ? WATER : COAL, { at: [0, h * 0.86, 0], frame: F }) }
  cask(spot(1.18, -5.45, 0.4), 0.30, 0.66, true)
  cask(spot(-1.30, -6.45, 1.1), 0.17, 0.30, false)

  // Tools
  const hammer = (F, x, y, size = 1) => { put(pole(0.013, 0.36 * size), OAK, { at: [x, y - 0.20 * size, 0], frame: F }); put(block(0.13 * size, 0.055 * size, 0.055 * size, 0.008), IRON, { at: [x, y, 0], frame: F }) }
  const tongs = (F, x, y) => { for (const k of [-1, 1]) { put(pole(0.008, 0.46, 0.006), IRON, { at: [x + k * 0.028, y - 0.24, 0.004 * k], turn: [0, 0, k * 0.11], frame: F }); put(pole(0.010, 0.12), IRON, { at: [x + k * 0.018, y + 0.03, 0], turn: [0, 0, -k * 0.26], frame: F }) } }
  { const F = spot(-3.05, -4.55, 1.12); for (const x of [-0.72, 0.72]) { put(block(0.10, 1.42, 0.10, 0.018), OAK, { at: [x, 0.70, 0], frame: F }); put(block(0.12, 0.10, 0.46, 0.02), OAK, { at: [x, 0.05, 0], grain: [0, 0, 1], frame: F }) }
    put(block(1.66, 0.09, 0.08, 0.016), OAK, { at: [0, 1.32, 0], grain: [1, 0, 0], frame: F }); put(block(1.48, 0.05, 0.30, 0.012), OAK, { at: [0, 0.46, 0], grain: [1, 0, 0], frame: F })
    const G = [F[0] + Math.sin(F[3]) * 0.07, F[1], F[2] + Math.cos(F[3]) * 0.07, F[3]]
    hammer(G, -0.50, 1.335, 1.1); hammer(G, -0.27, 1.330, 0.85); tongs(G, -0.03, 1.32); tongs(G, 0.20, 1.32); hammer(G, 0.46, 1.340, 1.25)
    for (const x of [-0.54, -0.46, -0.30, -0.24, -0.06, 0.00, 0.17, 0.23, 0.42, 0.50]) put(pole(0.008, 0.13), IRON, { at: [x, 1.298, 0], turn: [1.45, 0, 0], frame: G }) // what they hang on
    for (let i = 0; i < 5; i++) put(block(0.52, 0.035, 0.05, 0.006), IRON, { at: [-0.34 + 0.02 * (i % 2), 0.503 + 0.036 * (i >> 1), (i % 2 - 0.5) * 0.08], turn: [0, 0.08 * (rnd(i, 3) - 0.5), 0], frame: F }); put(new CylinderGeometry(0.09, 0.075, 0.13, seg), BRONZE, { at: [0.44, 0.55, 0], frame: F }) }

  // Shields and spears on both sides of the way
  const shield = (F, x, y, z, lean, r, kind) => {
    const g = new LatheGeometry([[0, 0.075], [0.45, 0.062], [0.80, 0.030], [1, 0], [0.99, -0.012], [0, -0.012]].map(([a, h]) => new Vector2(a * r, h)), low ? 18 : 36), uv = g.attributes.uv, p = g.attributes.position
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / r, p.getZ(i) / r)
    const turn = [Math.PI / 2 - lean, 0, 0], o = { at: [x, y + r * Math.cos(lean), z], turn, frame: F }
    put(g, SHIELD + kind, o); put(new TorusGeometry(r, 0.014, 5, low ? 18 : 36).rotateX(Math.PI / 2), IRON, o); put(new SphereGeometry(0.085, seg, 8, 0, 6.2832, 0, 1.5).scale(1, 0.75, 1).translate(0, 0.062, 0), IRON, o); put(new TorusGeometry(0.088, 0.010, 5, seg).rotateX(Math.PI / 2).translate(0, 0.066, 0), BRONZE, o)
  }
  for (const k of [-1, 1]) {
    const F = spot(k * 4.05, -7.15, -k * 1.02), W = 1.05
    for (const x of [-W, W]) { put(block(0.11, 1.16, 0.11, 0.02), OAK, { at: [x, 0.56, 0], frame: F }); put(new CylinderGeometry(0.02, 0.078, 0.10, 4, 1).rotateY(0.7854), IRON, { at: [x, 1.19, 0], frame: F }) }
    for (const [y, z] of [[0.98, 0], [0.30, 0.05]]) put(block(W * 2 + 0.24, 0.08, 0.07, 0.016), OAK, { at: [0, y, z], grain: [1, 0, 0], frame: F })
    ;[-0.70, 0.01, 0.70].forEach((x, i) => shield(F, x, 0.02, 0.32, 0.26, 0.335 + 0.012 * (i % 2), (i + (k > 0 ? 1 : 0)) % 3))
    for (let i = 0; i < 4; i++) { const x = -0.84 + i * 0.54, lean = 0.13, L = 2.25 + 0.12 * rnd(i, k + 5), side = 0.05 * (rnd(i, k + 8) - 0.5), top = (h) => [x - Math.sin(side) * h, h * Math.cos(lean), -0.36 + h * Math.sin(lean)]
      put(pole(0.017, L), OAK, { at: top(L / 2), turn: [lean, 0, side], frame: F }); put(new CylinderGeometry(0.002, 0.050, 0.26, 4).scale(1, 1, 0.28), IRON, { at: top(L + 0.17), turn: [lean, 0, side], frame: F }); put(new CylinderGeometry(0.050, 0.018, 0.07, 4).scale(1, 1, 0.28), IRON, { at: top(L + 0.005), turn: [lean, 0, side], frame: F }) }
  }

  const uniforms = { ...shared, ...carved, uCourt: fires, uHush: hush, uCoal: { value: new Vector3(COALS[0], floor(...COALS) + 0.62, COALS[1]) } }
  const glow = /* glsl */ `{ vec3 L = uCoal - vP; float d2 = dot(L, L); more += base * vec3(4.6, 1.35, .28) * max(dot(N, L / sqrt(d2)) * .8 + .2, 0.) / (d2 + .30) * (.86 + .14 * sin(uTime * 5.3) * sin(uTime * 3.1)); }`
  const things = new Mesh(mergeGeometries(parts), craft(uniforms, /* glsl */ `
    float k = vStuff.w; vec3 along = normalize(vStuff.xyz);
    if (k < .5) { oak(vO * 2.2, along, close, N, base, rough); float old = fbm3(vO * 2.3 + along * 4.); base = mix(base, vec3(dot(base, vec3(.33))) * vec3(1.06, 1., .92), .35 + .4 * old) * (.40 + .42 * old); base *= mix(.55, 1., smoothstep(.0, .28, vO.y - uFloor)); }
    else if (k < 1.5) { iron(vO * 1.7, N, base, rough, metal); base = mix(base * .55, vec3(.075, .077, .082), .55); rough = max(rough, .48); metal *= .8; }
    else if (k < 2.5) { bronze(vO * 2.4, .3, N, base, rough, metal); base *= .6; }
    else if (k < 3.5) { hewn(vO * 1.5, close, N, base, rough); base *= mix(vec3(.42, .36, .32), vec3(1.), smoothstep(.0, .55, distance(vP.xz, uCoal.xz) - .16 + .3 * vnoise(vO * 6.))); }
    else if (k < 4.5) { float fold = sin(vO.y * 105. + fbm3(vO * 5.) * 5.); base = vec3(.040, .023, .015) * (.45 + .9 * fbm3(vO * 8.)) * (.78 + .22 * fold); N = normalize(N + vec3(0., fold * .28, 0.)); rough = .80; }
    else if (k < 5.5) { float a = vnoise(vO * 19. + vec3(0., -uTime * .22, uTime * .07)), hot = smoothstep(.34, .74, a) * smoothstep(.62, .30, distance(vP.xz, uCoal.xz)); base = vec3(.016); rough = .95; glow = mix(vec3(1.5, .20, .02), vec3(3.6, 1.35, .28), hot) * hot * (.80 + .20 * sin(uTime * 2.1 + vO.x * 9.)) * mix(.35, 1., uHush); }
    else if (k < 6.5) { vec2 w_ = vec2(sin(vO.x * 34. + uTime * 1.3), cos(vO.z * 31. - uTime * 1.1)) * .035; N = normalize(vec3(w_.x, 1., w_.y)); base = vec3(.012, .016, .018); rough = .10; }
    else { // painted boards, worn down to the wood
      vec2 q = vUv; float r = length(q), a = atan(q.y, q.x), board = abs(fract(q.x * 3.5 + .5) - .5); vec3 wood_; float rw; oak(vO * 2.6, along, close, N, wood_, rw);
      vec3 red = vec3(.200, .026, .018), blue = vec3(.022, .062, .088), bone_ = vec3(.360, .300, .205), one = k < 7.5 ? red : k < 8.5 ? blue : vec3(.235, .125, .030), two = k < 8.5 ? bone_ : vec3(.030, .032, .034);
      float part = k < 7.5 ? sign(q.x * q.y) : k < 8.5 ? sign(sin(a * 4. + r * 5.)) : sign(sin(a * 3.) - .15); vec3 paint = mix(one, two, step(0., part)); paint = mix(paint, bone_ * .8, smoothstep(.02, .0, abs(r - .84) - .018));
      float worn = smoothstep(.42, .62, fbm3(vO * 7. + k) + .20 * smoothstep(.75, 1., r)); base = mix(paint * (.75 + .5 * fbm3(vO * 12.)), wood_, worn); rough = mix(.62, rw, worn); base *= smoothstep(.0, .035, board) * .55 + .45; }
    ao = .35 + .65 * smoothstep(.0, .30, vO.y - uFloor); ${glow} ${near} glow *= 1.;`, {
    attrs: 'attribute vec4 stuff;', declare: 'varying vec4 vStuff;', vary: 'vStuff = stuff;', extra: 'uniform vec4 uCourt[4]; uniform float uHush, uFloor; uniform vec3 uCoal;',
  }))
  things.material.uniforms.uFloor = { value: floor(-2, -5.6) }

  // Laid over the ground: it follows every step of it
  const drape = (x0, x1, z0, z1, nx, nz, lift) => { const g = new PlaneGeometry(x1 - x0, z1 - z0, nx, nz).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, floor(p.getX(i), p.getZ(i)) + lift); g.computeVertexNormals(); return g }
  const runner = new Mesh(drape(-0.74, 0.74, -10.9, -6.05, low ? 4 : 8, low ? 40 : 90, 0.022), craft(uniforms, /* glsl */ `
    vec2 q = vec2(abs(vUv.x - .5) * 2., vUv.y * 4.85); float fringe = vnoise(vec3(vUv.x * 150., 1., 1.)); if (min(q.y, 4.85 - q.y) < .10 * step(.42, fringe)) discard;
    float thread = sin(vUv.x * 620.) * sin(q.y * 400.) * .5 + .5, worn = fbm3(vec3(vO.xz * 1.6, 2.)) * smoothstep(.75, .1, q.x), cell = q.y * 1.65, row = floor(cell); vec2 c = vec2(q.x * .74, (fract(cell) - .5) / 1.65);
    float rhomb = abs(c.x) * 1.25 + abs(c.y) * 1.7; vec3 red = vec3(.088, .012, .010), gold = vec3(.205, .125, .046), night = vec3(.013, .016, .024);
    base = red; base = mix(base, night, smoothstep(.02, .0, rhomb - .40)); base = mix(base, gold, smoothstep(.012, .0, abs(rhomb - .40) - .012)); base = mix(base, red * 1.5, smoothstep(.02, .0, rhomb - .22)); base = mix(base, gold, smoothstep(.012, .0, abs(rhomb - .10) - .012));
    base = mix(base, night, smoothstep(.0, .01, q.x - .80)); base = mix(base, gold, smoothstep(.014, .0, abs(q.x - .80) - .010) + smoothstep(.014, .0, abs(q.x - .95) - .010) + smoothstep(.02, .0, abs(q.x - .875) + abs(fract(q.y * 9.) - .5) * .12 - .035));
    float dust = smoothstep(.42, .70, fbm3(vec3(vO.xz * 2.3, 7.)) + .10 * smoothstep(-8., -6., vO.z)); base *= (.50 + .6 * thread * close + .35 * fbm3(vO * 9.)) * (1. - .45 * worn); base = mix(base, vec3(.085, .080, .074), dust * .55); N = normalize(N + vec3(sin(vUv.x * 620.), 0., cos(q.y * 400.)) * .10 * close); rough = .96; ${near}`, { extra: 'uniform vec4 uCourt[4]; uniform float uHush;' }))
  // Soot around the anvil and the coals, and the shadow under everything that stands there
  const soot = new Mesh(drape(-4.9, 4.9, -8.3, -2.6, low ? 26 : 52, low ? 16 : 32, 0.012), new ShaderMaterial({
    uniforms: { uHush: hush }, transparent: true, depthWrite: false, blending: NormalBlending, polygonOffset: true, polygonOffsetFactor: -1,
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vW; ${noise} float spot(vec2 at, float r, float soft) { return smoothstep(r + soft, r * .5, distance(vW.xz, at)); }
      float bar(vec2 at, float turn, vec2 s, float soft) { vec2 d = vW.xz - at; float c = cos(turn), n = sin(turn); d = abs(vec2(d.x * c - d.y * n, d.x * n + d.y * c)) - s; return smoothstep(soft, -soft * .4, max(d.x, d.y)); }
      void main() { float n = fbm3(vec3(vW.xz * 1.7, 3.)), a = .58 * spot(vec2(0., -4.4), .75, 1.5 * n + .5) + .50 * spot(vec2(${COALS.join(', ')}), .80, 1.1 * n + .5);
        a = max(a, .72 * spot(vec2(1.18, -5.45), .33, .16)); a = max(a, .7 * spot(vec2(-1.30, -6.45), .19, .12)); a = max(a, .7 * bar(vec2(-3.02, -6.35), ${Math.atan2(COALS[0] + 3.02, COALS[1] + 6.35).toFixed(3)}, vec2(.24, .42), .18)); a = max(a, .62 * bar(vec2(-3.05, -4.55), 1.12, vec2(.86, .20), .16));
        a = max(a, .66 * bar(vec2(4.05, -7.15), -1.02, vec2(1.16, .40), .20)); a = max(a, .66 * bar(vec2(-4.05, -7.15), 1.02, vec2(1.16, .40), .20)); gl_FragColor = vec4(.006, .005, .005, a * mix(.75, 1.1, n)); }`,
  }))
  soot.renderOrder = 1
  return { list: [things, runner, soot], flame: [COALS[0], floor(...COALS) + 0.44, COALS[1], 0.34] }
}
