import { CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, Mesh, Path, PlaneGeometry, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector2 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createFire } from './carve'
import { lanterns, shields } from './houses'
import { curl, flat, gabled, lathe, rake, round, sheet, tapered, wallOf, wallShape, workshop } from './housekit'
import { beam, clamp, ease, many, piece, rnd, TAU, v } from './kit'
import { createPortal } from './portal'

// What stands on each stone of the tree: seven places, and every one shows what its
// project does. The real screen is a part of the building. Measures are in metres,
// K of them in one unit of the world. A scene looks along +z, to whoever arrives.
export const K = 2.2
const ENDS = [-1, 1]

/* A yard collects boards, walls and roofs, and makes them into a few big meshes. */
function yard(kit) {
  const bins = { roof: [], wall: [], stone: [], curl: [], gold: [], rope: [] }, beams = [], panes = [], lamps = []
  let T = [0, 0, 0, 0]
  const spot = (x, y, z) => { const c = Math.cos(T[3]), s = Math.sin(T[3]); return [T[0] + x * c + z * s, T[1] + y, T[2] - x * s + z * c] }
  const self = {
    spot, panes,
    at(x, y, z, turn, make) { const was = T; T = [...spot(x, y, z), was[3] + turn]; make(self); T = was; return self },
    geo(bin, g) { bins[bin].push(g.rotateY(T[3]).translate(T[0], T[1], T[2])); return self },
    // Middle, size, which way it runs (0 x, 1 y, 2 z), carved (2: gilt), iron bands, lean, tip, turn
    beam(x, y, z, a, b, c, axis = 1, braid = 0, bands = 0, tilt = 0, tip = 0, turn = 0) { beams.push([...spot(x, y, z), a, b, c, axis, braid, bands, tilt, tip, turn + T[3]]); return self },
    from(p, q, w, h = w, braid = 0, bands = 0) { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d); return self.beam((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, l, h, w, 0, braid, bands, Math.asin(d[1] / l), 0, Math.atan2(-d[2], d[0])) },
    rope(points, r = 0.05, along = 24) { return self.geo('rope', new TubeGeometry(new CatmullRomCurve3(points.map((p) => v(...p))), along, r, 5)) },
    pane(x, y, z, turn, w, h, light = 1) { panes.push([...spot(x, y, z), turn + T[3], w, h, light]); return self },
    lamp(x, y, z) { lamps.push(spot(x, y, z)); return self },
    done(shingle = {}) {
      const out = {}, made = { roof: () => kit.tiles(shingle), wall: () => kit.staves(), stone: () => kit.blocks(), gold: () => kit.metal(kit.outside, 0.85), rope: () => kit.rope() }
      for (const k of Object.keys(bins)) if (bins[k].length) { const g = flat(bins[k]); out[k] = k === 'curl' ? kit.curls(g) : new Mesh(g, made[k]()) }
      if (beams.length) out.wood = kit.wood(kit.outside, beams)
      if (panes.length) out.panes = kit.panes(panes)
      const candles = []
      if (lamps.length) out.lamps = lanterns(kit, kit.outside, lamps, candles)
      return { ...out, list: Object.values(out), candles }
    },
  }
  return self
}
const holed = (points, holes = []) => { const s = new Shape(points.map(([x, y]) => new Vector2(x, y))); for (const h of holes) s.holes.push(new Path(h.map(([x, y]) => new Vector2(x, y)))); return wallShape(s) }
const box = (x, y0, y1, w) => [[x - w, y0], [x + w, y0], [x + w, y1], [x - w, y1]]
const arch = (x, y0, y1, w) => { const p = [[x - w, y0], [x + w, y0]]; for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; p.push([x + Math.cos(a) * w, y1 - w + Math.sin(a) * w]) } return p }

/* A small house with one steep roof. Its gable looks along +z. */
function cottage(y, { w = 3.4, d = 3.8, h = 2.6, rise = 2.5, over = 0.7, low, door = true, light = 1, size = 1, holes = [] }) {
  const a = w / 2, z = d / 2, slope = rise / a, eave = [a + over, h - over * slope * 0.5], roof = [eave, [a, h + 0.06], [a * 0.5, h + rise * 0.42], [0, h + rise]], up = Math.atan2(rise * 0.58, a * 0.5)
  y.geo('roof', gabled(roof, -z - 0.55, z + 0.55))
  const gable = () => holed([[-a, 0], [a, 0], [a, h], [a * 0.5, h + rise * 0.40], [0, h + rise - 0.06], [-a * 0.5, h + rise * 0.40], [-a, h]], holes)
  y.geo('wall', gable().translate(0, 0, z)); y.geo('wall', gable().rotateY(Math.PI).translate(0, 0, -z))
  for (const k of ENDS) {
    y.geo('wall', wallOf(d, 0, h).rotateY((k * Math.PI) / 2).translate(k * a, 0, 0))
    y.beam(k * a, 0.14, 0, 0.30, 0.28, d + 0.3, 2).pane(k * (a + 0.03), h * 0.56, 0, (k * Math.PI) / 2, 0.15 * size, 0.24 * size, light)
    for (const e of ENDS) {
      y.beam(k * a, h / 2, e * z, 0.28 * size, h + 0.1, 0.28 * size, 1, 1)
      for (let i = 0; i < roof.length - 1; i++) { const [x, q, l, t] = rake([k * roof[i][0], roof[i][1]], [k * roof[i + 1][0], roof[i + 1][1]]); y.beam(x, q + 0.02, e * (z + 0.55), l + 0.10, 0.30 * size, 0.12, 0, 1, 0, t) }
      y.geo('curl', curl(up, 0.75 * size, 0.32 * size, 0.13 * size, low, 0.6).scale(k, 1, 1).translate(0, h + rise + 0.05, e * (z + 0.52)))
    }
  }
  y.beam(0, h + rise + 0.05, 0, 0.18, 0.24, d + 1.2, 2, 1).beam(0, h, z + 0.02, w + 0.1, 0.24, 0.18, 0, 1).pane(0, h + rise * 0.34, z + 0.03, 0, 0.16 * size, 0.24 * size, light)
  if (door) y.beam(0, 0.98, z + 0.05, 1.0, 1.9, 0.12, 1, 0, 1).beam(-0.62, 1.02, z + 0.08, 0.20, 2.1, 0.18, 1, 1).beam(0.62, 1.02, z + 0.08, 0.20, 2.1, 0.18, 1, 1).beam(0, 2.08, z + 0.08, 1.6, 0.22, 0.2, 0, 1)
  return y
}
// A roof whose ridge runs along x.
const across = (profile, half) => gabled(profile, -half, half).rotateY(Math.PI / 2)
// Carved posts and beams round a screen w wide and h high, in the middle of a wall.
function surround(y, w, h, cy, z, t = 0.62, tip = 0) {
  for (const k of ENDS) y.beam(k * (w / 2 + t / 2), cy, z, t, h + t * 2.4, t * 0.9, 1, 1, 0, 0, tip)
  y.beam(0, cy + h / 2 + t / 2, z + 0.02, w + t * 3.2, t, t * 0.86, 0, 2, 1).beam(0, cy - h / 2 - t / 2, z + 0.02, w + t * 2.6, t, t * 0.86, 0, 1, 1)
}
// Small things that say what a house or a tablet is for.
const icons = /* glsl */ `float icon(vec2 p, float id) { vec2 q = vec2(abs(p.x), p.y); float d;
  if (id < .5) d = min(line(p, vec2(0., -.42), vec2(0., .12)) - .02, max(abs(p.x) - .30, abs(p.y - .26) - .11)); // hammer
  else if (id < 1.5) { vec2 k = p - vec2(0., -.12); d = abs(length(k) - .26); d = k.y > .12 ? min(line(q, vec2(.225, 0.), vec2(0., .44)), 9.) : d; } // drop
  else if (id < 2.5) d = min(line(p, vec2(.12, .44), vec2(-.16, -.02)), min(line(p, vec2(-.16, -.02), vec2(.14, .02)), line(p, vec2(.14, .02), vec2(-.10, -.44)))); // flash
  else if (id < 3.5) d = min(line(p, vec2(0., .44), vec2(0., -.10)), min(line(q, vec2(0., -.10), vec2(.22, -.42)), min(line(p, vec2(0., -.10), vec2(0., -.42)), line(q, vec2(0., -.10), vec2(.10, -.42))))); // broom
  else if (id < 4.5) d = min(abs(length(p - vec2(0., .22)) - .17), min(line(p, vec2(0., .05), vec2(0., -.44)), min(line(p, vec2(0., -.44), vec2(.17, -.44)), line(p, vec2(0., -.28), vec2(.14, -.28))))); // key
  else if (id < 5.5) d = min(min(line(q, vec2(.28, -.42), vec2(.28, .42)), min(line(q, vec2(0., .42), vec2(.28, .42)), line(q, vec2(0., -.42), vec2(.28, -.42)))), min(line(q, vec2(0., .16), vec2(.15, .16)), line(q, vec2(0., -.10), vec2(.15, -.10)))); // page
  else if (id < 6.5) d = min(line(q, vec2(.14, .42), vec2(.24, .30)), min(line(q, vec2(.24, .30), vec2(.24, .10)), min(line(q, vec2(.24, .10), vec2(.36, 0.)), min(line(q, vec2(.36, 0.), vec2(.24, -.10)), min(line(q, vec2(.24, -.10), vec2(.24, -.30)), line(q, vec2(.24, -.30), vec2(.14, -.42))))))); // braces
  else d = min(abs(length(p) - .38), min(line(p, vec2(0.), vec2(0., .26)), line(p, vec2(0.), vec2(.17, -.08)))); // hours
  return d; }`
