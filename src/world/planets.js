import {
  AdditiveBlending, CanvasTexture, Color, EdgesGeometry, Group, IcosahedronGeometry, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, QuadraticBezierCurve3, ShaderMaterial, SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Planet } from './planet'
import { TAU, UP, ball, box, clamp, cone, dir, fibonacci, lathe, model, orb, rng, stand, tube } from './parts'

const col = (c) => new Color(c)
const glowPaint = (c, options) => new MeshBasicMaterial({ color: c, ...options })

// Things that drive around the planet on a ring road.
function traffic(planet, crowd, roads, speed) {
  const side = new Vector3()
  const d = new Vector3()
  const ahead = new Vector3()
  planet.ticks.push((t) => {
    crowd.items.forEach((it, i) => {
      const road = roads[it.road]
      const a = it.at + t * speed * it.way
      d.copy(road.x).multiplyScalar(Math.cos(a)).addScaledVector(road.y, Math.sin(a))
      ahead.copy(road.x).multiplyScalar(-Math.sin(a)).addScaledVector(road.y, Math.cos(a)).multiplyScalar(it.way)
      side.copy(road.n).multiplyScalar(0.022 * it.way)
      it.d = d.clone().add(side).normalize()
      // Turn so the front points along the road.
      const flat = new Vector3(0, 0, 1).applyQuaternion(stand(probe, it.d, 1).quaternion)
      const right = new Vector3().crossVectors(it.d, flat)
      it.turn = Math.atan2(ahead.dot(right), ahead.dot(flat))
      crowd.write(i, it)
    })
  })
}
const probe = new Group()

const road = (n) => {
  const normal = n.clone().normalize()
  const x = new Vector3().crossVectors(normal, Math.abs(normal.y) > 0.9 ? new Vector3(1, 0, 0) : UP).normalize()
  return { n: normal, x, y: new Vector3().crossVectors(normal, x) }
}

// A ring that spreads over the ground from a point.
function ripples(planet, colour, count = 5) {
  const geo = new TorusGeometry(1, 0.035, 6, 48)
  const list = Array.from({ length: count }, () => {
    const m = new Mesh(geo, new MeshBasicMaterial({ color: colour, transparent: true, depthWrite: false }))
    m.visible = false
    m.userData.t = 1
    planet.ground.add(m)
    return m
  })
  let n = 0
  planet.ticks.push((_, dt) => list.forEach((m) => {
    if (!m.visible) return
    m.userData.t += dt * 1.1
    const k = m.userData.t
    m.scale.setScalar(0.1 + k * m.userData.size)
    m.material.opacity = 1 - k
    if (k >= 1) m.visible = false
  }))
  return (d, size = 1.6, lift = 0.12) => {
    const m = list[n++ % count]
    stand(m, d, planet.radius + lift)
    m.quaternion.multiply(flat)
    Object.assign(m.userData, { t: 0, size })
    m.visible = true
  }
}
const flat = new Mesh().quaternion.clone().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2)

/* LoralaiOps: an olive farm with its press house, bottles and delivery trucks. */
function oliveFarm(o) {
  const p = new Planet({ ...o, seed: 11, glow: '#f4cf6a', sway: 0.42 })
  const R = p.radius
  const ring = [road(new Vector3(0.18, 1, 0.12))]
  const n = (d, f = 1.6) => p.noise.noise3d(d.x * f, d.y * f, d.z * f)
  const onRoad = (d) => Math.abs(d.dot(ring[0].n)) < 0.05
  const farm = dir(47, 2)
  const shape = (d) => (onRoad(d) || d.dot(farm) > 0.93 ? 0.02 : 0.1 + Math.max(0, n(d)) * 0.5)
  p.land(shape, (d, h, c) => {
    if (onRoad(d)) return c.set('#e2c48c')
    if (d.dot(farm) > 0.945) return c.set('#d9b777')
    const row = Math.sin(Math.asin(d.y) * 34) > 0.1
    const k = n(d, 2.6)
    c.set(k > 0.2 ? '#7d8f35' : k > -0.25 ? '#93a344' : '#b7a452')
    if (row) c.offsetHSL(0, 0.02, -0.045)
    return c.offsetHSL(0, 0, p.random() * 0.03)
  })

  const tree = model([
    [tube(0.035, 0.06, 0.34, 5), '#6b4a2b', [0, 0.15, 0]], [ball(0.24), '#6f8f4a', [0, 0.46, 0]], [ball(0.17), '#8aa863', [0.17, 0.4, 0.05]], [ball(0.16), '#5d7c3d', [-0.15, 0.42, -0.06]],
  ])
  const trees = []
  for (let lat = -72; lat <= 74; lat += 7.5) {
    const step = 8 / Math.max(0.2, Math.cos((lat * Math.PI) / 180))
    for (let lon = 0; lon < 360; lon += step) {
      const d = dir(lat + p.random() * 2, lon + p.random() * 2)
      if (Math.abs(d.dot(ring[0].n)) < 0.1 || d.dot(farm) > 0.9 || n(d) < -0.42 || p.random() < (p.low ? 0.5 : 0.22)) continue
      trees.push({ d, r: R + shape(d) - 0.02, turn: p.random() * 6, s: 0.72 + p.random() * 0.42 })
    }
  }
  const grove = p.put(tree, trees, { spare: 40 })

  const house = model([
    [box(1.5, 0.8, 0.95), '#f3e6cb', [0, 0.38, 0]], [tube(0.02, 0.86, 0.5, 4), '#b8502c', [0, 1.02, 0], [0, Math.PI / 4, 0]], [box(0.34, 0.5, 0.05), '#5b3a21', [0, 0.25, 0.49]],
    [box(0.2, 0.2, 0.05), '#3d4a1c', [-0.5, 0.45, 0.49]], [box(0.2, 0.2, 0.05), '#3d4a1c', [0.5, 0.45, 0.49]],
    [tube(0.24, 0.24, 1.15, 12), '#cfd6d8', [1.15, 0.56, 0.05]], [cone(0.27, 0.22, 12), '#9aa6aa', [1.15, 1.24, 0.05]], [tube(0.24, 0.24, 0.9, 12), '#dfe5e6', [1.15, 0.44, -0.5]], [cone(0.27, 0.2, 12), '#9aa6aa', [1.15, 0.98, -0.5]],
  ])
  p.put(house, [{ d: farm, r: R, turn: 0.1, s: 1.3 }])
  const bottle = model([
    [lathe([[0, 0], [0.3, 0], [0.32, 0.06], [0.32, 0.95], [0.26, 1.14], [0.1, 1.28], [0.09, 1.56], [0.12, 1.58], [0.12, 1.66], [0, 1.66]]), '#3c5a1a'],
    [tube(0.327, 0.327, 0.46, 14), '#f3dfa6', [0, 0.52, 0]], [tube(0.33, 0.33, 0.07, 14), '#c8932b', [0, 0.7, 0]], [ball(0.1), '#6f8f4a', [0, 0.5, 0.29]], [tube(0.1, 0.09, 0.16, 8), '#c79a62', [0, 1.72, 0]],
  ])
  const bottles = p.put(bottle, [[34, 34, 1.35], [27, 41, 1.05], [39, 46, 0.9]].map(([a, b, s]) => ({ d: dir(a, b), r: R + 0.05, turn: 0.4, s })))
  const crate = model([[box(0.3, 0.2, 0.22), '#b98246', [0, 0.1, 0]], [box(0.31, 0.03, 0.23), '#8b5c2c', [0, 0.13, 0]]])
  p.put(crate, [[31, 6], [30, 11], [33, 10], [32, -12], [34, -16]].map(([a, b], i) => ({ d: dir(a, b), r: R + 0.02, turn: i, s: 1.1 })))

  const truck = model([
    [box(0.3, 0.32, 0.52), '#fff7e4', [0, 0.27, -0.1]], [box(0.28, 0.24, 0.2), '#c14f22', [0, 0.23, 0.28]], [box(0.24, 0.1, 0.03), '#23303a', [0, 0.28, 0.385]], [box(0.31, 0.08, 0.3), '#7d8f35', [0, 0.27, -0.1]],
    ...[[-0.14, 0.22], [0.14, 0.22], [-0.14, -0.25], [0.14, -0.25]].map(([x, z]) => [tube(0.075, 0.075, 0.06, 8), '#22262b', [x, 0.075, z], [0, 0, Math.PI / 2]]),
  ])
  traffic(p, p.put(truck, Array.from({ length: 7 }, (_, i) => ({ road: 0, at: (i / 7) * TAU + (i % 3) * 0.2, way: 1, r: R + 0.02, s: 1.25, d: UP }))), ring, 0.11)
  p.clouds(3, '#fff6df')

  const ripple = ripples(p, '#fff1b8')
  p.poke = (d) => {
    ripple(d, 0.8)
    grove.grow({ d, r: R + shape(d) - 0.02, turn: p.random() * 6, s: 1.7 })
  }
  p.ticks.push((t) => bottles.items.forEach((it, i) => bottles.write(i, { ...it, turn: 0.4 + Math.sin(t * 0.8 + i) * 0.12 })))
  return p
}

