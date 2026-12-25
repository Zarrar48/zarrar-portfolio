import { Color, PerspectiveCamera, Raycaster, Scene, SRGBColorSpace, StaticDrawUsage, Texture, TextureLoader, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget } from 'three'
import { place, placeAt } from '../data/route'
import { getShots } from '../data/shots'
import { stories } from '../data/stories'
import { stopY, wideQuery } from '../hooks'
import { createArmour } from './armour'
import { createAtlas } from './atlas'
import { createBeacon } from './beacon'
import { paintCarvings } from './carve'
import { poses } from './arms'
import { createCitadel } from './citadel'
import { createCourier } from './courier'
import { bake } from './cube'
import { Easel } from './easel'
import { createForge } from './forge'
import { uNoise } from './glsl'
import { Hole } from './hole'
import { ENV } from './light'
import { loadModels } from './models'
import { createPlaces, EMBER, realmAt, RUNE, v } from './places'
import { Post, Screen } from './post'
import { createRaven } from './raven'
import { FLOOR, Realm } from './realm'
import { createRoad, eyeOn } from './road'
import { casts, Shadow } from './shadow'
import { createSignal } from './signal'
import { createDust, createSky, loadSky } from './sky'
import { createStage } from './stage'
import { createPath, legsOf } from './path'
import { createCanopy, createTree } from './tree'
import { sound } from '../sound'

const FOV = 36
const half = Math.tan((FOV * Math.PI) / 360)
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const lerp = (a, b, k) => a + (b - a) * k
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt))
const round = (az, el, r = 1) => v(Math.sin(az) * Math.cos(el) * r, Math.sin(el) * r, Math.cos(az) * Math.cos(el) * r)

// Where the seven realms hang on the first screen: across, up, size. And where
// the tree stands that carries them.
const cluster = {
  wide: { at: [[0.10, 0.60, 0.085], [0.77, 0.62, 0.105], [0.90, -0.10, 0.09], [0.33, 0.80, 0.055], [0.57, 0.86, 0.06], [-0.13, 0.36, 0.05], [0.73, -0.50, 0.06]], foot: [1.16, -1.7], fork: [1.02, 0.42] },
  tall: { at: [[-0.58, 0.27, 0.15], [0.18, 0.21, 0.15], [0.66, 0.36, 0.13], [-0.14, 0.41, 0.10], [-0.80, 0.42, 0.10], [0.72, 0.05, 0.10], [-0.78, 0.0, 0.10]], foot: [1.5, -1.3], fork: [1.22, 0.24] },
}

