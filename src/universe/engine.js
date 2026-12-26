import { BoxGeometry, CatmullRomCurve3, Color, InstancedMesh, Mesh, PerspectiveCamera, Raycaster, Scene, SRGBColorSpace, StaticDrawUsage, Texture, TextureLoader, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget } from 'three'
import { place, placeAt } from '../data/route'
import { getShots } from '../data/shots'
import { stories } from '../data/stories'
import { stopY, wideQuery } from '../hooks'
import { createArmour } from './armour'
import { createAtlas } from './atlas'
import { createBeacon } from './beacon'
import { createCourt } from './court'
import { paintCarvings } from './carve'
import { createCitadel } from './citadel'
import { createCourier } from './courier'
import { bake } from './cube'
import { Easel } from './easel'
import { createFlight } from './flight'
import { createFilms } from './films'
import { createClouds } from './clouds'
import { ABOVE, createOcean } from './ocean'
import { createFerns } from './ferns'
import { createVillage, sites } from './village'
import { barks, dress } from './wood'
import { createWorldTree, worldBark } from './worldtree'
import { COURSE, createWilds, GATE, HORN, WELL, WYRM } from './wilds'
import { views } from '../data/views'
import { createForge, FORGE } from './forge'
import { SEAT } from './reign'
import { Levels } from './levels'
import { grain, uGrain, uNoise } from './glsl'
import { Hole } from './hole'
import { ENV } from './light'
import { loadModels } from './models'
import { createPlaces, EMBER, realmAt, RUNE, stoneOf, v } from './places'
import { Post, Screen } from './post'
import { createRaven } from './raven'
import { FLOOR, gate, Realm } from './realm'
import { createRoad, eyeOn, stationAt } from './road'
import { casts, Shadow } from './shadow'
import { createSignal } from './signal'
import { createDust, createSky, loadSky } from './sky'
import { hurry, paced, rest, tidy } from './pace'
import { createStage } from './stage'
import { createPath, legsOf } from './path'
import { createTree, FOOT, growTree, PERCH } from './tree'
import { fresh } from '../again'
import { sound } from '../sound'

const FOV = 36
const half = Math.tan((FOV * Math.PI) / 360)
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const lerp = (a, b, k) => a + (b - a) * k
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt))
const round = (az, el, r = 1) => v(Math.sin(az) * Math.cos(el) * r, Math.sin(el) * r, Math.cos(az) * Math.cos(el) * r)

// How fine the picture is. dpr and area: at most so many dots. least: finer than the screen, which smooths it. hole: how fine the black
// hole is. samples: smooth edges. shade: the shadow map, drawn anew every so many frames. slack: how many dots a simpler shape may be off.
const LEVELS = [
  { dpr: 1, area: 0.75e6, hole: 0.42, samples: 0, shade: 768, every: 3, dust: 0.35, far: 75, slack: 2.4 },
  { dpr: 1.35, area: 1.25e6, hole: 0.55, samples: 2, shade: 1024, every: 2, dust: 0.6, far: 95, slack: 1.7 },
  { dpr: 1.5, area: 2.8e6, hug: true, hole: 0.8, samples: 2, shade: 1536, every: 1, dust: 1, far: 150, slack: 1 },
  { dpr: 2, least: 1.5, area: 5.2e6, hug: true, hole: 1, samples: 4, shade: 2048, every: 1, dust: 1, far: 230, slack: 0.8 },
]
const NAMES = ['low', 'medium', 'high', 'ultra']