const pinModel = (a, b) => model([[lathe([[0, 0], [0.06, 0.16], [0.24, 0.46], [0.27, 0.62], [0.22, 0.78], [0.1, 0.88], [0, 0.9]], 12), a], [orb(0.115, 10, 8), b, [0, 0.62, 0.19]], [orb(0.115, 10, 8), b, [0, 0.62, -0.19]]])

/* Kaamlo Web: a city with traffic, where jobs appear as map pins. */
function city(o) {
  const p = new Planet({ ...o, seed: 23, glow: '#ffb469' })
  const R = p.radius
  const roads = [road(new Vector3(0.1, 1, 0.2)), road(new Vector3(1, 0.25, 0.2)), road(new Vector3(-0.35, 0.3, 1))]
  const near = (d) => Math.min(...roads.map((r) => Math.abs(d.dot(r.n))))
  const n = (d) => p.noise.noise3d(d.x * 1.3, d.y * 1.3, d.z * 1.3)
  const park = (d) => n(d) < -0.42
  p.land((d) => (near(d) < 0.052 ? 0 : 0.07), (d, h, c) => c.set(near(d) < 0.052 ? '#3b2621' : near(d) < 0.066 ? '#f7e3c4' : park(d) ? '#5f8f58' : '#ecc593').offsetHSL(0, 0, p.random() * 0.02), 40)

  const windows = (w, h, d, floors, paint) => {
    const out = []
    for (let f = 0; f < floors; f++) {
      const y = (h * (f + 0.65)) / (floors + 0.3)
      out.push([box(w * 0.78, (h / floors) * 0.32, 0.012), paint, [0, y, d / 2]], [box(w * 0.78, (h / floors) * 0.32, 0.012), paint, [0, y, -d / 2]], [box(0.012, (h / floors) * 0.32, d * 0.78), paint, [w / 2, y, 0]], [box(0.012, (h / floors) * 0.32, d * 0.78), paint, [-w / 2, y, 0]])
    }
    return out
  }
  const kinds = [
    model([[box(0.42, 0.95, 0.42), '#ffffff', [0, 0.47, 0]], ...windows(0.42, 0.95, 0.42, 5, '#5a2b1e'), [box(0.2, 0.08, 0.16), '#c9b79a', [0.05, 0.98, 0.03]]]),
    model([[box(0.52, 0.5, 0.4), '#ffffff', [0, 0.25, 0]], ...windows(0.52, 0.5, 0.4, 2, '#6b3524'), [box(0.56, 0.05, 0.44), '#8a3a1c', [0, 0.52, 0]]]),
    model([[box(0.36, 0.34, 0.34), '#ffffff', [0, 0.17, 0]], [tube(0.01, 0.31, 0.24, 4), '#a93e17', [0, 0.46, 0], [0, Math.PI / 4, 0]], [box(0.1, 0.18, 0.01), '#5a2b1e', [0, 0.09, 0.172]]]),
  ]
  const paints = ['#fff2dc', '#f7c98b', '#ee8a3f', '#d9582a', '#f9dcae', '#b9401a', '#ffe9c4', '#3f8f8a']
  const lots = fibonacci(p.low ? 230 : 400).filter((d) => near(d) > 0.088)
  const sets = [[], [], []]
  lots.forEach((d) => {
    if (park(d)) return
    const centre = clamp(n(d) * 1.4 + 0.5)
    const k = p.random() < centre * 0.75 ? 0 : p.random() < 0.55 ? 1 : 2
    const tall = k === 0 ? 0.55 + centre * 0.75 * p.random() : 0.85
    sets[k].push({ d, r: R + 0.05, turn: p.random() * 6, s: new Vector3(1.15, tall, 1.15), colour: paints[Math.floor(p.random() * paints.length)] })
  })
  sets.forEach((s, i) => p.put(kinds[i], s))
  const tree = model([[tube(0.025, 0.035, 0.18, 5), '#6b4a2b', [0, 0.08, 0]], [ball(0.17), '#3f7a48', [0, 0.27, 0]]])
  p.put(tree, lots.filter(park).flatMap((d) => [0, 1, 2].map(() => ({ d: d.clone().add(new Vector3(p.random() - 0.5, p.random() - 0.5, p.random() - 0.5).multiplyScalar(0.16)).normalize(), r: R + 0.05, s: 0.8 + p.random() * 0.7 }))))

  const car = model([
    [box(0.16, 0.09, 0.3), '#ffffff', [0, 0.085, 0]], [box(0.14, 0.08, 0.15), '#31201c', [0, 0.16, -0.02]], [box(0.13, 0.02, 0.13), '#ffffff', [0, 0.205, -0.02]],
    ...[[-0.08, 0.09], [0.08, 0.09], [-0.08, -0.09], [0.08, -0.09]].map(([x, z]) => [tube(0.035, 0.035, 0.03, 7), '#1a1413', [x, 0.035, z], [0, 0, Math.PI / 2]]),
  ])
  const cars = Array.from({ length: p.low ? 18 : 33 }, (_, i) => ({ road: i % 3, at: p.random() * TAU, way: i % 2 ? 1 : -1, r: R + 0.01, s: 1.15, d: UP, colour: ['#ffd23f', '#ffffff', '#ff7a33', '#5fd0c5'][i % 4] }))
  traffic(p, p.put(car, cars), roads, 0.09)

  const pins = p.put(pinModel('#ffcf3f', '#5a2b1e'), [[34, 8], [8, 38], [-22, -6], [18, -34], [48, 60], [-6, 90], [22, 150], [-30, 200], [40, 250], [0, 290]].map(([a, b]) => ({ d: dir(a, b), r: R + 0.95, s: 1.25, seed: p.random() * 6 })), { spare: 14 })
  p.ticks.push((t) => { for (let i = 0; i < pins.base; i++) pins.write(i, { ...pins.items[i], r: pins.items[i].r + Math.sin(t * 2 + pins.items[i].seed) * 0.08, turn: t * 0.7 + i }) })
  p.clouds(3, '#fff1df', 1.36)
  const ripple = ripples(p, '#fff0c9')
  p.poke = (d) => { ripple(d, 1.8); pins.grow({ d, r: R + 0.1, s: 1.9 }) }
  return p
}

