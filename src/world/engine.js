import {
  Color, DirectionalLight, HemisphereLight, PCFShadowMap, PerspectiveCamera, Raycaster, Scene, SRGBColorSpace, TextureLoader, Vector2, Vector3, WebGLRenderer,
} from 'three'
import { homePlanet, makers } from './planets'
import { createSky } from './sky'
import { Screens } from './screens'
import { SkillRings, gate, point, trail } from './extras'
import { TAU, clamp, damp, lerp, smooth } from './parts'
import { skies } from './skies'
import { stopY, wideQuery } from '../hooks'

const FOV = 38
const half = Math.tan((FOV * Math.PI) / 360)
const HERO = point(0, 0, 120)

// Where the planets float before the journey starts: across, up, depth, size.
const cluster = {
  wide: [[0.47, -0.3, 3, 0.43], [0.88, 0.36, -3, 0.36], [0.45, 0.6, -8, 0.24], [0.98, -0.55, -2, 0.27], [0.72, 0.92, -14, 0.24], [0.16, -0.94, 1, 0.25], [0.7, 0.06, -20, 0.2]],
  tall: [[0.12, 0.34, 3, 0.52], [0.86, 0.66, -3, 0.42], [-0.72, 0.6, -5, 0.33], [-0.98, 0.22, 0, 0.3], [0.98, 0.18, -4, 0.28], [0.12, 0.78, -9, 0.27], [-0.3, 0.98, -14, 0.24]],
}

