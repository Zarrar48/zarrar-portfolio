import { AdditiveBlending, CanvasTexture, CircleGeometry, Color, Group, LatheGeometry, Mesh, PlaneGeometry, Scene, ShaderMaterial, SRGBColorSpace, Vector2, Vector3, Vector4 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createFire } from './carve'
import { canvas, Easel } from './easel'
import { noise } from './glsl'
import { many, piece, rnd, timber } from './kit'
import { createLive } from './live'

const WIDE = 10 // width of a desktop screen in the hall
const SLIM = 4.6 // width of a phone
const MID = 17 // the middle of the hall, behind whoever looks
const BEAM = 0.62 // the thickness of a frame


// The inside of a project: a hall of oak and stone. Its real screens hang there as
// paintings, and the one you are using is painted right in front of you.
export function* createStage(renderer, shared, carved, skyDome, loadMap, low, calm) {
  const scene = new Scene()
  scene.add(skyDome)
  const hall = new Group()
  scene.add(hall)
  const tint = { value: new Color() }
  const clip = { value: new Vector3(99, 99, 0) } // what the frame leaves free
  const u = { ...shared, ...carved, uTint: tint, uGrow: { value: 1 }, uScale: { value: 1.7 }, uBurn: { value: 2.6 }, uFire: { value: [new Vector3(-7.5, -1.7, 2.0), new Vector3(7.5, -1.7, 2.0)] } }
  const FLOOR = -6.2, COUNT = low ? 12 : 18
  const pillars = many(new RoundedBoxGeometry(1, 1, 1, 2, 0.04), piece(u, `vec3 A = vec3(0., 1., 0.), X = normalize(mat3(modelMatrix) * vec3(1., 0., 0.)); vec3 e = vS * .5 - abs(vO); bool face_ = e.z < e.x; oak(vO * .42 + vT.x * 30., A, 1., N, base, rough); base *= 1.15; float h = vO.y + vS.y * .5;
    vec3 side = normalize(vec3(-cos(vT.y), 0., sin(vT.y))); float a = face_ ? vO.x : vO.z, w = face_ ? vS.x : vS.z, c = a / (w * .30); if (abs(c) < 1. && h > 1.7 && h < vS.y - 1.) { vec4 b = relief(uBraid, vec2(c * .5 + .5, h / w / .80), side, A, 1.8, N); base *= .32 + 1.0 * b.b; ao = .42 + .58 * b.b; }
    if (h < 1.3 || abs(h - 9.) < .35) { bronze(vO * .7, .55, N, base, rough, metal); ao = 1.; if (h > 8. ) { float q = a / .72, cut = smoothstep(.09, .05, rune(vec2((fract(q) - .5) * 1.4, (h - 9.) / .62), floor(q) + floor(vT.x * 30.))); base *= 1. - .7 * cut; glow = uTint * cut * .5; } } ao *= mix(.4, 1., smoothstep(0., 2.5, h));`), COUNT)
  for (let i = 0; i < COUNT; i++) {
    const a = ((i + 0.5) / COUNT) * Math.PI * 2, far = i % 2 ? 26 : 22.5, tall = 24
    pillars.userData.put(i, (o) => { o.position.set(Math.sin(a) * far, FLOOR + tall / 2, MID - Math.cos(a) * far); o.rotation.y = -a; o.scale.set(2.3, tall, 2.0) })
    pillars.userData.size(i, 2.3, tall, 2.0)
    pillars.userData.tone(i, rnd(i), a, 0, 0)
  }
  const floor = new Mesh(new CircleGeometry(46, low ? 48 : 90).rotateX(-Math.PI / 2), piece(u, `float r = length(vO.xz), a = atan(vO.x, vO.z) / 6.28318; vec3 flat_ = N, Rr = normalize(vec3(vO.x, 0., vO.z)), Tt = normalize(vec3(vO.z, 0., -vO.x)); float ring = floor(r / 2.1), n = 6. + ring * 5., s = a * n + ring * .5, id = hash(vec3(floor(s), ring, 4.)); rock(vO * .5 + id * 7., .4, N, base, rough); N = normalize(mix(flat_, N, .16)); base *= .55 + .7 * id; rough = .30 + .3 * smoothstep(.35, .7, fbm3(vO * .8)); float e = min(min(fract(s), 1. - fract(s)) * 6.28318 * r / n, min(fract(r / 2.1), 1. - fract(r / 2.1)) * 2.1), joint = smoothstep(.07, .03, e); base *= 1. - .75 * joint;
    if (r > 17. && r < 18.6) { vec4 b = relief(uBraid, vec2((r - 17.) / 1.6, a * 50.), Rr, Tt, 1.4, N); vec3 b2, N2 = N; float r2, m2; bronze(vO * .8, .7, N2, b2, r2, m2); float k = smoothstep(.45, .62, b.b); base = mix(base * .7, b2, k); rough = mix(rough, r2, k); metal = k; } float sl = a * 60., k = smoothstep(.075, .04, rune(vec2((fract(sl) - .5) * 1.2, (r - 15.6) / 1.5), floor(sl))); base *= 1. - k * .7; glow = uTint * k * (.10 + .30 * pow(.5 + .5 * sin(uTime * .8 - floor(sl) * .4), 3.));`))
  floor.position.set(0, FLOOR, MID)
  // Fires beside the painting and down the hall
  const hearths = [[-7.5, 1.7], [7.5, 1.7], [-15.5, 10], [15.5, 10]]
  const bowls = many(new LatheGeometry([[0, 1.42], [0.20, 1.45], [0.44, 1.60], [0.56, 1.86], [0.60, 1.86], [0.52, 1.56], [0.26, 1.34], [0.09, 1.28], [0.10, 0.50], [0.20, 0.34], [0.42, 0.22], [0.46, 0]].map(([x, y]) => new Vector2(Math.max(0.0001, x), y)).reverse(), low ? 16 : 30), piece(u, 'iron(vO * 1.6, N, base, rough, metal); base *= 1.2; glow = vec3(2.2, .60, .09) * smoothstep(1.52, 1.84, vO.y) * step(length(vO.xz), .55) * (.4 + .6 * vnoise(vec3(vO.xz * 9., uTime * 1.4)));'), hearths.length)
  hearths.forEach(([x, z], i) => bowls.userData.put(i, (o) => { o.position.set(x, FLOOR, z); o.scale.setScalar(2.3) }))
  const fire = createFire(shared, hearths.map(([x, z]) => [x, FLOOR + 4.05, z, 2.0]))
  hall.add(pillars, floor, bowls, fire.mesh)

  // Oak beams that fit themselves round a picture
  const beamShape = new RoundedBoxGeometry(1, 1, 1, 2, 0.05)
  const createFrame = (t) => {
    const m = many(beamShape.clone(), piece(u, `${timber} base *= 1.15;`), 4)
    m.userData.fit = (w, h) => [[0, h / 2 + t / 2, w + t * 3.4, t, t * 0.8, 0], [0, -h / 2 - t / 2, w + t * 3.4, t, t * 0.8, 0], [-w / 2 - t / 2, 0, t, h + t * 3, t * 0.95, 1], [w / 2 + t / 2, 0, t, h + t * 3, t * 0.95, 1]].forEach(([x, y, a, b, c, axis], i) => { m.userData.size(i, a, b, c); m.geometry.attributes.size.needsUpdate = true; m.userData.tone(i, axis, 1, rnd(i, 7), axis ? 0 : 1); m.userData.put(i, (o) => { o.position.set(x, y, 0); o.scale.set(a, b, c) }) })
    m.userData.fit(10, 6)
    return m
  }
  const frame = createFrame(BEAM)
  frame.visible = false
  hall.add(frame)
  const easel = calm ? null : new Easel(renderer, shared, low, true)

  const geometry = new PlaneGeometry(1, 1)
  const panel = () => {
    const uniforms = { uNoise: shared.uNoise, uGrain: shared.uGrain, map: { value: null }, uSize: { value: new Vector4(WIDE, 6, 0.12, 0) }, uK: { value: 0 }, uDim: { value: 1 }, uTint: tint, uTime: shared.uTime, uFocus: { value: new Vector4(0.5, 0.5, 2, 2) }, uInk: { value: null }, uInkAt: { value: new Vector4() }, uSoft: { value: 0 }, uPaint: { value: easel?.texture ?? null }, uClear: { value: 1 }, uFirst: { value: 0 }, uIn: clip }
    const m = new Mesh(geometry.clone(), new ShaderMaterial({
      uniforms, transparent: true,
      vertexShader: `uniform vec4 uSize; varying vec2 vUv; varying vec3 vAt; void main() { vUv = uv; vec3 p = vec3(position.x * uSize.x, position.y * uSize.y, position.z); vAt = vec3(p.xy + vec2(0., modelMatrix[3].y), uSize.w); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
      fragmentShader: `varying vec2 vUv; uniform sampler2D map, uInk, uPaint; uniform vec4 uSize, uFocus, uInkAt; uniform float uDim, uTime, uSoft, uClear, uFirst, uK; uniform vec3 uTint, uIn; varying vec3 vAt; ${noise} ${canvas}
        void main() {
          vec2 s = uSize.xy; if (uK <= 0. || vAt.z > .5 && (abs(vAt.x) > uIn.x || abs(vAt.y - uIn.z) > uIn.y)) discard;
          vec3 c = texture2D(map, vUv).rgb;
          vec2 w = vec2(vUv.x, (1. - vUv.y) * s.y / s.x);
          if (uInkAt.z > 0.) { vec2 k = (w - uInkAt.xy) / (uInkAt.zw - uInkAt.xy); if (k.x > 0. && k.x < 1. && k.y > 0. && k.y < 1.) { vec4 i = texture2D(uInk, vec2(k.x, 1. - k.y)); c = mix(c, i.rgb, i.a); } }
          vec2 f = max(abs(w - uFocus.xy) - uFocus.zw, 0.); c *= mix(1., .42, smoothstep(0., .10, length(f)) * uSoft);
          // The paint dries from the part that matters outwards, and leaves the true picture.
          float dry = 1.;
          if (uClear < 1.) { float far = length((w - uFocus.xy) * vec2(1., 1.2)) + (fbm3(vec3(w * 9., 2.)) - .5) * .35; dry = smoothstep(0., .16, uClear * 1.9 - far); if (dry < 1.) { vec4 p = painted(uPaint, vUv, s * .8); vec3 art = p.rgb; if (p.a <= .01) { if (uFirst < .5) discard; art = sketched(map, vUv, vUv, s * .8, 1.); } c = mix(art, c, dry); } }
          vec2 e = min(vUv, 1. - vUv) * s; c *= uDim * mix(.62, 1., smoothstep(0., .16, min(e.x, e.y)));
          gl_FragColor = vec4(c, .004);
        }`,
    }))
    // Alpha near 0 tells the final pass to leave these colours alone.
    m.material.transparent = false
    m.frustumCulled = false // the shader gives it its size
    hall.add(m)
    return m
  }
  const main = [panel(), panel()]
  const side = [panel(), panel(), panel(), panel()]
  const spots = [[-14.6, -0.2, 0.80], [14.6, -0.2, -0.80], [-19, 0.6, 1.55], [19, 0.6, -1.55]]
  const small = side.map((m) => { const q = createFrame(0.42); m.add(q); q.position.z = -0.04; return q })
  yield
  side.forEach((m, i) => { const [x, y, r] = spots[i]; m.position.set(x, y, i > 1 ? 14.5 : 4.6); m.rotation.y = r; m.material.uniforms.uDim.value = i > 1 ? 0.34 : 0.46 })

  // Ripple where something was pressed.
  const ripple = new Mesh(new PlaneGeometry(3, 3), new ShaderMaterial({
    uniforms: { uAge: { value: 9 }, uTint: tint }, transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending, premultipliedAlpha: true,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 vUv; uniform float uAge; uniform vec3 uTint; void main() { float r = length(vUv), k = uAge * 1.5; float a = smoothstep(.09, 0., abs(r - k)) * max(1. - k, 0.) + smoothstep(.2, 0., r) * max(1. - uAge * 3., 0.); gl_FragColor = vec4(mix(uTint, vec3(1.), .4) * a * 1.4, 0.); }',
  }))
  ripple.renderOrder = 9
  hall.add(ripple)

  // Paper for the drawing step.
  const paper = document.createElement('canvas')
  paper.width = 1024
  paper.height = 768
  const pen = paper.getContext('2d')
  const ink = new CanvasTexture(paper)
  ink.colorSpace = SRGBColorSpace
  let last = null
  let live = null // a part of the screen that works
  // Gives the drawing back its full sheet, or takes a fitting one for a live part.
  const sheet = (name) => {
    live = name ? createLive(name, paper, low ? 1.1 : 1.6) : null
    if (!name && (paper.width !== 1024 || paper.height !== 768)) { paper.width = 1024; paper.height = 768 }
    ink.dispose() // the size has changed
    ink.needsUpdate = true
  }
  const colours = ['#6b5cff', '#18b6e8', '#ff7a3c', '#111a2e']
  let stroke = 0

  let front = 0
  let shape = { w: WIDE, h: 6 }
  let work = 1 // how far the painting is
  const size = new Vector3(WIDE, 6, 0), goal = size.clone(), from = size.clone()
  const fitted = new Vector3()
  const cache = new Map()
  const drop = (src) => { const m = cache.get(src); cache.delete(src); if (m?.dispose) { m.dispose(); m.image?.close?.() } }
  const load = (src, done) => {
    if (cache.has(src)) { const m = cache.get(src); cache.delete(src); cache.set(src, m); if (m.image) done(m); else m.wait.push(done); return }
    const slot = { wait: [done] }
    cache.set(src, slot)
    loadMap(src, (map) => {
      if (cache.get(src) !== slot) { map.dispose(); map.image?.close?.(); return } // the visitor has left already
      map.generateMipmaps = true
      cache.set(src, map)
      slot.wait.forEach((f) => f(map))
      // Holds on to the few pictures in sight, and lets go of the oldest.
      const used = [...main, ...side].map((m) => m.material.uniforms.map.value)
      for (const [old, m] of cache) { if (cache.size <= 4) break; if (m.image && m !== map && !used.includes(m)) drop(old) }
    })
  }
  const fit = (mesh, shot, width, most = 99) => { const h = Math.min(most, (width * shot.h) / shot.w); mesh.material.uniforms.uSize.value.set(width, h, 0, most < 99 ? 0 : 1); const part = h / ((width * shot.h) / shot.w), a = mesh.geometry.attributes.uv; if (most < 99) { a.setY(0, 1); a.setY(1, 1); a.setY(2, 1 - part); a.setY(3, 1 - part); a.needsUpdate = true } return h }

  const api = {
    scene, hall,
    open(project, colour, others) {
      tint.value.set(colour)
      main.forEach((m) => { m.material.uniforms.uK.value = 0; m.visible = false })
      frame.visible = false
      work = 1
      side.forEach((m, i) => {
        const shot = others[i]
        m.visible = false
        if (shot) load(shot.medium ?? shot.full, (map) => { m.material.uniforms.map.value = map; const w = shot.w < 1000 ? 3.6 : 7.0, h = fit(m, shot, w, 6.4); small[i].userData.fit(w, h); m.material.uniforms.uK.value = 1; m.visible = true })
      })
      sheet(null)
      pen.setTransform(1, 0, 0, 1, 0, 0)
      pen.clearRect(0, 0, 1024, 768)
      stroke = 0
    },
    // Brings a screen to the front. ready() runs when it can be seen.
    show(shot, step, ready) {
      const phone = shot.w < 1000
      const width = phone ? SLIM : WIDE
      load(shot.full, (map) => {
        const next = main[1 - front], old = main[front]
        const same = old.visible && old.material.uniforms.map.value === map
        const m = same ? old : next
        if (!same) {
          fit(m, shot, width)
          m.material.uniforms.map.value = map
          m.material.uniforms.uK.value = 1
          m.material.uniforms.uFirst.value = old.visible ? 0 : 1
          m.material.uniforms.uClear.value = easel ? 0 : 1
          m.visible = true
          m.position.z = 0
          old.position.z = -0.02
          if (easel) { easel.start(api, map, [0, 0, 1, 1], shot.w / shot.h); work = 0 }
          front = 1 - front
        }
        const h = (width * shot.h) / shot.w
        shape = { w: width, h }
        // The picture hangs so that the part it is about is at eye level.
        const y = step.at[1] * width - h / 2
        if (!same) main[front].position.y = y
        shape.y = y
        frame.visible = true
        from.set(size.x, size.y, size.z)
        goal.set(width, h, y)
        if (old.material.uniforms.uK.value <= 0 || !old.visible) from.copy(goal)
        const u = m.material.uniforms
        u.uFocus.value.set(step.at[0], step.at[1], step.at[2] / 2, (step.at[3] ?? step.at[2] * 0.6) / 2)
        u.uSoft.value = step.at[2] < 0.7 ? 1 : 0
        u.uInk.value = ink
        if (api.step !== step) { if (step.live) sheet(step.live); else if (live) sheet(null) }
        if (step.draw || live) u.uInkAt.value.fromArray(step.draw ?? live.region); else u.uInkAt.value.set(0, 0, 0, 0)
        if (live) live.tick(0)
        api.step = step
        ready?.()
      })
    },
    preload: (src) => load(src, () => {}),
    // Gives the memory of every picture back.
    close() { api.step = null; for (const m of [...main, ...side]) { m.visible = false; m.material.uniforms.map.value = null } easel?.free(api); for (const src of [...cache.keys()]) drop(src) },
    // Turns a place on the picture into a place in the hall.
    spot: (x, y, z = 0) => new Vector3((x - 0.5) * shape.w, shape.y + shape.h / 2 - y * shape.w, z),
    get width() { return shape.w },
    press(x, y) { ripple.position.copy(api.spot(x, y, 0.05)); ripple.material.uniforms.uAge.value = 0 },
    // Draws where a ray meets the paper. Returns true while on it.
    draw(ray, down, start) {
      const d = api.step?.draw
      if (!d && !live) return false
      const { origin: o, direction: q } = ray, t = -o.z / q.z
      if (!(t > 0)) return false
      const x = (o.x + q.x * t) / shape.w + 0.5, y = (shape.y + shape.h / 2 - o.y - q.y * t) / shape.w
      if (live) return down ? live.press(x, y, start) : live.over(x, y)
      const k = (x - d[0]) / (d[2] - d[0]), l = (y - d[1]) / (d[3] - d[1])
      if (k < 0 || k > 1 || l < 0 || l > 1) { last = null; return false }
      if (down) {
        if (start) { last = null; stroke++ }
        pen.strokeStyle = colours[stroke % colours.length]
        pen.lineWidth = 11
        pen.lineCap = pen.lineJoin = 'round'
        pen.beginPath()
        pen.moveTo(...(last ?? [k * 1024 - 0.1, l * 768]))
        pen.lineTo(k * 1024, l * 768)
        pen.stroke()
        last = [k * 1024, l * 768]
        ink.needsUpdate = true
      } else last = null
      return true
    },
    free() { live?.free() },
    tick(time, dt, still) {
      if (live?.tick(dt)) ink.needsUpdate = true
      const u = main[front].material.uniforms, old = main[1 - front]
      if (easel && work < 1) { work = Math.min(1, work + dt / 1.5); easel.paint(work) }
      if (u.uClear.value < 1) u.uClear.value = work < 0.62 ? 0 : Math.min(1, u.uClear.value + dt * 1.15)
      if (old.visible && (still || work > 0.8)) { old.visible = false; old.material.uniforms.uK.value = 0 }
      // The frame grows or shrinks to the next picture.
      size.lerp(goal, still || from.equals(goal) ? 1 : 1 - Math.exp(-dt * 5))
      if (Math.abs(size.x - fitted.x) + Math.abs(size.y - fitted.y) > 0.001) { frame.userData.fit(size.x, size.y); fitted.copy(size) }
      frame.position.set(0, size.z, -0.05)
      clip.value.set(size.x / 2 + 0.1, size.y / 2 + 0.1, size.z)
      if (work >= 1 || !easel) main[front].position.y = size.z
      ripple.material.uniforms.uAge.value += dt
      ripple.visible = ripple.material.uniforms.uAge.value < 1
    },
  }
  return api
}