/* Kaamlo Android: the same service, on a moon where the phones are the towers. */
function phoneMoon(o) {
  const p = new Planet({ ...o, seed: 31, glow: '#ffd9a0', sway: 0.5 })
  const R = p.radius
  const parts = ['#f0642b', '#ffe3b0', '#6a2a1b']
  const slice = (d) => Math.floor((((Math.atan2(d.x, d.z) + Math.PI / 3 + TAU) % TAU) / TAU) * 3) % 3
  const belt = road(new Vector3(0, 1, 0))
  const n = (d) => p.noise.noise3d(d.x * 2, d.y * 2, d.z * 2)
  p.land((d) => (Math.abs(d.y + 0.36) < 0.06 ? 0 : 0.06 + Math.max(0, n(d)) * 0.16), (d, h, c) => (Math.abs(d.y + 0.36) < 0.055 ? c.set('#fff6e6') : c.set(parts[slice(d)]).offsetHSL(0, 0, n(d) * 0.035 + p.random() * 0.025)), 24)

  const towers = [dir(60, 0), dir(44, -62), dir(44, 62)]
  const phones = new Group()
  p.ground.add(phones)
  const body = new RoundedBoxGeometry(1.62, 3.42, 0.2, 4, 0.09)
  const shell = new MeshLambertMaterial({ color: '#17191f' })
  p.phones = ['c-home', 'p-home', 'a-home'].map((name, i) => {
    const g = new Group()
    const b = new Mesh(body, shell)
    b.castShadow = true
    const screen = new Mesh(new RoundedBoxGeometry(1.5, 3.25, 0.02, 3, 0.01), new MeshBasicMaterial({ color: '#ffffff' }))
    screen.position.z = 0.1
    b.position.y = screen.position.y = 1.5
    g.add(b, screen)
    stand(g, towers[i], R - 0.05, 0, i ? 0.8 : 0.94)
    phones.add(g)
    return { name, screen, g, rest: g.quaternion.clone(), ring: 0 }
  })
  p.dress = (load) => p.phones.forEach((x) => load(x.name, (map) => {
    x.screen.geometry = plane(1.5, 3.25)
    x.screen.position.z = 0.108
    x.screen.material = new MeshBasicMaterial({ map })
  }))

  const hut = model([[box(0.4, 0.3, 0.34), '#ffffff', [0, 0.15, 0]], [tube(0.01, 0.34, 0.22, 4), '#3a1c14', [0, 0.41, 0], [0, Math.PI / 4, 0]], [box(0.1, 0.17, 0.01), '#3a1c14', [0, 0.085, 0.172]]])
  const spots = fibonacci(p.low ? 90 : 150).filter((d) => Math.abs(d.y + 0.36) > 0.13 && towers.every((x) => d.dot(x) < 0.94) && p.random() < 0.72)
  p.put(hut, spots.map((d) => ({ d, r: R + 0.04, turn: p.random() * 6, s: 0.8 + p.random() * 0.4, colour: ['#fff2dc', '#ffc36b', '#ff9a4d'][Math.floor(p.random() * 3)] })))
  const bike = model([
    [tube(0.07, 0.07, 0.04, 9), '#1a1413', [0, 0.07, 0.13], [0, 0, Math.PI / 2]], [tube(0.07, 0.07, 0.04, 9), '#1a1413', [0, 0.07, -0.13], [0, 0, Math.PI / 2]], [box(0.05, 0.07, 0.24), '#c8390f', [0, 0.14, 0]],
    [box(0.09, 0.2, 0.09), '#2d6b66', [0, 0.27, 0]], [ball(0.06), '#ffcf3f', [0, 0.42, 0]], [box(0.16, 0.15, 0.13), '#ffcf3f', [0, 0.26, -0.15]],
  ])
  const track = belt
  const riders = p.put(bike, Array.from({ length: 9 }, (_, i) => ({ at: (i / 9) * TAU, r: R + 0.02, s: 1.5, d: UP })))
  const low = Math.asin(-0.36)
  p.ticks.push((t) => riders.items.forEach((it, i) => {
    const a = it.at + t * 0.14
    const d = track.x.clone().multiplyScalar(Math.cos(a) * Math.cos(low)).addScaledVector(track.y, Math.sin(a) * Math.cos(low)).addScaledVector(UP, Math.sin(low))
    const ahead = track.x.clone().multiplyScalar(-Math.sin(a)).addScaledVector(track.y, Math.cos(a))
    const f = new Vector3(0, 0, 1).applyQuaternion(stand(probe, d, 1).quaternion)
    riders.write(i, { ...it, d, turn: Math.atan2(ahead.dot(new Vector3().crossVectors(d, f)), ahead.dot(f)) })
  }))
  const pins = p.put(pinModel('#ffffff', '#c8390f'), [[8, -34], [-6, 30], [50, 180], [-10, 150], [12, 8], [-8, 270]].map(([a, b]) => ({ d: dir(a, b), r: R + 0.7, s: 1.1, seed: p.random() * 6 })))
  p.ticks.push((t) => pins.items.forEach((it, i) => pins.write(i, { ...it, r: it.r + Math.sin(t * 2.2 + it.seed) * 0.08, turn: t * 0.8 + i })))

  const ripple = ripples(p, '#ffffff', 9)
  const wobble = new Vector3(0, 0, 1)
  p.ticks.push((t, dt) => p.phones.forEach((x) => {
    if (x.ring > 0) x.ring = Math.max(0, x.ring - dt)
    x.g.quaternion.copy(x.rest).multiply(probe.quaternion.setFromAxisAngle(wobble, Math.sin(t * 46) * 0.05 * Math.min(1, x.ring)))
  }))
  p.poke = (d) => {
    const x = p.phones.reduce((a, b) => (d.distanceTo(b.g.position.clone().normalize()) < d.distanceTo(a.g.position.clone().normalize()) ? b : a))
    x.ring = 1.4
    const at = x.g.position.clone().normalize()
    ripple(at, 2.4)
    setTimeout(() => ripple(at, 2.4), 260)
    setTimeout(() => ripple(at, 2.4), 520)
  }
  return p
}
const plane = (w, h) => {
  const g = new RoundedBoxGeometry(w, h, 0.012, 3, 0.006)
  const uv = g.attributes.uv
  const pos = g.attributes.position
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5)
  return g
}