// Round or square signs. list is set later. tone: icon, light, its own number, 1 for a tablet.
const sign = (kit, count, plate) => many(plate, piece(kit.outside, /* glsl */ `vec2 p = vO.xy; bool front = abs(normalize(vN).z) > .0 && abs(vO.z) > .045; float id = floor(vT.x + .5); if (vT.w > .5) { rock(vO * 1.7 + vT.z * 9., .5, N, base, rough); base *= 1.15; } else { oak(vO * 1.6 + vT.z * 9., vec3(0., 1., 0.), close, N, base, rough); base *= .9; float r = length(p); if (r > .60 && r < .73) { iron(vO * 3., N, base, rough, metal); base *= 1.4; } }
  float cut = front ? smoothstep(.062, .030, icon(p / (vT.w > .5 ? 1.05 : .92), id)) : 0.; base *= 1. - .7 * cut; glow = mix(uTint, vec3(1., .80, .52), .35) * cut * (.10 + 2.2 * vT.y); more += base * uTint * vT.y * .5;`, { extra: icons }), count)
const disc = () => new CylinderGeometry(0.72, 0.72, 0.12, 28).rotateX(Math.PI / 2)
const tablet = () => new RoundedBoxGeometry(0.92, 1.24, 0.14, 2, 0.05)
// Sparks that fly from one place to another.
const wisps = (kit, count) => many(new SphereGeometry(1, 10, 8), beam({ ...kit.outside, uGrow: { value: 1 } }, 'c = vT.rgb * vT.a * (pow(face, 2.) * 2.2 + pow(face, 9.) * 2.6);'), count)
const throwAt = (m, i, from, to, s, high, size, colour) => { m.userData.put(i, (o) => { o.position.copy(from).lerp(to, ease(s)); o.position.y += high * Math.sin(Math.PI * s); o.scale.setScalar(s > 0 && s < 1 ? size * Math.sin(Math.PI * s) ** 0.3 : 0.0001) }); m.userData.tone(i, ...colour, 1) }
const WARM = [1, 0.62, 0.26]

/* 1. LoralaiOps, orders and stock: a store of oil on the left, and a trading ship that
   takes the crates away. Its sail is the screen. */
function harbour({ kit, low, hang, shared }) {
  const group = new Group(), store = yard(kit), dock = yard(kit), ship = new Group(), keel = yard(kit), L = 11.2
  store.at(-6.9, 1.5, 0.6, 0.42, () => {
    cottage(store, { w: 5.6, d: 5.2, h: 3.7, rise: 3.3, low, door: false, size: 1.35, holes: [box(0, 0.35, 3.1, 1.9)] })
    for (const x of [-2.4, 2.4]) for (const z of [-2.2, 2.2]) { store.geo('stone', lathe([[0, 0.06], [0.62, 0.06], [0.66, -0.06], [0.34, -0.16], [0.30, -1.5], [0, -1.5]], 14).translate(x, 0, z)) }
    store.beam(0, 0.08, 0, 6.2, 0.24, 5.8, 0).beam(0, 3.25, 2.64, 4.6, 0.34, 0.28, 0, 2, 1).beam(-2.06, 1.7, 2.64, 0.32, 3.0, 0.28, 1, 1).beam(2.06, 1.7, 2.64, 0.32, 3.0, 0.28, 1, 1)
    for (const h of [0.35, 1.25, 2.15]) store.beam(0, h, 1.55, 3.8, 0.10, 0.7, 0)
    store.beam(0, 6.1, 3.6, 0.26, 0.28, 2.2, 2, 1, 1).beam(0, -0.5, 3.5, 2.4, 0.14, 2.0, 0, 0, 0, 0, 0.62)
    store.lamp(-1.7, 4.0, 3.2).lamp(1.7, 4.0, 3.2)
  })
  const stock = store.done({ more: 1.2 })
  // Jars of oil on the shelves and on the quay
  const jar = lathe([[0, 0.78], [0.13, 0.78], [0.16, 0.74], [0.10, 0.68], [0.10, 0.60], [0.23, 0.50], [0.29, 0.34], [0.24, 0.12], [0.15, 0.02], [0, 0]], low ? 12 : 20), spots = []
  store.at(-6.9, 1.5, 0.6, 0.42, () => { for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) spots.push([...store.spot(-1.5 + i * 0.6, 0.41 + r * 0.9, 1.6), 0.95]) })
  for (let i = 0; i < 9; i++) spots.push([-2.2 + (i % 3) * 0.72 + 0.2 * (i > 5), 0, 6.6 + Math.floor(i / 3) * 0.66, 1.35])
  const jars = many(jar, piece(kit.outside, 'float f = max(dot(N, V), 0.), a = atan(vO.x, vO.z); rock(vO * 5. + vT.x * 9., .2, N, base, rough); base = mix(vec3(.16, .066, .030), vec3(.24, .11, .05), vT.x) * (.7 + .5 * fbm3(vO * 9.)); rough = .34; if (abs(vO.y - .34) < .10) { float q = a * 1.6, cut = smoothstep(.09, .05, rune(vec2((fract(q) - .5) * 1.1, (vO.y - .34) / .18), floor(q) + vT.x * 30.)); glow = vec3(1., .62, .14) * cut * (.30 + 1.6 * vT.y); } if (vO.y > .70) { glow = vec3(1., .58, .10) * (.6 + 1.6 * vT.y); }'), spots.length)
  spots.forEach(([x, y, z, s], i) => jars.userData.put(i, (o) => { o.position.set(x, y, z); o.rotation.y = i; o.scale.setScalar(s) }))
  // The quay: a gallery on posts, up to the side of the ship
  dock.beam(4.2, 3.0, 0.2, 7.6, 0.20, 3.0, 0).beam(4.2, 2.80, 1.6, 7.8, 0.34, 0.24, 0, 1, 1)
  for (const x of [0.7, 4.2, 7.7]) for (const z of [-1.1, 1.5]) dock.beam(x, 1.4, z, 0.40, 3.0, 0.40, 1, z > 0 ? 1 : 0, 1)
  for (const x of [0.7, 2.45, 4.2, 5.95, 7.7]) dock.beam(x, 3.7, 1.55, 0.16, 1.3, 0.16)
  dock.beam(4.2, 4.3, 1.55, 7.2, 0.14, 0.16, 0).from([2.9, 0.1, 6.0], [4.6, 3.0, 1.7], 1.7, 0.16)
  dock.beam(7.4, 5.4, 0.4, 0.44, 5.0, 0.44, 1, 1, 1).from([7.4, 7.7, 0.4], [4.4, 8.4, -1.2], 0.30, 0.34, 1).from([7.4, 6.2, 0.4], [5.6, 8.0, -0.55], 0.20).lamp(0.7, 3.9, 1.95).lamp(7.7, 3.9, 1.95)
  const quay = dock.done()
  const crate = many(new RoundedBoxGeometry(1, 1, 1, 1, 0.03), piece(kit.outside, 'vec3 e = .5 - abs(vO); float side = step(e.x, min(e.y, e.z)) + step(e.z, min(e.x, e.y)), gap = abs(fract(vO.y * 4. + .5) - .5); oak(vO * 1.6 + vT.x * 9., vec3(1., 0., 0.), close, N, base, rough); base *= 1.35 * mix(1., smoothstep(.49, .44, gap), side); vec2 k = abs(vO.xy); if (min(.5 - k.x, .5 - k.y) < .09 && side > .5) base *= .7; float seal = smoothstep(.07, .03, abs(length(vO.xy) - .20)) * step(e.z, .02); glow = uTint * seal * (.15 + 1.5 * vT.y);'), 13)
  ;[[8.4, 0.5, 4.6, 1.0], [9.4, 0.5, 3.6, 1.0], [8.9, 1.45, 4.1, 0.9], [7.4, 0.42, 5.8, 0.84], [6.3, 3.55, 0.3, 0.9], [2.0, 3.50, -0.2, 0.8]].forEach(([x, y, z, s], i) => { crate.userData.tone(i + 7, rnd(i), 0, 0); crate.userData.put(i + 7, (o) => { o.position.set(x, y, z); o.rotation.y = i * 0.7; o.scale.setScalar(s) }) })
  // The ship. b runs from the keel to the rail.
  const hull = (t, b, s) => { const e = Math.abs(t), w = 2.7 * Math.max(0, 1 - e ** 2.7) ** 0.8, top = 2.7 + 2.5 * e ** 2.8, foot = 0.1 + 2.0 * e ** 4; return v(L * t, foot + (top - foot) * b ** 1.5, s * w * b ** 0.52 + 0.001 * s) }
  ship.add(new Mesh(flat(ENDS.map((s) => sheet((a, b) => hull(a * 2 - 1, b, s), low ? 26 : 52, low ? 9 : 16, (a, b) => [(a * 2 - 1) * L + s * 3, b * 6.1]))), kit.planks()))
  const stems = []
  for (const k of ENDS) {
    const pts = [v(k * L * 0.72, 0.30, 0), v(k * L * 0.94, 1.7, 0), v(k * (L + 0.35), 4.2, 0), v(k * (L + 0.9), 6.6, 0)]
    for (let i = 0; i <= 13; i++) { const a = i * 0.52 - 0.3, r = 1.05 * Math.exp(-a * 0.15); pts.push(v(k * (L - 0.15 + Math.cos(a) * r), 7.7 + Math.sin(a) * r, 0)) }
    stems.push(tapered(new CatmullRomCurve3(pts), low ? 50 : 100, 9, (t) => 0.36 * (1 - 0.55 * t) + (t > 0.97 ? 0.10 : 0)))
    for (const s of ENDS) { const rim = []; for (let i = 0; i <= 18; i++) rim.push(hull(-1 + i / 9, 1, s)); if (k > 0) stems.push(tapered(new CatmullRomCurve3(rim), low ? 40 : 80, 7, () => 0.15)) }
  }
  ship.add(kit.curls(flat(stems)))
  keel.beam(0, 1.75, 0, 16.5, 0.14, 4.0, 0).beam(0, 9.0, -0.35, 0.46, 15.4, 0.46, 1, 0, 1).beam(0, 16.05, 0.0, 15.6, 0.36, 0.36, 0, 1, 1).beam(0, 7.35, 0.1, 14.8, 0.22, 0.22, 0)
  for (const k of ENDS) for (const [a, b] of [[[0, 16.6, -0.3], [k * 10.9, 5.4, 0]], [[k * 7.6, 16.0, 0], [k * 9.4, 4.4, 1.0]], [[k * 7.0, 7.4, 0.2], [k * 8.2, 3.9, 1.6]], [[0, 16.6, -0.3], [k * 2.6, 2.9, -2.6]]]) keel.rope([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.3, (a[2] + b[2]) / 2], b], 0.045, 10)
  keel.lamp(-10.6, 5.6, 0.6).lamp(10.6, 5.6, 0.6)
  const rig = keel.done(), row = []
  for (let i = 0; i < 11; i++) { const t = -0.70 + i * 0.14, p = hull(t, 0.97, 1); row.push([p.x, p.y - 0.12, p.z + 0.14, 0, Math.atan2(0, 1) + t * -0.35, 0.72]) }
  ship.add(...rig.list, shields(kit, row))
  const screen = hang({ w: 13.4, h: 7.8, sway: 0.95, sx: 7.6, sy: 4.5, cloth: true })
  screen.group.position.set(0, 11.7, 0.15)
  ship.add(screen.group)
  group.add(...stock.list, jars, ...quay.list, crate, ship)
  const fire = createFire(shared, [...stock.candles, ...quay.candles]), more = createFire(shared, rig.candles)
  group.add(fire.mesh); ship.add(more.mesh)
  // The rope the crates ride on
  const line = new CatmullRomCurve3([v(-5.4, 7.55, 3.8), v(-1.2, 6.6, 1.0), v(3.0, 7.0, -3.4)]), cable = new Mesh(new TubeGeometry(line, 40, 0.05, 5), kit.rope()), q = v(0, 0, 0)
  group.add(cable)
  return {
    group, screen, hearth: v(-4, 4, 5), parts: [[rig.wood, screen.back], [...stock.list], [crate, cable, ...quay.list], [jars]],
    at: [v(3.6, 16.8, -5.6), v(-7.0, 9.3, 1.0), v(-0.8, 5.6, 1.0), v(-1.4, 1.9, 7.4)],
    tick(t, o, chosen) {
      const far = 1 - ease(o * 1.15)
      ship.position.set(1.8 - far * 13, 3.3 + 0.16 * Math.sin(t * 0.6), -6.2 - far * 5)
      ship.rotation.set(0.016 * Math.sin(t * 0.7), far * 0.5, 0.012 * Math.sin(t * 0.5 + 1))
      for (let i = 0; i < 7; i++) {
        const s = (i / 7 + t * 0.022) % 1
        line.getPointAt(s, q)
        crate.userData.tone(i, rnd(i, 3), 0.4 + 0.6 * (chosen === 2))
        crate.userData.put(i, (b) => { b.position.set(q.x, q.y - 1.05, q.z); b.rotation.set(0.05 * Math.sin(t * 1.3 + i), 0.5, 0.07 * Math.sin(t * 1.1 + i * 2)); b.scale.setScalar(0.92 * ease(s * 14) * ease((1 - s) * 14) + 0.0001) })
      }
      spots.forEach((_, i) => jars.userData.tone(i, rnd(i, 5), 0.25 + 0.5 * Math.max(0, Math.sin(t * 0.8 - i * 0.5)) ** 6 + (chosen === 3 ? 0.6 : 0)))
    },
  }
}