export async function createUniverse({ canvas, tags, projects, skills, services, jobs, icons, still, onProgress, onStop, onLayer, onWorld, onSkill, onHot, onLit, onStep, play = () => {} }) {
  const coarse = matchMedia('(pointer: coarse)').matches
  const low = coarse || innerWidth < 760 || (navigator.hardwareConcurrency ?? 8) < 5
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', depth: false })
  renderer.debug.checkShaderErrors = Boolean(import.meta.env.DEV)
  let dead = false
  const total = projects.length * 2 + 14
  let made = 0
  const pause = () => new Promise((r) => { setTimeout(r, 0) })
  const step = async (name) => { made++; onProgress?.(Math.min(0.97, made / total), name); await pause(); if (dead) throw new Error('closed') }

  const loader = new TextureLoader()
  // Pictures are unpacked away from the page's own thread, and the unpacked copy
  // is let go as soon as the graphics card has it.
  const grab = async (src) => {
    try {
      const answer = await fetch(src)
      if (!answer.ok) return null
      const image = await createImageBitmap(await answer.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
      const map = new Texture(image)
      map.flipY = false
      map.userData.wide = image.width
      map.onUpdate = () => image.close()
      map.needsUpdate = true
      return map
    } catch { return loader.loadAsync(src).catch(() => null) }
  }
  const loadMap = async (src, done) => {
    const map = await grab(src) ?? (/-m\.webp$/.test(src) ? await grab(src.replace(/-m\.webp$/, '.webp')) : null) // no small copy: takes the full one
    if (!map) return
    map.colorSpace = SRGBColorSpace
    map.anisotropy = low ? 4 : 12
    done(map)
  }

  const modelsLoading = loadModels('/models.bin')
  const skyLoading = loadSky(renderer, low)

  const screen = new Screen(renderer)
  const post = new Post(renderer, screen)
  const scene = new Scene()
  const camera = new PerspectiveCamera(FOV, 1, 0.08, 1400)
  const sky = createSky(await skyLoading, low)
  scene.add(sky.dome)
  await step('')
  const shared = {
    uNoise, uTime: { value: 0 }, uEnv: { value: bake(renderer, 128, ENV, {}, true).texture }, uKeyDir: { value: v(0, 0, 1) }, uKeyCol: { value: new Color() }, uRimDir: { value: v(0, 0, -1) }, uRimCol: { value: new Color() },
    uAmb: { value: new Color(0.6, 0.6, 0.6) }, uHaze: { value: new Color() }, uDense: { value: 0.02 },
  }
  const shade = new Shadow(renderer, shared, low)
  // Two canvases for the frames on the tree, so one can dry while the next is painted.
  const easels = still ? [null, null] : [0, 1].map(() => new Easel(renderer, shared, low))
  const carved = { uBraid: { value: null }, uDoor: { value: null } }
  const dust = createDust(low ? 180 : 420)
  scene.add(dust.points)
  const hole = new Hole(sky, low)
  hole.uniforms.uHot.value.set(EMBER[0])
  hole.uniforms.uWarm.value.set(EMBER[1])
  hole.uniforms.uCold.value.set(EMBER[2])
  scene.add(hole.quad)

  const models = await modelsLoading
  const citadel = createCitadel(models, shared, low)
  const { face } = citadel
  const photo = await grab('/face.webp')
  if (photo) {
    photo.colorSpace = SRGBColorSpace
    photo.anisotropy = 8
    face.uniforms.uFace.value = photo
    face.uniforms.uPhoto.value = 1
  }
  const signal = createSignal(icons, low)
  loader.load('/me.webp', (map) => { if (!dead) signal.face(map.image); map.dispose() })
  scene.add(signal.points)
  scene.add(citadel.group)

  // The parts that arrive while the king is already on screen.
  const planets = []
  let forge = null
  let armour = null
  let road = null
  let raven = null
  let beacon = null
  let courier = null
  let tree = null
  let path = null // the hanging way between the realms
  let canopy = null
  const forgeAt = v(2.35, citadel.ground(2.35, 1.0), 1.0)
  const BOWL = 0.84
  const bowlAt = [citadel.ground(-0.95, 0.30), citadel.ground(-0.74, 0.40)]
  const spare = new WebGLRenderTarget(8, 8)
  // Gets something ready to be shown: its shaders and buffers are made now, so
  // nothing stutters when the visitor reaches it.
  // One new surface goes in per frame, so the king keeps moving meanwhile.
  const beat = () => new Promise((r) => { const late = setTimeout(r, 40); requestAnimationFrame(() => { clearTimeout(late); r() }) })
  const feed = async (object, paced) => {
    casts(object)
    const made = new Set()
    const parts = []
    object.traverse((o) => { if (o.material && !parts.some((q) => q.material === o.material)) parts.push(o) })
    for (const part of parts) {
      if (dead) break
      const before = renderer.info.programs.length
      renderer.setRenderTarget(spare)
      renderer.compile(part, camera, scene).forEach((m) => made.add(m))
      renderer.setRenderTarget(null)
      if (paced && renderer.info.programs.length > before) await beat()
    }
    return made
  }
  let line = Promise.resolve()
  const begin = (object, paced = true) => (line = line.then(() => feed(object, paced)))
  // Asking is slow while the card is busy, so only the next one is asked for.
  const built = async (materials) => {
    for (const material of materials) {
      const { currentProgram } = renderer.properties.get(material)
      while (currentProgram && !currentProgram.isReady()) { await new Promise((r) => { setTimeout(r, 24) }); if (dead) break }
    }
    if (dead) throw new Error('closed')
  }
  const prepare = async (object, making = begin(object)) => {
    await built(await making)
    const hidden = []
    object.traverse((o) => { hidden.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false })
    renderer.setRenderTarget(spare)
    renderer.render(object, camera)
    renderer.setRenderTarget(null)
    for (const [o, visible, culled] of hidden) { o.visible = visible; o.frustumCulled = culled }
    await pause()
  }
  // Shapes that never change again: the graphics card has them, so the page can
  // let go of its own copy. Their size is kept, to know when they are in view.
  const shed = (object) => object.traverse(({ geometry: g }) => {
    if (!g?.attributes.position || g.attributes.position.count < 300 || g.userData.shed) return
    g.userData.shed = true
    if (!g.boundingSphere) g.computeBoundingSphere()
    if (!g.boundingBox) g.computeBoundingBox()
    for (const a of [g.index, ...['position', 'normal', 'uv', 'extra', 'side', 'deck'].map((n) => g.attributes[n])]) if (a?.array && !a.isInterleavedBufferAttribute && a.usage === StaticDrawUsage) a.array = new a.array.constructor(0)
  })
  // While loading, everything is handed to the graphics card at once and
  // collected in order afterwards, instead of each part waiting for the last.
  const waiting = []
  const queue = (object, name, then) => waiting.push({ object, name, then, made: begin(object) })
  const add = (object, name, then) => queue(object, name, () => { object.visible = false; scene.add(object); then?.() })
  await prepare(citadel.group, begin(citadel.group, false))

  const places = createPlaces({ projects, jobs, forge: { middle: forgeAt.clone().add(v(0, 1.95, 0)) }, eyes: v(-2.45, 2.12, 1.04) })

  /* The page decides the route: every [data-stop] has its own view. */
  let stops = []
  let wide = true
  let W = 1
  let H = 1
  let grown = 0
  const first = { service: -1, skill: -1, job: -1, guide: -1, contact: -1 }
  let sharp = Math.min(devicePixelRatio, low ? 1.35 : 1.5, Math.sqrt((low ? 1.1e6 : 2.8e6) / (innerWidth * innerHeight)))
  let share = low ? 0.55 : 0.8
  const heroFrame = { at: v(0, 0, 0), right: v(1, 0, 0), up: v(0, 1, 0) }
  const HERO_DEPTH = 30
  const heroSpot = (x, y, deep = 0) => heroFrame.at.clone().addScaledVector(heroFrame.right, x * HERO_DEPTH * half * (W / H)).addScaledVector(heroFrame.up, y * HERO_DEPTH * half).add(v(0, 0, deep))
  const growCanopy = () => {
    if (!tree || Math.abs(grown - W / H) < 0.09) return
    grown = W / H
    if (canopy) { scene.remove(canopy.mesh); canopy.dispose() }
    const c = cluster[wide ? 'wide' : 'tall']
    canopy = createCanopy(shared, { foot: heroSpot(...c.foot, 6), fork: heroSpot(...c.fork, 5).toArray(), at: c.at.map(([x, y, s]) => { const size = (s * HERO_DEPTH * half * (wide ? 1 : (W / H) * 1.1)) / 5; return heroSpot(x, y, 0).addScaledVector(heroFrame.up, (FLOOR - 4.75) * size) }) }, low)
    scene.add(canopy.mesh)
  }
  const measure = () => {
    W = canvas.clientWidth
    H = canvas.clientHeight
    wide = matchMedia(wideQuery).matches
    const w = Math.round(W * sharp), h = Math.round(H * sharp)
    renderer.setPixelRatio(1)
    renderer.setSize(w, h, false)
    post.size(w, h)
    hole.resize(w, h, share / Math.max(1, sharp * 0.9))
    camera.aspect = W / H
    stops = [...document.querySelectorAll('[data-stop]')].map((el) => ({ y: stopY(el), ...places.view(el.dataset.stop, Number(el.dataset.n ?? 0), { wide, aspect: W / H, half }) }))
    for (const k of Object.keys(first)) first[k] = stops.findIndex((s) => s.kind === k)
    const a = stops[0]
    const back = round(a.az, a.el).negate()
    heroFrame.right.crossVectors(back, v(0, 1, 0)).normalize()
    heroFrame.up.crossVectors(heroFrame.right, back)
    heroFrame.at.copy(a.c).addScaledVector(back, HERO_DEPTH - a.dist)
    growCanopy()
  }
  measure()
  const watcher = new ResizeObserver(measure)
  watcher.observe(document.body)
  addEventListener('resize', measure)

  const where = () => {
    const y = scrollY
    let i = 0
    while (i < stops.length - 1 && y > stops[i + 1].y) i++
    if (i >= stops.length - 1) return stops.length - 1
    return i + smooth(0.12, 0.88, clamp((y - stops[i].y) / Math.max(1, stops[i + 1].y - stops[i].y)))
  }

  /* Pointer */
  const mouse = new Vector2()
  const lean = new Vector2()
  const ray = new Raycaster()
  let hold = null
  let visit = null // the project somebody is inside of
  const hit = v(0, 0, 0)
  const aim = (e) => { mouse.set((e.clientX / W) * 2 - 1, 1 - (e.clientY / H) * 2); ray.setFromCamera(mouse, camera) }
  const ball = (centre, r) => {
    const o = ray.ray.origin.clone().sub(centre), b = o.dot(ray.ray.direction), q = b * b - o.dot(o) + r * r
    if (q < 0 || -b + Math.sqrt(q) < 0) return null
    return hit.copy(ray.ray.direction).multiplyScalar(-b - Math.sqrt(q)).add(ray.ray.origin)
  }
  const at = () => stops[Math.round(now)]
  // The visitor follows the page at a walk: soft at both ends, about two and a half
  // seconds from one place to the next. Only who is far behind goes faster.
  const follow = (goal, dt) => {
    const d = goal - now, most = Math.max(0.42, (Math.abs(d) - 0.9) * 1.5)
    walk += (Math.max(-most, Math.min(most, d * 2.6)) - walk) * (1 - Math.exp(-dt * 6))
    const next = now + walk * dt
    if ((goal - next) * d <= 0) { walk = 0; return goal }
    return next
  }
  const settled = () => entered && Math.abs(now - Math.round(now)) < 0.35
  // The hanging screen of a project
  const onScreenOf = (w) => w.planet.up < 0.05 && w.planet.screens.some(onOne)
  const onOne = (q) => { const o = q.group.worldToLocal(ray.ray.origin.clone()), d = q.group.worldToLocal(ray.ray.origin.clone().add(ray.ray.direction)).sub(o), t = -o.z / d.z; const x = o.x + d.x * t, y = o.y + d.y * t; if (t > 0 && !coarse && Math.abs(x) < q.w / 2 && Math.abs(y) < q.h / 2) Object.assign(q.aim, { on: true, x: x / q.w + 0.5, y: y / q.h + 0.5 }); return t > 0 && Math.abs(x) < q.w / 2 + 0.5 && Math.abs(y) < q.h / 2 + 0.5 }
  const small = () => { let best = null, far = 1e9; for (const w of planets) { if (!w.planet.group.visible) continue; const p = ball(w.planet.group.position, w.planet.radius * w.planet.group.scale.x * 1.35); if (p && p.distanceTo(camera.position) < far) { far = p.distanceTo(camera.position); best = w } } return best }
  const temp = v(0, 0, 0)
  const flat = new Vector2()
  const onScreen = (p) => { temp.copy(p).project(camera); return flat.set((temp.x - mouse.x) * W * 0.5, (temp.y - mouse.y) * H * 0.5).length() }
  const layerUnder = (w) => { if (w.planet.open < 0.6) return -1; let best = -1, near = Math.min(110, H * 0.13); w.project.layers.forEach((_, i) => { const d = onScreen(w.planet.spot(i, spot)); if (d < near) { near = d; best = i } }); return best }
  // The raven has tricks. Each has its own sound.
  const playRaven = (name) => {
    const done = raven.trick(name)
    if (done === 'flap') { play('wings', 9, 0.4); raven.say(0.5); setTimeout(() => sound.caw(1), 500) } else if (done === 'ruffle') play('brush'); else if (done === 'hop') [0.52, 0.99, 1.46].forEach((s) => setTimeout(() => play('knock', 0.10), s * 1000)); else if (done === 'bow') setTimeout(() => { raven.say(0.6); play('caw', 1) }, 1300); else { raven.say(0.4); play('knock', 0.08) }
  }
  let hovered = null
  const chest = v(0, 1.35, 0)

  const target = () => { // what is under the pointer
    if (!settled()) return null
    const s = at()
    if (s.world >= 0) {
      const w = planets[s.world]
      if (!w) return null
      const part = s.kind === 'inside' ? layerUnder(w) : -1
      if (part >= 0) return { cursor: 'pointer', click: () => onLayer(w.id, part), w }
      if (onScreenOf(w)) return { cursor: 'pointer', click: () => onStep(w.id), w }
      return ball(w.planet.group.position, w.planet.radius * 1.05) && { cursor: 'grab', click: () => w.planet.poke(), w }
    }
    if (s.kind === 'skill' && armour) {
      const p = armour.kit[s.n]
      let best = null, far = 1e9
      for (const t of armour.list) { if (t.k !== s.n || t.s < 0.5) continue; const q = ball(t.at, t.size * 0.68); if (q && q.distanceTo(camera.position) < far) { far = q.distanceTo(camera.position); best = t } }
      if (best) return { cursor: 'pointer', click: () => onSkill(s.n, best.i), piece: p }
      return ball(p.hold.position, p.r * 1.2) && { cursor: 'grab', piece: p }
    }
    // The king answers when he is tapped.
    if (s.kind !== 'hall' && s.kind !== 'job' && citadel.group.visible && ball(chest, 0.62)) return { cursor: 'pointer', orbit: s.kind === 'service', click: () => { pulse = 1; play('stone', 0); dispatchEvent(new CustomEvent('king')) } }
    if (s.kind === 'service') return { cursor: 'grab', orbit: true, click: () => forge?.strike() }
    if (s.kind === 'hall' && road) {
      let best = -1, near = Math.min(130, H * 0.15)
      road.names(s.n).forEach(([, p], i) => { const d = onScreen(p); if (d < near) { near = d; best = i } })
      const middle = ball(s.c, 2.6)
      return best >= 0 || middle ? { cursor: 'pointer', orbit: true, click: () => { road.poke(s.n, best); shake = still ? 0 : 0.12; play('stone', Math.max(0, best)) } } : { cursor: 'grab', orbit: true }
    }
    const w = small()
    if (w) return { cursor: 'pointer', click: () => onWorld(w.id), name: w }
    if (s.kind === 'job') return { cursor: 'grab', orbit: true }
    if (s.kind === 'guide') return ball(raven?.eyes ?? hit, 0.55) && { cursor: 'pointer', click: () => playRaven() }
    return { cursor: '', click: () => { pulse = 1; shake = still ? 0 : 0.6; play('stone', 0) } }
  }
  let orbit = 0
  let orbitPush = 0

  const move = (e) => {
    moved = performance.now()
    aim(e)
    if (e.pointerType !== 'touch') lean.copy(mouse)
    if (!hold) { const t = target(); hovered = t?.name ?? null; canvas.style.cursor = t?.cursor ?? ''; return }
    const dx = e.clientX - hold.x, dt = Math.max(0.008, (e.timeStamp - hold.t) / 1000)
    hold.far = Math.max(hold.far, Math.hypot(e.clientX - hold.sx, e.clientY - hold.sy))
    const spin = dx * 0.0065
    const push = (o) => { o.push = lerp(o.push, spin / dt, 0.4) }
    if (hold.w) { hold.w.planet.turn += spin; push(hold.w.planet) } else if (hold.piece) { hold.piece.spin += spin; push(hold.piece) } else if (hold.orbit) { orbit -= spin * 0.6; orbitPush = lerp(orbitPush, (-spin * 0.6) / dt, 0.4) }
    Object.assign(hold, { x: e.clientX, t: e.timeStamp })
  }
  const down = (e) => {
    if (visit) return
    moved = performance.now()
    aim(e)
    const t = target()
    if (!t) return
    hold = { ...t, x: e.clientX, sx: e.clientX, sy: e.clientY, t: e.timeStamp, far: 0 }
    if (hold.w) hold.w.planet.held = true
    if (hold.piece) hold.piece.held = true
    canvas.setPointerCapture?.(e.pointerId)
    if (t.cursor === 'grab') canvas.style.cursor = 'grabbing'
  }
  const up = (e) => {
    const h = hold
    hold = null
    if (!h) return
    if (h.w) h.w.planet.held = false
    if (h.piece) h.piece.held = false
    canvas.style.cursor = ''
    if (h.far < 7 && e.type === 'pointerup') h.click?.()
  }
  canvas.addEventListener('pointermove', move)
  // If the device takes the graphics card away and gives it back, start afresh.
  const again = () => location.reload()
  canvas.addEventListener('webglcontextrestored', again)
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)
  const drift = (e) => { moved = performance.now(); if (e.pointerType !== 'touch' && e.target !== canvas) { lean.set((e.clientX / W) * 2 - 1, 1 - (e.clientY / H) * 2); hovered = null } }
  addEventListener('pointermove', drift)

  /* Names that float next to things in the scene. */
  const names = Array.from({ length: 10 }, () => { const b = document.createElement('b'); tags.append(b); return { b, text: null, shown: false, push: 0 } })
  let placed = []
  let words = [] // where the words of this stop are: names step aside there
  let measured = 0
  const project2 = v(0, 0, 0)
  const label = (i, text, p, on, dy = 0) => {
    const n = names[i]
    project2.copy(p).project(camera)
    const left = (project2.x * 0.5 + 0.5) * W, top = (0.5 - project2.y * 0.5) * H + dy + n.push, reach = (text?.length ?? 0) * 3.7 + 6
    const show = Boolean(text) && project2.z < 1 && Math.abs(project2.x) < 1.2 && Math.abs(project2.y) < 1.3 && !words.some((o) => left + reach > o.left && left - reach < o.right && top + 26 > o.top && top < o.bottom)
    if (show !== n.shown) { n.shown = show; n.b.className = show ? 'show' : '' }
    if (!show) return
    if (text !== n.text) { n.text = text; n.b.textContent = text }
    n.b.classList.toggle('on', on)
    // Names that would cover each other move apart.
    // They stay on the screen, and below the header.
    const half = text.length * 3.7 + 12, x = clamp((project2.x * 0.5 + 0.5) * W, half + 8, Math.max(half + 8, W - half - 8)), y = Math.max(wide ? 82 : 70, (0.5 - project2.y * 0.5) * H + dy)
    let push = 0
    for (let tries = 0; tries < 6; tries++) { const other = placed.find((o) => Math.abs(o.x - x) < o.half + half && Math.abs(o.y - y - push) < 28); if (!other) break; push = other.y + 28.5 - y }
    placed.push({ x, y: y + push, half })
    n.push += (push - n.push) * 0.16
    n.b.style.transform = `translate(${x}px, ${y + n.push}px) translate(-50%, 0)`
  }
  const unlabel = (from) => {
    placed = []
    if (wide && performance.now() - measured > 400) { measured = performance.now(); words = [...document.querySelectorAll('.stop.now :is(.head, .side) > *')].map((el) => el.getBoundingClientRect()).filter((o) => o.width) } else if (!wide) words = []
    for (let i = from; i < names.length; i++) if (names[i].shown) { names[i].shown = false; names[i].b.className = '' }
  }

  /* Every frame */
  let now = where()
  let entered = false
  let complete = false // everything is here
  let intro = 1
  let wake = 0
  let time = 0
  let shown = -1
  let dive = 0 // 0 outside, 1 inside a project
  let ticks = 0
  let slow = 0
  let counted = 0
  let palm = 0
  let pulse = 0
  let shake = 0
  let carried = false // on the Bifrost
  let between = false // on the way from one stop to the next
  let faded = 0
  let walk = 0 // how fast the visitor goes from stop to stop
  let hop = null // a long trip through the mist
  // Tells the page which name to cut into the mist: the id of a place, 'tree', or nothing.
  let crossing = null, heading = 1
  const cross = (id) => { if (id === crossing) return; crossing = id; document.documentElement.classList.toggle('adrift', Boolean(id)); dispatchEvent(new CustomEvent('cross', { detail: id })) }
  const placeNear = (y) => { let best = 0; stops.forEach((s, i) => { if (Math.abs(s.y - y) < Math.abs(stops[best].y - y)) best = i }); return placeAt(best).id }
  let atlas = null
  const map = { on: false, az: 0.2, el: 0.12, zoom: 1, push: 0, pick: null, at: v(0, 0, 0), dist: 0, first: true, pin: null, moved: 0 }
  let before = 0
  let moved = 0
  const landed = projects.map(() => false)
  const away = projects.map(() => (still ? 0 : 1))
  const eye = v(0, 0, 0)
  const was = v(0, 0, 0)
  const centre = v(0, 0, 0)
  const ahead = v(0, 0, 0)
  const UP = v(0, 1, 0)
  const speed = v(0, 0, 0)
  const spot = v(0, 0, 0)
  const lag = new Vector2()
  const gaze = new Vector2()
  const tint = new Color()
  const look = { at: v(0, 0, 0), eye: v(0, 0, 20), yaw: 0, first: true }
  const ice = new Color(RUNE)
  const glow = new Color()

  const lights = (a, b, k) => {
    shared.uKeyDir.value.lerpVectors(a.key, b.key, k).normalize()
    shared.uRimDir.value.lerpVectors(a.rim, b.rim, k).normalize()
    shared.uKeyCol.value.copy(a.keyCol).lerp(b.keyCol, k)
    shared.uRimCol.value.copy(a.rimCol).lerp(b.rimCol, k)
    const u = sky.uniforms
    u.uTop.value.copy(a.sky.top).lerp(b.sky.top, k)
    u.uLow.value.copy(a.sky.low).lerp(b.sky.low, k)
    u.uGlow.value.copy(a.sky.glow).lerp(b.sky.glow, k)
    u.uVeins.value = lerp(a.veins, b.veins, k)
    u.uDance.value = time * 0.35
    shared.uHaze.value.copy(u.uLow.value).multiplyScalar(0.12)
    shared.uAmb.value.setScalar(lerp(a.amb, b.amb, k))
    dust.uniforms.uTint.value.copy(u.uGlow.value).lerp(tint.set('#e6ebf0'), 0.35)
  }

  const inHall = (dt) => {
    const s = visit.step
    const phone = s && visit.shot.w < 1000
    camera.fov = 38
    camera.near = 0.2
    camera.clearViewOffset()
    camera.aspect = W / H
    if (s) {
      const tan = Math.tan((38 * Math.PI) / 360), aspect = W / H
      let [cx, cy, w] = s.at
      let h = s.at[3] ?? w * 0.6
      // The whole picture first, then the part the caption talks about.
      const whole = time < visit.since + 1.7 && !visit.held
      if (whole) { const tall = visit.shot.h / visit.shot.w; w = phone ? 1.4 : 1.2; cx = 0.5; h = tall + (phone ? 0.34 : 0.17); cy = tall / 2 }
      if (!whole && !phone && aspect < 1) { w *= Math.max(0.6, aspect * 1.25); h = w * 0.9; if (s.tap && !s.skip) { cx = lerp(cx, s.tap[0], 0.55); cy = lerp(cy, s.tap[1], 0.35) } cx = clamp(cx, w / 2 - 0.02, 1 - w / 2 + 0.02) }
      const unit = stage.width
      const top = W >= 900 ? 92 : 78, foot = W >= 900 ? 134 : 204, room = Math.max(0.4, (H - top - foot) / H)
      const dist = Math.max((w * unit) / 2 / (tan * aspect * 0.94), (h * unit) / 2 / (tan * room)) * 1.04
      const p = stage.spot(cx, cy), n = stage.spot(cx, cy, 1).sub(p)
      const down = (dist * tan * (foot - top)) / H
      p.y -= down
      const goal = p.clone().addScaledVector(n, dist * (1 + (1 - visit.k) * 0.9))
      const rate = still || look.first ? 1e3 : 2.6
      look.at.lerp(p, 1 - Math.exp(-rate * dt))
      look.eye.lerp(goal, 1 - Math.exp(-rate * dt))
      look.first = false
    }
    look.yaw = damp(look.yaw, visit.drag ?? 0, visit.held ? 14 : 2.2, dt)
    if (!visit.held) visit.drag = damp(visit.drag ?? 0, 0, 1.4, dt)
    const e = look.eye.clone().sub(look.at)
    const sway = still ? 0 : 1
    e.applyAxisAngle(v(0, 1, 0), look.yaw - lag.x * 0.09 * sway).add(v(0, lag.y * -0.35 * sway, 0))
    camera.position.copy(look.at).add(e)
    camera.lookAt(look.at)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const t = v(0, 0.2, 0)
    shared.uKeyDir.value.set(-0.4, 0.8, 0.5).normalize()
    shared.uKeyCol.value.setRGB(1.15, 1.1, 1.02)
    shared.uRimDir.value.set(0.3, -0.4, -0.8).normalize()
    shared.uRimCol.value.set(visit.colour).multiplyScalar(0.8)
    shared.uDense.value = 0.016
    shared.uShadeK.value.y = 0
    sky.uniforms.uTop.value.set('#030606')
    sky.uniforms.uLow.value.set('#121b19').lerp(tint.set(visit.colour), 0.05)
    sky.uniforms.uGlow.value.set(visit.colour)
    shared.uHaze.value.copy(sky.uniforms.uLow.value).multiplyScalar(0.5)
    shared.uAmb.value.setScalar(0.30)
    sky.uniforms.uSun.value.copy(t.sub(camera.position)).normalize()
    stage.tick(time, dt, still)
    if (s?.tap && onHot) {
      project2.copy(stage.spot(s.tap[0], s.tap[1])).project(camera)
      onHot((project2.x * 0.5 + 0.5) * W, (0.5 - project2.y * 0.5) * H)
    }
  }

  // The map: the whole tree at once, with every realm in its place.
  const inMap = (dt) => {
    moved = performance.now()
    const t = places.view('guide', 0, { wide, aspect: W / H, half })
    lights(t, t, 0)
    shared.uKeyDir.value.set(-0.45, 0.62, 0.64).normalize()
    shared.uKeyCol.value.setRGB(2.2, 2.15, 2.1)
    shared.uRimDir.value.set(0.5, 0.35, -0.8).normalize()
    shared.uRimCol.value.setRGB(1.5, 0.95, 0.55)
    shared.uAmb.value.setScalar(0.34)
    map.az += map.push * dt + (still || map.pick || stampOf(map.moved) < 6 ? 0 : dt * 0.03)
    map.push *= Math.exp(-dt * 3)
    const to = map.pick ? map.spots[map.pick] : atlas.centre, tan = Math.tan((FOV * Math.PI) / 360)
    const full = Math.max(atlas.room[0] / (tan * (W / H)), atlas.room[1] / tan) * (H < 520 ? 1.12 : 1.04)
    const pace = map.first ? 1 : 1 - Math.exp(-dt * 3.4)
    map.at.lerp(to, pace)
    map.dist += (full * map.zoom * (map.pick ? 0.42 : 1) - map.dist) * pace
    map.first = false
    const sway = still ? 0 : 1
    eye.copy(round(map.az + lag.x * 0.06 * sway, map.el - lag.y * 0.04 * sway, map.dist)).add(map.at)
    camera.position.copy(eye)
    camera.lookAt(map.at)
    let ride = 0
    let fov = FOV
    if (hop) { const e = hop.t < 1 ? smooth(0, 1, hop.t) : 1 - smooth(1, 2, hop.t); ride = smooth(0.10, 0.85, e); fov += e * 16; glow.set(place[hop.to]?.tint ?? '#9fd8c4') }
    camera.fov = fov
    camera.near = 0.3
    camera.aspect = W / H
    camera.setViewOffset(W, H, 0, map.pick ? H * (wide ? 0.10 : 0.16) : H * 0.015, W, H)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    shared.uDense.value = 0.0035
    sky.uniforms.uSun.value.set(0.5, 0.2, -0.8).normalize()
    hole.quad.visible = false
    citadel.group.visible = true
    citadel.uniforms.uRunes.value = 1
    citadel.uniforms.uPalm.value = 0
    citadel.uniforms.uFireAt.value.w = 0
    beacon.group.visible = false
    if (faded) { faded = 0; citadel.fade(0) }
    signal.tick(time, dt, 0)
    face.neck.rotation.set(0.02 * Math.sin(time * 0.7), 0, 0, 'YXZ')
    face.pose({ time, dt, away: landed.map(() => 0), still, gaze: gaze.set(0, 0), rune: 1, asleep: 0 })
    for (const o of [armour, road, tree, path]) if (o) o.group.visible = false
    if (canopy) canopy.mesh.visible = false
    forge.group.visible = true
    forge.tick(time, dt, 1, 0, eye, 0, true)
    road.uShow.value = 1
    raven.group.visible = true
    raven.tick(time, dt, lag, Math.PI * 1.0 + 0.6, still)
    atlas.group.visible = true
    const sought = map.over ?? map.pick
    atlas.tick(dt, sought, place[sought]?.tint ?? '#ffffff', still)
    for (const w of planets) {
      const { planet } = w, over = map.over === w.id
      w.size = damp(w.size ?? 1, over || map.pick === w.id ? 1.16 : 1, 7, dt)
      planet.group.visible = true
      planet.group.position.copy(atlas.at[w.i])
      planet.group.scale.setScalar(atlas.size * w.size)
      planet.arm.visible = false
      if ((ticks + w.i) % 2 === 0) planet.tick(still ? 0 : time + w.i * 3, dt * 2, 1, 1, eye, still, null)
    }
    unlabel(0)
    if (map.pin) for (const id in map.spots) {
      const at = atlas.names[projects.findIndex((p) => p.id === id)] ?? map.spots[id]
      project2.copy(at).project(camera)
      spot.copy(at).sub(atlas.centre)
      map.pin(id, (project2.x * 0.5 + 0.5) * W, (0.5 - project2.y * 0.5) * H, spot.x * Math.sin(map.az) + spot.z * Math.cos(map.az), W, H, atlas.under.has(id))
    }
    shade.draw(scene, map.at, clamp(map.dist * tan * 1.25, 3, 17), shared.uKeyDir.value, 1)
    dust.uniforms.uEye.value.copy(eye)
    dust.uniforms.uTime.value = time
    dust.uniforms.uShow.value = 1
    renderer.setClearColor(0, 1)
    renderer.setRenderTarget(post.picture)
    renderer.render(scene, camera)
    post.finish(time, 0, 0, still ? 0 : ride, hop ? glow : glow.copy(ice), hop?.t >= 1)
  }
  const stampOf = (t) => (performance.now() - t) / 1000
  const mapReady = async () => {
    const shape = Math.round(clamp((W / H - 0.46) / 1.32) * 8) / 8
    if (atlas && atlas.wide !== shape) { scene.remove(atlas.group); atlas.dispose(); atlas = null }
    if (atlas) return
    const made = createAtlas(shared, carved, { rock: models.ledge, stone: citadel.stone, forge: forgeAt, skills, dome: road.stations[0].group, wide: shape, low, projects })
    await prepare(made.group)
    scene.add(made.group)
    atlas = made
  }
  // Where things stood before the map moved them.
  const settle = (on) => {
    const g = raven.group
    planets.forEach((w) => { w.planet.facing = on ? atlas.at[w.i].x * 0.035 : null })
    forge.group.traverse((o) => { if (o.isPoints) o.visible = !on })
    raven.wood.visible = !on
    if (on) { raven.home ??= g.position.clone(); g.scale.setScalar(2.1); g.rotation.y = Math.PI - 0.35; g.position.copy(raven.bird.position).multiplyScalar(-2.1).applyAxisAngle(UP, g.rotation.y).add(atlas.perch); g.updateMatrixWorld() } else { g.position.copy(raven.home); g.rotation.y = 0; g.scale.setScalar(1); atlas.group.visible = false }
  }

  const frame = (stamp) => {
    if (dead) return
    // With nothing moving, fast screens don't need every frame.
    if (entered && stamp - moved > 1500 && stamp - before < 12) return
    const real = before ? (stamp - before) / 1000 : 0.016
    before = stamp
    if (document.hidden) return
    const dt = Math.min(0.05, real)
    ticks++
    if (!still) time += dt
    shared.uTime.value = time

    // Lower the resolution a step when the device can't keep up.
    if (entered && real < 0.25) {
      if (++counted > 60 && real > 0.0215) slow++
      if (counted > 160) {
        if (slow > 62 && sharp > 0.7) { sharp = Math.max(0.7, sharp * 0.82); share = Math.max(0.42, share * 0.86); measure() }
        counted = 20
        slow = 0
      }
    }

    const goal = where()
    if (Math.abs(goal - now) > 0.002 || visit || hop || intro > 0.01 || courier?.on) moved = stamp
    now = still ? Math.round(goal) : Math.abs(goal - now) < 0.0004 ? goal : follow(goal, dt)
    intro = still ? (entered ? 0 : 1) : damp(intro, entered ? 0 : 1, 1.35, dt)
    if (intro < 0.0015) intro = 0
    wake = still ? Number(complete) : damp(wake, complete ? 1 : 0, 1.7, dt)
    pulse *= Math.exp(-dt * 1.8)
    shake *= Math.exp(-dt * 6)
    lag.set(damp(lag.x, still ? 0 : lean.x, 3, dt), damp(lag.y, still ? 0 : lean.y, 3, dt))
    dive = still ? (visit?.on ? 1 : 0) : clamp(dive + (visit?.on ? dt / 2.6 : -dt / 2.1))
    if (visit?.on && (!visit.step || (visit.rest = (visit.rest ?? 0.55) - (dive >= 0.5 ? dt : 0)) > 0)) dive = Math.min(dive, 0.5) // keep riding until the first screen is here
    if (hop) {
      // The mist rolls in, holds while the name is cut into it, and parts again.
      const [into, hold, out] = hop.turn ? [1.0, 0.65, 1.2] : [1.3, 0.95, 1.6]
      if (!hop.done) {
        hop.t = Math.min(hop.wait ? 0.98 : 1, hop.t + dt / into)
        if (hop.t >= 1) { Object.assign(hop, { done: true, rest: hold }); hop.turn?.(); scrollTo({ top: hop.y, behavior: 'instant' }); now = where(); orbit = 0 }
      } else if (hop.rest > 0) {
        hop.rest -= dt
        if (hop.rest <= 0) { cross(null); hop.ready?.() }
      } else {
        hop.t += dt / out
        if (hop.t >= 2) hop = null
      }
    }
    if (visit) visit.k = smooth(0.5, 1, dive)
    if (visit && !visit.on && dive <= 0) { visit = null; stage.close() }

    if (map.on) { inMap(dt); return }
    const i = Math.min(stops.length - 1, Math.floor(now))
    const a = stops[i], b = stops[Math.min(stops.length - 1, i + 1)]
    const k = now - i
    const riding = a.ride && a !== b
    const leap = a.c === b.c ? 0 : Math.sin(k * Math.PI)
    let ride = 0
    let rush = 0
    glow.copy(ice)

    const near = Math.round(now)
    const away_ = !still && !map.on && entered && Math.abs(now - near) > (wide ? 0.30 : 0.40)
    if (away_ !== between) { between = away_; document.documentElement.classList.toggle('between', between) }
    if (near !== shown) { if (entered && stops[near].kind === 'hall' && shown === near - 1) play('door'); shown = near; orbitPush = 0; onStop?.(shown) }
    orbit += orbitPush * dt
    orbitPush *= Math.exp(-dt * 2.4)
    if (a !== b && leap > 0.02) orbit = damp(orbit, 0, 3, dt)

    // Camera
    const turns = (s) => (s.kind === 'service' ? orbit : s.kind === 'hall' ? orbit : s.kind === 'job' ? Math.max(-0.5, Math.min(0.5, orbit)) : 0)
    const pose = (s, more = 0) => round(s.az + lag.x * 0.08 + turns(s), s.el - lag.y * 0.05, s.dist * (1 + more)).add(s.c)
    let ox, oy, view = a
    if (riding) { // the Bifrost takes over between two parts of the world
      const e = k < 0.5 ? smooth(0, 1, k * 2) : 1 - smooth(0, 1, k * 2 - 1)
      view = k < 0.5 ? a : b
      eye.copy(pose(view))
      spot.copy(view.c).sub(eye).normalize()
      if (k < 0.5) { eye.addScaledVector(spot, e * e * 7).add(v(0, e * e * 3.4, 0)); centre.copy(view.c).addScaledVector(spot, e * 9).add(v(0, e * 3.4, 0)) } else { eye.addScaledVector(spot, -e * e * 30); centre.copy(view.c) }
      ride = smooth(0.12, 0.96, e)
      glow.copy(a.ride)
      rush = e * 0.30
      ox = view.ox
      oy = view.oy
      lights(view, view, 0)
    } else {
      centre.lerpVectors(a.c, b.c, k)
      let turn = b.az - a.az
      if (Math.abs(turn) > Math.PI) turn -= Math.sign(turn) * Math.PI * 2
      const az = a.az + turn * k + lag.x * 0.08 + turns(a) * (1 - k) + turns(b) * k, el = lerp(a.el, b.el, k) - lag.y * 0.05 + (a.world >= 0 && b.world >= 0 ? leap * 0.08 : 0)
      const far = a.c.distanceTo(b.c)
      eye.copy(round(az, el, lerp(a.dist, b.dist, k) + leap * Math.min(6, far * (a.kind === 'job' || b.kind === 'job' ? 0 : 0.12)))).add(centre)
      if (a.world >= 0 && b.world >= 0 && a.world !== b.world) {
        // From one realm to the next: up and over it, along the hanging way, and
        // down to the next one. It is in sight all the time, and always from above.
        const from = pose(a), to = pose(b), u = 1 - k, look_ = smooth(0.10, 0.66, k), out = Math.sign(a.c.x - b.c.x) || 1
        const p1 = from.clone().add(v(-out * 2, 21, 2)), p2 = to.clone().add(v(out * 3, 15, -24))
        eye.copy(from).multiplyScalar(u * u * u).addScaledVector(p1, 3 * u * u * k).addScaledVector(p2, 3 * u * k * k).addScaledVector(to, k * k * k)
        spot.copy(a.c).sub(eye).normalize().lerp(ahead.copy(b.c).sub(eye).normalize(), look_).normalize()
        centre.copy(eye).addScaledVector(spot, lerp(from.distanceTo(a.c), to.distanceTo(b.c), look_))
      }
      if (a.track && b.track) { // along the bridge, through the doors
        const s = lerp(a.track, b.track, k), hold = k < 0.5 ? 1 - smooth(0, 0.32, k) : smooth(0.68, 1, k), end = k < 0.5 ? a : b
        eyeOn(s, eye)
        eyeOn(s + 9, ahead)
        ahead.y -= 0.5
        // Eyes on the station first, then on the road, then on the next one.
        spot.copy(end.c).sub(eye)
        const far = Math.max(4, spot.length())
        spot.normalize().lerp(ahead.sub(eye).normalize(), 1 - hold).normalize()
        centre.copy(eye).addScaledVector(spot, lerp(12, far, hold))
        eye.sub(end.c).applyAxisAngle(UP, (lag.x * 0.08 + turns(end)) * hold).add(end.c)
        if (hold > 0) centre.lerp(end.c, hold)
        eye.y -= lag.y * 0.5 * hold
      }
      ox = lerp(a.ox, b.ox, k)
      oy = lerp(a.oy, b.oy, k)
      if (k > 0.5) view = b
      lights(a, b, k)
    }
    let fov = riding ? view.fov ?? FOV : lerp(a.fov ?? FOV, b.fov ?? FOV, k)
    if (intro > 0) {
      const e = intro * intro * (3 - 2 * intro), s = stops[0]
      const az = lerp(s.az, 0.30, e) + lag.x * 0.07, el = lerp(s.el, 0.02, e) - lag.y * 0.04
      centre.lerpVectors(s.c, wide ? v(0.0, 1.70, 0.02) : v(0, 1.67, 0), e)
      eye.copy(round(az, el, lerp(s.dist, (wide ? 1.12 : 1.85) + 0.22 * (1 - wake), e) + Math.sin(e * Math.PI) * 1.5)).add(centre)
      ox = lerp(s.ox, wide ? 0.2 * wake : 0, e)
      oy = lerp(s.oy, wide ? 0 : -0.2, e)
      view = s
      const dim = lerp(1, 0.16 + 0.84 * wake, e)
      shared.uKeyCol.value.multiplyScalar(dim)
      shared.uAmb.value.multiplyScalar(dim)
    }
    if (shake > 0.004) eye.add(v(Math.sin(time * 71) * shake, Math.cos(time * 83) * shake, 0).multiplyScalar(0.05))
    speed.copy(eye).sub(was).divideScalar(Math.max(dt, 0.001))
    was.copy(eye)
    const pace = still || riding ? 0 : speed.length() / eye.distanceTo(centre)
    if (!riding) rush = clamp((pace - 2.2) / 14) * 0.7
    fov += rush * 16
    if (hop) {
      const e = hop.t < 1 ? smooth(0, 1, hop.t) : 1 - smooth(1, 2, hop.t)
      eye.lerp(centre, e * 0.5)
      rush = Math.max(rush, e * 0.35)
      ride = Math.max(ride, smooth(0.06, 0.95, e))
      if (place[hop.to]) glow.set(place[hop.to].tint)
      fov += e * 14
    }
    if (dive > 0) { // into the project
      const e = smooth(0, 1, dive * 2)
      eye.lerp(centre, e * 0.8)
      ox *= 1 - e
      oy *= 1 - e
      rush = Math.max(rush, (dive < 0.5 ? e : 1 - smooth(0.5, 1, dive)) * 0.35)
      ride = Math.max(ride, dive < 0.5 ? smooth(0.35, 1, e) : 1 - smooth(0.52, 0.9, dive))
      if (visit) glow.set(visit.colour)
    }

    const onBridge = ride > 0.22 && dive === 0
    if (onBridge !== carried) { carried = onBridge; if (carried && !hop) play('wind'); document.documentElement.classList.toggle('riding', carried) }
    if (Math.abs(goal - now) > 0.01) heading = goal > now ? 1 : -1
    if (!hop && !visit) cross(riding && !still && entered && ride > (crossing ? 0.30 : 0.45) ? placeAt(heading > 0 ? i + 1 : i).id : null)
    else if (visit && !hop) cross(visit.on && dive > 0.12 && dive <= 0.5 ? visit.id : null)
    const hallNow = dive >= 0.5 && visit
    if (hallNow) {
      unlabel(0)
      inHall(dt)
      dust.uniforms.uEye.value.copy(camera.position)
      renderer.setClearColor(0, 1)
      renderer.setRenderTarget(post.picture)
      renderer.render(stage.scene, camera)
      post.finish(time, still ? 0 : rush, 0, still ? 0 : ride, glow, visit.on)
      return
    }

    // Only while building: a camera that can be put anywhere, for close inspection.
    if (import.meta.env.DEV && window.look) { eye.set(...window.look.eye); centre.set(...window.look.at); fov = window.look.fov ?? 30; ox = oy = 0 }
    camera.position.copy(eye)
    camera.lookAt(centre)
    camera.fov = fov
    camera.near = clamp(eye.distanceTo(centre) * 0.03, 0.03, 0.6)
    camera.setViewOffset(W, H, -ox * W, -oy * H, W, H)
    camera.updateMatrixWorld()
    const reach = eye.distanceTo(centre)
    shared.uDense.value = Math.min(0.02, 0.12 / Math.max(4, reach))

    // The eclipse, only where the king stands
    const main = riding || k > 0.5 ? view.hole : a.hole
    hole.quad.visible = Boolean(main) && intro < 0.9
    sky.uniforms.uSun.value.copy(main ? main.at : centre).sub(eye).normalize()
    if (hole.quad.visible) {
      hole.place(main.at, main.size, main.x, main.z)
      hole.uniforms.uPower.value = 0.8
      if (!still) shared.uKeyCol.value.multiplyScalar(lerp(1, hole.live(time), 0.8)) // its light flickers over the king
      hole.draw(screen, camera, still ? 4 : time)
    }

    // The king
    const is = (kind) => a.kind === kind || b.kind === kind
    const last = riding ? view.end : lerp(a.end, b.end, k)
    const start = riding ? view.near : lerp(a.near, b.near, k)
    const xs = now - first.skill
    citadel.group.visible = view.world < 0 && eye.length() < 46
    if (citadel.group.visible) {
      const front = Math.cos(Math.atan2(eye.x, eye.z)), behind = smooth(0.2, -0.6, front)
      landed.forEach((on, n) => { away[n] = still ? 0 : on ? Math.max(0, away[n] - dt / 1.15) : 1; if (on === true && away[n] < 0.02) { landed[n] = 2; pulse = Math.max(pulse, 0.55) } })
      // The picture rises once the fire burns.
      palm = still ? (last > 0.5 ? 1 : 0) : clamp(palm + (last > 0.8 && beacon?.burn > 0.55 ? dt / 1.5 : -dt / 0.7))
      citadel.uniforms.uRunes.value = (complete ? 0.55 + 0.45 * (1 - intro) : 0.22) + pulse * 1.6
      citadel.uniforms.uPalm.value = palm
      const s = still ? 0 : 1
      face.neck.rotation.set(0.30 * (1 - wake) - lag.y * 0.10 * s * wake + 0.02 * Math.sin(time * 0.7) * s, damp(face.neck.rotation.y, lag.x * lerp(0.34, -0.95, behind) * wake * s, 5, dt), 0.03 * Math.sin(time * 0.43) * s, 'YXZ')
      face.pose({ time, dt, away, still, gaze: gaze.set(lag.x * 0.30 * (1 - behind), lag.y * 0.16), rune: wake * (0.55 + pulse * 0.6), asleep: 1 - smooth(0.35, 0.75, wake) })
      const gone = armour ? smooth(-0.8, -0.3, xs) * (1 - smooth(skills.length - 0.75, skills.length - 0.2, xs)) : 0
      if (Math.abs(gone - faded) > 0.001 || (gone === 0 && faded !== 0)) { faded = gone; citadel.fade(gone) }
      // He turns to the forge, and his free hand leads the hammer. At the beacon it
      // carries the light. The other hand never lets go of the staff.
      const xv = now - first.service, there = smooth(-0.6, -0.1, xv) * (1 - smooth(services.length - 0.9, services.length - 0.4, xv)), breath = still ? 0 : 0.004 * Math.sin(time * 1.15)
      citadel.king.rotation.y = 0.98 * there
      if (there > 0.001 && forge) {
        const { raise, fall, back } = forge.swing
        if (there < 0.999) citadel.right.pose(poses.rest, poses.ready, there, breath)
        else if (back > 0) citadel.right.pose(poses.struck, poses.ready, back, breath)
        else if (fall > 0) citadel.right.pose(poses.raised, poses.struck, fall ** 1.6)
        else citadel.right.pose(poses.ready, poses.raised, raise)
      } else citadel.right.pose(poses.rest, poses.offer, smooth(0.30, 0.95, last), breath)
      if (raven) {
        raven.group.visible = is('guide') || (is('contact') && last < 0.6) || start > 0.5 // its branch would stand behind the words of the beacon
        if (raven.group.visible) raven.tick(time, dt, lag, Math.atan2(eye.x - raven.eyes.x, eye.z - raven.eyes.z), still)
      }
    } else if (raven) raven.group.visible = false

    // The beacon
    if (beacon) {
      const far = view.kind === 'guide' || view.kind === 'contact'
      beacon.group.visible = far
      if (far) {
        const px = (H * sharp) / (2 * Math.tan((fov * Math.PI) / 360)), [x, z, y, size] = wide ? [-0.95, 0.30, 0.78, 0.86] : [-0.74, 0.40, 0.66, 0.68]
        beacon.near.position.set(x, bowlAt[wide ? 0 : 1], z)
        const cold = beacon.burn < 0.02, burn = beacon.tick(time, dt, last, px, still)
        if (cold && beacon.burn >= 0.02 && entered) play('ignite')
        beacon.near.scale.setScalar(BOWL)
        const coals = beacon.near.position.y + beacon.top * BOWL
        spot.set(x, coals + y, z)
        signal.points.position.copy(spot)
        signal.points.scale.setScalar(size)
        signal.points.rotation.y = Math.atan2(eye.x - x, eye.z - z)
        signal.uniforms.uPx.value = px
        citadel.uniforms.uPalmAt.value.copy(spot)
        citadel.uniforms.uFireAt.value.set(x, coals + 0.2, z, burn * 0.55)
        beacon.uniforms.uHue.value.copy(signal.uniforms.uHue.value)
        citadel.uniforms.uPalmCol.value.set(...signal.uniforms.uHue.value.toArray()).multiplyScalar(1.1)
        shared.uKeyCol.value.multiplyScalar(lerp(1, 0.25 + 0.75 * burn, clamp(last)))
      } else citadel.uniforms.uFireAt.value.w = 0
      signal.tick(time, dt, far ? palm : 0)
    }

    // The forge
    if (forge) {
      const x = now - first.service, show = smooth(-0.6, -0.1, x) * (1 - smooth(services.length - 0.75, services.length - 0.3, x))
      forge.group.visible = citadel.group.visible && show > 0.001
      citadel.hammer.visible = forge.group.visible // the smith's tool stays at the forge
      if (forge.group.visible) {
        const blow = forge.tick(time, dt, show, clamp(Math.round(x), 0, services.length - 1), eye, ((H * sharp) / 900) * (wide ? 1.3 : 1.7), still)
        if (blow) { shake = still ? 0 : 0.7 * show; pulse = Math.max(pulse, 0.35); if (show > 0.5) play('anvil') }
        shared.uRimCol.value.multiplyScalar(0.55 + forge.heat.value * 0.55)
      }
    }

    // The armour
    if (armour) {
      armour.group.visible = citadel.group.visible && xs > -1 && xs < skills.length
      if (armour.group.visible) armour.tick(time, dt, xs, eye, still)
    }

    // The road
    if (road) {
      const x = now - first.job, end = jobs.length * 2 - 1
      const show = still ? Number(is('job') || is('hall')) : riding && a.kind === 'hall' ? (k < 0.5 ? 1 : 0) : smooth(-0.92, -0.30, x) * (x > end + 0.5 ? 0 : 1)
      road.group.visible = show > 0.001
      if (road.group.visible) road.tick(a.track && b.track ? lerp(a.track, b.track, k) : (a.track ?? b.track ?? 0), show, eye, time, dt, still)
    }

    // The tree
    const among = view.world >= 0
    if (path) path.group.visible = among
    if (tree) { tree.group.visible = among; if (among) tree.show(eye) }
    if (canopy) canopy.mesh.visible = start > 0 && intro < 0.8 && !among

    // The realms
    const halfW = HERO_DEPTH * half * (W / H), halfH = HERO_DEPTH * half
    for (const w of planets) {
      const { planet } = w
      let scale = 1
      let show = 1
      const mine = a.world === w.i || b.world === w.i
      if (among) {
        spot.copy(places.worldAt[w.i])
        show = spot.distanceTo(eye) < 150 ? 1 : 0
      } else if (start > 0) {
        const [x, y, s] = cluster[wide ? 'wide' : 'tall'].at[w.i], g = smooth(0, 1, 1 - intro * 1.4)
        spot.copy(heroFrame.at).addScaledVector(heroFrame.right, x * halfW).addScaledVector(heroFrame.up, y * halfH)
        scale = ((s * (wide ? halfH : halfW * 1.1)) / planet.radius) * Math.max(0.0001, g) * (hovered === w ? 1.18 : 1)
        show = g > 0.02 ? 1 : 0
      } else show = 0
      planet.group.visible = show > 0
      planet.fixed = among
      planet.arm.visible = among // on the first screen the boughs of the tree hold the stones
      if (!planet.group.visible) continue
      planet.group.position.copy(spot)
      planet.group.scale.setScalar(scale)
      // The scene builds itself when you arrive, and rests again once you are gone.
      const here = !among || (mine && (stops[near].world === w.i || dive > 0))
      w.built = still || !among ? 1 : clamp(w.built + (here ? dt / 1.9 : -dt / 1.1))
      const inside = !among ? 1 : mine ? (a.world === b.world ? lerp(a.open, b.open, k) : a.world === w.i ? a.open : b.open) : w.inside
      w.inside = inside
      if (mine || (ticks + w.i) % 2 === 0) { if (mine && settled() && !hold) onScreenOf(w); planet.tick(still ? 0 : time + w.i * 3, mine ? dt : dt * 2, w.built, inside, eye, still, mine ? easels[w.i % 2] : null) }
    }

    // Names
    const calm = intro < 0.05 && Math.abs(now - near) < 0.16 && dive === 0
    let used = 0
    const s = stops[near]
    if (calm && s.kind === 'inside' && planets[s.world]) {
      const { planet, project } = planets[s.world]
      project.layers.forEach((layer, n) => { if (wide || n === planet.chosen) label(used++, layer.name, planet.spot(n, spot), n === planet.chosen, 6) })
    } else if (calm && s.kind === 'skill' && armour) {
      for (const t of armour.list) if (t.k === s.n && (wide || t.i === armour.kit[t.k].chosen)) { spot.copy(t.at); spot.y -= t.size * 0.62; label(used++, skills[t.k].tools[t.i][0], spot, t.i === armour.kit[t.k].chosen, 2) }
    } else if (calm && s.kind === 'hall' && road) for (const [text, p, on] of road.names(s.n)) if (text) label(used++, text, p, Boolean(on), 0)
    else if (calm && hovered) { spot.copy(hovered.planet.group.position); spot.y -= hovered.planet.radius * hovered.planet.group.scale.x * 1.2; label(used++, hovered.project.name, spot, true, 4) }
    unlabel(used)

    // Shadows, sharp around what the visitor looks at.
    if (!low || ticks % 2) shade.draw(scene, centre, clamp(reach * half * Math.max(1, Math.min(1.5, W / H)) * 1.15, 0.5, 26), shared.uKeyDir.value, 1)

    dust.uniforms.uEye.value.copy(eye)
    dust.uniforms.uTime.value = time
    dust.uniforms.uPx.value = (H * sharp) / 420
    dust.uniforms.uShow.value = 1 - rush
    renderer.setClearColor(0, 1)
    renderer.setRenderTarget(post.picture)
    renderer.render(scene, camera)
    if (courier?.on) { // over everything else
      courier.tick(dt, camera)
      renderer.autoClear = false
      renderer.clearDepth()
      renderer.render(courier.scene, camera)
      renderer.autoClear = true
    }
    post.finish(time, still ? 0 : rush, 0, still ? 0 : ride, glow, hop ? hop.t >= 1 : dive > 0 ? !visit?.on : riding && k >= 0.5)
  }

  // From here on the king is on screen, asleep. Every realm that is ready sends
  // one point of his crown back to its place.
  hole.quad.visible = false
  renderer.setAnimationLoop(frame)
  onLit?.()
  await step('')
  const painted = paintCarvings(carved, renderer, screen, shared, low, async (material) => {
    screen.mesh.material = material
    renderer.setRenderTarget(spare)
    const made = renderer.compile(screen.scene, screen.camera)
    renderer.setRenderTarget(null)
    await built(made)
  })
  for (const [i, project] of projects.entries()) {
    const step0 = stories[project.id][0]
    const planet = new Realm(shared, project, { low, loadMap, carved, side: i % 2 ? -1 : 1, index: i, step: step0, shot: getShots(project.id).find((x) => x.name === step0.shot) })
    add(planet.group, project.name, () => {
      shed(planet.group)
      planets.push({ i, id: project.id, project, planet, built: 0, inside: 0 })
      landed[i] = true
    })
    await step('')
  }
  const legs = legsOf(realmAt(projects.length))
  tree = createTree(shared, realmAt(projects.length), legs, low)
  path = createPath(shared, legs, low)
  scene.add(path.group)
  growCanopy()
  add(tree.group, 'the tree', () => shed(tree.group))
  queue(canopy.mesh)
  await step('')
  forge = createForge(models, citadel, shared, low)
  add(forge.group, 'the forge')
  await step('')
  armour = createArmour(models, citadel, shared, skills, icons, low)
  add(armour.group, 'the armour')
  await step('')
  road = createRoad(shared, jobs, carved, icons, low)
  raven = createRaven(models, citadel, shared, low)
  add(road.group, 'the road', () => shed(road.group))
  await step('')
  add(raven.group, 'the raven')
  beacon = createBeacon(shared, sky, carved, low)
  add(beacon.group, 'the beacon', () => shed(beacon.group))
  await step('')
  const stage = createStage(renderer, shared, carved, sky.dome.clone(), loadMap, low, still)
  queue(stage.scene)
  queue(hole.quad, 'the way in')
  await painted
  for (const { object, name, then, made } of waiting) {
    await prepare(object, made)
    then?.()
    if (name) await step(name)
  }
  waiting.length = 0
  spare.dispose()
  if (dead) return null
  onProgress?.(1, '')
  complete = true

  return {
    low,
    enter() { entered = true },
    layer(id, n) { const w = planets.find((p) => p.id === id); if (w && w.planet.chosen !== n) { w.planet.chosen = n; play('knock', 0.2) } },
    skill(k, i) { armour.kit[k].chosen = i; play('tink', i) },
    signal: (name) => signal.show(name),
    say(seconds) { raven.say(seconds); sound.caw(1) },
    hush() { raven?.hush() },
    trick(name) { if (raven) playRaven(name) },
    // The raven brings the resume. ready() makes it, deliver() calls done when it lands.
    async readyCourier() { if (courier || still) return; const made = createCourier(models, citadel, shared, low, raven.feathers); courier = made; await prepare(made.scene) },
    async deliver(done) {
      if (still) { done(); return }
      await this.readyCourier()
      play('wings', 14, 0.45)
      setTimeout(() => sound.caw(2, true), 700)
      courier.fly(() => { play('parchment', 0.6); done() }, wide)
    },
    // A long trip: into the light, and out of it at y.
    warp(y) {
      const to = placeNear(y)
      cross(to)
      if (hop && !hop.done) { Object.assign(hop, { y, to }); return }
      play('wind')
      const page = document.documentElement
      page.classList.add('warping')
      hop = { y, to, t: 0, ready: () => setTimeout(() => page.classList.remove('warping'), 500) }
    },
    // The map opens and closes through the Bifrost. pin gets the place of every
    // name on screen; y is where the page goes afterwards.
    async openMap(pin) {
      const page = document.documentElement
      page.classList.add('mapping')
      Object.assign(map, { pin, pick: null, over: null, az: 0.22, el: 0.10, zoom: 1, push: 0, first: true, moved: 0 })
      const trip = { y: scrollY, to: 'tree', t: 0, wait: true, turn: () => { map.on = true; settle(true); map.spots = { ...atlas.pins }; planets.forEach((w) => { map.spots[w.id] = atlas.at[w.i] }) } }
      if (still) { await mapReady(); trip.turn(); return }
      play('wind')
      cross('tree')
      hop = trip
      await mapReady()
      trip.wait = false
    },
    closeMap(y = scrollY) {
      const page = document.documentElement
      const turn = () => { map.on = false; map.pin = null; settle(false); if (still) page.classList.remove('mapping') }
      if (!map.on) { hop = null; cross(null); page.classList.remove('mapping'); scrollTo({ top: y, behavior: 'instant' }); return }
      if (still) { turn(); scrollTo({ top: y, behavior: 'instant' }); return }
      play('wind')
      const to = placeNear(y)
      cross(to)
      hop = { y, to, t: 0, turn, ready: () => setTimeout(() => page.classList.remove('mapping'), 450) }
    },
    turnMap(dx, dy, done) { map.moved = performance.now(); if (done) { map.push = Math.max(-3, Math.min(3, dx)); return } map.push = 0; if (Math.abs(dx) > 14) atlas?.shake(0.05); map.az -= dx * 0.006; map.el = clamp(map.el + dy * 0.004, -0.22, 0.75) },
    zoomMap(by) { map.moved = performance.now(); map.zoom = clamp(map.zoom * by, 0.42, 1.25) },
    pickMap(id) { if (id && id !== map.pick) play('stone', id.length); map.pick = id; map.zoom = 1; if (id && map.spots) { const p = map.spots[id]; if (id === 'guide' || Math.hypot(p.x, p.z + 1.2) > 2.5) { const want = Math.atan2(p.x, Math.max(0.6, p.z + 5.6)) * 0.5; map.az = want + Math.round((map.az - want) / (Math.PI * 2)) * Math.PI * 2 } } },
    overMap(id) { map.over = id },
    shakeMap() { if (atlas) { atlas.shake(); play('brush') } },
    // Step into a project, move between its screens, and leave again.
    visit(project, others) { visit = { on: true, id: project.id, colour: project.color, k: 0, step: null, since: 0 }; look.first = true; play('wind'); stage.open(project, project.color, others) },
    show(shot, s, next, ready) { if (!visit) return; stage.show(shot, s, () => { if (visit) { if (visit.shot !== shot) visit.since = time; if (visit.shot && visit.shot !== shot) play('brush'); visit.step = s; visit.shot = shot } ready?.() }); if (next) stage.preload(next.full) },
    press(x, y) { stage.press(x, y) },
    leave() { if (visit) visit.on = false },
    pointer(e, kind) {
      if (!visit?.step) return false
      aim(e)
      if (e.pointerType !== 'touch') lean.copy(mouse)
      if (kind === 'down') { visit.held = true; visit.x = e.clientX; visit.from = visit.drag ?? 0; visit.inking = stage.draw(ray.ray, true, true); return visit.inking }
      if (kind === 'up') { visit.held = false; visit.inking = false; stage.free(); return false }
      if (visit.inking) stage.draw(ray.ray, true)
      else if (visit.held) visit.drag = clamp(visit.from + (e.clientX - visit.x) * -0.003, -0.75, 0.75)
      else return stage.draw(ray.ray, false)
      return true
    },
    info: () => ({ now, sharp, low, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries, dive, at: stops[Math.round(now)]?.kind }),
    destroy() {
      dead = true
      document.documentElement.classList.remove('riding', 'warping', 'between', 'adrift')
      renderer.setAnimationLoop(null)
      watcher.disconnect()
      removeEventListener('resize', measure)
      canvas.removeEventListener('webglcontextrestored', again)
      removeEventListener('pointermove', drift)
      tags.replaceChildren()
      post.dispose()
      shade.dispose()
      easels.forEach((e) => e?.dispose())
      renderer.dispose()
    },
  }
}