/* InkRush: a ball of paper that draws on itself, and that visitors can draw on. */
function inkball(o) {
  const p = new Planet({ ...o, seed: 41, glow: '#a99bff', spin: 0.06 })
  const R = p.radius
  const W = p.low ? 1024 : 2048
  const H = W / 2
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const g = canvas.getContext('2d')
  g.fillStyle = '#fdfbf4'
  g.fillRect(0, 0, W, H)
  g.strokeStyle = 'rgba(76,51,196,.13)'
  g.lineWidth = W / 1400
  for (let i = 0; i < 48; i++) { g.beginPath(); g.moveTo((i / 48) * W, 0); g.lineTo((i / 48) * W, H); g.stroke() }
  for (let i = 1; i < 24; i++) { g.beginPath(); g.moveTo(0, (i / 24) * H); g.lineTo(W, (i / 24) * H); g.stroke() }
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  const paper = new Mesh(new SphereGeometry(R, 72, 48), p.surface({ map }))
  paper.receiveShadow = true
  p.ground.add(paper)

  const inks = ['#7a3cff', '#00b8e6', '#ff3d81', '#ffb300', '#12c48b', '#1c1340']
  // three.js spheres start at -x, so the drawing's left edge does too.
  const uv = (d) => [(((Math.atan2(d.z, -d.x) / TAU) + 1) % 1) * W, (Math.acos(clamp(d.y, -1, 1)) / Math.PI) * H]
  const line = (a, b, ink, size) => {
    const [x1, y1] = uv(a)
    let [x2, y2] = uv(b)
    if (Math.abs(x2 - x1) > W / 2) x2 += x2 < x1 ? W : -W
    const wide = 1 / Math.max(0.25, Math.sqrt(1 - Math.min(0.99, ((a.y + b.y) / 2) ** 2)))
    g.fillStyle = ink
    const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / (size * 0.3)))
    for (let i = 0; i <= steps; i++) {
      const x = x1 + ((x2 - x1) * i) / steps
      const y = y1 + ((y2 - y1) * i) / steps
      for (const shift of [0, x < W / 2 ? W : -W]) { g.beginPath(); g.ellipse(x + shift, y, size * wide, size, 0, 0, TAU); g.fill() }
    }
    map.needsUpdate = true
  }

  // Doodles, each a list of strokes in a small square around a point.
  const arc = (x, y, r, a, b, n = 18) => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos(a + ((b - a) * i) / n) * r, y + Math.sin(a + ((b - a) * i) / n) * r])
  const doodles = [
    [Array.from({ length: 11 }, (_, i) => { const a = i * 0.8 * Math.PI + Math.PI / 2; return [Math.cos(a), Math.sin(a)] }).slice(0, 6)],
    [Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * TAU; return [(16 * Math.sin(a) ** 3) / 17, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17] })],
    [arc(0, 0, 1, 0, TAU, 28), arc(-0.35, 0.3, 0.08, 0, TAU, 6), arc(0.35, 0.3, 0.08, 0, TAU, 6), arc(0, -0.05, 0.55, Math.PI * 1.15, Math.PI * 1.85, 12)],
    [[[-0.8, -0.8], [0.8, -0.8], [0.8, 0.15], [-0.8, 0.15], [-0.8, -0.8]], [[-1, 0.15], [0, 1], [1, 0.15]], [[-0.2, -0.8], [-0.2, -0.25], [0.2, -0.25], [0.2, -0.8]]],
    [Array.from({ length: 40 }, (_, i) => [i / 20 - 1, Math.sin(i * 0.55) * 0.5])],
    [Array.from({ length: 50 }, (_, i) => [Math.cos(i * 0.4) * (i / 50), Math.sin(i * 0.4) * (i / 50)])],
    [[[-0.9, -0.5], [0.9, -0.5], [0.6, -1], [-0.6, -1], [-0.9, -0.5]], [[0, -0.5], [0, 1], [0.8, -0.2], [0, -0.2]]],
    [arc(0, 0.2, 0.5, 0, TAU, 20), ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU; return [[Math.cos(a) * 0.68, 0.2 + Math.sin(a) * 0.68], [Math.cos(a) * 0.98, 0.2 + Math.sin(a) * 0.98]] })],
  ]
  const at = (centre, x, y, size) => {
    const east = new Vector3().crossVectors(UP, centre).normalize()
    const north = new Vector3().crossVectors(centre, east)
    return centre.clone().addScaledVector(east, x * size).addScaledVector(north, y * size).normalize()
  }
  let job = null
  let count = 0
  const spots = fibonacci(26).filter((d) => Math.abs(d.y) < 0.82)
  const begin = () => {
    const centre = spots[(count * 7) % spots.length]
    const size = 0.17 + p.random() * 0.08
    const strokes = doodles[count % doodles.length].map((s) => s.map(([x, y]) => at(centre, x, y, size)))
    job = { strokes, s: 0, i: 0, ink: inks[count % inks.length], wait: 0 }
    count++
  }
  const thick = W / 260
  const step = () => {
    const s = job.strokes[job.s]
    if (job.i < s.length - 1) { line(s[job.i], s[job.i + 1], job.ink, thick); job.i++; return s[job.i] }
    job.s++
    job.i = 0
    if (job.s >= job.strokes.length) { job = null; return null }
    return job.strokes[job.s][0]
  }
  // Start with most of the paper already used.
  for (let k = 0; k < 19; k++) { begin(); while (job) step() }

  const pencil = new Mesh(model([
    [cone(0.03, 0.1, 6), '#1c1340', [0, 0.05, 0], [Math.PI, 0, 0]], [tube(0.12, 0.03, 0.22, 6), '#f4d5a8', [0, 0.2, 0]], [tube(0.12, 0.12, 1.5, 6), '#ffb300', [0, 1.06, 0]], [tube(0.125, 0.125, 0.12, 6), '#cfd4de', [0, 1.86, 0]], [tube(0.12, 0.12, 0.18, 6), '#ff3d81', [0, 2, 0]],
  ]), new MeshLambertMaterial({ vertexColors: true }))
  pencil.castShadow = true
  pencil.scale.setScalar(1.25)
  p.ground.add(pencil)
  const lean = pencil.quaternion.clone().setFromAxisAngle(new Vector3(1, 0, 0.6).normalize(), 0.62)
  const tip = spots[0].clone()
  let mine = 0
  let clock = 0
  p.ticks.push((t, dt) => {
    mine = Math.max(0, mine - dt)
    if (!mine) {
      clock += dt
      while (clock > 0.03) {
        clock -= 0.03
        if (!job) begin()
        const to = step()
        if (to) tip.lerp(to, 0.7).normalize()
      }
    }
    stand(pencil, tip, R + 0.02, 0, 1.25)
    pencil.quaternion.multiply(lean)
    pencil.visible = p.open < 0.3
  })
  const drops = []
  const drop = lathe([[0, 0], [0.16, 0.06], [0.22, 0.2], [0.17, 0.36], [0.07, 0.56], [0, 0.72]], 12)
  inks.forEach((ink, i) => {
    const m = new Mesh(drop, new MeshLambertMaterial({ color: ink, emissive: ink, emissiveIntensity: 0.25 }))
    drops.push(m)
    p.sky.add(m)
    m.userData = { a: (i / inks.length) * TAU, h: (i % 3) - 1 }
  })
  p.ticks.push((t) => drops.forEach((m) => {
    const a = m.userData.a - t * 0.12
    m.position.set(Math.sin(a) * R * 1.3, m.userData.h * 2.1 + Math.sin(t + m.userData.a) * 0.3, Math.cos(a) * R * 1.3)
    m.rotation.y = t + a
    m.scale.setScalar(Math.max(0.001, 1 - p.open * 1.6))
  }))

  let last = null
  let ink = 0
  p.draws = true
  p.pen = (d) => {
    mine = 3
    if (last) line(last, d, inks[ink % inks.length], thick * 1.25)
    else { ink++; line(d, d, inks[ink % inks.length], thick * 1.25) }
    last = d.clone()
    tip.copy(d)
  }
  p.lift = () => { last = null }
  p.poke = () => {}
  return p
}