/* 2. Kaamlo Web, home services: a town round its hall. A call goes from a house to the
   hall, and the hall sends somebody to help. */
function town({ kit, low, hang, shared }) {
  const group = new Group(), hall = yard(kit), homes = yard(kit), W = 15.4, D = 2.4, ZH = -3.6, spots = [[-9.3, -2.2, 0.5], [-8.6, 2.9, 0.75], [-5.4, 6.6, 0.95], [9.3, -2.2, -0.5], [8.6, 2.9, -0.75], [5.4, 6.6, -0.95]]
  hall.at(0, 0, ZH, 0, () => {
    const roof = [[D + 1.0, 16.5], [D, 17.1], [D * 0.5, 18.5], [0, 20.4]]
    const side = (k) => holed([[-D, 0], [D, 0], [D, 17.0], [D * 0.5, 18.4], [0, 20.3], [-D * 0.5, 18.4], [-D, 17.0]]).rotateY((k * Math.PI) / 2).translate((k * W) / 2, 0, 0)
    hall.geo('roof', across(roof, W / 2 + 0.8)).geo('roof', gabled([[2.3, 19.4], [1.7, 20.2], [0.8, 21.9], [0, 23.8]], -1.7, 1.7)).geo('wall', side(1)).geo('wall', side(-1))
    hall.geo('wall', holed([[-W / 2, 6.4], [W / 2, 6.4], [W / 2, 17.0], [-W / 2, 17.0]]).translate(0, 0, D)).geo('wall', holed([[-1.7, 17], [1.7, 17], [1.7, 20.1], [0, 23.5], [-1.7, 20.1]]).translate(0, 0, 1.2))
    hall.geo('stone', holed([[-W / 2, -0.3], [W / 2, -0.3], [W / 2, 6.6], [-W / 2, 6.6]], [arch(-4.7, 0.05, 4.9, 1.5), arch(0, 0.05, 5.6, 1.9), arch(4.7, 0.05, 4.9, 1.5)]).translate(0, 0, D + 0.02))
    hall.geo('wall', wallOf(W, 0, 17).translate(0, 0, -D + 1.6))
    for (const k of ENDS) { hall.beam((k * W) / 2, 8.4, D, 0.7, 17, 0.7, 1, 1, 1).beam(k * (W / 2 + 0.85), 17.2, 1.55, 0.18, 0.44, 4.6, 2, 1, 0, 0, 0.66).geo('curl', curl(1.0, 0.8, 0.34, 0.14, low, 0.8).rotateY(-Math.PI / 2).translate(k * (W / 2 + 0.85), 20.5, 0.1)).pane(k * 0.62, 19.2, 1.24, 0, 0.17, 0.5, 1.2).beam(k * 1.7, 18.6, 1.2, 0.24, 3.2, 0.24).lamp(k * 2.55, 4.9, D + 0.9).lamp(k * 6.9, 4.9, D + 0.9) }
    hall.beam(0, 6.6, D + 0.5, W + 1.0, 0.40, 1.1, 0, 1, 0).beam(0, 24.0, 0, 0.10, 1.4, 0.10)
    for (let i = 0; i < 9; i++) hall.beam(-7.2 + i * 1.8, 7.05, D + 0.95, 0.12, 0.9, 0.12)
    hall.beam(0, 7.5, D + 0.95, W + 0.6, 0.12, 0.16, 0)
    surround(hall, 12.8, 7.5, 12.1, D + 0.22)
  })
  const screen = hang({ w: 12.8, h: 7.5 })
  screen.group.position.set(0, 12.1, ZH + D + 0.14)
  spots.forEach(([x, z, turn], i) => homes.at(x, 0, z, turn, () => cottage(homes, { w: 3.5 - 0.3 * (i % 2), d: 3.6, h: 2.5 + 0.35 * (i % 3), rise: 2.5 + 0.3 * (i % 2), low, light: 1 })))
  // A well in the middle of the square, and a post that points everywhere
  homes.geo('stone', lathe([[0.9, 0.9], [1.25, 0.95], [1.32, 0.80], [1.22, 0.70], [1.22, 0], [0.9, 0]], 26).translate(0, 0, 3.0)).beam(-1.1, 1.6, 3.0, 0.20, 2.4, 0.20, 1, 1).beam(1.1, 1.6, 3.0, 0.20, 2.4, 0.20, 1, 1).beam(0, 2.5, 3.0, 2.4, 0.16, 0.16, 0).geo('roof', across([[0.95, 2.65], [0.45, 3.15], [0, 3.8]], 1.5).translate(0, 0, 3.0))
  const a = hall.done(), b = homes.done({ row: 0.36, col: 0.32, more: 1.6 }), glow = new Mesh(new PlaneGeometry(W - 1, 6).translate(0, 3, ZH + 0.6), piece(kit.outside, 'base = vec3(.02); glow = vec3(1., .52, .19) * (.30 + .9 * exp(-dot(vO.xy - vec2(0., 2.2), vO.xy - vec2(0., 2.2)) * .035)) * (.7 + .5 * fbm3(vec3(vO.xy * .8, uTime * .3)));'))
  // The trades of the houses, on signs that swing
  const trades = sign(kit, spots.length, disc()), doors = spots.map(([x, z, turn]) => v(x + Math.sin(turn) * 2.6, 2.2, z + Math.cos(turn) * 2.6)), gate = v(0, 4.4, ZH + D + 0.8)
  const calls = wisps(kit, 24), strings = yard(kit), bulbs = [], festoon = [[-8.6, 5.3, 3.6, -1.6, 6.3, ZH + D + 1], [8.6, 5.3, 3.6, 1.6, 6.3, ZH + D + 1], [-5.4, 5.0, 7.4, 5.4, 5.0, 7.4]]
  festoon.forEach(([x, y, z, x2, y2, z2]) => { const p = v(x, y, z), q = v(x2, y2, z2), mid = p.clone().lerp(q, 0.5).add(v(0, -1.1, 0)), c = new CatmullRomCurve3([p, mid, q]); strings.rope([[x, y, z], mid.toArray(), [x2, y2, z2]], 0.025, 22); for (let i = 1; i < 9; i++) bulbs.push(c.getPointAt(i / 9).add(v(0, -0.18, 0))) })
  const cords = strings.done(), bulb = wisps(kit, bulbs.length)
  bulbs.forEach((p, i) => bulb.userData.put(i, (o) => { o.position.copy(p); o.scale.setScalar(0.10) }))
  group.add(...a.list, ...b.list, glow, screen.group, trades, calls, ...cords.list, bulb)
  const fire = createFire(shared, a.candles)
  group.add(fire.mesh)
  const lit = new Float32Array(spots.length), trips = [0, 1, 2].map((i) => ({ t: -i * 1.7, a: i, b: 5 - i }))
  return {
    group, screen, hearth: v(0, 3.4, 1.4), parts: [[screen.back, a.wall, a.wood], [b.wall, b.panes, trades], [calls], [glow, a.stone]],
    at: [v(0, 17.4, 0.2), v(-8.6, 7.2, 3.2), v(5.2, 6.4, 3.6), v(0, 6.0, 0.6)],
    tick(t, o, chosen, eye, dt) {
      const n = b.panes.count / spots.length
      trips.forEach((c, k) => {
        c.t += dt * 0.36
        if (c.t > 2.5) { c.t = -0.4; c.a = Math.floor(Math.random() * 6); c.b = (c.a + 1 + Math.floor(Math.random() * 5)) % 6 }
        if (c.t > 0 && c.t < 0.2) lit[c.a] = 1
        if (c.t > 2.0 && c.t < 2.2) lit[c.b] = 1
        for (let j = 0; j < 8; j++) { const s = c.t - j * 0.028, up = s < 1.05, k1 = up ? clamp(s) : clamp(s - 1.1); throwAt(calls, k * 8 + j, up ? doors[c.a] : gate, up ? gate : doors[c.b], o > 0.5 ? k1 : 0, up ? 3.2 : 4.0, 0.17 * (1 - j * 0.10) * (chosen === 2 ? 1.5 : 1), up ? [0.5, 0.75, 1] : WARM) }
      })
      spots.forEach((_, i) => {
        lit[i] *= Math.exp(-dt * 0.7)
        trades.userData.tone(i, i, 0.35 + 1.4 * lit[i], rnd(i), 0)
        trades.userData.put(i, (m) => { m.position.copy(doors[i]).add(v(0, 1.75, 0)); m.rotation.set(0.10 * Math.sin(t * 0.9 + i), spots[i][2], 0) })
        for (let k = 0; k < n; k++) { const p = homes.panes[i * n + k]; b.panes.userData.tone(i * n + k, p[4], p[5], rnd(k, i), (0.55 + 1.7 * lit[i]) * ease(o * 2.4 - 0.2 * i)) }
      })
      bulbs.forEach((_, i) => bulb.userData.tone(i, ...WARM, ease(o * 3 - i * 0.06) * (0.55 + 0.2 * Math.sin(t * 2 + i * 1.7))))
    },
  }
}