export async function createWorld({ canvas, projects, skills, jobs, still, onProgress, onStop, onShot, onLayer, onWorld }) {
  const coarse = matchMedia('(pointer: coarse)').matches
  const low = coarse || innerWidth < 760 || (navigator.hardwareConcurrency ?? 8) < 5
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.localClippingEnabled = true
  renderer.shadowMap.enabled = !low
  renderer.shadowMap.type = PCFShadowMap
  let sharp = Math.min(devicePixelRatio, 1.5)

  const scene = new Scene()
  const camera = new PerspectiveCamera(FOV, 1, 0.5, 400)
  const sky = createSky({ low })
  scene.add(...sky.parts)
  const sun = new DirectionalLight('#fff4e0', 3)
  sun.castShadow = !low
  sun.shadow.mapSize.set(1536, 1536)
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 60 })
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.03
  const fill = new HemisphereLight('#ffffff', '#445', 1.5)
  scene.add(sun, sun.target, fill)

  const loader = new TextureLoader()
  const loadMap = (src, done) => loader.load(src, (map) => {
    map.colorSpace = SRGBColorSpace
    map.anisotropy = low ? 2 : 8
    done(map)
  })

  // Build one thing at a time, so the loader can show real progress.
  const total = projects.length + 3
  let made = 0
  const pause = () => new Promise((r) => { setTimeout(r, 0) })
  const step = async (name) => { made++; onProgress?.(made / total, name); await pause() }
  let dead = false

  const worlds = []
  for (const [i, project] of projects.entries()) {
    await pause()
    if (dead) return null
    const planet = makers[project.id]({ radius: project.id === 'kaamlo-android' ? 4.2 : 5, tilt: i % 2 ? -0.13 : 0.13, layers: project.layers, low })
    const screens = new Screens(planet.radius, project.scene.map((s) => ({ ...s, src: low ? s.small : s.medium })), new Color(project.color))
    const world = { i, id: project.id, project, planet, screens, home: point((i % 2) * 34, [0, 15, 3, 17, 1, 16, 4][i], -i * 56) }
    scene.add(planet.group, screens.rig)
    worlds.push(world)
    await step(project.name)
  }

  const beyond = worlds.at(-1).home.z - 70
  const rings = new SkillRings(skills, low)
  rings.group.position.set(10, 6, beyond)
  scene.add(rings.group)
  await step('Skills')

  const GATE = 11
  const gates = jobs.map((job, i) => {
    const g = gate(job.colour, GATE)
    g.position.set(10 + Math.sin(i * 1.9) * 9, 6 + Math.cos(i * 2.3) * 5, beyond - 80 - i * 52)
    scene.add(g)
    return g
  })
  await step('Experience')
  const last = gates.at(-1).position
  const home = homePlanet({ low, tilt: 0.05 })
  home.group.position.set(last.x - 6, last.y - 3, last.z - 78)
  scene.add(home.group)
  const path = trail([point(0, 0, 60), ...worlds.flatMap((w, i) => (i ? [w.home.clone().add(point(0, -0.5, 0))] : [w.home])), rings.group.position.clone().add(point(0, -9, 10))])
  scene.add(path)
  await step('Contact')

  /* The journey: every [data-stop] on the page has its own view of the world. */
  let stops = []
  let wide = true
  let W = 1
  let H = 1
  const fit = (r, share) => {
    const aspect = W / H
    return wide ? Math.max(r / (share * half), r / (0.5 * half * aspect)) : Math.max(r / (0.74 * half * aspect), r / (0.42 * half))
  }
  const view = (kind, n) => {
    const base = { open: 0, screens: 0, world: -1, ox: 0, oy: 0, az: 0, el: 0, near: 0, end: 0, kind, n }
    if (kind === 'hero') return { ...base, c: HERO, dist: 30, near: 1, sky: skies.hero }
    if (kind === 'skills') return { ...base, c: rings.group.position, dist: fit(11, wide ? 0.92 : 0.9) * (wide ? 1 : 0.86), el: 0.34, ox: wide ? 0.21 : 0, oy: wide ? 0 : -0.21, sky: skies.skills }
    if (kind === 'job') return { ...base, c: gates[n].position, dist: wide ? GATE / (1.13 * half) : GATE / (1.16 * half), az: n % 2 ? 0.05 : -0.05, sky: skies.job[n % skies.job.length] }
    if (kind === 'contact') return { ...base, c: home.group.position, dist: fit(4.4, 0.6), el: 0.16, az: -0.2, ox: wide ? 0.232 : 0, oy: wide ? 0 : -0.24, end: 1, sky: skies.contact }
    const w = worlds[n]
    const side = n % 2 ? -1 : 1
    const inside = kind === 'inside'
    return {
      ...base, c: w.home, world: n, dist: fit(w.planet.radius * 1.12 * (w.planet.phones && !inside ? 1.22 : 1), inside ? 0.68 : 0.6), az: side * (inside ? 0.3 : -0.28), el: inside ? 0.3 : w.planet.phones ? 0.08 : 0.2,
      ox: wide ? side * 0.222 : 0, oy: wide ? 0 : -0.22, open: inside ? 1 : 0, screens: inside ? 0 : 1, sky: skies[w.id],
    }
  }
  const measure = () => {
    W = canvas.clientWidth
    H = canvas.clientHeight
    wide = matchMedia(wideQuery).matches
    renderer.setPixelRatio(sharp)
    renderer.setSize(W, H, false)
    sky.shared.scale.value = sharp * Math.max(1, H / 900)
    stops = [...document.querySelectorAll('[data-stop]')].map((el) => ({ y: stopY(el), ...view(el.dataset.stop, Number(el.dataset.n ?? 0)) }))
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
    const k = clamp((y - stops[i].y) / (stops[i + 1].y - stops[i].y))
    return i + smooth(0.16, 0.84, k)
  }

  /* Pointer: spin a planet, draw on one, tap things. */
  const mouse = new Vector2()
  const lean = new Vector2()
  const ray = new Raycaster()
  let hover = null
  let hold = null
  let current = null // the world in front of the visitor
  const spot = new Vector3()
  const aim = (e) => {
    mouse.set((e.clientX / W) * 2 - 1, -(e.clientY / H) * 2 + 1)
    ray.setFromCamera(mouse, camera)
  }
  const onPlanet = (w) => {
    const c = w.planet.group.position
    const r = w.planet.radius * w.planet.group.scale.x * 1.03
    const o = ray.ray.origin.clone().sub(c)
    const b = o.dot(ray.ray.direction)
    const q = b * b - o.dot(o) + r * r
    if (q < 0) return null
    spot.copy(ray.ray.direction).multiplyScalar(-b - Math.sqrt(q)).add(ray.ray.origin)
    return w.planet.ground.worldToLocal(spot.clone()).normalize()
  }
  const onScreen = (w) => (w.screens.show > 0.5 ? ray.intersectObjects(w.screens.list)[0] : null)
  const layerAt = (w) => {
    if (w.planet.open < 0.6) return -1
    const hit = ray.intersectObjects([...w.planet.faces, w.planet.core])[0]
    if (!hit) return -1
    if (hit.object === w.planet.core) return w.planet.layers.length - 1
    const k = w.planet.group.worldToLocal(hit.point.clone()).length() / w.planet.radius
    const n = w.planet.layers.length
    return clamp(Math.floor(((1 - k) * (n - 1)) / 0.72), 0, n - 1)
  }
  const nearest = () => {
    let best = null
    for (const w of worlds) if (onPlanet(w) && (!best || w.planet.group.position.z > best.planet.group.position.z)) best = w
    return best
  }
  const front = (w) => {
    const hit = onScreen(w)
    if (!hit) return null
    const d = onPlanet(w)
    return !d || hit.distance < spot.distanceTo(camera.position) ? hit.object : null
  }

  const move = (e) => {
    aim(e)
    lean.set(e.pointerType === 'touch' ? 0 : mouse.x, e.pointerType === 'touch' ? 0 : mouse.y)
    home.aim.x = mouse.x
    home.aim.y = mouse.y
    if (hold) {
      const dx = e.clientX - hold.x
      hold.far = Math.max(hold.far, Math.hypot(e.clientX - hold.sx, e.clientY - hold.sy))
      if (hold.pen) {
        const d = onPlanet(hold.w)
        if (d) hold.w.planet.pen(d)
      } else if (hold.onPlanet) {
        hold.w.planet.turn += dx * 0.0075
        hold.w.planet.push = lerp(hold.w.planet.push, (dx * 0.0075) / Math.max(0.008, (e.timeStamp - hold.t) / 1000), 0.4)
      } else {
        hold.w.screens.turn += dx * 0.005
        hold.w.screens.push = dx * 0.12
      }
      Object.assign(hold, { x: e.clientX, t: e.timeStamp })
      return
    }
    hover = null
    let cursor = ''
    if (current) {
      hover = front(current)
      if (hover) cursor = 'pointer'
      else if (layerAt(current) >= 0) cursor = 'pointer'
      else if (onPlanet(current)) cursor = current.planet.draws && current.planet.open < 0.3 ? 'crosshair' : 'grab'
    } else if (now < 0.5 && nearest()) cursor = 'pointer'
    canvas.style.cursor = cursor
  }
  const down = (e) => {
    aim(e)
    if (!current) return
    const d = onPlanet(current)
    const screen = front(current)
    if (!d && !screen && wide) return
    hold = { w: current, x: e.clientX, sx: e.clientX, sy: e.clientY, t: e.timeStamp, far: 0, onPlanet: Boolean(d) && !screen, pen: Boolean(d) && !screen && current.planet.draws && current.planet.open < 0.3 }
    current.planet.held = hold.onPlanet && !hold.pen
    if (hold.pen) current.planet.pen(d)
    canvas.setPointerCapture?.(e.pointerId)
    if (hold.onPlanet && !hold.pen) canvas.style.cursor = 'grabbing'
  }
  const up = (e) => {
    aim(e)
    const h = hold
    hold = null
    if (h) {
      h.w.planet.held = false
      if (h.pen) h.w.planet.lift()
      canvas.style.cursor = ''
      if (h.far > 7 || e.type === 'pointercancel') return
      const screen = front(h.w)
      if (screen) return onShot(h.w.id, screen.userData.shot.name, e.clientX, e.clientY)
      const layer = layerAt(h.w)
      if (layer >= 0) return onLayer(h.w.id, layer)
      const d = onPlanet(h.w)
      if (d && !h.pen) h.w.planet.poke(d)
    } else if (now < 0.5 && entered) {
      const w = nearest()
      if (w) onWorld(w.id)
    }
  }
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)
  const drift = (e) => { if (e.pointerType !== 'touch' && e.target !== canvas) lean.set((e.clientX / W) * 2 - 1, 1 - (e.clientY / H) * 2) }
  addEventListener('pointermove', drift)

  /* Every frame */
  let now = where()
  let entered = false
  let intro = 1 // 1 on the welcome screen, 0 once inside
  let time = 0
  let before = performance.now()
  let slow = 0
  let frames = 0
  let shown = -1
  let ticks = 0
  const gateStop = 2 + projects.length * 2
  let shadowed = null
  const eye = new Vector3()
  const was = new Vector3()
  const centre = new Vector3()
  const speed = new Vector3()
  const tint = { top: new Color(), low: new Color(), glow: new Color(), a: new Color() }
  const place = new Vector3()
  const lag = new Vector2()

  const frame = (stamp) => {
    if (dead) return
    const real = Math.min(0.1, (stamp - before) / 1000)
    ticks++
    before = stamp
    if (document.hidden) return
    const dt = Math.min(0.05, real)
    if (!still) time += dt

    // Drop the resolution a little when the device can't keep up.
    if (entered && ++frames > 40) {
      if (real > 0.024) slow++
      if (frames >= 130) {
        if (slow > 55 && sharp > 0.8) { sharp = Math.max(0.8, sharp * 0.84); measure() }
        frames = 40
        slow = 0
      }
    }

    const goal = where()
    now = still ? Math.round(goal) : Math.abs(goal - now) < 0.0004 ? goal : damp(now, goal, 4.2, dt)
    intro = still ? (entered ? 0 : 1) : damp(intro, entered ? 0 : 1, 2.1, dt)

    const i = Math.min(stops.length - 1, Math.floor(now))
    const a = stops[i]
    const b = stops[Math.min(stops.length - 1, i + 1)]
    const k = now - i
    const mix = (key) => lerp(a[key], b[key], k)
    const leap = a.c === b.c ? 0 : Math.sin(k * Math.PI)
    const open = mix('open')
    const gatherStart = clamp(1 - now)
    const gatherEnd = mix('end')

    const nearStop = Math.round(now)
    if (nearStop !== shown) { shown = nearStop; onStop?.(shown) }
    current = entered && stops[shown].world >= 0 && Math.abs(now - shown) < 0.4 ? worlds[stops[shown].world] : null

    // Camera
    centre.lerpVectors(a.c, b.c, k)
    lag.set(damp(lag.x, still ? 0 : lean.x, 3, dt), damp(lag.y, still ? 0 : lean.y, 3, dt))
    const az = mix('az') + lag.x * 0.1
    const el = mix('el') - lag.y * 0.06 + leap * 0.1
    const dist = mix('dist') * (1 + leap * 0.12) + intro * 14
    eye.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist).add(centre)
    speed.copy(eye).sub(was).divideScalar(Math.max(dt, 0.001))
    was.copy(eye)
    const pace = still ? 0 : speed.length()
    camera.position.copy(eye)
    camera.lookAt(centre)
    camera.fov = damp(camera.fov, FOV + Math.min(20, pace * 0.12), 6, dt)
    camera.setViewOffset(W, H, -mix('ox') * W, -mix('oy') * H, W, H)
    camera.updateMatrixWorld()

    // Sky
    const u = sky.uniforms
    for (const key of ['top', 'low', 'glow']) u[key].value.copy(tint[key].set(a.sky[key])).lerp(tint.a.set(b.sky[key]), k)
    u.time.value = time
    u.sun.value.copy(centre).sub(eye).normalize()
    sky.shared.eye.value.copy(eye)
    sky.shared.flight.value.copy(speed).multiplyScalar(-0.05).clampLength(0, 16)
    sky.shared.rush.value = clamp((pace - 9) / 70)
    sky.streaks.visible = pace > 9
    path.material.uniforms.time.value = time
    path.material.uniforms.on.value = leap
    path.visible = leap > 0.02 && now > 0.3 && gatherEnd < 0.6

    // Light follows the visitor
    sun.target.position.copy(centre)
    sun.position.copy(centre).add(place.set(Math.sin(az - 0.75) * 16, 15, Math.cos(az - 0.75) * 16))
    fill.color.copy(u.glow.value).lerp(tint.a.set('#ffffff'), 0.6)
    fill.groundColor.copy(u.low.value).lerp(tint.a.set('#ffffff'), 0.12)

    // Planets
    const halfH = 30 * half
    const halfW = halfH * (W / H)
    const unit = wide ? halfH : halfW
    worlds.forEach((w) => {
      const { planet } = w
      const own = planet.radius
      const turnUp = still ? 1 : smooth(0, 1, clamp((time - w.i * 0.09) * 1.1))
      let scale = 1
      place.copy(w.home)
      if (gatherStart > 0) {
        const [x, y, z, s] = cluster[wide ? 'wide' : 'tall'][w.i]
        const ang = (w.i / 7) * TAU + time * 0.05 + 0.5
        const g = smooth(0, 1, clamp(gatherStart * 1.35 - 0.05 * (6 - w.i)))
        const e = smooth(0, 1, clamp(intro * 1.3 - (w.i % 3) * 0.1))
        const px = lerp(x, Math.cos(ang) * (wide ? 0.88 : 0.96), e) * halfW * (1 + e * 0.47)
        const py = lerp(y, Math.sin(ang) * (wide ? 0.86 : 0.84), e) * halfH * (1 + e * 0.47)
        const size = (lerp(s, wide ? 0.25 : 0.34, e) * unit) / own
        spot.set(px, py + Math.sin(time * 0.6 + w.i * 1.7) * 0.25, z * (1 - e)).add(HERO)
        place.lerp(spot, g)
        scale = lerp(1, size, g) * turnUp
      }
      if (gatherEnd > 0) {
        const g = smooth(0, 1, gatherEnd)
        const ang = (w.i / 7) * TAU + time * 0.1
        const far = 6.6 + (w.i % 3) * 0.9
        spot.set(Math.sin(ang) * far * (wide ? 0.68 : 0.78), Math.sin(ang * 1.0 + 1) * 1.9 + (w.i % 2) * 0.8, Math.cos(ang) * far * 0.8).add(home.group.position)
        place.lerp(spot, g)
        scale = lerp(1, 0.75 / own, g)
      }
      const far = place.distanceTo(eye)
      const mine = a.world === w.i || b.world === w.i
      // At a stop only its own planet is drawn. The others grow in during a flight.
      if (!mine && gatherStart <= 0 && gatherEnd <= 0) scale *= smooth(0, 0.6, leap)
      planet.group.visible = far < 175 && scale > 0.01
      planet.group.position.copy(place)
      planet.group.scale.setScalar(Math.max(0.001, scale))
      planet.group.updateMatrixWorld()
      if (!planet.group.visible) { w.screens.rig.visible = false; return }
      planet.facing = az
      planet.setOpen(mine ? smooth(0, 1, a.world === b.world ? open : a.world === w.i ? a.open * (1 - smooth(0, 0.4, k)) : b.open * k) : 0, az)
      // Planets in the background move at a third of the frame rate.
      if (mine) planet.tick(time + w.i * 3, dt, still)
      else if ((ticks + w.i) % 3 === 0) planet.tick(time + w.i * 3, dt * 3, still)
      if (planet.dress && !planet.dressed) { planet.dressed = true; planet.dress((name, done) => loadMap(project(w, name), done)) }
      if (entered && (mine || Math.abs(now - (1 + w.i * 2)) < 2.6)) w.screens.load(loadMap)
      const show = (a.world === w.i ? a.screens * (1 - smooth(0, a.world === b.world ? 0.6 : 0.35, k)) : 0) + (b.world === w.i ? b.screens * smooth(0.6, 1, k) : 0)
      w.screens.tick(time, dt, { show: clamp(show), centre: place, az, el: el * 0.6, side: wide ? (w.i % 2 ? -1 : 1) : 0, hover, still })
    })
    if (!low) {
      const owner = a.world >= 0 && k < 0.5 ? worlds[a.world].planet : b.world >= 0 ? worlds[b.world].planet : gatherEnd > 0.5 ? home : null
      if (owner !== shadowed) {
        for (const p of [shadowed, owner]) p?.crowds.forEach((c) => { c.mesh.castShadow = p === owner })
        shadowed = owner
      }
    }

    rings.group.visible = rings.group.position.distanceTo(eye) < 150
    if (rings.group.visible) rings.tick(time, dt, camera, still)
    gates.forEach((g, n) => {
      const s = clamp(1 - Math.abs(now - (gateStop + n)))
      g.visible = s > 0.02 && g.position.z < eye.z + 8
      g.scale.setScalar(smooth(0, 0.75, s))
      g.rotation.z = time * 0.05 * (n % 2 ? 1 : -1)
      g.userData.outer.rotation.x = Math.sin(time * 0.4 + n) * 0.12
      g.userData.veil.material.uniforms.time.value = time
    })
    home.group.visible = home.group.position.distanceTo(eye) < 170
    if (home.group.visible) { home.facing = az; home.group.updateMatrixWorld(); home.tick(time, dt, still) }

    renderer.render(scene, camera)
  }
  const project = (w, name) => w.project.scene.find((s) => s.name === name)?.[low ? 'small' : 'medium']
  worlds.forEach((w) => w.planet.crowds.forEach((c) => { c.mesh.castShadow = false }))
  home.crowds.forEach((c) => { c.mesh.castShadow = false })

  await renderer.compileAsync(scene, camera)
  if (dead) return null
  onProgress?.(1, '')
  renderer.setAnimationLoop(frame)

  return {
    enter() { entered = true },
    layer(id, n) { worlds.find((w) => w.id === id)?.planet.choose(n) },
    skill(n) { rings.chosen = n },
    info: () => ({ now, sharp, low, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),

    destroy() {
      dead = true
      renderer.setAnimationLoop(null)
      watcher.disconnect()
      removeEventListener('resize', measure)
      removeEventListener('pointermove', drift)
      renderer.dispose()
    },
  }
}