/* NafaFlow: every tile is a slot in the calendar. Cancelled ones get refilled. */
function calendar(o) {
  const p = new Planet({ ...o, seed: 53, glow: '#9ff5dc', spin: 0.035 })
  const R = p.radius
  p.land(() => 0, (d, h, c) => c.set('#0a5a50').offsetHSL(0, 0, p.random() * 0.015), 16)
  const tile = new RoundedBoxGeometry(0.62, 0.34, 0.62, p.low ? 1 : 2, 0.07)
  tile.deleteAttribute('uv')
  const base = ['#e9fff7', '#a9ecd6', '#5fcdb2', '#2aa58d', '#f6f0df']
  const items = []
  const rows = p.low ? 13 : 15
  for (let k = 0; k < rows; k++) {
    const lat = -78 + (156 * k) / (rows - 1)
    const n = Math.max(5, Math.round((TAU * R * Math.cos((lat * Math.PI) / 180)) / 0.78))
    for (let j = 0; j < n; j++) {
      const d = dir(lat, (j / n) * 360)
      items.push({ d, a: (j / n) * TAU, r: R + 0.04, turn: 0, colour: base[Math.floor(p.random() ** 1.4 * base.length)], up: 0, state: 0, t: 0 })
    }
  }
  // Keep every tile square to its row.
  items.forEach((it) => {
    const f = new Vector3(0, 0, 1).applyQuaternion(stand(probe, it.d, 1).quaternion)
    const north = UP.clone().addScaledVector(it.d, -it.d.y).normalize()
    it.turn = Math.atan2(north.dot(new Vector3().crossVectors(it.d, f)), north.dot(f))
  })
  const tiles = p.put(tile, items, { material: p.surface({ color: '#ffffff' }) })
  const red = col('#ff5a4a')
  const gold = col('#ffc53d')
  const seeker = new Mesh(orb(0.19, 14, 10), glowPaint('#ffd76a'))
  p.ground.add(seeker)
  const queue = Array.from({ length: 11 }, (_, i) => {
    const m = new Mesh(orb(0.13, 12, 8), glowPaint('#ffe3a0'))
    p.sky.add(m)
    m.userData.a = i * 0.13
    return m
  })
  p.ticks.push((t) => queue.forEach((m) => {
    const a = m.userData.a + t * 0.16
    m.position.set(Math.sin(a) * R * 1.32, Math.sin(a * 1.0) * 1.6 + 1.2, Math.cos(a) * R * 1.32)
  }))
  let live = null
  let rest = 1
  const from = new Vector3()
  const cancel = (i) => {
    if (live) return
    live = { i, t: 0 }
    tiles.paint(i, red)
    from.copy(queue[0].getWorldPosition(new Vector3()))
    p.ground.worldToLocal(from)
  }
  const ripple = ripples(p, '#ffe9ad')
  seeker.visible = false
  p.ticks.push((t, dt) => {
    const now = (t * 0.42) % TAU
    items.forEach((it, i) => {
      let gap = Math.abs(((it.a - now + Math.PI * 3) % TAU) - Math.PI)
      gap = Math.max(0, 1 - gap / 0.3)
      let up = gap * gap * 0.42
      if (live?.i === i) up = live.t < 1.2 ? 0.75 - live.t * 0.1 : Math.max(0, 0.5 - (live.t - 1.2)) * 1.2
      if (Math.abs(up - it.up) < 0.002) return
      it.up = up
      tiles.write(i, { ...it, r: it.r + up })
    })
    if (live) {
      live.t += dt
      const k = clamp((live.t - 0.35) / 0.85)
      seeker.visible = k > 0 && k < 1
      const to = items[live.i].d.clone().multiplyScalar(R + 0.7)
      seeker.position.lerpVectors(from, to, k * k * (3 - 2 * k)).addScaledVector(items[live.i].d, Math.sin(k * Math.PI) * 1.6)
      if (live.t >= 1.2 && !live.done) { live.done = true; tiles.paint(live.i, gold); ripple(items[live.i].d, 1.3, 0.5) }
      if (live.t > 2) { live = null; rest = 1.6 }
    } else {
      rest -= dt
      if (rest < 0) {
        // Pick one on the side the visitor sees.
        const seen = new Vector3(Math.sin(p.facing - p.turn), 0.15, Math.cos(p.facing - p.turn))
        const list = items.map((it, i) => [it.d.dot(seen), i]).filter(([k]) => k > 0.72)
        if (list.length) cancel(list[Math.floor(Math.random() * list.length)][1])
        rest = 1
      }
    }
  })
  p.poke = (d) => {
    let best = 0
    items.forEach((it, i) => { if (it.d.dot(d) > items[best].d.dot(d)) best = i })
    live = null
    cancel(best)
  }
  return p
}