/* 3. Kaamlo Android, one app with three faces: a long house with three doors, one for
   each kind of user. Every door is a phone. */
function longhouse({ kit, low, hang, shared }) {
  const group = new Group(), y = yard(kit), gap = 6.5, w = 4.3, h = w * 2.12, foot = 2.0, mid = foot + h / 2, W = 20.6, D = 2.7, EAVE = 13.0
  const steps = yard(kit)
  ;[[W + 3.4, 0.66, 8.6], [W + 2.0, 1.32, 7.2], [W + 0.8, 1.96, 6.0]].forEach(([a, b, c]) => steps.geo('stone', new RoundedBoxGeometry(a, b, c, 1, 0.08).translate(0, b / 2, 0.4)))
  const roof = [[D + 1.5, EAVE - 0.55], [D, EAVE + 0.2], [D * 0.5, EAVE + 2.0], [0, EAVE + 4.3]]
  y.geo('roof', across(roof, W / 2 + 1.0))
  y.geo('wall', holed([[-W / 2, foot], [W / 2, foot], [W / 2, EAVE], [-W / 2, EAVE]]).translate(0, 0, D)).geo('wall', wallOf(W, foot, EAVE).rotateY(Math.PI).translate(0, 0, -D))
  for (const k of ENDS) {
    y.geo('wall', holed([[-D, foot], [D, foot], [D, EAVE], [D * 0.5, EAVE + 1.9], [0, EAVE + 4.2], [-D * 0.5, EAVE + 1.9], [-D, EAVE]]).rotateY((k * Math.PI) / 2).translate((k * W) / 2, 0, 0))
    for (const e of ENDS) { y.beam((k * W) / 2, 7.6, e * D, 0.62, 11.4, 0.62, 1, 1, 1); for (let i = 0; i < 3; i++) { const a = roof[i], b = roof[i + 1]; y.from([k * (W / 2 + 1.05), a[1], e * a[0]], [k * (W / 2 + 1.05), b[1], e * b[0]], 0.16, 0.42, 1) } }
    y.geo('curl', curl(1.0, 1.1, 0.46, 0.18, low, 0.8).rotateY(-Math.PI / 2).translate(k * (W / 2 + 1.05), EAVE + 4.35, 0.1)).geo('curl', curl(1.0, 1.1, 0.46, 0.18, low, 0.8).rotateY(Math.PI / 2).translate(k * (W / 2 + 1.05), EAVE + 4.35, -0.1))
  }
  y.beam(0, EAVE + 4.4, 0, W + 2.2, 0.36, 0.30, 0, 1, 0).beam(0, EAVE - 0.3, D + 0.1, W + 0.6, 0.62, 0.4, 0, 2, 1)
  // Three hoods over three doors
  const HOOD = [[3.25, 0], [2.6, 0.5], [1.3, 1.9], [0, 4.0]], doors = [-1, 0, 1].map((k) => k * gap)
  doors.forEach((x, i) => {
    const top = EAVE - (i === 1 ? 0.7 : 1.5)
    y.at(x, 0, D, 0, () => {
      y.geo('roof', gabled(HOOD.map(([a, b]) => [a, top + b]), -1.4, 1.5)).geo('wall', holed([[-2.6, top], [2.6, top], [2.6, top + 0.4], [1.3, top + 1.8], [0, top + 3.9], [-1.3, top + 1.8], [-2.6, top + 0.4]]).translate(0, 0, 0.95))
      for (const k of ENDS) { for (let n = 0; n < 3; n++) y.from([k * HOOD[n][0], top + HOOD[n][1], 1.55], [k * HOOD[n + 1][0], top + HOOD[n + 1][1], 1.55], 0.14, 0.38, 1); y.geo('curl', curl(1.0, 0.8, 0.34, 0.13, low, 0.6).scale(k, 1, 1).translate(0, top + 4.0, 1.5)).beam(k * 2.62, (top + foot) / 2, 1.1, 0.46, top - foot + 0.3, 0.46, 1, 2, 1).lamp(k * 3.25, 8.4, 0.95) }
      y.beam(0, top + 0.1, 1.1, 6.2, 0.5, 0.5, 0, 1, 1)
    })
  })
  const base = steps.done(), a = y.done({ more: 1.25 })
  const names = ['p-home', 'c-home', 'a-home'], glasses = names.map((name, i) => { const s = hang({ w, h, shot: name, round: 0.42, rim: 0.20, paints: i === 1 }); s.group.position.set(doors[i], mid, D + 0.75); return s })
  const badge = sign(kit, 3, disc()), chest = yard(kit)
  chest.beam(0, 2.55, 5.6, 3.0, 1.1, 1.5, 0, 1, 1).beam(0, 3.2, 5.6, 3.2, 0.24, 1.7, 0, 0, 1)
  const box_ = chest.done()
  group.add(...base.list, ...a.list, ...glasses.map((g) => g.group), badge, ...box_.list)
  const fire = createFire(shared, a.candles)
  group.add(fire.mesh)
  const on = [0, 0, 0], order = [1, 0, 2]
  return {
    group, screen: glasses[1], screens: glasses, hearth: v(0, 5, 8), parts: [[glasses[1].back], [glasses[0].back], [glasses[2].back], box_.list],
    at: [v(0, 13.6, D + 2), v(-gap, 12.8, D + 2), v(gap, 12.8, D + 2), v(0, 4.1, 5.8)],
    tick(t, o, chosen, eye, dt, inside) {
      glasses.forEach((g, i) => {
        const want = inside < 0.3 ? 0.85 : chosen < 3 && order[chosen] === i ? 1.12 : 0.42
        on[i] += (want * ease(o * 2.2 - Math.abs(i - 1) * 0.5) - on[i]) * Math.min(1, dt * 4)
        g.uniforms.uLit.value = on[i]
        badge.userData.tone(i, [0, 4, 5][i], 0.3 + on[i], i, 0)
        badge.userData.put(i, (m) => { m.position.set(doors[i], EAVE + (i === 1 ? 1.1 : 0.3), D + 1.06); m.scale.setScalar(0.95) })
      })
    },
  }
}