export async function createUniverse({ canvas, tags, projects, skills, services, jobs, icons, still, closed, undone = {}, picture = 'auto', detail = {}, onFine, onHeavy, onProgress, onStop, onLayer, onWorld, onSkill, onWear, onHot, onLit, onStep, onAir, swift = false, play = () => {} }) {
  const coarse = matchMedia('(pointer: coarse)').matches
  const low = coarse || innerWidth < 760 || (navigator.hardwareConcurrency ?? 8) < 5 || picture === 'low' // what is built: fewer strokes, leaves and stones
  // The level the visitor chose, or the one this device can carry: that one goes down when
  // pictures come late, and up again after a good while without trouble.
  const best = coarse || innerWidth < 760 || (navigator.hardwareConcurrency ?? 8) < 5 ? 1 : 2
  let auto = picture === 'auto', fine = auto ? best : NAMES.indexOf(picture), ease = 1, steady = 0, tries = 0
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', depth: false })
  // Near things first: what they cover is then never painted at all. Things at about the
  // same distance stay together by material, so that the card changes its tools less often.
  const step_ = (q) => { const s = q.geometry.boundingSphere; return Math.floor(Math.log2(Math.max(1, q.z - (s ? s.radius * 0.8 : 0))) * 2) }
  renderer.setOpaqueSort((a, b) => a.renderOrder - b.renderOrder || step_(a) - step_(b) || a.material.id - b.material.id || a.z - b.z || a.id - b.id)
  renderer.debug.checkShaderErrors = Boolean(import.meta.env.DEV)
  let dead = false
  let resting = false // the painted page is in front
  let end = () => { dead = true; renderer.dispose() }
  undone.end = () => end() // for a world that could not be finished
  // Building a part takes far longer than handing it over to the graphics card.
  const BUILD = 5, total = 2 + projects.length * (BUILD + 1) + 10 * BUILD + 11
  let made = 0
  hurry(true)
  const tell = (name) => { if (import.meta.env.DEV) (window.marks ??= []).push([name, Math.round(performance.now()), renderer.info.programs?.length ?? 0]) }
  const pause = () => new Promise((r) => { setTimeout(r, 0) })
  // The points of the crown come home one after the other, as soon as the world is there.
  const landed = projects.map(() => false) // false, true (its turn has come), 1 (on its way), 2 (home)
  const step = async (name, long = 1) => { made += long; onProgress?.(Math.min(0.97, made / total), name); if (import.meta.env.DEV) (window.steps ??= []).push([made, Math.round(performance.now())]); await pause(); if (closed?.() && !dead) end(); if (dead) throw new Error('closed') }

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

  // Waits until the graphics card has made the shaders of these materials.
  const built = async (materials) => {
    for (const material of materials) {
      // One for every kind of thing it is on: single, many, with a surface direction or without
      for (const program of renderer.properties.get(material).programs?.values() ?? []) while (!dead && !program.isReady()) await new Promise((r) => { setTimeout(r, 24) })
    }
    if (dead) throw new Error('closed')
  }
  const modelsLoading = loadModels(fresh('/models.bin'))
  for (const [src, name, colour] of barks) loadMap(fresh(src), (map) => dress(name, map, colour))
  const skyLoading = loadSky(renderer, low, built)
  for (const p of [modelsLoading, skyLoading]) p.catch(() => {}) // what went wrong is said where they are used

  const screen = new Screen(renderer)
  const post = new Post(renderer, screen)
  const scene = new Scene()
  scene.matrixWorldAutoUpdate = false // see settleAll
  const camera = new PerspectiveCamera(FOV, 1, 0.08, 1400)
  const sky = createSky(await skyLoading, low)
  scene.add(sky.dome)
  await step('')
  const block = await grain(renderer, low, built)
  const shared = {
    uNoise, uGrain, uTime: { value: 0 }, uEnv: { value: (await bake(renderer, 128, ENV, {}, true, built)).texture }, uKeyDir: { value: v(0, 0, 1) }, uKeyCol: { value: new Color() }, uRimDir: { value: v(0, 0, -1) }, uRimCol: { value: new Color() },
    uAmb: { value: new Color(0.6, 0.6, 0.6) }, uHaze: { value: new Color() }, uDense: { value: 0.02 }, uDusk: { value: 0 }, // uDusk: how dark the mountains stand behind the king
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
  scene.add(hole.quad, hole.far)
  // What the first picture needs is handed to the graphics card at once, so it can work on
  // it while the models are still on their way: the sky, the black hole, the shadows of
  // single and of many things, and the last pass. early() waits for one and tries it out.
  const alone = (mesh) => { mesh.frustumCulled = false; return new Scene().add(mesh) }
  const soon = (what, eye_, onto) => { renderer.setRenderTarget(onto); renderer.compile(what, eye_); renderer.setRenderTarget(null); return [what, eye_, onto] }
  const early = async (what, eye_, onto) => {
    renderer.setRenderTarget(onto)
    const made = renderer.compile(what, eye_)
    renderer.setRenderTarget(null)
    await built(made)
    renderer.setRenderTarget(onto)
    renderer.setScissorTest(!onto) // on the page itself, one dot is enough
    renderer.setScissor(0, 0, 1, 1)
    renderer.render(what, eye_)
    renderer.setScissorTest(false)
    renderer.setRenderTarget(null)
    await rest()
  }
  const plain = () => new BoxGeometry().deleteAttribute('normal')
  const opening = [
    soon(alone(new Mesh(screen.mesh.geometry, hole.trace)), screen.camera, hole.target), soon(scene, camera, post.picture),
    ...[post.bright, post.shrink, post.grow, post.close, post.last].map((m) => soon(alone(new Mesh(screen.mesh.geometry, m)), screen.camera, m === post.last ? null : post.down[0])),
    ...[new Mesh(new BoxGeometry(), shade.material), new InstancedMesh(new BoxGeometry(), shade.material, 1), new Mesh(plain(), shade.material), new InstancedMesh(plain(), shade.material, 1)].map((m) => { m.scale.setScalar(0); casts(m); return soon(alone(m), shade.camera, shade.target) }),
  ]

  tell('sky')
  const models = await modelsLoading
  tell('models')
  const citadel = createCitadel(models, shared, low)
  const { face } = citadel
  const photo = await grab(fresh('/face.webp'))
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
  let court = null
  let beacon = null
  let courier = null
  let tree = null, village = null, ferns = null
  let path = null // the hanging way between the realms
  let flight = null
  let wilds = null // what stands between the places, only seen from the air
  let ocean = null
  let clouds = null
  let yggdrasil = null
  const forgeAt = v(FORGE.x, citadel.ground(FORGE.x, FORGE.z), FORGE.z)
  const BOWL = 0.84
  const bowlOf = (wide) => (wide ? [-1.48, -11.95, 0.78, 0.86] : [-1.18, -11.75, 0.66, 0.68]) // the fire at his right hand: x, z, how high the picture stands over the coals, how big it is
  const bowlAt = [true, false].map((w) => citadel.ground(...bowlOf(w)))
  const spare = new WebGLRenderTarget(8, 8)
  const mouth = v(0, 1.62, 0.2).add(SEAT) // the king's
  // Gets something ready to be shown: its shaders and buffers are made now, so
  // nothing stutters when the visitor reaches it.
  // As many new surfaces go in per frame as fit in a moment, so the king keeps moving
  // meanwhile. The graphics card then builds them side by side.
  const beat = () => new Promise((r) => { const late = setTimeout(r, 40); requestAnimationFrame(() => { clearTimeout(late); r() }) })
  let busy = 0
  const feed = async (object, paced) => {
    casts(object)
    const made = new Set()
    const parts = []
    object.traverse((o) => { if (o.material && !parts.some((q) => q.material === o.material)) parts.push(o) })
    for (const part of parts) {
      if (dead) break
      const before = renderer.info.programs.length, started = performance.now()
      renderer.setRenderTarget(spare)
      renderer.compile(part, camera, scene).forEach((m) => made.add(m))
      renderer.setRenderTarget(null)
      if (renderer.info.programs.length > before) busy += performance.now() - started
      if (paced && busy > (complete ? 9 : 36)) { busy = 0; await (complete ? beat() : pause()) }
    }
    return made
  }
  let line = Promise.resolve()
  const begin = (object, paced = true) => (line = line.then(() => feed(object, paced)))
  // Asking is slow while the card is busy, so only the next one is asked for.
  const onSpare = (object) => () => { renderer.setRenderTarget(spare); renderer.render(object, camera); renderer.setRenderTarget(null) }
  const prepare = async (object, making = begin(object)) => {
    await built(await making)
    await levels.each(object, onSpare(object), rest)
    await pause()
  }
  // Shapes that never change again: the graphics card has them, so the page can
  // let go of its own copy. Their size is kept, to know when they are in view.
  const bakes = import.meta.env.DEV && new URLSearchParams(location.search).has('bake')
  const shed = (object) => !bakes && object.traverse(({ geometry: g }) => {
    if (!g?.attributes.position || g.attributes.position.count < 300 || g.userData.shed) return
    g.userData.shed = true
    if (!g.boundingSphere) g.computeBoundingSphere()
    if (!g.boundingBox) g.computeBoundingBox()
    for (const a of [g.index, ...['position', 'normal', 'uv', 'extra', 'side', 'deck', 'own', 'knit', 'girth'].map((n) => g.attributes[n])]) if (a?.array && !a.isInterleavedBufferAttribute && a.usage === StaticDrawUsage) a.array = new a.array.constructor(0)
  })
  // While loading, everything is handed to the graphics card at once and
  // collected in order afterwards, instead of each part waiting for the last.
  const levels = new Levels()
  const waiting = []
  const queue = (object, name, then) => waiting.push({ object, name, then, made: begin(object) })
  // Simpler shapes for afar: not for what moves by itself, and never while the shapes are being measured.
  const add = (object, name, then, simple = true) => {
    if (simple && !bakes) casts(object)
    const taken = simple && !bakes ? paced(levels.take(object)) : null
    queue(object, name, () => { object.visible = false; scene.add(object); then?.() })
    waiting.at(-1).taken = taken
  }
  // Where everything is: worked out once a picture, and only for what is there.
  const settleAll = (o, moved_) => {
    if (o.matrixAutoUpdate) o.updateMatrix()
    if (o.matrixWorldNeedsUpdate || moved_) { if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); else o.matrixWorld.copy(o.matrix); o.matrixWorldNeedsUpdate = false; moved_ = true }
    for (const child of o.children) if (child.visible) settleAll(child, moved_)
  }
  // While the eye stands still, it is enough to look now and then at what is in sight.
  const arrange = (fov) => {
    settleAll(scene)
    if (levels.list.length && !(restful && ticks % 6)) levels.tick(camera, eye, (H * sharp) / (2 * Math.tan((fov * Math.PI) / 360)), LEVELS[fine].slack)
  }
  await prepare(citadel.group, begin(citadel.group, false))
  if (import.meta.env.DEV) window.solid = citadel.solid

  const places = createPlaces({ projects, jobs, forge: { middle: forgeAt.clone().add(v(0, 1.95, 0)) }, eyes: v(1.70, 2.36, -11.91) })

  /* The page decides the route: every [data-stop] has its own view. */
  let stops = []
  let wide = true
  let W = 1
  let H = 1
  const first = { service: -1, skill: -1, armory: -1, job: -1, guide: -1, contact: -1 }
  let sharp = 1
  const measure = () => {
    if (resting) return
    W = canvas.clientWidth
    H = canvas.clientHeight
    wide = matchMedia(wideQuery).matches
    const level = LEVELS[fine]
    sharp = Math.min(Math.max(devicePixelRatio, level.least ?? 0), level.dpr, Math.sqrt(level.area / (W * H))) * ease
    const w = Math.round(W * sharp), h = Math.round(H * sharp)
    renderer.setPixelRatio(1)
    renderer.setSize(w, h, false)
    post.size(w, h)
    hole.resize(w, h, (level.hole * (0.5 + ease * 0.5)) / Math.max(1, sharp * 0.9))
    camera.aspect = W / H
    stops = [...document.querySelectorAll('[data-stop]')].map((el) => ({ y: stopY(el), ...places.view(el.dataset.stop, Number(el.dataset.n ?? 0), { wide, aspect: W / H, half }) }))
    for (const k of Object.keys(first)) first[k] = stops.findIndex((s) => s.kind === k)
  }
  measure()
  // Changes how fine the picture is, without starting afresh.
  const refine = (to, by = 1) => {
    fine = clamp(to, 0, LEVELS.length - 1); ease = by
    const level = LEVELS[fine]
    if (post.picture.samples !== level.samples) { post.picture.samples = level.samples; post.picture.dispose() }
    post.contact(Boolean(level.hug))
    shade.resize(level.shade)
    dust.points.geometry.setDrawRange(0, Math.round(dust.points.geometry.attributes.position.count * level.dust))
    measure()
    onFine?.(NAMES[fine], auto)
  }
  refine(fine)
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
    const d = goal - now, from_ = stops[Math.max(0, Math.min(stops.length - 1, Math.floor(now + (d < 0 ? -1e-4 : 0))))], next_ = stops[Math.min(stops.length - 1, stops.indexOf(from_) + 1)]
    const most = Math.max(from_ && soars(from_, next_) ? 0.21 : 0.42, (Math.abs(d) - 0.9) * 1.5) // the two long flights take their time
    walk += (Math.max(-most, Math.min(most, d * 2.6)) - walk) * (1 - Math.exp(-dt * 6))
    const next = now + walk * dt
    if ((goal - next) * d <= 0) { walk = 0; return goal }
    return next
  }
  // Two flights through the open air. From the throne up over the king, round to the whole
  // World Tree, and down to its lowest bough; and from the last realm back over the falls
  // to the rock of the king, where his forge is.
  const soars = (a, b) => (a.kind === 'hero' && b.world === 0 ? 1 : a.world >= 0 && b.kind === 'service' ? 2 : 0)
  const flights = { 1: null, 2: null }
  const soarBy = (n, k, a, b, from, to) => {
    const key = `${W}x${H}`
    if (flights[n]?.key !== key) {
      const mid = n === 1 ? [v(-3, 17, -13), v(4, 40, -44), v(44, 50, -34), v(92, 31, 48)] : [v(-122, 20, 46), v(-94, 33, 12), v(-46, 26, 6), v(-12, 11, 14)]
      flights[n] = { key, curve: new CatmullRomCurve3([from, ...mid, to].map((p) => p.clone()), false, 'centripetal') }
    }
    const c = flights[n].curve
    c.points[0].copy(from); c.points[c.points.length - 1].copy(to)
    const s = smooth(0, 1, k) * 0.5 + k * 0.5
    c.getPoint(s, eye)
    // Where it looks: at what it leaves, then at the middle of it all, then at where it goes.
    const seen = n === 1 ? ahead.set(-14, 14, 126) : ahead.set(2, 0, 0), turnTo = (p, o = eye) => Math.atan2(p.x - o.x, p.z - o.z), tilt = (p, o = eye) => Math.atan2(p.y - o.y, Math.hypot(p.x - o.x, p.z - o.z))
    const u = smooth(0.06, 0.48, k), w = smooth(0.62, 0.97, k), y0 = turnTo(a.c, from), t0 = tilt(a.c, from), y1 = turnTo(seen), t1 = tilt(seen), y2 = turnTo(b.c), t2 = tilt(b.c)
    let d1 = y1 - y0, d2 = y2 - y1
    d1 -= Math.round(d1 / (Math.PI * 2)) * Math.PI * 2; d2 -= Math.round(d2 / (Math.PI * 2)) * Math.PI * 2
    if (n === 1 && d1 > 0) d1 -= Math.PI * 2 // it turns past the bridge
    const yaw = y0 + d1 * u + d2 * w, pitch = lerp(lerp(t0, t1, u), t2, w), far = lerp(from.distanceTo(a.c), to.distanceTo(b.c), k)
    centre.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(far).add(eye)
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
    if (done === 'flap') { setTimeout(() => play('wings', 9, 0.4), 440); setTimeout(() => sound.caw(1), 520) } else if (done === 'ruffle') setTimeout(() => play('brush'), 380); else if (done === 'hop') [0.52, 1.10, 1.66].forEach((s) => setTimeout(() => play('knock', 0.10), s * 1000)); else if (done === 'bow') setTimeout(() => sound.caw(1), 1200);
  }
  let turning = 0 // his head
  let hovered = null
  const chest = v(0, 1.25, 0.10).add(SEAT)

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
    if (s.kind === 'armory' && armour) {
      const k = armour.under(ray.ray)
      return k >= 0 ? { cursor: 'pointer', orbit: true, set: k, click: (touch) => { if (touch && armour.pick !== k) choose(k); else onWear?.(k) } } : { cursor: 'grab', orbit: true, click: (touch) => { if (touch) choose(-1) } }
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
  // A piece of the armour to choose: the page and the model light up together.
  const choose = (k) => { if (!armour || armour.pick === k) return; armour.pick = k; if (k >= 0) play('tink', k); dispatchEvent(new CustomEvent('piece', { detail: k })) }

  const move = (e) => {
    moved = performance.now()
    aim(e)
    if (e.pointerType !== 'touch') lean.copy(mouse)
    if (!hold) { const t = target(); hovered = t?.name ?? null; if (e.pointerType !== 'touch' && at()?.kind === 'armory') choose(t?.set ?? -1); canvas.style.cursor = t?.cursor ?? ''; return }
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
    if (h.far < 7 && e.type === 'pointerup') h.click?.(e.pointerType === 'touch')
  }
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)
  const drift = (e) => { moved = performance.now(); if (e.pointerType !== 'touch' && e.target !== canvas) { lean.set((e.clientX / W) * 2 - 1, 1 - (e.clientY / H) * 2); hovered = null } }
  addEventListener('pointermove', drift)
  end = () => {
    dead = true
    document.documentElement.classList.remove('riding', 'warping', 'between', 'adrift', 'flying')
    renderer.setAnimationLoop(null)
    watcher.disconnect()
    removeEventListener('resize', measure)
    removeEventListener('resize', turnOver)
    removeEventListener('pointermove', drift)
    tags.replaceChildren()
    block.dispose()
    post.dispose()
    shade.dispose()
    easels.forEach((e) => e?.dispose())
    renderer.dispose()
  }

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
    if (roam.k > 0) words = [] // the page and its words are away
    else if (wide && performance.now() - measured > 400) { measured = performance.now(); words = [...document.querySelectorAll('.stop.now :is(.head, .side) > *')].map((el) => el.getBoundingClientRect()).filter((o) => o.width) } else if (!wide) words = []
    for (let i = from; i < names.length; i++) if (names[i].shown) { names[i].shown = false; names[i].b.className = '' }
  }

  /* Every frame */
  let now = where()
  let entered = false
  let complete = false // everything is here
  let intro = 1
  let wake = 0
  let push = 0 // 0: the whole scene, the king asleep. 1: close to him, once his crown comes home
  let time = 0
  let shown = -1
  let dive = 0 // 0 outside, 1 inside a project
  let ticks = 0
  let slow = 0
  let counted = -60 // the first second is always uneven
  let spent = 0
  let limit = 0.0215 // later than this is late
  let last_ = 0
  let palm = 0
  let pulse = 0
  let shake = 0
  let carried = false // on the Bifrost
  const tread = new Vector3() // where the last frame was seen from
  let walked = 0, stepped = 0, hearth = 1
  let between = false // on the way from one stop to the next
  let faded = 0
  let walk = 0 // how fast the visitor goes from stop to stop
  let hop = null // a long trip through the mist
  // Tells the page which name to cut into the mist: the id of a place, 'tree', or nothing.
  let crossing = null, heading = 1
  let veil = 0, parting = false // how far the mist is closed, and if it is opening
  const cross = (id) => { if (id === crossing) return; crossing = id; document.documentElement.classList.toggle('adrift', Boolean(id)); dispatchEvent(new CustomEvent('cross', { detail: id })) }
  const placeNear = (y) => { let best = 0; stops.forEach((s, i) => { if (Math.abs(s.y - y) < Math.abs(stops[best].y - y)) best = i }); return placeAt(best).id }
  // The flight. k: 0 on the page, 1 in the air. mist: the change happens inside of a cloud.
  const roam = { on: false, k: 0, mist: false, s: 0, near: null, pin: null, jump: null, film: null, veil: 0, into: null, touched: {}, gate: -1 }
  let films = null
  const filmEye = v(0, 0, 0), filmAt = v(0, 0, 0)
  const dawn = { key: v(-0.52, 0.76, -0.38).normalize(), keyCol: new Color(2.5, 2.6, 2.85), rim: v(-0.17, 0.34, 0.92).normalize(), rimCol: new Color(3.6, 1.9, 0.9), amb: 0.46, veins: 0.8, sky: { top: new Color('#070b11'), low: new Color('#1b2937'), glow: new Color('#ff9a4a') } }
  const toDawn = (k) => {
    shared.uKeyDir.value.lerp(dawn.key, k).normalize()
    shared.uRimDir.value.lerp(dawn.rim, k).normalize()
    shared.uKeyCol.value.lerp(dawn.keyCol, k)
    shared.uRimCol.value.lerp(dawn.rimCol, k)
    const u = sky.uniforms
    u.uTop.value.lerp(dawn.sky.top, k)
    u.uLow.value.lerp(dawn.sky.low, k)
    u.uGlow.value.lerp(dawn.sky.glow, k)
    u.uVeins.value = lerp(u.uVeins.value, dawn.veins, k)
    shared.uHaze.value.copy(u.uLow.value).multiplyScalar(0.16)
    shared.uAmb.value.setScalar(lerp(shared.uAmb.value.r, dawn.amb, k))
  }
  // Which stop on the page belongs to a place, and the place to a stop.
  const stopOf = (id) => { const e = document.getElementById(id), all = [...document.querySelectorAll('[data-stop]')]; return Math.max(0, all.indexOf(e)) }
  const groundOf = (s) => (s.world >= 0 ? projects[s.world].id : s.kind === 'job' || s.kind === 'hall' ? (s.n ? `experience-${s.n + 1}` : 'experience') : s.kind === 'service' ? 'services' : s.kind === 'guide' || s.kind === 'contact' ? s.kind : 'skills')
  let atlas = null
  const map = { on: false, az: 0.2, el: 0.12, zoom: 1, push: 0, pick: null, at: v(0, 0, 0), dist: 0, first: true, pin: null, moved: 0 }
  let before = 0
  let moved = 0
  let tapped = 0, brisk = false, restful = false // brisk: the screen shows more than 100 pictures a second. restful: nobody moves
  let home = null // tells the loading that the crown is whole
  let gap = 0.9 // seconds until the next point may leave
  const away = projects.map(() => (still ? 0 : 1))
  const eye = v(0, 0, 0), facing = v(0, 0, 0)
  const was = v(0, 0, 0)
  const centre = v(0, 0, 0)
  const ahead = v(0, 0, 0)
  const UP = v(0, 1, 0)
  const speed = v(0, 0, 0)
  const spot = v(0, 0, 0), MIST = new Color(0.034, 0.055, 0.070)
  const lag = new Vector2()
  let firm = false // the camera leaves the pointer alone
  const fit = (has) => { if ('shadows' in has) shade.off = !has.shadows; if ('glow' in has) post.plain = !has.glow; if ('sway' in has) firm = !has.sway }
  fit(detail)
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
    camera.setViewOffset(W, H, 0, map.pick ? H * (wide ? 0.10 : 0.16) : H * (0.015 + 0.075 * (1 - atlas.wide)), W, H)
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
    for (const o of [armour, road, tree, village, ferns, path]) if (o) o.group.visible = false
    forge.group.visible = true
    forge.tick(time, dt, 1, 0, eye, 0, true)
    road.uShow.value = 1
    raven.group.visible = true
    raven.tick(time, dt, lag, Math.PI * 1.0 + 0.6, still)
    atlas.group.visible = true
    wilds.tick(time, eye); ocean.tick(eye, wilds.sail); clouds.tick(time, eye, still)
    court.group.visible = true
    court.tick(time, 1, 1, still)
    citadel.reign.tick({ time, dt, still, mood: null, forge: 0, offer: 0, voice: 0 })
    const sought = map.over ?? map.pick
    atlas.tick(dt, sought, place[sought]?.tint ?? '#ffffff', still)
    for (const w of planets) {
      const { planet } = w, over = map.over === w.id
      w.size = damp(w.size ?? 1, over || map.pick === w.id ? 1.16 : 1, 7, dt)
      planet.group.visible = true
      planet.group.position.copy(atlas.at[w.i])
      planet.group.scale.setScalar(atlas.size * w.size)
      if ((ticks + w.i) % 2 === 0) planet.tick(still ? 0 : time + w.i * 3, dt * 2, 1, 1, eye, still, null)
    }
    unlabel(0)
    if (map.pin) for (const id in map.spots) {
      const at = atlas.names[projects.findIndex((p) => p.id === id)] ?? map.spots[id]
      project2.copy(at).project(camera)
      spot.copy(at).sub(atlas.centre)
      map.pin(id, (project2.x * 0.5 + 0.5) * W, (0.5 - project2.y * 0.5) * H, spot.x * Math.sin(map.az) + spot.z * Math.cos(map.az), W, H, atlas.under.has(id))
    }
    arrange(fov)
    shade.draw(scene, map.at, clamp(map.dist * tan * 1.25, 3, 17), shared.uKeyDir.value, 1)
    dust.uniforms.uEye.value.copy(eye)
    dust.uniforms.uTime.value = time
    dust.uniforms.uShow.value = 1
    renderer.setClearColor(0, 1)
    renderer.setRenderTarget(post.picture)
    renderer.render(scene, camera)
    post.hug(camera, 0.9)
    post.finish(time, 0, 0, still ? 0 : ride, hop ? glow : glow.copy(ice), hop?.t >= 1)
  }
  const stampOf = (t) => (performance.now() - t) / 1000
  const mapReady = async () => {
    const shape = Math.round(clamp((W / H - 0.46) / 1.32) * 8) / 8
    if (atlas?.wide === shape) return
    const made = await paced(createAtlas(shared, sky, carved, { rock: models.rock, stone: citadel.stone, forge: forgeAt, skills, stations: road.stations.map((s) => s.group), wide: shape, low, projects, rims: projects.map((p) => stoneOf[p.id]), leaves: yggdrasil.leaves.material.uniforms.map.value }))
    await prepare(made.group)
    if (atlas) { scene.remove(atlas.group); atlas.dispose() }
    scene.add(made.group)
    atlas = made
  }
  // Everything takes its place on the tree. A phone that is turned over gets another tree.
  const spread = () => { settle(true); map.spots = { ...atlas.pins }; planets.forEach((w) => { map.spots[w.id] = atlas.at[w.i] }) }
  let turned = 0
  const turnOver = () => { clearTimeout(turned); if (map.on) turned = setTimeout(async () => { if (!dead && map.on) { await mapReady(); if (map.on) { spread(); map.first = true } } }, 300) }
  addEventListener('resize', turnOver)
  // Where things stood before the map moved them.
  const settle = (on) => {
    const g = raven.group
    planets.forEach((w) => { w.planet.facing = on ? gate(w.i).front + Math.PI : null })
    yggdrasil.group.visible = !on
    wilds.group.visible = true
    forge.group.traverse((o) => { if (o.isPoints) o.visible = !on })
    raven.wood.visible = !on
    if (on) { raven.home ??= g.position.clone(); g.scale.setScalar(2.1); g.rotation.y = Math.PI - 0.35; g.position.copy(raven.bird.position).multiplyScalar(-2.1).applyAxisAngle(UP, g.rotation.y).add(atlas.perch); g.updateMatrixWorld() } else { g.position.copy(raven.home); g.rotation.y = 0; g.scale.setScalar(1); atlas.group.visible = false }
  }

  const frame = (stamp) => {
    if (dead) return
    // With nothing moving, fast screens don't need every frame: some fifty a second are enough for the fires and the sea.
    if (stamp - tapped > 1) { brisk = stamp - tapped < 9.5; tapped = stamp }
    restful = entered && stamp - moved > 1500
    if (restful && stamp - before < (brisk ? 16 : 12)) return
    let real = before ? (stamp - before) / 1000 : 0.016
    before = stamp
    if (document.hidden) return
    if (import.meta.env.DEV) window.meter?.('start', renderer)
    const dt = import.meta.env.DEV && window.pace ? window.pace() : Math.min(0.05, real) // pace: time in steps, to look at a movement
    if (import.meta.env.DEV && window.pace) real = dt
    ticks++
    if (!still) time += dt
    shared.uTime.value = time

    // Lower the picture a step when the device can't keep up: every 140 frames, or sooner when they come slowly.
    if (entered && real < 1.5 && ++counted > 0) {
      spent += real
      if (real > limit) slow++
      if (counted > 139 || (spent > 2.6 && counted > 15)) {
        const late = slow / counted, pace = spent / counted
        if (auto) {
          // A screen that is held at 30 pictures a second, as phones do to save power, doesn't get faster from a simpler one.
          if (late > 0.9 && Math.abs(pace - 0.0333) < 0.0008 && Math.abs(last_ - pace) < 0.0008) { limit = 0.043; refine(best) }
          else if (late > 0.44) {
            steady = 0
            if (pace > 0.045 && fine > 0) refine(fine - 1)
            else if (ease > 0.75) refine(fine, ease * 0.84)
            else if (fine > 0) refine(fine - 1)
            else if (sharp > 0.55) refine(0, ease * 0.9)
            else if (pace > 0.042) { onHeavy?.(); onHeavy = null } // the simplest picture still comes too late
          } else if (late > 0.03) steady = 0
          else if (++steady > 12 && tries < 2 && (ease < 1 || fine < best)) { steady = 0; tries++; if (ease < 1) refine(fine); else refine(fine + 1) }
        }
        last_ = pace
        counted = slow = spent = 0
      }
    }

    const goal = where()
    if (Math.abs(goal - now) > 0.002 || visit || hop || intro > 0.01 || courier?.on || roam.k > 0) moved = stamp
    now = still ? Math.round(goal) : Math.abs(goal - now) < 0.0004 ? goal : follow(goal, dt)
    intro = still ? (entered ? 0 : 1) : damp(intro, entered ? 0 : 1, 1.35, dt)
    if (intro < 0.0015) intro = 0
    wake = still ? Number(complete) : damp(wake, complete ? 1 : 0, 1.7, dt)
    push = damp(push, complete || landed.some((x) => x === 2) ? 1 : 0, 0.95, dt)
    pulse *= Math.exp(-dt * 1.8)
    shake *= Math.exp(-dt * 6)
    lag.set(damp(lag.x, still || firm ? 0 : lean.x, 3, dt), damp(lag.y, still || firm ? 0 : lean.y, 3, dt))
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
    const riding = a.ride && a !== b, soar = !riding && a !== b && soars(a, b), open = soar ? smooth(0, 0.34, k) * (1 - smooth(0.70, 1, k)) : 0
    const leap = a.c === b.c ? 0 : Math.sin(k * Math.PI)
    let ride = 0
    let rush = 0
    let wing = 0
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
      if (soar) soarBy(soar, k, a, b, pose(a), pose(b))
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
      if (soar) { toDawn(open); shared.uKeyCol.value.multiplyScalar(1 + 0.4 * open); shared.uAmb.value.multiplyScalar(1 + 0.3 * open) }
    }
    let fov = riding ? view.fov ?? FOV : lerp(a.fov ?? FOV, b.fov ?? FOV, k) + (soar ? Math.sin(k * Math.PI) ** 2 * (wide ? 24 : 16) : 0)
    if (intro > 0) {
      const e = intro * intro * (3 - 2 * intro), s = stops[0]
      // He wakes to the left of the black hole, with the raven in front of it.
      const near_ = smooth(0, 1, push), az = lerp(s.az, lerp(0.13, wide ? 0.21 : 0.10, near_), e) + lag.x * 0.05, el = lerp(s.el, lerp(-0.035, -0.05, near_), e) - lag.y * 0.03
      centre.lerpVectors(s.c, spot.copy(SEAT).add(ahead.set(0, lerp(wide ? 2.5 : 2.2, wide ? 1.6 : 1.72, near_), 0)), e)
      eye.copy(round(az, el, lerp(s.dist, lerp(wide ? 7.8 : 15, wide ? 5.4 : 7.4, near_), e))).add(centre)
      ox = lerp(s.ox, wide ? 0.13 * wake : 0, e)
      oy = lerp(s.oy, wide ? 0 : lerp(0.10, -0.16, near_), e)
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
    // Into the air, and down again to where the page is.
    roam.k = clamp(roam.k + (roam.on ? dt / 2.3 : -dt / 2.2))
    const high = smooth(0, 1, roam.k), aloft = roam.mist ? roam.k > 0.5 : roam.k > 0
    if (roam.k > 0) {
      // A film: the mist closes, the camera leaves the raven, and the mist opens again.
      let film = roam.film, taken = null
      // First the raven lands on its perch and looks around for a moment.
      if (film?.rest > 0) {
        const { perch } = flight.me
        if (!perch) { film.done?.(false); film = roam.film = null }
        else if (perch.phase === 'sit' && (film.rest -= dt) <= 0) play('wind')
      }
      const closing = film && !(film.rest > 0) && (!film.on || film.over)
      roam.veil = clamp(roam.veil + (closing ? dt / 0.55 : -dt / 0.9))
      if (closing && roam.veil >= 1) {
        if (!film.on) { Object.assign(film, { on: true, t: 0, back: flight.pos.clone(), head: flight.me.head }); const fly = films.flight(film.id); const it = film; flight.me.act = fly && ((_, o) => fly(it.t * it.pace, o)); film.began?.() } else { flight.me.act = null; if (!flight.seat(film.id)) flight.put(film.back, film.head, 0.2); film.done?.(true); film = roam.film = null }
      } else if (film?.on && !film.over) { film.t += dt; if (film.t * film.pace > films.films[film.id].long - 0.5) film.over = true }
      if (film?.on) { taken = films.look(film.id, film.t * film.pace, filmEye, filmAt); if (taken.n !== film.n) { film.n = taken.n } }
      flight.bird.visible = !taken || Boolean(flight.me.act)
      // Through the painting of a project, and out of it again
      if (roam.into && visit && !visit.on && dive < 0.5 && !roam.into.back) { roam.into.back = true; const { at, n } = roam.into; flight.put(spot.copy(at).addScaledVector(n, flight.me.far * 1.25), Math.atan2(n.x, n.z), 0.9) }
      flight.me.into = roam.into && dive > 0 ? { at: roam.into.at, k: clamp(dive * 2), out: roam.into.back } : null
      if (!visit) roam.into = null
      const beat = flight.tick(dt, time, roam.mist ? Number(aloft) * smooth(0.5, 0.95, roam.k) : high, roam.on, roam.mist ? null : eye, centre, W < H ? 1 + 0.75 * (1 - W / H) : 1, taken && filmEye, film?.on && films.films[film.id].lights, still)
      if (beat && roam.on && !taken) play('wings', 1, 0.05)
      const w = roam.mist ? (aloft ? 1 - 0.14 * (1 - smooth(0.5, 1, roam.k)) : 0.10 * smooth(0, 0.5, roam.k)) : high
      if (roam.mist) wing = roam.on ? roam.k : 1 - roam.k
      else eye.y += Math.sin(high * Math.PI) * Math.min(5, eye.distanceTo(flight.eye) * 0.12)
      if (roam.jump) {
        const j = roam.jump, was = j.t
        j.t += dt / 1.9
        if (was < 0.5 && j.t >= 0.5) { const s = flight.spots.find((q) => q.id === j.id); flight.start(j.id, s.front ?? flight.me.az) }
        ride = Math.max(ride, smooth(0, 0.40, 0.5 - Math.abs(j.t - 0.5)))
        glow.set(place[j.id.split('-')[0] === 'experience' ? 'experience' : j.id]?.tint ?? '#cfe0ea')
        if (j.t >= 1) roam.jump = null
      }
      eye.lerp(flight.eye, w)
      centre.lerp(flight.centre, w)
      fov = lerp(fov, 50, w)
      if (taken) { eye.copy(filmEye); centre.copy(filmAt); fov = W < H ? taken.fov * 1.45 : taken.fov }
      if (roam.veil > 0) { ride = Math.max(ride, smooth(0, 0.85, roam.veil)); glow.set('#cfe0ea') }
      const by_ = taken ? eye : flight.pos
      roam.by = by_
      ox *= 1 - w
      oy = lerp(oy, taken ? 0 : H < 520 ? -0.11 : W < H && flight.me.inside >= 0 ? -0.07 : 0, w) // the raven stays above the card
      rush = 0
      toDawn(w)
      // How far along the Bifrost the raven is
      let at_ = 0
      for (let n = 0; n < stationAt.length; n++) { const p = stationAt[n], q = stationAt[n + 1]; if (by_.x < p.p.x) { if (!n) at_ = p.s * clamp(by_.x / p.p.x); break } at_ = q ? lerp(p.s, q.s, clamp((by_.x - p.p.x) / (q.p.x - p.p.x))) : p.s + Math.min(40, by_.x - p.p.x) }
      roam.s = at_
      // The doors of a hall open for the raven. In there it wakes what it flies past.
      const gate = stationAt.findIndex((q) => Math.abs(at_ - q.s) < 44 && Math.abs(by_.z - q.p.z) < 30)
      if (gate !== roam.gate) { roam.gate = gate; if (gate >= 0) play('door') }
      if (flight.me.inside >= 0 && !taken && ticks % 5 === 0) road.names(flight.me.inside).forEach(([, p], i) => { const id = `${flight.me.inside}:${i}`; if (p.distanceTo(flight.pos) < 1.9 && !(time - roam.touched[id] < 2.6)) { roam.touched[id] = time; road.poke(flight.me.inside, i); play('stone', i) } })
    } else if (flight?.group.visible) flight.group.visible = false
    if (flight && aloft) flight.group.visible = true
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
      if (roam.into) { const { at, n } = roam.into; centre.lerp(at, smooth(0, 0.7, dive * 2)); eye.lerp(spot.copy(at).addScaledVector(n, 1.0 + 3 * (1 - e)), e) } else eye.lerp(centre, e * 0.8)
      ox *= 1 - e
      oy *= 1 - e
      rush = Math.max(rush, (dive < 0.5 ? e : 1 - smooth(0.5, 1, dive)) * 0.35)
      ride = Math.max(ride, dive < 0.5 ? smooth(0.35, 1, e) : 1 - smooth(0.52, 0.9, dive))
      if (visit) glow.set(visit.colour)
    }

    const onBridge = ride > 0.22 && dive === 0 && !roam.k
    if (onBridge !== carried) { carried = onBridge; if (carried && !hop) play('wind'); document.documentElement.classList.toggle('riding', carried) }
    if (Math.abs(goal - now) > 0.01) heading = goal > now ? 1 : -1
    // The name stands while the mist is closed. It goes before the mist opens, so it never lies over a place.
    if (Math.abs(ride - veil) > 0.002) parting = ride < veil
    veil = ride
    if (!hop && !visit && !roam.k) cross(riding && !still && entered && ride > (parting ? 0.93 : 0.45) ? placeAt(heading > 0 ? i + 1 : i).id : null)
    else if (visit && !hop) cross(visit.on && dive > 0.12 && dive <= 0.5 ? visit.id : null)
    const hallNow = dive >= 0.5 && visit
    if (hallNow) {
      unlabel(0)
      inHall(dt)
      dust.uniforms.uEye.value.copy(camera.position)
      renderer.setClearColor(0, 1)
      renderer.setRenderTarget(post.picture)
      renderer.render(stage.scene, camera)
      post.hug(camera)
      post.finish(time, still ? 0 : rush, 0, still ? 0 : ride, glow, visit.on)
      return
    }

    // Steps: planks on the bridges and in the halls, snow on the king's ledge. Whoever flies
    // or rides makes none.
    const went = Math.hypot(eye.x - tread.x, eye.z - tread.z)
    tread.copy(eye)
    if (entered && !aloft && !hop && !visit && !map.on && !still && dive === 0 && intro < 0.02 && ride < 0.5 && Math.abs(goal - now) > 0.004 && went / dt < 9) {
      walked += went
      if (walked > 1.25 && time - stepped > 0.44) { walked = 0; stepped = time; play('tread', view.world >= 0 || placeAt(near).id === 'experience', 0.75) }
    } else walked = 0.6

    // Only while building: a camera that can be put anywhere, for close inspection.
    if (import.meta.env.DEV && window.look) { eye.set(...window.look.eye); centre.set(...window.look.at); fov = window.look.fov ?? 30; ox = oy = 0 }
    camera.position.copy(eye)
    camera.lookAt(centre)
    camera.fov = fov
    camera.near = clamp(eye.distanceTo(centre) * 0.03, 0.03, 0.6)
    camera.setViewOffset(W, H, -ox * W, -oy * H, W, H)
    camera.updateMatrixWorld()
    const reach = eye.distanceTo(centre)
    shared.uDense.value = aloft ? lerp(Math.min(0.02, 0.12 / Math.max(4, reach)), 0.0019, high) : Math.min(0.02, 0.12 / Math.max(4, reach))

    // Up here the air is bright with mist: what is far away fades into it, and never turns black.
    shared.uHaze.value.lerp(MIST, aloft ? high * 0.85 : view.world >= 0 || soar ? 0.40 + 0.45 * open : 0)

    // The eclipse, only where the king stands
    const main = riding || k > 0.5 ? view.hole : a.hole
    hole.quad.visible = Boolean(main) && !aloft
    hole.far.visible = false
    sky.uniforms.uSun.value.copy(main ? main.at : centre).sub(eye).normalize()
    if (aloft) { sky.uniforms.uSun.value.copy(dawn.rim); hole.hang(screen, camera, ABOVE, still ? 4 : time, high, still ? 9 : low ? 4 : 2) } else if (soar === 2 && open > 0) hole.hang(screen, camera, ABOVE, time, open, low ? 4 : 2)
    if (hole.quad.visible) {
      hole.place(main.at, main.size, main.x, main.z)
      hole.uniforms.uPower.value = 0.42
      hole.uniforms.uWide.value = 5.4 // a narrow disk: nothing of it runs behind the words
      hole.sparks.material.uniforms.uShow.value = 0.35
      if (!still) shared.uKeyCol.value.multiplyScalar(lerp(1, hole.live(time), 0.8)) // its light flickers over the king
      hole.draw(screen, camera, still ? 4 : time)
    }

    // The king
    const is = (kind) => a.kind === kind || b.kind === kind
    const last = (riding ? view.end : lerp(a.end, b.end, k)) * (1 - high)
    const dusk = (s) => (s.kind === 'hero' ? 1 : s.kind === 'service' ? 0.55 : s.kind === 'guide' ? 0.45 : 0)
    shared.uDusk.value = (riding ? dusk(view) : lerp(dusk(a), dusk(b), k)) * (1 - high) * (1 - open)
    const start = aloft ? 0 : riding ? view.near : lerp(a.near, b.near, k)
    const xs = now - first.skill, picks = first.armory >= 0 ? 1 : 0 // one stop more, where the visitor chooses a piece
    if (armour && armour.pick >= 0 && Math.abs(now - first.armory) > 0.4) choose(-1)
    const around = flight && (fine > 0 || aloft || soar > 0 || view.world >= 0) // the sea, the mountains and the World Tree are always there, but for the weakest devices
    citadel.group.visible = aloft || soar ? eye.length() < 190 : view.world < 0 && eye.distanceTo(SEAT) < 46
    if (citadel.group.visible) {
      const front = Math.cos(Math.atan2(eye.x - SEAT.x, eye.z - SEAT.z)), behind = smooth(0.2, -0.6, front)
      // One after another, calmly, also when everything is there at once.
      gap -= Math.min(0.2, real)
      const turn = landed.findIndex((on) => on === false || on === true)
      if (turn >= 0 && landed[turn] && gap <= 0) { landed[turn] = 1; gap = (import.meta.env.DEV && window.gap) || 0.17 }
      landed.forEach((on, n) => { away[n] = still ? 0 : on === 1 || on === 2 ? Math.max(0, away[n] - Math.min(0.2, real) / 1.15) : 1; if (on === 1 && away[n] < 0.02) { landed[n] = 2; pulse = Math.max(pulse, 0.55); if (landed.every((x) => x === 2)) home?.() } })
      // The picture rises once the fire burns.
      palm = still ? (last > 0.5 ? 1 : 0) : clamp(palm + (last > 0.8 && beacon?.burn > 0.55 ? dt / 1.5 : -dt / 0.7))
      citadel.uniforms.uRunes.value = (complete ? 0.55 + 0.45 * (1 - intro) : 0.22) + pulse * 1.6 + (sound.loud('king') ?? 0) * 1.5 // the crystal answers his voice
      citadel.uniforms.uPalm.value = palm
      const s = still ? 0 : 1
      const nod = citadel.reign.head
      turning = damp(turning, lag.x * lerp(0.34, -0.95, behind) * wake * s, 5, dt)
      face.neck.rotation.set(0.30 * (1 - wake) - lag.y * 0.10 * s * wake + 0.02 * Math.sin(time * 0.7) * s + nod.x, turning + nod.y, 0.03 * Math.sin(time * 0.43) * s + nod.z, 'YXZ')
      face.pose({ time, dt, away, still, gaze: gaze.set(lag.x * 0.30 * (1 - behind), lag.y * 0.16), rune: wake * (0.55 + pulse * 0.6), asleep: 1 - smooth(0.35, 0.75, wake) })
      const gone = armour ? smooth(-0.8, -0.3, xs) * (1 - smooth(skills.length + picks - 0.75, skills.length + picks - 0.2, xs)) * (1 - smooth(0, 0.5, high)) : 0
      if (Math.abs(gone - faded) > 0.001 || (gone === 0 && faded !== 0)) { faded = gone; citadel.fade(gone) }
      // At the forge his free hand leads the hammer. At the beacon it carries the light.
      const xv = now - first.service, there = smooth(-0.6, -0.1, xv) * (1 - smooth(services.length - 0.9, services.length - 0.4, xv)) * (1 - high)
      const mood = intro > 0.4 || is('contact') || there > 0.4 || gone > 0.02 ? 'watch' : is('guide') ? 'heed' : null
      citadel.reign.tick({ time, dt, still, mood, forge: there, swing: forge?.swing, offer: smooth(0.30, 0.95, last), voice: sound.loud('king') ?? 0 })
      if (raven) {
        raven.bird.visible = high < 0.35 && !courier?.on // in the air the visitor has its wings, and it brings the resume itself
        raven.group.visible = aloft || is('guide') || (is('contact') && last < 0.6) || start > 0.5 // its branch would stand behind the words of the beacon
        if (raven.group.visible) raven.tick(time, dt, lag, Math.atan2(eye.x - raven.eyes.x, eye.z - raven.eyes.z), still)
      }
    } else if (raven) raven.group.visible = false

    // The beacon
    if (beacon) {
      const far = aloft || view.kind === 'guide' || view.kind === 'contact'
      beacon.group.visible = far || Boolean(around)
      beacon.near.visible = far
      beacon.uniforms.uAir.value = 1
      beacon.hearths.visible = !aloft && last > 0.001 // from the air they would hang over the peaks without a hearth
      if (far) {
        const px = (H * sharp) / (2 * Math.tan((fov * Math.PI) / 360)), [x, z, y, size] = bowlOf(wide)
        beacon.near.position.set(x, bowlAt[wide ? 0 : 1], z)
        const cold = beacon.burn < 0.02, burn = beacon.tick(time, dt, Math.max(last, aloft ? high : 0), px, still)
        if (cold && beacon.burn >= 0.02 && entered && !aloft) play('ignite')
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
        if (last > 0) shared.uKeyCol.value.multiplyScalar(lerp(1, 0.25 + 0.75 * burn, clamp(last)))
      } else citadel.uniforms.uFireAt.value.w = 0
      signal.tick(time, dt, far ? palm : 0)
    }

    // The court. Its fires burn low while something else is being shown before it.
    if (court) {
      court.group.visible = citadel.group.visible
      const dim = is('contact') ? 0.8 : is('skill') ? 0.20 : is('armory') ? 0.30 : is('service') ? 0.7 : 1
      hearth += (lerp(dim, 1, high) - hearth) * (1 - Math.exp(-dt * 2.5))
      if (court.group.visible) court.tick(time, 0.12 + 0.88 * hearth, hearth, still)
    }

    // The forge
    if (forge) {
      const x = now - first.service, show = Math.max(aloft ? high : 0, smooth(-0.6, -0.1, x) * (1 - smooth(services.length - 0.75, services.length - 0.3, x)))
      forge.group.visible = citadel.group.visible && show > 0.001
      if (aloft !== roam.bare) { roam.bare = aloft; forge.group.traverse((o) => { if (o.isPoints) o.visible = !aloft }) } // its picture of light belongs to the page
      citadel.hammer.visible = forge.group.visible // the smith's tool stays at the forge
      if (forge.group.visible) {
        const blow = forge.tick(time, dt, show, clamp(Math.round(x), 0, services.length - 1), eye, ((H * sharp) / 900) * (wide ? 1.3 : 1.7), still)
        if (blow && !aloft) { shake = still ? 0 : 0.7 * show; pulse = Math.max(pulse, 0.35); if (show > 0.5) play('anvil') }
        if (!aloft) shared.uRimCol.value.multiplyScalar(0.55 + forge.heat.value * 0.55)
      }
    }

    // The armour
    if (armour) {
      armour.group.visible = citadel.group.visible && xs > -1 && xs < skills.length + picks && high < 0.4
      if (armour.group.visible) { armour.sparks.material.uniforms.uPx.value = (H * sharp) / (2 * Math.tan((fov * Math.PI) / 360)); armour.tick(time, dt, xs, eye, still) }
    }

    // The road
    if (road) {
      const x = now - first.job, end = jobs.length * 2 - 1
      const show = soar ? 1 : aloft ? Math.max(high, Number(is('job') || is('hall'))) : still ? Number(is('job') || is('hall')) : riding && a.kind === 'hall' ? (k < 0.5 ? 1 : 0) : smooth(-0.92, -0.30, x) * (x > end + 0.5 ? 0 : 1)
      road.group.visible = show > 0.001
      if (road.group.visible) { const s = a.track && b.track ? lerp(a.track, b.track, k) : (a.track ?? b.track ?? 0); road.tick(aloft ? (a.track && high < 0.5 ? s : roam.s) : soar ? 60 : s, show, eye, time, dt, still, aloft || soar ? 1 : 0) }
    }

    // The wilds, once the visitor is up there
    if (wilds) { wilds.group.visible = around; if (around) { wilds.tick(time, eye); ocean.tick(eye, wilds.sail); clouds.tick(time, eye, still); const s = flight.spots.find((q) => q.id === 'view-ship'); s.x = wilds.sail.p.x; s.z = wilds.sail.p.z; s.floor = wilds.sail.p.y + 7 } }

    // The tree
    const among = view.world >= 0 || around
    if (path) path.group.visible = among
    if (tree) { tree.group.visible = among; if (among) tree.show(eye) }
    if (village) { village.group.visible = among; if (among) village.show(eye) }
    if (ferns) { ferns.group.visible = among; if (among) ferns.show(eye, camera.getWorldDirection(facing)) }

    // The realms
    for (const w of planets) {
      const { planet } = w
      let show = 0
      const mine = a.world === w.i || b.world === w.i
      if (among) {
        spot.copy(places.worldAt[w.i])
        show = spot.distanceTo(eye) < (aloft ? LEVELS[fine].far : 150) ? 1 : 0
      }
      planet.group.visible = show > 0
      planet.fixed = among
      if (!planet.group.visible) continue
      planet.group.position.copy(spot)
      planet.group.scale.setScalar(1) // the map shows them small
      // The scene builds itself when you arrive, and rests again once you are gone.
      const by = aloft && spot.distanceTo(roam.by ?? flight.pos) < (roam.by ? 110 : 62), here = !among || by || (mine && (stops[near].world === w.i || dive > 0))
      w.built = still || !among ? 1 : clamp(w.built + (here ? dt / 1.9 : -dt / 1.1))
      const inside = !among ? 1 : mine ? (a.world === b.world ? lerp(a.open, b.open, k) : a.world === w.i ? a.open : b.open) : aloft ? damp(w.inside, 0, 2, dt) : w.inside
      w.inside = inside
      if (mine || (ticks + w.i) % 2 === 0) { if (mine && settled() && !hold && !aloft) onScreenOf(w); const paints = aloft ? by && flight.near2(w.id, roam.by) : mine; planet.tick(still ? 0 : time + w.i * 3, mine ? dt : dt * 2, w.built, inside, eye, still, paints ? easels[w.i % 2] : null) }
    }

    // Names
    const calm = intro < 0.05 && Math.abs(now - near) < 0.16 && dive === 0 && !roam.k && !hop && !riding && !crossing
    let used = 0
    const s = stops[near]
    if (calm && s.kind === 'inside' && planets[s.world]) {
      const { planet, project } = planets[s.world]
      project.layers.forEach((layer, n) => { if (wide || n === planet.chosen) label(used++, layer.name, planet.spot(n, spot), n === planet.chosen, 6) })
    } else if (calm && s.kind === 'skill' && armour) {
      for (const t of armour.list) if (t.k === s.n && (wide || t.i === armour.kit[t.k].chosen)) { spot.copy(t.at); spot.y -= t.size * 0.62; label(used++, skills[t.k].tools[t.i][0], spot, t.i === armour.kit[t.k].chosen, 2) }
    } else if (calm && s.kind === 'armory' && armour?.pick >= 0) label(used++, skills[armour.pick].name, armour.spots[armour.pick], true, 0)
    else if (calm && s.kind === 'hall' && road) for (const [text, p, on] of road.names(s.n)) if (text) label(used++, text, p, Boolean(on), 0)
    else if (calm && hovered) { spot.copy(hovered.planet.group.position); spot.y -= hovered.planet.radius * hovered.planet.group.scale.x * 1.2; label(used++, hovered.project.name, spot, true, 4) }
    else if (aloft && road && flight.me.inside >= 0 && roam.on && !roam.film && dive === 0 && !crossing) for (const [text, p, on] of road.names(flight.me.inside)) if (text) label(used++, text, p, Boolean(on), 0)
    unlabel(used)
    if (roam.pin && roam.k > 0) {
      const at_ = flight.me.near && flight.me.inside >= 0 ? `${flight.me.near}/in` : flight.me.perch?.id === flight.me.near && flight.me.near ? `${flight.me.near}/sit` : flight.me.near
      if (at_ !== roam.near) { roam.near = at_; onAir?.(at_) }
      for (const s of flight.spots) {
        project2.set(s.x, s.floor + s.top + s.far * 0.10, s.z)
        const behind = spot.copy(project2).sub(eye).dot(ahead.copy(centre).sub(eye)) < 0
        project2.project(camera)
        roam.pin(s.id, (project2.x * 0.5 + 0.5) * W, (0.5 - project2.y * 0.5) * H, behind, Math.hypot(s.x - flight.pos.x, s.z - flight.pos.z) / flight.me.far, W, H)
      }
    }

    // Where the voices come from.
    if (ticks % 6 === 0) {
      spot.copy(mouth).applyMatrix4(camera.matrixWorldInverse)
      sound.put('king', spot.x, spot.y, spot.z)
      if (aloft) sound.put('raven', 0, -0.6, -2.4)
      else if (raven) { spot.copy(raven.eyes).applyMatrix4(camera.matrixWorldInverse); sound.put('raven', spot.x, spot.y, spot.z) }
    }
    arrange(fov)
    // Shadows, sharp around what the visitor looks at.
    if (import.meta.env.DEV) window.meter?.('shadow', renderer)
    if (ticks % (restful ? Math.max(3, LEVELS[fine].every) : LEVELS[fine].every) === 0) shade.draw(scene, centre, clamp(reach * half * Math.max(1, Math.min(1.5, W / H)) * (aloft ? 1.7 : 1.15), 0.5, aloft ? 34 : 26), shared.uKeyDir.value, 1)

    dust.uniforms.uEye.value.copy(eye)
    dust.uniforms.uTime.value = time
    dust.uniforms.uPx.value = (H * sharp) / 420
    dust.uniforms.uShow.value = 1 - rush
    renderer.setClearColor(0, 1)
    renderer.setRenderTarget(post.picture)
    if (import.meta.env.DEV) window.meter?.('scene', renderer)
    renderer.render(scene, camera)
    if (import.meta.env.DEV && window.again) { window.meter?.('again', renderer); renderer.autoClear = false; renderer.render(scene, camera); renderer.autoClear = true } // what is left once hidden things cost nothing
    if (courier?.on) { // over everything else
      courier.tick(dt, camera)
      renderer.autoClear = false
      renderer.clearDepth()
      renderer.render(courier.scene, camera)
      renderer.autoClear = true
    }
    if (import.meta.env.DEV) window.meter?.('post', renderer)
    if (rush < 0.3 && !courier?.on && !(import.meta.env.DEV && window.nohug)) post.hug(camera)
    post.finish(time, still ? 0 : rush, 0, still ? 0 : ride, glow, hop ? hop.t >= 1 : dive > 0 ? !visit?.on : riding && k >= 0.5, wing > 0 && wing < 1 ? wing : 0)
    if (import.meta.env.DEV) window.meter?.(null, renderer)
  }

  for (const one of opening) await early(...one)
  // Nothing is shown before everything is there and in its place: no picture is drawn while
  // the world is being built, so all of the time goes into building it.
  tell('king')
  hole.quad.visible = false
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
    const planet = new Realm()
    await paced(planet.make(shared, project, { low, wide: stoneOf[project.id], loadMap, carved, side: i % 2 ? -1 : 1, index: i, step: step0, shot: getShots(project.id).find((x) => x.name === step0.shot) }))
    if (import.meta.env.DEV) window.weigh?.(planet, project.id)
    add(planet.group, project.name, () => {
      shed(planet.group)
      planets.push({ i, id: project.id, project, planet, built: 0, inside: 0 })
    })
    await step('', BUILD)
  }
  const legs = legsOf(realmAt(projects.length), projects.map((p) => stoneOf[p.id]))
  const wood = await paced(growTree(realmAt(projects.length), low)), rind = worldBark(shared, sky, low)
  // Where the houses and the stairs are has been worked out ahead of time: tools/nature/stairs.mjs
  const lived = (await import('../data/stairs.json')).default[low ? 'light' : 'full'], homes = lived.homes.map((h) => ({ ...h, at: v(...h.at) }))
  if (import.meta.env.DEV && sites(realmAt(projects.length), legs, wood).some((h, i) => h.at.distanceTo(homes[i]?.at ?? v(0, 0, 0)) > 0.1)) console.error('The tree has changed: run tools/nature/stairs.mjs')
  tree = await paced(createTree(shared, realmAt(projects.length), legs, low, wood, rind, homes))
  ferns = createFerns(shared, wood, homes, low)
  fetch(fresh('/fern.bin')).then((r) => r.arrayBuffer()).then((b) => { ferns.grow(b); return loadMap(fresh('/fern.webp'), ferns.wear) }).catch(() => {})
  village = await paced(createVillage(shared, carved, { homes, stairs: lived.stairs }, realmAt(projects.length), wood, low))
  path = await paced(createPath(shared, legs, low))
  add(path.group, '', () => { path.group.visible = true })
  add(tree.group, 'the tree', () => shed(tree.group))
  add(village.group, 'the village', () => shed(village.group))
  add(ferns.group, '', null, false)
  await step('', BUILD * 2)
  forge = await paced(createForge(models, citadel, shared, low))
  add(forge.group, 'the forge')
  await step('', BUILD)
  armour = await paced(createArmour(models, citadel, shared, skills, icons, low))
  armour.onLand = (k) => { if (entered) { play('tink', k); play('knock', 0.10) } }
  add(armour.group, 'the armour')
  await step('', BUILD)
  road = await paced(createRoad(shared, jobs, carved, icons, low))
  if (import.meta.env.DEV) Object.assign(window, { road, scene, camera, renderer })
  raven = await paced(createRaven(models, citadel, shared, low))
  raven.hears(() => sound.loud('raven'))
  add(road.group, 'the road', () => shed(road.group))
  await step('', BUILD)
  add(raven.group, 'the raven', null, false)
  await rest()
  court = createCourt(models, citadel, shared, carved, low)
  add(court.group, 'the court', () => shed(court.group))
  beacon = await paced(createBeacon(shared, sky, carved, low))
  add(beacon.group, 'the beacon', () => shed(beacon.group))
  await step('', BUILD)
  wilds = await paced(createWilds(models, shared, sky, carved, low))
  if (import.meta.env.DEV) window.wilds = wilds
  loadMap(fresh('/pines.webp'), wilds.wear)
  await step('', BUILD)
  ocean = await paced(createOcean(renderer, shared, sky, low))
  yggdrasil = await paced(createWorldTree(shared, sky, realmAt(projects.length), legs, low, wood, rind, homes, lived.stairs))
  loadMap(fresh('/leaves.webp'), yggdrasil.wear)
  await step('', BUILD)
  wilds.group.add(yggdrasil.group)
  await paced(ocean.coast.draw([wilds.group, beacon.group, citadel.group, court.group, road.group], built))
  await rest()
  clouds = createClouds(shared, sky, low)
  loadMap(fresh('/clouds.webp'), clouds.wear)
  wilds.group.add(ocean.group, clouds.mesh)
  add(wilds.group, 'the wilds', () => shed(wilds.group))
  await step('', BUILD)
  // From the air: what is where, how high the raven flies there and how much it sees.
  const eyeY = citadel.ground(0, 0), air = (id, x, z, more) => ({ id, x, z, floor: citadel.ground(x, z), high: 2.7, top: 0, back: 1, far: 4.6, reach: 1.45, tint: new Color(place[id]?.tint ?? RUNE).toArray(), ...more })
  const landing = [
    air('skills', 0, -9.4, { floor: eyeY, front: 0.35 }), air('services', forgeAt.x, forgeAt.z, { front: 0.5 }), air('guide', raven.eyes.x, raven.eyes.z, { front: 0.2, floor: eyeY }), air('contact', -1.6, -10.6, { front: 0, floor: eyeY, reach: 1.1 }),
    ...projects.map((p, i) => { const at_ = realmAt(projects.length)[i]; const { front } = gate(i); return air(p.id, at_.x, at_.z, { floor: at_.y + FLOOR, high: 7.2, top: 5.2, back: 6.6, far: 13, reach: 10, front, doors: [{ x: at_.x + Math.sin(front) * 8.5, z: at_.z + Math.cos(front) * 8.5, r: 9.5, up: 13 }], tint: new Color(p.color).toArray() }) }),
    ...stationAt.slice(0, jobs.length).map((q, i) => air(i ? `experience-${i + 1}` : 'experience', q.p.x, q.p.z, { floor: q.p.y, high: 13, top: [15, 15, 18, 15][i], back: 24, far: 30, reach: 25, front: -Math.PI / 2, tint: new Color(jobs[i].tint).toArray() })),
  ]
  // The viewpoints: places in the air, a little away from what is to be seen.
  const courtly = v(-court.arm.x, 0, SEAT.z - court.arm.z).normalize()
  // Each has a perch, where the raven sits down before the film, and after it.
  const spy = (id, p, more) => ({ id, view: true, perch: wilds.roost[id], x: p.x, z: p.z, floor: p.y, high: 4, top: 0, back: 1, far: 13, reach: 9, tint: new Color(views.find((w) => w.id === id).tint).toArray(), ...more })
  landing.push(
    spy('view-court', v(court.arm.x, eyeY + 1.4, court.arm.z), { high: 1.2, top: 3.4, far: 4.6, reach: 1.9, perch: () => ({ at: court.arm, away: courtly }) }), spy('view-horn', HORN.at.clone().add(v(0, HORN.size * 2.94, 0)), { high: 5, far: 15, reach: 8 }), spy('view-gate', GATE.at.clone(), { high: 6, reach: 11 }),
    spy('view-ship', v(-60, -40, 262), { loose: true, high: 5, reach: 14 }), spy('view-wyrm', WYRM.at.clone().add(v(-6, -7, 10)), { high: 8, far: 22, reach: 15 }), spy('view-well', WELL.at.clone(), { high: 6, reach: 11 }),
    spy('view-crown', PERCH, { loose: true, high: 4, far: 7.6, reach: 17, front: Math.PI, low: 0.02, perch: () => ({ at: yggdrasil.seat, away: v(0, 0, -1) }) }),
  )
  const ships = [{ p: wilds.sail.p, get turn() { return wilds.sail.turn }, parts: [[0, 1.9, 0, 2.6, 2.1, 11.5], [0, 7.6, 0.8, 4.8, 4.3, 1.5], [0, 6.0, 12.3, 0.7, 3.4, 1.2]] }]
  films = createFilms({ gate: GATE, horn: HORN, well: WELL, wyrm: WYRM, stations: stationAt, ship: ships[0] })
  const pins_ = [v(0, 0, 0), ...realmAt(projects.length)], halls_ = [v(0, 0, 0), ...stationAt.map((q) => q.p)]
  flight = await paced(createFlight(models, citadel, low, raven, landing, [...pins_.slice(1).map((p, i) => [pins_[i], p]), ...halls_.slice(1).map((p, i) => [halls_[i], p]), ...realmAt(projects.length).map((p) => [FOOT, p]), ...[WELL.at, v(COURSE.at.x - COURSE.a, 0, COURSE.at.z), v(COURSE.at.x + COURSE.a, 0, COURSE.at.z), WYRM.at].map((p) => [FOOT, p])], stationAt.map((q, i) => ({ ...q, core: [[1.8, 1.8], [1.0, 5], [2.0, 1.5], [0.5, 1.2]][i] })), () => ships, yggdrasil))
  add(flight.group, 'the sky')
  if (import.meta.env.DEV) window.flight = flight
  if (bakes) window.bake = async (save = true) => { // see solid.js
    const made = await (await import('./bake')).bake({ planets, worldAt: places.worldAt, groups: { ledge: citadel.group, forge: forge.group, beacon: beacon.group, raven: raven.group, court: court.group, path: path.group, tree: tree.group, village: village.group, road: road.group, wilds: wilds.solid }, skip: [raven.bird, ...road.soft] })
    if (save) Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([made.zip])), download: 'solid.bin' }).click()
    return made
  }
  const stage = await paced(createStage(renderer, shared, carved, sky.dome.clone(), loadMap, low, still))
  queue(stage.scene)
  queue(hole.quad, 'the way in')
  queue(hole.far)
  tell('all made')
  await painted
  await sound.prepare()
  tell('carved')
  for (const { object, name, then, made, taken } of waiting) {
    await taken
    await levels.ready(object)
    await prepare(object, made)
    tell(name || 'more')
    then?.()
    if (name) await step(name)
  }
  if (!bakes) { await paced(levels.take(citadel.group)); await levels.ready(citadel.group); await levels.each(citadel.group, onSpare(citadel.group), rest) }
  if (easels[0]) { easels[0].geometry.instanceCount = 0; await early(easels[0].scene, easels[0].camera, easels[0].target) }
  levels.done()
  waiting.length = 0
  if (import.meta.env.DEV) window.levels = levels
  spare.dispose()
  if (dead) return null
  onProgress?.(1, '')
  // The first pictures are drawn behind the cover. Then it opens: the king sleeps on his
  // throne before the black hole, the points of his crown fly home, and he wakes up.
  if (swift) landed.fill(2)
  renderer.setAnimationLoop(frame)
  hurry(false)
  const since = performance.now()
  await new Promise((r) => { let n = 0; const next = () => { if (++n > 6 && performance.now() - since > 700) r(); else requestAnimationFrame(next) }; next(); setTimeout(r, 1800) })
  if (dead) return null
  onLit?.()
  tidy()
  if (!still && !swift) {
    await new Promise((r) => { setTimeout(r, 900) })
    landed.fill(true)
    await new Promise((r) => { home = r; setTimeout(r, 8000) }) // a hidden page draws nothing
  }
  if (dead) return null
  complete = true
  tell('home')
  // For the film: he sleeps again, and wakes when he is told to.
  if (import.meta.env.DEV) Object.assign(window, { dream() { landed.fill(false); complete = entered = false; wake = push = 0; intro = 1 }, dawn() { home = () => { complete = true }; landed.fill(true) } })

  return {
    low,
    enter() { entered = true },
    fit,
    picture(name) { auto = name === 'auto'; steady = tries = 0; refine(auto ? best : NAMES.indexOf(name)) },
    // Behind the painted page nothing is drawn. Coming back, it stands where the page is.
    rest(on) {
      resting = on
      renderer.setAnimationLoop(on ? null : frame)
      if (on) return
      measure()
      now = where()
      intro = 0
      wake = 1
      entered = true
    },
    layer(id, n) { const w = planets.find((p) => p.id === id); if (w && w.planet.chosen !== n) { w.planet.chosen = n; play('knock', 0.2) } },
    skill(k, i) { armour.kit[k].chosen = i; play('tink', i) },
    piece: (k) => choose(k),
    signal: (name) => signal.show(name),
    say(seconds) { raven.say(seconds); sound.caw(1) },
    hush() { raven?.hush() },
    trick(name) { if (raven) playRaven(name) },
    // The raven brings the resume. ready() makes it, deliver() calls done when it lands.
    async readyCourier() { if (courier || still) return; const made = createCourier(models, citadel, shared, low, raven.feathers); courier = made; await prepare(made.scene) },
    async deliver(done) {
      if (still) { done(); return }
      await this.readyCourier()
      play('wings', 3, 0.35)
      setTimeout(() => play('wings', 11, 0.45, 0.20), 1450)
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
      Object.assign(map, { pin, pick: null, over: null, az: W > H ? 0.20 : -0.14, el: 0.10, zoom: 1, push: 0, first: true, moved: 0 })
      const trip = { y: scrollY, to: 'tree', t: 0, wait: true, turn: () => { map.on = true; spread() } }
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
    pickMap(id) { if (id && id !== map.pick) play('stone', id.length); map.pick = id; map.zoom = 1; if (id && map.spots) { const p = map.spots[id]; if (id === 'guide' || Math.hypot(p.x, p.z + 1.2) > 2.5) { const want = Math.atan2(p.x, Math.max(0.6, p.z + 24)) * 0.5; map.az = want + Math.round((map.az - want) / (Math.PI * 2)) * Math.PI * 2 } } },
    overMap(id) { map.over = id },
    // The place whose building or sign is at this point of the screen.
    underMap(x, y) {
      if (!map.on || !map.spots) return null
      const k = H / (2 * Math.tan((FOV * Math.PI) / 360))
      let best = null, near = 1
      for (const id in map.spots) {
        const w = planets.find((p) => p.id === id), p = map.spots[id], big = w ? atlas.size * 4.4 : 0.75
        temp.copy(p)
        if (w) temp.y += atlas.size * 2.8 // the middle of the building
        const size = Math.max(26, (big * k) / temp.distanceTo(eye))
        temp.project(camera)
        const d = Math.hypot((temp.x * 0.5 + 0.5) * W - x, (0.5 - temp.y * 0.5) * H - y) / size
        if (d < near) { near = d; best = id }
      }
      return best
    },
    shakeMap() { if (atlas) { atlas.shake(); play('brush') } },
    // The flight over everything. pin gets the place of every sign on the screen.
    fly(pin, lit) {
      if (roam.on) { roam.pin = pin; return true }
      if (!flight || visit || hop || map.on) return false
      const s = stops[Math.round(now)]
      Object.assign(roam, { on: true, pin, near: null, mist: s.kind === 'hero' || s.kind === 'hall' })
      lit.forEach((id) => flight.light(id))
      if (!roam.k) flight.start(groundOf(s), s.az)
      play('wings', 5, 0.32)
      document.documentElement.classList.add('flying')
      return true
    },
    steer(x, y, up, fast) { flight?.steer(x, y, up, fast) },
    selfAir(on) { flight?.self(on) },
    turnAir(dx, dy) { flight?.turn(dx, dy) },
    // For the little map: the raven, and once the whole land.
    airAt: () => (flight ? { x: flight.pos.x, y: flight.pos.y, z: flight.pos.z, az: flight.me.az, head: flight.me.head, reach: flight.me.far } : null),
    chart: () => ({ spots: flight.spots, ways: flight.ways }),
    // At once to another place, through a cloud.
    jumpAir(id) { if (!roam.on || roam.jump) return; roam.jump = { id, t: 0 }; play('wings', 5, 0.32); play('wind') },
    zoomAir(by) { flight?.zoom(by) },
    lightAir(id) { flight?.light(id) },
    flyTo(id) { flight?.goTo(id) },
    // Onto the perch of a viewpoint, and off again.
    sitAir(id) { return Boolean(roam.on && !roam.film && !roam.jump && flight?.sit(id)) },
    riseAir() { flight?.rise() },
    // Through the open doors of the hall nearby, in or out.
    flyIn(id) { const i = flight.spots.filter((s) => s.id.startsWith('experience')).findIndex((s) => s.id === id); if (i >= 0) flight.through(i) },
    // The film of a viewpoint: the raven lands there, looks around, and the mist closes.
    // long: how many seconds it has to last at least. began: the screen may become a cinema.
    // done: the raven sits on its perch again, or (false) it flew on before it began.
    film(id, long, began, done) {
      if (!roam.on || roam.film || roam.jump || visit) return false
      const there = flight.me.perch?.id === id, sits = there || flight.sit(id)
      roam.film = { id, began, done, on: false, over: false, n: -1, pace: Math.min(1, films.films[id].long / Math.max(1, long)), rest: sits ? (there ? 0.25 : 1.7) : 0 }
      if (!sits) { flight.steer(0, 0, 0, false); play('wind') }
      return true
    },
    cut() { if (roam.film?.on) roam.film.over = true; else if (roam.film?.rest > 0) flight.rise() },
    // To the point of the land that is under this point of the screen.
    flyToward(x, y) { mouse.set((x / W) * 2 - 1, 1 - (y / H) * 2); ray.setFromCamera(mouse, camera); const { origin: o, direction: d } = ray.ray, f = flight.floor(flight.pos.x, flight.pos.z), t = (f - o.y) / Math.min(-0.05, d.y); flight.goTo(null, o.x + d.x * t, o.z + d.z * t) },
    // Down to a place: the page stands there already when the raven arrives.
    land(id, done) {
      if (!roam.on) return
      const n = id ? stopOf(id) : Math.round(now), s = stops[n]
      scrollTo({ top: s.y, behavior: 'instant' })
      now = where()
      walk = 0
      orbit = 0
      Object.assign(roam, { on: false, pin: null, mist: s.kind === 'hero' || s.kind === 'hall' })
      flight.steer(0, 0, 0, false)
      play('wings', 4, 0.28)
      setTimeout(() => { document.documentElement.classList.remove('flying'); done?.() }, 1500)
    },
    // Step into a project, move between its screens, and leave again.
    visit(project, others) { visit = { on: true, id: project.id, colour: project.color, k: 0, step: null, since: 0 }; look.first = true; if (roam.on) { const m = planets.find((p) => p.id === project.id)?.planet.portal?.glass, at = v(0, 0, 0), n = v(0, 0, 1); if (m) { m.geometry.boundingBox ?? m.geometry.computeBoundingBox(); m.geometry.boundingBox.getCenter(at); m.localToWorld(at); m.getWorldDirection(n); roam.into = { at, n, back: false } } } play('wind'); stage.open(project, project.color, others) },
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
    info: () => ({ now, sharp, low, fine: NAMES[fine], ease, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries, dive, at: stops[Math.round(now)]?.kind }),
    destroy() { end() },
  }
}