/* Campus Connect: a small campus whose clubs are linked and talking. */
function campus(o) {
  const p = new Planet({ ...o, seed: 67, glow: '#ff9df0', sway: 0.4 })
  const R = p.radius
  const n = (d, f = 1.7) => p.noise.noise3d(d.x * f, d.y * f, d.z * f)
  const spots = [[49, 0], [26, 40], [28, -40], [-2, 2], [44, 78], [-14, 84], [20, 128], [-26, 160], [36, 200], [-4, 226], [22, 284], [-30, 300]].map(([a, b]) => dir(a, b))
  const paths = []
  const link = (a, b) => paths.push([a, b, new Vector3().crossVectors(spots[a], spots[b]).normalize()])
  ;[[0, 1], [0, 2], [1, 3], [2, 3], [1, 5], [0, 4], [4, 5], [4, 6], [5, 7], [6, 7], [6, 8], [7, 9], [8, 9], [8, 10], [9, 11], [10, 11], [10, 2], [11, 2]].forEach(([a, b]) => link(a, b))
  const onPath = (d) => paths.some(([a, b, m]) => Math.abs(d.dot(m)) < 0.026 && d.dot(spots[a]) > spots[a].dot(spots[b]) && d.dot(spots[b]) > spots[a].dot(spots[b])) || spots.some((s) => d.dot(s) > 0.985)
  p.land((d) => (onPath(d) ? 0.04 : 0.07 + Math.max(0, n(d)) * 0.28), (d, h, c) => (onPath(d) ? c.set('#ffe9f7') : c.set(n(d, 2.4) > 0.1 ? '#a454c4' : '#b768d4').offsetHSL(0, 0, p.random() * 0.03)), 34)

  const wall = '#fff4fb'
  const roof = '#6a1a86'
  const columns = [-0.5, -0.3, -0.1, 0.1, 0.3, 0.5].map((x) => [tube(0.045, 0.05, 0.62, 8), '#ffffff', [x, 0.41, 0.42]])
  const library = model([[box(1.4, 0.1, 1.05), '#e9cfe9', [0, 0.05, 0]], [box(1.15, 0.62, 0.66), wall, [0, 0.41, 0]], ...columns, [box(1.3, 0.08, 1), '#ffffff', [0, 0.76, 0]], [tube(0.76, 0.76, 0.98, 3), roof, [0, 0.92, 0], [Math.PI / 2, 0, 0]], [box(0.2, 0.36, 0.02), roof, [0, 0.28, 0.335]]])
  const dome = model([[tube(0.55, 0.58, 0.5, 14), wall, [0, 0.25, 0]], [tube(0.6, 0.6, 0.06, 14), '#e9cfe9', [0, 0.52, 0]], [orb(0.5, 16, 10), '#d94fb0', [0, 0.54, 0]], [tube(0.03, 0.03, 0.4, 5), '#ffffff', [0, 1.15, 0]], [box(0.2, 0.12, 0.02), '#ffcf3f', [0.1, 1.28, 0]]])
  const tower = model([[box(0.44, 1.5, 0.44), wall, [0, 0.75, 0]], [box(0.52, 0.07, 0.52), '#e9cfe9', [0, 1.5, 0]], [cone(0.38, 0.55, 4), roof, [0, 1.8, 0], [0, Math.PI / 4, 0]], ...[0, 1, 2, 3].map((i) => [tube(0.15, 0.15, 0.02, 14), '#ffcf3f', [Math.sin((i * Math.PI) / 2) * 0.225, 1.2, Math.cos((i * Math.PI) / 2) * 0.225], [i % 2 ? 0 : Math.PI / 2, 0, i % 2 ? Math.PI / 2 : 0]])])
  const hall = model([[box(0.9, 0.46, 0.5), wall, [0, 0.23, 0]], [tube(0.02, 0.62, 0.3, 4), '#8c2fae', [0, 0.61, 0], [0, Math.PI / 4, 0]], ...[-0.3, -0.1, 0.1, 0.3].map((x) => [box(0.1, 0.16, 0.02), '#7a3f94', [x, 0.26, 0.25]])])
  const kinds = [library, tower, dome, hall]
  kinds.forEach((k, i) => p.put(k, spots.map((d, j) => ({ d, j })).filter(({ j }) => j % 4 === i).map(({ d, j }) => ({ d, r: R + 0.05, turn: j === 0 ? 0 : p.random() * 6, s: j < 4 ? 1.25 : 1.1 }))))
  const tree = model([[tube(0.03, 0.05, 0.3, 5), '#5b3247', [0, 0.14, 0]], [ball(0.23), '#ffb3e2', [0, 0.42, 0]], [ball(0.16), '#ff8fd0', [0.15, 0.36, 0.06]], [ball(0.14), '#ffd0ee', [-0.13, 0.4, -0.05]]])
  p.put(tree, fibonacci(p.low ? 130 : 250).filter((d) => !onPath(d) && spots.every((s) => d.dot(s) < 0.955) && n(d, 2.4) > -0.25).map((d) => ({ d, r: R + p.height(d) - 0.02, turn: p.random() * 6, s: 0.85 + p.random() * 0.6 })))

  // Arcs between the clubs, with messages travelling along them.
  const wire = new MeshBasicMaterial({ color: '#ffd6f6', transparent: true, opacity: 0.55, clippingPlanes: p.clip, clipIntersection: true })
  const arcs = paths.filter((_, i) => i % 2 === 0 || i < 5).map(([a, b]) => {
    const s = spots[a].clone().multiplyScalar(R + 1.1)
    const e = spots[b].clone().multiplyScalar(R + 1.1)
    const curve = new QuadraticBezierCurve3(s, s.clone().add(e).normalize().multiplyScalar(R + 1.6 + s.distanceTo(e) * 0.42), e)
    p.ground.add(new Mesh(new TubeGeometry(curve, 24, 0.018, 5), wire))
    const m = new Mesh(orb(0.09, 10, 8), glowPaint('#ffffff', { clippingPlanes: p.clip, clipIntersection: true }))
    p.ground.add(m)
    return { curve, m, at: p.random(), speed: 0.16 + p.random() * 0.12 }
  })
  let hurry = 0
  p.ticks.push((t, dt) => {
    hurry = Math.max(0, hurry - dt * 0.7)
    arcs.forEach((a) => { a.at = (a.at + dt * a.speed * (1 + hurry * 6)) % 1; a.m.position.copy(a.curve.getPoint(a.at)); a.m.scale.setScalar(1 + hurry) })
  })
  const bubble = model([[new RoundedBoxGeometry(0.8, 0.46, 0.16, 2, 0.08), '#ffffff', [0, 0.45, 0]], [cone(0.09, 0.2, 4), '#ffffff', [-0.16, 0.17, 0], [Math.PI, 0, 0.3]], ...[-0.2, 0, 0.2].flatMap((x) => [[ball(0.055), '#8c2fae', [x, 0.45, 0.075]], [ball(0.055), '#8c2fae', [x, 0.45, -0.075]]])])
  const bubbles = p.put(bubble, [0, 2, 1, 5, 6, 8, 10].map((j) => ({ d: spots[j].clone().add(new Vector3(0.05, 0.12, 0)).normalize(), r: R + 1.95, s: 0.95, seed: j })), { spare: 12 })
  p.ticks.push((t) => { for (let i = 0; i < bubbles.base; i++) bubbles.write(i, { ...bubbles.items[i], r: bubbles.items[i].r + Math.sin(t * 1.5 + bubbles.items[i].seed) * 0.1, turn: -p.ground.rotation.y + p.facing }) })
  const ripple = ripples(p, '#ffffff')
  p.poke = (d) => { ripple(d, 2.4); hurry = 1; bubbles.grow({ d, r: R + 0.5, s: 1.3, turn: -p.ground.rotation.y + p.facing }) }
  p.clouds(3, '#ffe6fa', 1.42)
  return p
}