/* 4. InkRush, a drawing game: a great slate on a frame, a quill as long as a house, and
   a ring of players who watch it draw. */
function slate({ kit, low, hang, shared }) {
  const group = new Group(), y = yard(kit), CY = 12.0, w = 13.2, h = 7.7, TIP = -0.10
  // The frame that holds it, like the easel of a giant
  for (const k of ENDS) {
    y.from([k * 7.4, 0, 0.6], [k * 5.2, 19.4, -2.4], 0.62, 0.62, 1, 1).from([k * 5.4, 0, -7.4], [k * 4.4, 18.2, -2.8], 0.46)
    y.from([k * 6.6, 6.7, -0.6], [k * 5.0, 6.2, -5.6], 0.34).geo('curl', curl(1.35, 1.2, 0.5, 0.2, low, 0.9).scale(k, 1, 1).translate(k * 5.15, 19.3, -2.45))
  }
  y.beam(0, 17.4, -2.2, 13.2, 0.62, 0.5, 0, 2, 1).beam(0, 7.1, -0.15, 15.2, 0.40, 1.3, 0, 1, 1).beam(0, 4.0, -0.1, 13.2, 0.44, 0.44, 0, 0, 1)
  y.geo('roof', across([[1.9, 18.2], [1.3, 18.9], [0.6, 19.9], [0, 21.3]], 7.0).translate(0, 0, -2.3)).beam(0, 21.35, -2.3, 14.6, 0.26, 0.24, 0, 1)
  y.at(0, 0, 0, 0, () => surround(y, w, h, CY, -0.72, 0.56, TIP))
  const frame = y.done(), screen = hang({ w, h })
  screen.group.position.set(0, CY, -0.80); screen.group.rotation.x = TIP
  // Steps of stone where the players sit
  const seats = yard(kit), ring = (r0, r1, top, a0, a1) => { const g = []; g.push(round([[r1, 0], [r1, top]], low ? 14 : 28, a0, a1 - a0), round([[r1, top], [r0, top]], low ? 14 : 28, a0, a1 - a0)); const f = round([[r0, 0], [r0, top]], low ? 14 : 28, a0, a1 - a0), n = f.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); g.push(f); return g }
  for (const k of ENDS) for (const [a, b, c] of [[6.9, 8.2, 0.75], [8.2, 9.6, 1.5]]) for (const g of ring(a, b, c, k > 0 ? 0.42 : -1.92, k > 0 ? 1.92 : -0.42)) seats.geo('stone', g)
  const bench = seats.done(), players = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const k = i % 2 ? 1 : -1, a = k * (0.58 + Math.floor(i / 2) * 0.38), r = i > 3 ? 8.9 : 7.6; return v(Math.sin(a) * r, r > 8 ? 1.5 : 0.75, Math.cos(a) * r) })
  const hues = [[1, 0.45, 0.35], [1, 0.72, 0.25], [0.45, 0.95, 0.5], [0.35, 0.8, 1], [0.75, 0.5, 1], [1, 0.5, 0.8], [0.6, 1, 0.85], [0.95, 0.9, 0.6]]
  const post = many(flat([lathe([[0, 1.9], [0.24, 1.92], [0.40, 2.12], [0.44, 2.12], [0.30, 1.80], [0.09, 1.68], [0.09, 0.3], [0.34, 0.12], [0.36, 0]], low ? 12 : 22)]), piece(kit.outside, 'oak(vO * 1.6 + vT.a, vec3(0., 1., 0.), close, N, base, rough); if (vO.y > 1.7 || vO.y < .3) { bronze(vO * 2., .6, N, base, rough, metal); } glow = vT.rgb * smoothstep(1.88, 2.08, vO.y) * step(length(vO.xz), .38) * 1.2;'), players.length)
  players.forEach((p, i) => { post.userData.tone(i, ...hues[i], i); post.userData.put(i, (o) => o.position.copy(p)) })
  const flames = createFire(shared, players.map((p, i) => [p.x, p.y + 2.02, p.z, 0.8, ...hues[i]]))
  // The ink, and the quill
  const pot = new Mesh(lathe([[0, 1.05], [1.05, 1.05], [1.20, 1.42], [1.42, 1.44], [1.40, 1.26], [1.50, 0.80], [1.30, 0.40], [0.92, 0.26], [1.12, 0.10], [1.15, 0]], low ? 30 : 64).translate(0, 0, 4.4), piece(kit.outside, 'vec3 q = vO - vec3(0., 0., 4.4); float r = length(q.xz), a = atan(q.x, q.z); bronze(vO * 1.6, .6, N, base, rough, metal); if (q.y > .5 && q.y < 1.0 && r > 1.2) { vec4 b = relief(uBraid, vec2((q.y - .5) / .5, a * 1.6), vec3(0., 1., 0.), normalize(vec3(q.z, 0., -q.x)), 1.8, N); base *= .3 + b.b; ao = .4 + .6 * b.b; } if (r < 1.06 && q.y > 1.) { float n_ = fbm3(vec3(q.xz * 1.8 + vec2(sin(a + uTime * .4), cos(a - uTime * .3)) * r, uTime * .2)); base = vec3(.004, .01, .02); rough = .05; metal = 0.; glow = uTint * smoothstep(.36, .72, n_) * 1.3; }'))
  const quill = new Group(), S = 9.4, bend = (t) => v(0.9 * t * t, S * t, 0.5 * t * t)
  const vane = flat(ENDS.map((s) => sheet((a, b) => { const t = 0.16 + 0.84 * a, wide = (s > 0 ? 0.95 : 0.62) * Math.sin(Math.PI * Math.min(1, a * 1.02) ** 0.62) ** 0.75; return bend(t).add(v(s * wide * b, -0.95 * b * b * (1 - 0.4 * a), 0.22 * b * b)) }, low ? 30 : 60, 6, (a, b) => [a * 9, s * b])))
  const feather = new Mesh(vane, piece(kit.outside, 'if (dot(N, V) < 0.) N = -N; float b = abs(vUv.y), s = vUv.x * 13. + b * 5.5, barb = fract(s) - .5, split = vnoise(vec3(vUv.x * 2.4, sign(vUv.y) * 3., 1.)); if (b > .55 && split > .62 && b > 1.35 - split * .7) discard; base = vec3(.010, .012, .018) + vec3(.012, .020, .040) * smoothstep(.2, .9, b); N = normalize(N + vec3(0., barb, 0.) * .5); rough = .34; more += vec3(.02, .07, .16) * pow(1. - max(dot(N, V), 0.), 2.) * 1.4; ao = .6 + .4 * abs(barb) * 2.;', { more: { side: DoubleSide } }))
  const shaft = new Mesh(tapered(new CatmullRomCurve3([v(0, 0, 0), bend(0.25), bend(0.5), bend(0.75), bend(1)]), low ? 24 : 48, 8, (t) => 0.13 * (1 - 0.8 * t) * Math.min(1, 0.15 + t * 9)), piece(kit.outside, 'base = mix(vec3(.50, .44, .34), vec3(.05), smoothstep(.12, .35, vUv.x)); rough = .35; if (vUv.x < .05) { base = vec3(.01); glow = uTint * 1.6; }'))
  quill.add(feather, shaft)
  const drops = wisps(kit, 26)
  group.add(...frame.list, screen.group, ...bench.list, post, flames.mesh, pot, quill, drops)
  const nib = v(0, 0, 0), aim = v(0, 0, 0), board = (x, z, out) => out.set((x - 0.5) * w * 0.86, CY + (z - 0.5) * h * 0.80, -0.55 - (z - 0.5) * h * 0.8 * Math.sin(-TIP)), glad = new Float32Array(8), inkAt = v(0, 1.3, 4.4)
  let wait = 2, dip = 0
  return {
    group, screen, hearth: v(0, 3.5, 5.5), parts: [[screen.back, frame.wood], [post], [feather, pot], bench.list],
    at: [v(0, 17.9, -0.6), v(-6.6, 4.8, 5.2), v(5.6, 17.8, 1.4), v(6.9, 2.9, 5.2)],
    tick(t, o, chosen, eye, dt) {
      // Loops and strokes, and now and then back to the pot for ink
      dip += dt * 0.09
      const k = dip % 1, at_pot = ease((0.12 - Math.abs(k - 0.5)) * 14), s = t * 0.8
      board(0.5 + 0.42 * Math.sin(s * 0.37) + 0.05 * Math.sin(s * 2.9), 0.5 + 0.36 * Math.sin(s * 0.53 + 1) + 0.07 * Math.cos(s * 2.9), aim).lerp(inkAt, at_pot)
      nib.lerp(aim, Math.min(1, dt * 5))
      quill.position.copy(nib)
      quill.rotation.set(0.42 - 0.35 * at_pot + 0.03 * Math.sin(s * 2.9), 0.25, -0.62 + 0.06 * Math.sin(s * 1.7))
      quill.scale.setScalar(0.6 + 0.4 * ease(o * 1.6))
      wait -= dt
      if (wait < 0 && o > 0.6) { wait = 1.6 + Math.random() * 2; glad[Math.floor(Math.random() * 8)] = 1 }
      players.forEach((p, i) => { glad[i] *= Math.exp(-dt * 0.9); flames.at.setW(i, (0.75 + 1.1 * glad[i]) * ease(o * 2.4 - i * 0.14)) })
      flames.at.needsUpdate = true
      for (let i = 0; i < 26; i++) { const j = i % 8, p = players[j], q = ((t * 0.22 + rnd(i, 2)) % 1), show = i < 16 ? Math.max(chosen === 1 ? 0.7 : 0.25, glad[j]) : 1; if (i < 16) throwAt(drops, i, nib, aim.set(p.x, p.y + 2.2, p.z), q, 1.2, 0.10 * show, hues[j]); else throwAt(drops, i, inkAt, nib, (t * 0.5 + rnd(i, 4)) % 1, 1.5, 0.08 * at_pot, [0.4, 0.8, 1]) }
    },
  }
}