/* Fusion Trail: a glowing machine world, with the free tools in orbit. */
function machine(o) {
  const p = new Planet({ ...o, seed: 79, glow: '#79c4ff', spin: 0.045 })
  const R = p.radius
  const n = (d, f = 1.5) => p.noise.noise3d(d.x * f, d.y * f, d.z * f)
  p.land(() => -0.12, (d, h, c) => c.set('#12256e').offsetHSL(0, 0, p.random() * 0.03), 14)
  const lines = new LineSegments(new EdgesGeometry(new IcosahedronGeometry(R - 0.05, 5), 1), new LineBasicMaterial({ color: '#5fd0ff', transparent: true, opacity: 0.55, clippingPlanes: p.clip, clipIntersection: true }))
  p.ground.add(lines)
  const cell = model([[tube(0.23, 0.25, 1, 6), '#ffffff', [0, 0, 0]]])
  const cap = model([[tube(0.17, 0.17, 0.04, 6), '#ffffff', [0, 0, 0]]])
  const spots = fibonacci(p.low ? 260 : 430)
  const colours = ['#2b4fd8', '#1d3aa8', '#3f74ff', '#1a2f8c', '#274bd0']
  const cells = spots.map((d) => ({ d, k: n(d), colour: colours[Math.floor(p.random() * colours.length)] }))
  cells.forEach((c) => Object.assign(c, { h: 0.24 + Math.max(0, c.k) * 2.1, r: R - 0.1, s: new Vector3(1, 1, 1) }))
  const towers = p.put(cell, cells)
  const lights = p.put(cap, cells.map((c) => ({ ...c, colour: p.random() < 0.13 ? '#ff9d3c' : c.k > 0.2 ? '#ffffff' : c.k > -0.1 ? '#8fe0ff' : '#2c56d8' })), { material: p.surface({ vertexColors: true, emissive: '#3a8cff', emissiveIntensity: 0.55 }), shadow: false })
  let beat = 0
  let burst = 0
  p.ticks.push((t, dt) => {
    beat += dt
    burst = Math.max(0, burst - dt * 0.55)
    if (beat < 0.033) return
    beat = 0
    cells.forEach((c, i) => {
      const h = c.h * (1 + 0.28 * Math.sin(t * 1.1 + c.d.y * 5 + c.d.x * 4))
      c.s.set(1, h, 1)
      towers.write(i, { ...c, r: R - 0.1 + h * 0.12 })
      lights.write(i, { ...c, s: 1, r: R - 0.1 + h * 0.62 })
    })
  })
  // Three trails with a bright head.
  const trails = [[0.5, 0.2, '#ff9d3c'], [-0.55, 0.5, '#7be0ff'], [0.15, -0.7, '#ffffff']].map(([x, z, c], i) => {
    const m = new Mesh(new TorusGeometry(R * (1.3 + i * 0.09), 0.05, 6, 140), new ShaderMaterial({
      uniforms: { c: { value: col(c) }, at: { value: 0 } }, transparent: true, depthWrite: false, blending: AdditiveBlending,
      vertexShader: 'varying float k; void main(){ k = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform vec3 c; uniform float at; varying float k; void main(){ float a = fract(k - at); gl_FragColor = vec4(c, pow(a, 5.) + .1); }',
    }))
    const head = new Mesh(orb(0.15, 14, 10), glowPaint(c))
    const g = new Group()
    g.rotation.set(Math.PI / 2 + x, z, 0)
    g.add(m, head)
    p.sky.add(g)
    return { m, head, r: R * (1.3 + i * 0.09), speed: 0.09 + i * 0.03 }
  })
  p.ticks.push((t) => trails.forEach((x) => {
    const at = (t * x.speed) % 1
    x.m.material.uniforms.at.value = at
    x.head.position.set(Math.cos(at * TAU) * x.r, Math.sin(at * TAU) * x.r, 0)
  }))
  // More than forty small tools.
  const tool = model([[new RoundedBoxGeometry(0.3, 0.3, 0.3, 2, 0.06), '#ffffff']])
  const belt = new Group()
  belt.rotation.z = 0.28
  p.sky.add(belt)
  const tools = Array.from({ length: 42 }, (_, i) => ({ a: (i / 42) * TAU, y: (p.random() - 0.5) * 0.7, out: p.random() * 0.8, seed: p.random() * 6, d: UP, r: 1, colour: ['#ffb14a', '#ffffff', '#7be0ff', '#ff7a4d', '#9db8ff'][i % 5] }))
  const crowd = p.put(tool, tools, { parent: belt, material: new MeshLambertMaterial({ vertexColors: true }) })
  const v = new Vector3()
  p.ticks.push((t) => tools.forEach((it, i) => {
    const a = it.a + t * 0.09
    const out = R * 1.62 + it.out + Math.sin(burst * Math.PI) * (2 + it.out * 3)
    v.set(Math.sin(a) * out, it.y + Math.sin(t + it.seed) * 0.12, Math.cos(a) * out)
    const r = v.length()
    crowd.write(i, { ...it, d: v.clone().divideScalar(r), r, turn: t * 0.6 + it.seed + burst * 9, s: 0.85 + burst * 0.5 })
  }))
  const ripple = ripples(p, '#aee6ff')
  p.poke = (d) => { ripple(d, 3, 0.5); burst = 1 }
  return p
}