/* 5. NafaFlow, bookings: a wheel of hours turns behind the calendar. When a lantern
   falls out, the next one waiting on the channel takes its place. */
function wheel({ kit, low, hang, shared }) {
  const group = new Group(), y = yard(kit), CY = 11.7, R = 9.1, N = 18, wheel_ = new Group()
  const n = low ? 72 : 144, bar = (r, w, d) => { const s = [[r - w, -d], [r + w, -d], [r + w, d], [r - w, d], [r - w, -d]]; return lathe(s, n).rotateX(Math.PI / 2) }
  const rim = new Mesh(flat([bar(R, 0.42, 0.30), bar(R - 1.75, 0.20, 0.22)]), piece(kit.outside, 'float r = length(vO.xy), a = atan(vO.x, vO.y); vec3 M = mat3(modelMatrix) * vec3(vO.xy / r, 0.), T_ = mat3(modelMatrix) * vec3(vO.y / r, -vO.x / r, 0.); M = normalize(M); T_ = normalize(T_); oak(vec3(a * 9., r, vO.z) * .9, vec3(1., 0., 0.), close, N, base, rough); if (abs(normalize(vN).z) > -1. && abs(vO.z) > .28 && r > 8.72 && r < 9.48) { vec4 b = relief(uBraid, vec2((r - 8.72) / .76, a * 9. / 1.0), M, T_, 1.9, N); vec3 b2; float r2, m2; bronze(vO, .7, N, b2, r2, m2); float g = smoothstep(.5, .62, b.b) * .85; base = mix(base, b2, g) * (.3 + .95 * b.b); rough = mix(rough, r2, g); metal = m2 * g; ao = .4 + .6 * b.b; } float j = abs(fract(a / 6.28318 * 9.) - .5); if (j > .485) { iron(vO * 2., N, base, rough, metal); base *= 1.3; } more += base * uTint * .3;'))
  wheel_.add(rim)
  const spoke = yard(kit)
  for (let i = 0; i < N / 2; i++) { const a = (i / (N / 2)) * TAU; spoke.from([Math.sin(a) * 1.0, Math.cos(a) * 1.0, 0], [Math.sin(a) * (R - 0.2), Math.cos(a) * (R - 0.2), 0], 0.34, 0.40, 0, 1) }
  const spokes = spoke.done()
  wheel_.add(...spokes.list)
  wheel_.position.set(0, CY, -2.6)
  // Two trestles carry it, and a mill house stands beside
  for (const k of ENDS) for (const z of [-4.4, -0.9]) { y.from([k * 6.4, 0, z], [k * 0.4, CY + 0.6, z], 0.60, 0.60, z > -2 ? 1 : 0, 1); y.beam(k * 3.3, 5.0, z, 0.1, 0.1, 0.1) }
  for (const z of [-4.4, -0.9]) y.beam(0, 4.6, z, 9.4, 0.46, 0.44, 0, 0, 1)
  surround(y, 12.6, 7.3, CY, -0.30, 0.56)
  y.at(-8.0, 0, 3.2, 0.55, () => cottage(y, { w: 4.2, d: 4.4, h: 3.0, rise: 3.0, low, size: 1.15 }))
  // The channel where the next ones wait
  const chan = [v(13.4, 23.6, -3.2), v(9.0, 22.4, -2.9), v(4.6, 21.6, -2.6), v(1.6, 21.2, -2.6)], flume = new CatmullRomCurve3(chan)
  for (let i = 0; i < 3; i++) { const p = chan[i], q = chan[i + 1]; for (const s of ENDS) y.from([p.x, p.y, p.z + s * 0.42], [q.x, q.y, q.z + s * 0.42], 0.12, 0.62); y.from([p.x, p.y - 0.28, p.z], [q.x, q.y - 0.28, q.z], 0.9, 0.12) }
  for (const [x, h] of [[8.6, 22.0], [10.9, 22.6]]) y.beam(x, h / 2, -3.0, 0.46, h, 0.46, 1, 1, 1)
  y.from([8.6, 9.0, -3.0], [10.9, 15.5, -3.0], 0.28).from([8.6, 21.0, -3.0], [6.2, 21.8, -2.7], 0.26).beam(9.75, 16, -3.0, 2.6, 0.34, 0.34, 0)
  const a = y.done({ more: 1.4 }), screen = hang({ w: 12.6, h: 7.3 })
  screen.group.position.set(0, CY, -0.36)
  // Each place on the wheel is a lantern
  const lamp = many(flat([lathe([[0, 0.62], [0.10, 0.60], [0.36, 0.36], [0.40, 0.30], [0.34, 0.26], [0.34, -0.26], [0.40, -0.30], [0.36, -0.40], [0, -0.44]], low ? 10 : 18), new TorusGeometry(0.13, 0.035, 6, 14).translate(0, 0.74, 0)]), piece(kit.outside, 'float a = atan(vO.x, vO.z) / 6.28318 * 6., glass_ = step(abs(vO.y), .25); iron(vO * 3., N, base, rough, metal); base *= 1.3; if (glass_ > .5 && abs(fract(a) - .5) < .40) { base = vec3(.02); metal = 0.; glow = vT.rgb * vT.a * (.8 + .5 * fbm3(vec3(vO.xy * 5., uTime * .7 + vT.a * 9.))) * (.45 + .8 * max(dot(N, V), 0.)); }'), N + 6)
  const sparks = wisps(kit, 14)
  group.add(wheel_, ...a.list, screen.group, lamp, sparks)
  const fire = createFire(shared, a.candles.length ? a.candles : [[0, -9, 0, 0.01]])
  group.add(fire.mesh)
  const full = new Float32Array(N).fill(1), p = v(0, 0, 0), q = v(0, 0, 0)
  let gone = -1, drop = 0, fill = 0, wait = 3, line = 0
  const place = (i, turn, out) => { const b = (i / N) * TAU + turn; return out.set(Math.sin(b) * (R + 0.05), CY + Math.cos(b) * (R + 0.05) - 0.72, -1.75) }
  return {
    group, screen, hearth: v(-3, 3.6, 5), parts: [[screen.back], [sparks, lamp], [rim, ...spokes.list], [a.wall, a.roof]],
    at: [v(-3.4, 16.4, 0.2), v(8.2, 19.9, -1.6), v(-7.6, 17.2, -1.6), v(-8.0, 7.6, 3.4)],
    tick(t, o, chosen, eye, dt) {
      const turn = t * 0.075
      wheel_.rotation.z = -turn
      // Somebody cancels: a lantern near the right side goes dark and falls.
      wait -= dt
      if (gone < 0 && wait < 0 && o > 0.8) { gone = Array.from({ length: N }, (_, i) => i).sort((x, w) => Math.abs((((x / N) * TAU + turn) % TAU) - 5.35) - Math.abs((((w / N) * TAU + turn) % TAU) - 5.35))[0]; drop = 0; fill = 0 }
      if (gone >= 0) {
        drop += dt
        const b = ((gone / N) * TAU + turn) % TAU
        if (drop > 1.2 && fill === 0 && (b < 0.35 || b > TAU - 0.06)) fill = 0.001
        if (fill > 0) { fill = Math.min(1, fill + dt * 0.9); if (fill === 1) { full[gone] = 1; gone = -1; wait = 4; line = 0 } }
      }
      line = Math.min(1, line + dt * 0.8)
      for (let i = 0; i < N; i++) {
        place(i, turn, p)
        const away = i === gone, f = away ? Math.max(0, drop - 0.7) : 0
        if (away && fill > 0) p.lerp(flume.getPointAt(1, q), 1 - ease(fill))
        lamp.userData.tone(i, ...(away && fill === 0 ? [1, 0.18, 0.10] : [0.45, 1, 0.72]), (away ? (fill > 0 ? 2.4 : Math.exp(-drop * 1.4) * 1.6) : 1.15) * ease(o * 2.6 - i * 0.09))
        lamp.userData.put(i, (m) => { m.position.copy(p); if (away && fill === 0) m.position.y -= 4.5 * f * f; m.rotation.z = 0.08 * Math.sin(t * 1.1 + i) + f * 1.5; m.scale.setScalar(away && fill === 0 ? Math.max(0.0001, 1.25 * (1 - f / 1.6)) : 1.25) })
      }
      for (let i = 0; i < 6; i++) { flume.getPointAt(clamp(0.97 - (i + (1 - line)) * 0.15), p); lamp.userData.tone(N + i, 1, 0.70, 0.30, 1.1 * ease(o * 2 - 0.4)); lamp.userData.put(N + i, (m) => { m.position.set(p.x, p.y + 0.42, p.z); m.rotation.z = 0.05 * Math.sin(t + i); m.scale.setScalar(1.0) }) }
      for (let i = 0; i < 14; i++) { const s = (t * 0.6 + i / 14) % 1; flume.getPointAt(1, q); place(gone < 0 ? 0 : gone, turn, p); throwAt(sparks, i, q, p, fill > 0 ? s : 0, 0.6, 0.12, [0.5, 1, 0.75]) }
    },
  }
}

/* 6. Campus Connect, university clubs: the place where everybody meets. Every club has
   its shield, word goes from one to the other, and the news hangs over the fire. */
function assembly({ kit, low, hang, shared }) {
  const group = new Group(), y = yard(kit), CY = 12.3, N = 9
  for (const k of ENDS) {
    y.beam(k * 7.9, 9.2, -4.4, 0.74, 18.6, 0.74, 1, 2, 1).geo('stone', lathe([[0, 1.3], [0.9, 1.3], [1.15, 1.1], [1.25, 0.2], [1.5, 0]], 20).translate(k * 7.9, 0, -4.4))
    y.geo('curl', curl(0.25, 1.7, 0.75, 0.28, low, 1.0).scale(k, 1, 1).translate(k * 8.0, 18.2, -4.4)).from([k * 7.9, 14.9, -4.4], [k * 5.6, 17.4, -4.4], 0.30, 0.34, 1).rope([[k * 7.9, 17.0, -4.4], [k * 9.4, 8, -5.8], [k * 10.0, 0.2, -6.6]], 0.06)
    y.lamp(k * 7.15, 6.0, -3.8)
  }
  y.beam(0, 17.75, -4.4, 16.8, 0.70, 0.62, 0, 2, 1).beam(0, 16.72, -4.0, 14.2, 0.24, 0.24, 0)
  for (let i = 0; i < 8; i++) y.rope([[-6.3 + i * 1.8, 17.5, -4.1], [-6.3 + i * 1.8 + 0.12, 17.1, -3.75], [-6.3 + i * 1.8, 16.6, -4.0]], 0.06, 6)
  // A stage below it, and benches round the fire
  y.beam(0, 0.55, -4.4, 13.6, 1.1, 3.4, 0, 1, 1).beam(0, 0.28, -2.3, 6.4, 0.56, 1.0, 0)
  const ring = Array.from({ length: N }, (_, i) => { const a = -1.92 + (i / (N - 1)) * 3.84, side = Math.abs(a) < 0.36; return { a, r: side ? 9.4 : 8.6 } }).filter((q) => Math.abs(q.a) > 0.30)
  ring.forEach(({ a, r }) => { y.at(Math.sin(a) * r, 0, Math.cos(a) * r, a + Math.PI, () => { y.beam(0, 2.3, 0, 0.36, 4.6, 0.36, 1, 1, 1).geo('roof', across([[0.62, 4.45], [0.3, 4.85], [0, 5.35]], 1.15)).beam(0, 0.55, 1.7, 2.3, 0.16, 0.6, 0).beam(-0.8, 0.26, 1.7, 0.2, 0.5, 0.5).beam(0.8, 0.26, 1.7, 0.2, 0.5, 0.5) }) })
  const a = y.done({ row: 0.34, col: 0.30 }), screen = hang({ w: 13.0, h: 7.6, sway: 0.35, sx: 7.2, sy: 4.4, cloth: true })
  screen.group.position.set(0, CY, -3.9)
  // Both faces of a post carry the shield of the club, so it can be read from every side.
  const emblems = sign(kit, ring.length * 2, disc()), spots = ring.map(({ a: b, r }) => v(Math.sin(b) * r, 3.35, Math.cos(b) * r))
  const pit = new Mesh(lathe([[0, 0.30], [1.5, 0.34], [1.75, 0.70], [2.15, 0.72], [2.25, 0.55], [2.25, 0]], low ? 30 : 60), kit.blocks()), logs = yard(kit)
  for (let i = 0; i < 5; i++) logs.beam(0, 0.62 + (i > 2 ? 0.3 : 0), 0, 2.4, 0.34, 0.34, 0, 0, 0, 0.12 * (i % 2 ? 1 : -1), 0, i * 1.2)
  const wood = logs.done(), big = createFire(shared, [[0, 0.7, 0, 3.3], [0.6, 0.6, 0.3, 1.8], [-0.6, 0.6, 0.2, 1.9], ...a.candles]), news = wisps(kit, 30)
  group.add(...a.list, screen.group, emblems, pit, ...wood.list, big.mesh, news)
  const glad = new Float32Array(ring.length), trips = [0, 1, 2].map((i) => ({ t: -i * 0.7, a: i, b: i + 3 })), fire = v(0, 3.2, 0), sheet_ = v(0, 9.6, -3.2)
  return {
    group, screen, hearth: v(0, 3.2, 1), parts: [[screen.back], [news], [emblems], [pit, ...wood.list]],
    at: [v(0, 18.9, -4), v(1.6, 7.0, 0.4), v(-7.9, 6.2, 3.0), v(0, 4.4, 0.6)],
    tick(t, o, chosen, eye, dt) {
      trips.forEach((c, k) => {
        c.t += dt * 0.42
        if (c.t > 2.3) { c.t = 0; c.a = Math.floor(Math.random() * ring.length); c.b = (c.a + 1 + Math.floor(Math.random() * (ring.length - 1))) % ring.length }
        if (c.t > 1.9) glad[c.b] = 1
        if (c.t > 0 && c.t < 0.2) glad[c.a] = 1
        for (let j = 0; j < 10; j++) { const s = c.t - j * 0.03, one = s < 1.05, to = k === 2 ? sheet_ : fire; throwAt(news, k * 10 + j, one ? spots[c.a] : to, one ? to : spots[c.b], o > 0.5 ? clamp(one ? s : s - 1.1) : 0, 2.4, 0.15 * (1 - j * 0.07) * (chosen === 1 ? 1.5 : 1), one ? [0.78, 0.55, 1] : WARM) }
      })
      ring.forEach(({ a: b }, i) => {
        glad[i] *= Math.exp(-dt * 0.8)
        for (let k = 0; k < 2; k++) { emblems.userData.tone(i * 2 + k, [2, 6, 5, 0, 7, 1, 4, 3][i], (0.35 + 1.5 * glad[i]) * ease(o * 2.6 - i * 0.2), rnd(i, 3), 0); emblems.userData.put(i * 2 + k, (m) => { m.position.copy(spots[i]).add(v(Math.sin(b) * (k ? 0.26 : -0.26), 0, Math.cos(b) * (k ? 0.26 : -0.26))); m.rotation.y = b + (k ? 0 : Math.PI); m.scale.setScalar(1.35) }) }
      })
      ;[3.3, 1.8, 1.9].forEach((s, i) => big.at.setW(i, s * (0.35 + 0.65 * ease(o * 1.6)))); big.at.needsUpdate = true
    },
  }
}