export const makers = {
  loralaiops: oliveFarm, 'kaamlo-web': city, 'kaamlo-android': phoneMoon, inkrush: inkball, nafaflow: calendar, 'campus-connect': campus, 'fusion-trail': machine,
}

/* The last stop: a small home with a dish that sends signals. */
export function homePlanet(o) {
  const p = new Planet({ ...o, radius: 3.6, seed: 91, glow: '#ffdca8', spin: 0 })
  const R = p.radius
  const n = (d, f = 1.6) => p.noise.noise3d(d.x * f, d.y * f, d.z * f)
  const top = dir(62, 0)
  const shape = (d) => (d.dot(top) > 0.72 ? 0.03 : Math.max(-0.02, n(d)) * 0.5)
  p.land(shape, (d, h, c) => c.set(h < 0 ? '#3f86d8' : d.dot(dir(56, 24)) > 0.985 ? '#e8cf9c' : n(d, 3) > 0 ? '#3fa36b' : '#58b57a').offsetHSL(0, 0, p.random() * 0.03), 24)
  const house = model([
    [box(1.1, 0.7, 0.8), '#fff3dd', [0, 0.35, 0]], [tube(0.02, 0.8, 0.5, 4), '#e2643c', [0, 0.94, 0], [0, Math.PI / 4, 0]], [box(0.24, 0.42, 0.03), '#1d356b', [-0.28, 0.21, 0.41]],
    [box(0.34, 0.26, 0.03), '#ffd76a', [0.2, 0.4, 0.41]], [box(0.02, 0.26, 0.04), '#7a4a2c', [0.2, 0.4, 0.412]], [box(0.16, 0.4, 0.16), '#c4532f', [0.32, 1.05, -0.1]],
  ])
  p.put(house, [{ d: dir(58, 32), r: R, turn: 0.2, s: 0.95 }])
  const tree = model([[tube(0.04, 0.06, 0.3, 5), '#6b4a2b', [0, 0.14, 0]], [cone(0.3, 0.5, 7), '#2f8a5b', [0, 0.5, 0]], [cone(0.23, 0.42, 7), '#46a873', [0, 0.78, 0]]])
  p.put(tree, fibonacci(120).filter((d) => shape(d) > 0.02 && d.dot(dir(58, 32)) < 0.95 && d.dot(dir(64, -32)) < 0.94 && p.random() < 0.5).map((d) => ({ d, r: R + shape(d) - 0.02, turn: p.random() * 6, s: 0.6 + p.random() * 0.45 })))

  const mount = new Group()
  stand(mount, dir(64, -32), R)
  const leg = new Mesh(model([[tube(0.1, 0.2, 0.9, 8), '#dfe5ee', [0, 0.45, 0]], [box(0.6, 0.08, 0.6), '#9aa8bd', [0, 0.04, 0]]]), p.material)
  leg.castShadow = true
  const dish = new Group()
  dish.position.y = 1
  const bowl = new Mesh(lathe([[0.04, 0], [0.4, 0.07], [0.72, 0.24], [0.92, 0.46], [0.95, 0.46], [0.74, 0.2], [0.4, 0.02], [0.04, -0.06]], 28), new MeshLambertMaterial({ color: '#ffffff', side: 2 }))
  bowl.castShadow = true
  const horn = new Mesh(model([[tube(0.02, 0.02, 0.62, 5), '#9aa8bd', [0, 0.32, 0]], [ball(0.09, 2), '#ff7a4d', [0, 0.66, 0]]]), new MeshLambertMaterial({ vertexColors: true, emissive: '#ff5a2a', emissiveIntensity: 0.3 }))
  dish.add(bowl, horn)
  mount.add(leg, dish)
  p.ground.add(mount)
  const waves = Array.from({ length: 4 }, (_, i) => {
    const m = new Mesh(new TorusGeometry(0.8, 0.02, 6, 48), new MeshBasicMaterial({ color: '#ffe9b8', transparent: true, depthWrite: false, blending: AdditiveBlending }))
    m.rotation.x = Math.PI / 2
    m.userData.k = i / 4
    dish.add(m)
    return m
  })
  p.aim = { x: 0, y: 0 }
  p.ticks.push((t, dt) => {
    dish.rotation.z += (0.5 - p.aim.x * 0.7 - dish.rotation.z) * Math.min(1, dt * 3)
    dish.rotation.x += (0.35 + p.aim.y * 0.4 - dish.rotation.x) * Math.min(1, dt * 3)
    waves.forEach((m) => {
      const k = (m.userData.k + t * 0.22) % 1
      m.position.y = 0.6 + k * 5
      m.scale.setScalar(0.35 + k * 2.4)
      m.material.opacity = Math.sin(k * Math.PI) * 0.8
    })
  })
  p.clouds(4, '#ffffff', 1.3)
  p.poke = () => {}
  return p
}

export { rng }