/* 7. Fusion Trail, the company website: the gate of a town. Behind it lies everything
   the company does, and the free tools turn round its two towers. */
function gatehouse({ kit, low, hang, shared }) {
  const group = new Group(), y = yard(kit), X = 8.9, Z = -3.2, CY = 12.0, n = low ? 24 : 44
  for (const k of ENDS) y.at(k * X, 0, Z, 0, () => {
    y.geo('stone', round([[2.75, 0], [2.45, 1.2], [2.25, 6], [2.2, 14.2]], n)).geo('wall', round([[2.65, 14.0], [2.75, 17.0]], n)).geo('roof', round([[3.6, 16.6], [3.0, 17.3], [1.9, 19.4], [0.9, 21.8], [0.04, 24.4]], n)).geo('gold', lathe([[0, 25.9], [0.10, 25.6], [0.22, 25.1], [0.08, 24.8], [0.08, 24.2]], 12))
    y.geo('gold', new TorusGeometry(2.72, 0.12, 6, n).rotateX(Math.PI / 2).translate(0, 14.05, 0))
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; y.beam(Math.sin(a) * 2.5, 13.7, Math.cos(a) * 2.5, 0.30, 0.44, 0.9, 2, 0, 0, 0, 0, a) }
    for (const a of [-0.7, 0, 0.7]) y.pane(Math.sin(a + k * -0.2) * 2.74, 15.5, Math.cos(a + k * -0.2) * 2.74, a + k * -0.2, 0.24, 0.48, 1.2)
    y.pane(0, 9.6, 2.24, 0, 0.18, 0.5, 1).pane(0, 4.4, 2.32, 0, 0.18, 0.5, 1)
  })
  // The gate between them, with a covered walk above the screen
  const w = 12.4, h = 7.2, W = X - 1.6
  y.geo('stone', holed([[-W, -0.3], [W, -0.3], [W, 7.7], [-W, 7.7]], [arch(0, 0.05, 7.0, 3.3)]).translate(0, 0, Z + 0.9)).geo('stone', holed([[-W, -0.3], [W, -0.3], [W, 7.7], [-W, 7.7]], [arch(0, 0.05, 7.0, 3.3)]).rotateY(Math.PI).translate(0, 0, Z - 0.9))
  y.geo('wall', wallOf(2 * W, 7.5, 18).translate(0, 0, Z + 0.5)).geo('wall', wallOf(2 * W, 7.5, 18).rotateY(Math.PI).translate(0, 0, Z - 0.9))
  y.geo('roof', across([[2.2, 17.4], [1.5, 18.1], [0.7, 19.4], [0, 21.0]], W - 0.1).translate(0, 0, Z)).beam(0, 21.05, Z, 2 * W, 0.28, 0.26, 0, 1)
  y.beam(0, 16.9, Z + 1.1, 2 * W, 0.6, 0.5, 0, 2, 1)
  surround(y, w, h, CY, Z + 0.95, 0.56)
  for (const k of ENDS) y.beam(k * 3.55, 3.0, Z + 1.15, 0.62, 6.0, 0.6, 1, 2, 1).at(k * 3.3, 0, Z + 1.1, k * 1.25, () => y.beam(k * -1.55, 2.6, 0, 3.1, 5.2, 0.22, 1, 0, 1)).lamp(k * 4.7, 5.6, Z + 1.9)
  const a = y.done({ more: 1.3 }), screen = hang({ w, h })
  screen.group.position.set(0, CY, Z + 0.90)
  // Light in the gate
  const way = new Mesh(new PlaneGeometry(6.6, 7).translate(0, 3.5, Z - 0.6), beam({ ...kit.outside, uGrow: { value: 1 } }, 'vec2 q = vO.xy - vec2(0., 2.6); float n_ = fbm3(vec3(q * .7, uTime * .25)); c = mix(uTint, vec3(1., .72, .42), .35) * n_ * smoothstep(3.6, .4, length(q * vec2(1., .85))) * .9;'))
  way.material.side = DoubleSide
  // Forty tools on four rings
  const T = low ? 28 : 40, tools = sign(kit, T, tablet()), rings = new Mesh(flat(ENDS.flatMap((k) => [6.6, 11.0].map((h2) => new TorusGeometry(3.7, 0.06, 6, n * 2).rotateX(Math.PI / 2).translate(k * X, h2 + 0.95, Z)))), kit.metal(kit.outside, 0.9))
  group.add(...a.list, screen.group, way, tools, rings)
  const fire = createFire(shared, a.candles)
  group.add(fire.mesh)
  return {
    group, screen, hearth: v(0, 4, 2), parts: [[screen.back, a.wood], [tools, rings], [way], [a.stone, a.panes]],
    at: [v(0, 17.0, -1.4), v(X, 13.4, 0.6), v(0, 3.4, -1.6), v(-X, 19.0, -0.4)],
    tick(t, o, chosen) {
      for (let i = 0; i < T; i++) {
        const k = i % 2 ? 1 : -1, tier = Math.floor(i / 2) % 2, m = Math.floor(i / 4), b = (m / (T / 4)) * TAU + t * 0.14 * (tier ? 1 : -1) * k + tier * 0.3, front = Math.max(0, Math.cos(b)), wave = Math.max(0, Math.sin(t * 0.9 - i * 0.4)) ** 8
        tools.userData.tone(i, [5, 6, 0, 4, 7, 1][(i * 7) % 6], (0.18 + 0.7 * wave + (chosen === 1 ? 0.7 : 0.25) * front) * ease(o * 2.2 - (i / T) * 0.8), rnd(i, 4), 1)
        tools.userData.put(i, (p) => { p.position.set(k * X + Math.sin(b) * 3.7, tier ? 11.0 : 6.6, Z + Math.cos(b) * 3.7); p.rotation.set(0.06 * Math.sin(t * 1.1 + i), b, 0); p.scale.setScalar(1.05) })
      }
    },
  }
}

const made = { loralaiops: harbour, 'kaamlo-web': town, 'kaamlo-android': longhouse, inkrush: slate, nafaflow: wheel, 'campus-connect': assembly, 'fusion-trail': gatehouse }

// parts: the pieces that belong to each layer of the project. at: where the name of
// each layer goes. screen: the real screen, that can be stepped into.
export function createHeart(id, uniforms, { low, loadMap, project, shot, step, index, shared }) {
  const own = { ...uniforms, uMetre: { value: K }, uHeart: { value: v(0, 0, 0) }, uLive: { value: 0 }, uShow: { value: 1 } }
  const kit = workshop(shared, {}, new Color(project.color), index % 4, low, own)
  const hang = (look) => createPortal(own, project, shot, step, loadMap, low, look)
  const heart = made[id]({ kit, low, hang, shared, project })
  heart.group.scale.setScalar(1 / K)
  heart.group.traverse((o) => { if (o instanceof InstancedMesh) o.frustumCulled = false })
  const eye = v(0, 0, 0), on = heart.parts.map(() => 0)
  return {
    ...heart, own,
    tick(time, dt, open, chosen, camera, inside, flare) {
      own.uLive.value = 0.3 + 0.5 * ease(open * 2) + flare + 0.25 * inside
      own.uMetre.value = K / (uniforms.uScale.value || 1)
      heart.parts.forEach((list, i) => { on[i] += ((i === chosen && inside > 0.5 ? 1 : 0) - on[i]) * Math.min(1, dt * 5); for (const m of list) if (m?.material.uniforms.uOn) m.material.uniforms.uOn.value = on[i] })
      heart.group.worldToLocal(eye.copy(camera))
      heart.group.localToWorld(own.uHeart.value.copy(heart.hearth))
      heart.tick(time, open, chosen, eye, dt, inside)
    },
  }
}
