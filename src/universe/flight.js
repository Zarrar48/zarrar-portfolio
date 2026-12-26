import { AdditiveBlending, Color, CylinderGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, Object3D, Quaternion, ShaderMaterial, Vector3 } from 'three'
import { fresh } from '../again'
import { beat, createBird, heave, keys, lag, spring } from './bird'
import { noise } from './glsl'
import { clamp, ease, rnd, v } from './kit'
import { brink, HIGH, LOW, seaAt } from './ocean'
import { loadSolid } from './solid'

// The flight: the visitor is the raven, and the whole world lies under it. The king's
// ledge is the corner of it. The hanging way leads down to the realms on the tree, the
// Bifrost runs over the sea to the halls.
const UP = v(0, 1, 0), Z = v(0, 0, 1), mix = (a, b, t) => a + (b - a) * t
const clampTo = (x, a, b) => Math.min(b, Math.max(a, x))
const damp = (a, b, rate, dt) => mix(a, b, 1 - Math.exp(-rate * dt))
const turnBy = (d) => Math.atan2(Math.sin(d), Math.cos(d))
const FREE = 105 // how far from the ways the raven may go
const CEILING = 175 // and how high

// Everything it can do is in its hands: forward where the visitor looks, to the sides, up
// and down. Walls, planks, branches and rock hold it back.
const REST = 0.30 // how far the view looks down by itself

// spots: { id, x, z, floor, high, far, reach, top, back, tint }. high: how far over the floor it
// flies by itself. far: how far behind it the eye is. top: how high the house is. loose: it
// moves, or hangs in the air, and says nothing about how high the land is. perch: () => { at,
// away }, where it can sit down there, and the side it is free on.
// houses: { p, dir, side, core }, the halls it can fly through. movers: () => boxes that move,
// { p, turn, parts: [[x, y, z, wide, high, long], ...] }.
const INSIDE = 8.2, WALL = 13, SIZE = 1.6 // how far the eye is in a hall, half a hall, how large the raven is drawn
export function* createFlight(models, citadel, low, { feathers }, spots, ways, houses = [], movers = () => [], wood = null) {
  // The moon and the northern lights fall on it from all sides, so it stands out against
  // the dark land.
  // It is lit from behind the visitor, so that the side they see is never a black shape.
  const lit_ = { ...citadel.uniforms, uKeyDir: { value: v(0, 1, 0) }, uDense: { value: 0.0012 }, uKeyCol: { value: new Color(6.4, 6.3, 6.2) }, uRimCol: { value: new Color(11.5, 14.0, 17.0) }, uAmb: { value: new Color(1.7, 1.9, 2.2) }, uGone: { value: 0 } }
  const group = new Group(), bird = new Group(), frame = createBird(models, lit_, feathers, low)
  yield
  frame.group.position.set(0, -0.22, 0)
  bird.add(frame.group)
  group.add(bird)
  group.visible = false

  // A light stands over every place. It is cold until the raven has been there.
  const beams = new InstancedMesh(new CylinderGeometry(1, 1, 1, low ? 14 : 26, 1, true).translate(0, 0.5, 0), new ShaderMaterial({
    uniforms: { uTime: citadel.uniforms.uTime, uNoise: citadel.uniforms.uNoise, uGrain: citadel.uniforms.uGrain, uShow: { value: 0 } }, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, premultipliedAlpha: true,
    vertexShader: 'attribute vec4 own; varying vec3 vN, vP; varying vec2 vUv; varying vec4 vT; void main() { vUv = uv; vT = own; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vN, vP; varying vec2 vUv; varying vec4 vT; uniform float uTime, uShow; ${noise} void main() { vec3 V = cameraPosition - vP; V.y *= .2; float f = abs(dot(normalize(vN), normalize(V))), n = vnoise(vec3(vUv.x * 22., vUv.y * 5. - uTime * .7, vT.x * 9.)), core = pow(f, 5.) + .25 * pow(f, 2.); float a = core * pow(max(1. - vUv.y, 0.), 1.6) * smoothstep(0., .06, vUv.y) * (.35 + .9 * n); a *= smoothstep(10., 60., distance(cameraPosition, vP)); gl_FragColor = vec4(vT.rgb * a * uShow * (.32 + 1.5 * vT.w), 0.); }`,
  }), spots.length)
  beams.frustumCulled = false
  beams.renderOrder = 4
  const own = new InstancedBufferAttribute(new Float32Array(spots.length * 4), 4), put = new Object3D()
  beams.geometry.setAttribute('own', own)
  spots.forEach((s, i) => { put.position.set(s.x, s.floor, s.z); put.scale.set(s.far * 0.058, s.loose ? 0 : s.far + s.top, s.far * 0.058); put.updateMatrix(); beams.setMatrixAt(i, put.matrix) })
  group.add(beams)
  const lit = new Set(), warm = spots.map(() => 0)

  const pos = v(0, 0, 0), eye = v(0, 0, 0), centre = v(0, 0, 0), to = v(0, 0, 0), ahead = v(0, 0, 0), face = new Matrix4(), q = new Quaternion(), way = v(0, 0, 0)
  const vel = v(0, 0, 0), seen = v(0, 0, 0), push = v(0, 0, 0), last = v(0, 0, 0) // seen: where it is drawn, a little softer than it moves
  const bank = spring(1.1, 0.95), tilt = spring(1.3, 0.9)
  // el: how far the view looks down. input: right, forward, up. self: the view and the height
  // look after themselves, for a thumb on a phone.
  const me = { az: 0, el: REST, head: 0, speed: 0, far: 12, zoom: 1, free: 0, input: [0, 0, 0], fast: false, self: false, goal: null, face: null, stuck: 0, near: null, n: 0, power: 1, climb: 0, show: 0, room: 1, hit: 0, inside: -1, path: null, act: null, into: null, perch: null, fold: 0, hang: 0 }
  const idle = { yaw: spring(5, 0.8), tilt: spring(5, 0.8), roll: spring(4, 0.8), to: [0, 0, 0], left: 0, n: 0, hop: null, ruffle: -1, wait: 9 } // what it does while it sits
  let solid = null
  let asked = false // the walls are only needed by those who fly

  // What the land is like at a place: a mix of the places around it.
  const firm = spots.filter((s) => !s.loose)
  const land = (x, z, key) => { let sum = 0, all = 0; for (const s of firm) { const w = 1 / (0.6 + (x - s.x) ** 2 + (z - s.z) ** 2) ** 1.5; sum += key(s) * w; all += w } return sum / all }
  const height = (x, z) => land(x, z, (s) => s.floor + s.high + s.top * ease((s.back - Math.hypot(x - s.x, z - s.z)) / (s.back * 0.55)))
  const floor = (x, z) => land(x, z, (s) => s.floor)
  const nearest = (p, out) => { let best = 1e9; for (const [a, b] of ways) { const dx = b.x - a.x, dz = b.z - a.z, t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)), x = a.x + dx * t, z = a.z + dz * t, d = Math.hypot(p.x - x, p.z - z); if (d < best) { best = d; out.set(x, 0, z) } } return best }
  const spotOf = (id) => spots.find((s) => s.id === id)
  // How near a place is: under 1 it offers itself. A house does so before its door only, not
  // behind it, beside it or over its roof. A hall has a door at either end.
  const halls = spots.filter((s) => s.id.startsWith('experience'))
  halls.forEach((s, i) => { const h = houses[i]; if (h) s.doors = [1, -1].map((k) => ({ x: h.p.x + h.dir.x * k * (WALL + 6), z: h.p.z + h.dir.z * k * (WALL + 6), r: 15, up: 24 })) })
  const nearTo = (s) => {
    if (!s.doors) return Math.abs(pos.y - s.floor) < s.top + s.high + s.far ? Math.hypot(pos.x - s.x, pos.z - s.z) / s.reach / (s.wide ?? 1.3) : 9
    let least = 9
    for (const o of s.doors) if (pos.y > s.floor - 4 && pos.y < s.floor + o.up) least = Math.min(least, Math.hypot(pos.x - o.x, pos.z - o.z) / o.r)
    return least
  }
  // How much a hall is around the raven: 1 inside and right before its doors. There it is small
  // enough for the doorway.
  const within = () => {
    let most = 0
    me.inside = -1
    houses.forEach((h, i) => {
      const dx = pos.x - h.p.x, dz = pos.z - h.p.z, u = Math.abs(dx * h.dir.x + dz * h.dir.z), w = Math.abs(dx * h.side.x + dz * h.side.z), y = pos.y - h.p.y
      const in_ = u < WALL - 0.2 && w < WALL && y > -1 && y < 11
      if (in_) me.inside = i
      most = Math.max(most, in_ ? 1 : ease((WALL + 27 - u) / 20) * ease((15 - w) / 7) * ease((14 - y) / 6))
    })
    return most
  }
  // Things that move, and what stands in the middle of a hall, push it away too.
  const turned = v(0, 0, 0)
  const aside = (r, out) => {
    let hit = Boolean(wood?.hold(pos, r, out))
    if (me.inside >= 0) { const h = houses[me.inside], dx = pos.x - h.p.x, dz = pos.z - h.p.z, d = Math.hypot(dx, dz) || 1e-4, deep = h.core[0] + r - d; if (deep > 0 && pos.y - h.p.y < h.core[1] + r) { out.x += (dx / d) * deep; out.z += (dz / d) * deep; hit = true } }
    for (const m of movers()) {
      const c = Math.cos(m.turn), s = Math.sin(m.turn), dx = pos.x - m.p.x, dz = pos.z - m.p.z
      if (dx * dx + dz * dz > 500) continue
      turned.set(dx * c - dz * s, pos.y - m.p.y, dx * s + dz * c)
      for (const [x, y, z, a, b, l] of m.parts) {
        const px = turned.x - x, py = turned.y - y, pz = turned.z - z, ix = a + r - Math.abs(px), iy = b + r - Math.abs(py), iz = l + r - Math.abs(pz)
        if (ix <= 0 || iy <= 0 || iz <= 0) continue
        hit = true
        if (iy < ix && iy < iz) out.y += Math.sign(py) * iy
        else { const kx = ix < iz ? Math.sign(px) * ix : 0, kz = ix < iz ? 0 : Math.sign(pz) * iz; out.x += kx * c + kz * s; out.z += -kx * s + kz * c }
      }
    }
    return hit
  }

  return {
    group, eye, centre, pos, me, lit, spots, ways, height, floor,
    get solid() { return solid },
    // The two realms next to the raven: their pictures are painted.
    near2(id, from = pos) { const s = spotOf(id), d = Math.hypot(from.x - s.x, from.z - s.z); return spots.filter((o) => o.reach === s.reach && !o.view && Math.hypot(from.x - o.x, from.z - o.z) < d).length < 2 },
    bird,
    // Takes off beside a place. az: from where it is looked at.
    start(id, az) {
      if (!asked) { asked = true; loadSolid(fresh('/solid.bin')).then((s) => { solid = s }, () => { asked = false }) }
      const s = spotOf(id) ?? spots[0], out = s.reach * 1.15
      pos.set(s.x + Math.sin(az) * out, 0, s.z + Math.cos(az) * out)
      pos.y = (s.view ? s.floor : floor(pos.x, pos.z)) + s.high * 0.62
      seen.copy(pos)
      last.set(0, 0, 0)
      vel.set(0, 0, 0)
      Object.assign(me, { az, el: REST, head: az + Math.PI, speed: 0, far: land(pos.x, pos.z, (o) => o.far), zoom: 1, free: 0, input: [0, 0, 0], fast: false, goal: null, path: null, act: null, near: null, room: 1, hit: 0, perch: null, fold: 0 })
      bank.set(0); tilt.set(0)
    },
    // Puts it somewhere at once. head: where it flies to.
    put(at, head, speed = 0.6) {
      pos.copy(at); seen.copy(at); last.set(0, 0, 0)
      Object.assign(me, { az: head + Math.PI, el: REST, head, free: 0, input: [0, 0, 0], goal: null, path: null, face: null, room: 1, hit: 0, perch: null, fold: 0 })
      vel.set(Math.sin(head), 0.1, Math.cos(head)).multiplyScalar(me.far * speed)
    },
    // Through the doors of a hall: in from the side it is on, or out on the other one. Past
    // everything that stands there: the shortest way over a grid, where the raven fits.
    lead(h, from, to_) {
      const STEP = 0.8, N = 34, HIGH_ = 5, r = 0.55, seen_ = new Map(), p = v(0, 0, 0), out_ = v(0, 0, 0)
      const local = (q) => { const dx = q.x - h.p.x, dz = q.z - h.p.z; return [Math.round((dx * h.dir.x + dz * h.dir.z) / STEP), Math.round((dx * h.side.x + dz * h.side.z) / STEP), clampTo(Math.round((q.y - h.p.y - 1.4) / STEP), 0, HIGH_ - 1)] }
      const place = (a, b, c, o) => o.copy(h.p).addScaledVector(h.dir, a * STEP).addScaledVector(h.side, b * STEP).add(v(0, 1.4 + c * STEP, 0))
      const key = (a, b, c) => ((a + N) * 128 + b + N) * 8 + c
      const open = (a, b, c) => { const k = key(a, b, c); let ok = seen_.get(k); if (ok === undefined) { place(a, b, c, p); ok = Math.hypot(a, b) * STEP > h.core[0] + r && !solid?.out(p, r, out_); seen_.set(k, ok) } return ok }
      const A = local(from), B = local(to_), goal = key(...B), heap = [[0, ...A]], cost = new Map([[key(...A), 0]]), came = new Map()
      const far_ = (a, b, c) => Math.hypot(a - B[0], b - B[1], c - B[2])
      for (let n = 0; heap.length && n < 9000; n++) {
        let best = 0
        for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[best][0]) best = i
        const [, a, b, c] = heap.splice(best, 1)[0], k = key(a, b, c)
        if (k === goal) break
        for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
          const q = [a + x, b + y, c + z], kq = key(...q)
          if ((!x && !y && !z) || Math.abs(q[0]) > N - 2 || Math.abs(q[1]) > N - 2 || q[2] < 0 || q[2] >= HIGH_ || (kq !== goal && !open(...q))) continue
          const w = cost.get(k) + Math.hypot(x, y, z * 1.4)
          if (w < (cost.get(kq) ?? 1e9)) { cost.set(kq, w); came.set(kq, k); heap.push([w + far_(...q), ...q]) }
        }
      }
      if (!came.has(goal)) return [to_]
      const list = []
      for (let k = goal; k !== undefined; k = came.get(k)) list.unshift(place(Math.floor(k / 1024) - N, (Math.floor(k / 8) % 128) - N, k % 8, v(0, 0, 0)))
      return [...list.filter((_, i) => i && i % 2 === 0), to_]
    },
    through(i) {
      const h = houses[i], u = (pos.x - h.p.x) * h.dir.x + (pos.z - h.p.z) * h.dir.z, at = (a, w, y) => h.p.clone().addScaledVector(h.dir, a).addScaledVector(h.side, w).add(v(0, y, 0)), k = u > 0 ? 1 : -1
      me.goal = null; me.face = null; me.stuck = 0
      if (me.inside !== i) me.path = [at(k * (WALL + 17), 0, 4.6), at(k * (WALL + 4), 0, 3.0), at(k * (WALL - 3), 0, 2.9), at(k * 7.6, k * 1.4, 2.6)]
      else me.path = [...this.lead(h, pos, at(-k * (WALL - 2.4), 0, 2.9)), at(-k * (WALL + 5), 0, 3.2), at(-k * (WALL + 26), 0, 9)]
      me.after = me.inside === i ? null : { x: h.p.x, z: h.p.z }
    },
    // Down onto a perch: first to a point in the air before it, then with its legs ahead.
    sit(id) {
      const s = spotOf(id), p = s?.perch?.()
      if (!p) return false
      const n = v(pos.x - p.at.x, 0, pos.z - p.at.z)
      if (n.lengthSq() < 0.01) n.set(-Math.sin(me.head), 0, -Math.cos(me.head))
      n.normalize()
      if (p.away) { const d = n.dot(p.away); if (d < 0.35) n.addScaledVector(p.away, 0.5 - d).normalize() }
      me.goal = me.face = null; me.stuck = 0
      me.path = [p.at.clone().addScaledVector(n, s.far * 1.25).add(v(0, s.far * 0.42, 0))]
      me.perch = { id, s, n, phase: 'to', t: 0, from: v(0, 0, 0), vel: v(0, 0, 0) }
      return true
    },
    // Sits there at once, as if it had never left.
    seat(id) {
      const s = spotOf(id), p = s?.perch?.()
      if (!p) return false
      const head = p.away ? Math.atan2(p.away.x, p.away.z) : me.head
      this.put(p.at, head, 0)
      me.far = s.far; vel.set(0, 0, 0)
      me.perch = { id, s, n: v(0, 0, 1), phase: 'sit', t: 1, from: pos.clone(), vel: v(0, 0, 0) }
      return true
    },
    // Off again: a push with the legs, and the wings open.
    rise() {
      if (!me.perch) return
      if (me.perch.phase !== 'to') { const f = me.az + Math.PI; vel.set(Math.sin(f) * 0.55, 0.75, Math.cos(f) * 0.55).multiplyScalar(me.far); me.n = Math.floor(me.n) + 1; me.power = 1 }
      me.perch = null; me.path = null; idle.hop = null
    },
    steer(x, y, up, fast) { const m = Math.hypot(x, y); me.input = m > 1 ? [x / m, y / m, up] : [x, y, up]; me.fast = fast; if (m > 0.05 || up) { me.goal = null; me.path = null; this.rise() } },
    self(on) { me.self = on },
    turn(dx, dy) { me.az -= dx; me.el = clampTo(me.el + dy, -1.05, 1.38); me.free = 2.6 },
    zoom(by) { me.zoom = clampTo(me.zoom * by, 0.5, 2.4) },
    // To a place, or to a point on the land.
    goTo(id, x, z) { const s = spotOf(id); if (me.perch) this.rise(); me.stuck = 0; me.face = null; me.path = null; if (!s) { me.goal = { x, z, id: null }; return } const a = s.front ?? Math.atan2(pos.x - s.x, pos.z - s.z), r = s.reach * 0.92; me.goal = { x: s.x + Math.sin(a) * r, z: s.z + Math.cos(a) * r, id, y: s.view ? s.floor + s.high * 0.7 : null } },
    light(id) { lit.add(id) },
    // While it sits, it looks where the visitor looks, but the way birds do: the head jumps,
    // then keeps still. When they look behind it, it hops round. Now and then it ruffles.
    rest(dt, still) {
      const to_ = turnBy(me.az + Math.PI - me.head), r = (k) => rnd(idle.n, k) - 0.5
      if (!idle.hop && Math.abs(to_) > 1.75) idle.hop = { from: me.head, to: me.head + to_ * 0.92, t: 0 }
      if ((idle.left -= dt) < 0 || Math.abs(clampTo(to_, -1.25, 1.25) - idle.to[0]) > 0.75) {
        idle.n++
        idle.left = r(1) > 0.2 ? 0.45 : 1.2 + 2.2 * rnd(idle.n, 2)
        idle.to = [clampTo(to_, -1.25, 1.25) + 0.5 * r(3), clampTo((me.el - REST) * 0.5, -0.45, 0.5) + 0.16 * r(4), 0.4 * r(5) * Number(r(6) > 0.1)]
      }
      for (const [i, k] of ['yaw', 'tilt', 'roll'].entries()) if (still) idle[k].set(idle.to[i]); else idle[k].to(idle.to[i], dt)
      if ((idle.wait -= dt) < 0 && !still) { idle.wait = 12 + 14 * rnd(idle.n, 7); idle.ruffle = 0 }
      if (idle.ruffle < 0) return { puff: 0.06, twist: 0 }
      const t = (idle.ruffle += dt)
      if (t > 2.1) idle.ruffle = -1
      return { puff: keys(t, [[0, 0.06], [0.42, 0.95], [1.30, 0.8], [2.05, 0.06]]), twist: 0.24 * keys(t, [[0.40, 0], [0.55, 1], [1.05, 0.85], [1.35, 0]]) }
    },
    // room: on a tall screen the view stays further away.
    // from, look: where the page is seen from. The raven comes from behind the visitor, and
    // on the way down it flies on ahead.
    // watch: where the visitor is, when that is not behind the raven.
    tick(dt, time, show, rising, from, look_, room = 1, watch = null, lamps = false, still = false) {
      me.show = show
      const room_ = within()
      // Far over the land, or far under it, it sees more and is quicker.
      const lofty = ease((Math.max(pos.y - floor(pos.x, pos.z) - land(pos.x, pos.z, (s) => s.top + s.high) * 1.3, floor(pos.x, pos.z) - 8 - pos.y) - 4) / 50), broad = land(pos.x, pos.z, (s) => s.far)
      me.far = damp(me.far, me.perch ? me.perch.s.far : mix(broad + Math.max(0, 32 - broad) * lofty, INSIDE, room_), 2.2 + 2.6 * room_, dt)
      const size = me.far / 6.8, big = size * SIZE, body = size * 0.31, top = me.far * (me.fast ? 2.5 : 1.15) * Math.min(1.5, Math.sqrt(me.zoom))
      // Where to: right, forward and up count as the visitor sees them. Looking far up or
      // down takes the way there as well.
      const [x, y, h] = me.input, f = me.az + Math.PI, look = REST - me.el, steep = Math.sign(look) * Math.max(0, Math.abs(look) - 0.16)
      let pull = Math.hypot(x, y, h), most = top
      if (me.path?.length && pull < 0.05) { // one point after the other, straight through the air
        const p = me.path[0], d = way.copy(p).sub(pos).length()
        if (d < me.far * (me.path.length > 1 ? 0.16 : 0.05)) { me.path.shift(); if (!me.path.length) { me.path = null; if (me.after) me.face = { az: Math.atan2(pos.x - me.after.x, pos.z - me.after.z), t: 2.2 } } }
        way.divideScalar(d || 1)
        pull = me.path?.length === 1 ? clampTo(d / (me.far * 0.4), 0, 1) : 1
        most = me.far * 1.15
      } else if (me.goal && pull < 0.05) {
        const dx = me.goal.x - pos.x, dz = me.goal.z - pos.z, d = Math.hypot(dx, dz), rise = me.goal.y != null ? me.goal.y - pos.y : height(pos.x + (dx / (d || 1)) * me.far * 0.6, pos.z + (dz / (d || 1)) * me.far * 0.6) * (d > me.far * 0.7 ? 1 : 0.55) + floor(pos.x, pos.z) * (d > me.far * 0.7 ? 0 : 0.45) - pos.y
        pull = clampTo(d / (me.far * 0.45), 0, 1)
        most = me.far * (d > me.far * 2 ? 2.4 : 1.2)
        way.set(dx / (d || 1), clampTo(rise / (me.far * 0.35), -0.9, 0.9) + me.stuck, dz / (d || 1))
        if (d < me.far * 0.07) { const s = spotOf(me.goal.id); me.face = s ? { az: Math.atan2(pos.x - s.x, pos.z - s.z), t: 2.6 } : null; me.goal = null; pull = 0 }
        if (pull > 0 && way.lengthSq() > 1) way.normalize()
      } else {
        way.set(Math.sin(f) * Math.cos(steep) * y - Math.cos(f) * x, Math.sin(steep) * y + h * 0.75, Math.cos(f) * Math.cos(steep) * y + Math.sin(f) * x)
        if (way.lengthSq() > 1) way.normalize()
        pull = way.length() > 0.02 ? 1 : 0
        if (me.self && !h) way.y += clampTo((height(pos.x, pos.z) * 0.6 + floor(pos.x, pos.z) * 0.4 - pos.y) / me.far, -0.6, 0.6) * (0.25 + 0.75 * Math.hypot(x, y))
      }
      const rate = pull ? 4.2 : 3.0
      vel.x = damp(vel.x, way.x * pull * most, rate, dt)
      vel.y = damp(vel.y, way.y * (pull || Number(me.self)) * most, rate * 1.1, dt)
      vel.z = damp(vel.z, way.z * pull * most, rate, dt)
      // Small steps, so it never slips through a thin wall.
      const before = floor(pos.x, pos.z), wasX = pos.x, wasZ = pos.z, long = vel.length() * dt, steps = Math.min(14, Math.max(1, Math.ceil(long / (body * 0.5))))
      let hit = false
      const seat = me.perch
      if (seat?.phase === 'to' && (!me.path || pos.distanceTo(me.path[0]) < me.far * 0.45 || (seat.t += dt) > 14)) { Object.assign(seat, { phase: 'down', t: 0 }); seat.from.copy(pos); seat.vel.copy(vel).clampLength(0, me.far * 1.2); me.path = null; const { away } = seat.s.perch(); if (away) me.face = { az: Math.atan2(-away.x, -away.z), t: 5, slow: true } } // and the view opens to the free side
      const led = Boolean(me.act) || (seat && seat.phase !== 'to')
      if (seat && seat.phase !== 'to' && !me.act) {
        const LONG = 1.55, t = (seat.t = Math.min(1, seat.t + dt / LONG)), a = t * t, b = a * t, p = seat.s.perch()
        to.copy(p.at).y += 0.215 * big
        way.copy(pos)
        pos.set(0, 0, 0).addScaledVector(seat.from, 2 * b - 3 * a + 1).addScaledVector(seat.vel, (b - 2 * a + t) * LONG).addScaledVector(to, 3 * a - 2 * b)
        pos.y += (b - a) * -0.22 * me.far // the last bit comes from above
        if (t < 1) vel.copy(pos).sub(way).divideScalar(Math.max(dt, 0.001)); else { vel.set(0, 0, 0); seat.phase = 'sit' }
      } else if (me.act) { // on a stage: it flies where it is told to
        me.act(time, to)
        vel.copy(to).sub(pos).divideScalar(Math.max(dt, 0.001))
        if (vel.length() > me.far * 9) vel.set(0, 0, 0)
        pos.copy(to)
      } else for (let i = 0; i < steps; i++) {
        pos.addScaledVector(vel, dt / steps)
        push.set(0, 0, 0)
        const free = !solid?.out(pos, body, push), clear = !aside(body, way.set(0, 0, 0))
        if (!clear) { pos.add(way); push.add(way) }
        if (free && clear) continue
        hit = true
        const l = push.length()
        if (l < 1e-5) continue
        push.divideScalar(l)
        const into = vel.dot(push)
        if (into < 0) { me.hit = Math.max(me.hit, -into / top); vel.addScaledVector(push, -into) }
      }
      me.hit = damp(me.hit, 0, 4, dt)
      if (me.goal) me.stuck = clampTo(me.stuck + (hit && Math.hypot(pos.x - wasX, pos.z - wasZ) < me.far * dt * 0.5 ? dt * 3 : -dt), 0, 2.5)
      const out = nearest(pos, to)
      if (out > FREE && !led) { pos.x += ((to.x - pos.x) / out) * (out - FREE) * Math.min(1, dt * 3); pos.z += ((to.z - pos.z) / out) * (out - FREE) * Math.min(1, dt * 3) }
      // It keeps its height over the land, which falls from place to place.
      const now_ = floor(pos.x, pos.z), roof = land(pos.x, pos.z, (s) => s.top + s.high)
      if (!hit && !led && !me.path && me.inside < 0) pos.y += (now_ - before) * (1 - clamp((Math.max(pos.y - now_ - roof, now_ - 6 - pos.y) - 2) / 24))
      if (!led) { // over the sea, before the falls, and under the stars
        const wing = body * 2.2, wall_ = brink(pos.x) + 2 + wing
        if (pos.y < HIGH - 1.5 && pos.z < wall_ && pos.z > wall_ - 9) { pos.z = damp(pos.z, wall_, 14, dt); vel.z = Math.max(0, vel.z) }
        const low_ = (pos.y < HIGH - 1.5 && pos.z > wall_ - 9 ? LOW : seaAt(pos.x, pos.z)) + wing
        if (pos.y < low_) { pos.y = damp(pos.y, low_, 12, dt); vel.y = Math.max(0, vel.y) } else if (pos.y > CEILING) { pos.y = damp(pos.y, CEILING, 6, dt); vel.y = Math.min(0, vel.y) }
      }
      const was = seen.y
      seen.x = damp(seen.x, pos.x, 22, dt); seen.y = damp(seen.y, pos.y, 14, dt); seen.z = damp(seen.z, pos.z, 22, dt)
      me.climb = damp(me.climb, (seen.y - was) / Math.max(dt, 0.001) / me.far, 6, dt)
      me.speed = Math.hypot(vel.x, vel.z)
      // It turns to where it flies.
      let turn = 0
      if (seat?.phase === 'sit' && idle.hop) { const h = idle.hop; h.t += dt / 0.46; me.head = h.from + turnBy(h.to - h.from) * ease(h.t); if (h.t >= 1) idle.hop = null } else if (seat?.phase === 'down') me.head += turnBy(Math.atan2(-seat.n.x, -seat.n.z) - me.head) * (1 - Math.exp(-dt * 5))
      else if (me.speed > me.far * 0.07) { turn = clampTo(turnBy(Math.atan2(vel.x, vel.z) - me.head) * 6.5, -5.2, 5.2); me.head += turn * dt }

      // With a thumb, or on a flight by itself, the view follows slowly.
      me.free -= dt
      if ((me.self || me.goal || me.path) && me.free < 0 && me.speed > me.far * 0.12) { const d = turnBy(me.head - me.az - Math.PI); if (Math.abs(d) < 2.6) me.az += Math.sin(d) * dt * 1.15 * Math.min(1, me.speed / (me.far * 0.7)) * (me.path ? 2.2 : 1); me.el = damp(me.el, REST, 0.6, dt) }
      // There, it looks at the place it came for.
      if (me.face) { const d = turnBy(me.face.az - me.az); me.az += me.face.slow ? Math.sign(d) * Math.min(Math.abs(d), 1.5 * dt * ease(Math.abs(d) * 1.2 + 0.08) * ease((5 - me.face.t) / 0.8 + 0.05)) : d * (1 - Math.exp(-dt * 2)); me.el = damp(me.el, REST, 2, dt); me.face.t -= dt; if (me.face.t < 0 || me.free > 0 || me.input.some(Boolean)) me.face = null }
      // The eye stays behind it, and comes closer when something stands between them.
      const D = me.far * me.zoom * room, a = me.az, el = me.el, flat = Math.cos(el)
      centre.set(seen.x, seen.y + D * 0.15, seen.z)
      to.set(Math.sin(a) * flat, Math.sin(el), Math.cos(a) * flat).multiplyScalar(D).add(centre)
      const free = solid ? Math.max(0.16, solid.clear(centre, to)) : 1
      me.room = damp(me.room, free, free < me.room ? 16 : 2.4, dt)
      eye.lerpVectors(centre, to, me.room)
      if (wood?.hold(eye, 0.05 * me.far, push.set(0, 0, 0))) eye.add(push)
      // It never goes under water: it stops over the crests and looks further up instead.
      const dip = (pos.y < HIGH - 1.5 ? LOW : seaAt(eye.x, eye.z)) + 1.9 - eye.y
      if (dip > 0) { eye.y += dip; centre.y += dip * 0.9 }

      // The nearest place
      let best = me.inside >= 0 ? halls[me.inside] : null, close = best ? 0 : 1
      for (const s of spots) { const d = nearTo(s); if (d < close) { close = d; best = s } }
      me.near = best?.id ?? null
      spots.forEach((s, i) => { warm[i] = damp(warm[i], lit.has(s.id) ? 1 : 0, 1.6, dt); const [r, g, b] = s.tint, w = warm[i], glow = watch && s.view ? 0 : 0.05 + 0.75 * ease((Math.hypot(pos.x - s.x, pos.z - s.z) / s.reach - 0.9) / 3.2); own.setXYZW(i, mix(r * 0.7, 1.0, w) * glow, mix(g * 0.7, 0.60, w) * glow, mix(b * 0.7, 0.26, w) * glow, 0.20 + 0.30 * w) })
      own.needsUpdate = true
      beams.material.uniforms.uShow.value = watch && !lamps ? 0 : show

      // The bird: strong beats to climb and to speed up, long glides on the level,
      // and on the spot it stands in the air.
      const fly = clamp(me.speed / (me.far * 0.5)), hover = seat?.phase === 'down' ? ease(seat.t * 2.2) : 1 - ease(fly * 1.3), go = clamp(0.30 + me.climb * 2.2 + (me.fast ? 0.5 : 0) + Math.abs(turn) * 0.10), glide = 0.5 + 0.5 * Math.sin(time * 0.62)
      me.power = damp(me.power, Math.max(hover, me.climb < -0.35 ? 0.15 : go > 0.45 ? go : ease((glide - 0.42) * 5)), 2.6, dt)
      const strong = clamp(me.power)
      me.hang = damp(me.hang, hover > 0.55 ? 1 : 0, 3.2, dt) // on the spot it lets its feet down
      me.n += dt * mix(2.7, 3.7, Math.max(hover, clamp(me.climb * 2)))
      // Sitting: the wings lie on the body, and the legs carry it.
      const down_ = seat && seat.phase !== 'to' ? seat.t : 0, sits = seat?.phase === 'sit'
      me.fold = clamp(me.fold + (down_ > 0.9 ? dt / 0.55 : -dt / 0.28))
      const fold = ease(me.fold), stands = Math.max(fold, ease((down_ - 0.35) / 0.4))
      const s = beat(me.n), lean = bank.to(clampTo(-turn * 0.22, -0.75, 0.75) * (1 - hover * 0.6), dt)
      ahead.set(Math.sin(me.head), clampTo(me.climb * 0.9, -0.9, 0.7) * (1 - hover), Math.cos(me.head)).normalize()
      face.lookAt(ahead, to.set(0, 0, 0), UP)
      bird.quaternion.setFromRotationMatrix(face).multiply(q.setFromAxisAngle(Z, lean))
      const flare = down_ && !sits ? Math.sin(Math.PI * clamp((down_ - 0.25) / 0.75)) : 0
      const pitch = tilt.to(mix(mix(0.56, -0.10, hover) + 0.05 * heave(me.n + 0.2) * strong - 0.42 * flare, 0.03, fold), dt)
      frame.body({ lean: pitch, sway: 0 }, { swing: down_ ? keys(down_, [[0.2, 1.35], [0.72, -0.42], [1, 0]]) : mix(1.35, 0.42, me.hang) * (1 - fold), tuck: (1 - stands) * (1 - me.hang), y: 0.045 * (1 - stands) * (1 - me.hang) })
      let puff = 0, twist = 0
      if (sits) ({ puff, twist } = this.rest(dt, still)); else idle.yaw.set(0)
      if (sits) frame.look({ pitch: idle.tilt.at, yaw: idle.yaw.at, roll: idle.roll.at + twist * Math.sin(time * 58), still: 0 })
      else frame.look({ pitch: -0.05 + 0.22 * hover, yaw: clampTo(turn * 0.12, -0.5, 0.5), roll: -lean * 0.85, still: 0, y: -0.02 * (1 - hover), z: 0.02 * (1 - hover) })
      frame.feathers({ puff: 0.02 + puff, ruff: 0.04 + puff, twist, phase: time * 58, fan: (0.12 + 0.6 * hover + Math.abs(lean) * 0.5 + 0.3 * flare) * (1 - fold), tail: (mix(-0.12, 0.30, hover) + 0.05 * heave(me.n) * strong + 0.25 * flare) * (1 - fold) })
      frame.jaw.rotation.x = 0
      for (const i of [0, 1]) {
        const k = i ? 1 : -1
        frame.wing(i, { open: Math.max(1 - fold, idle.hop && sits ? 0.34 * Math.sin(Math.PI * clamp(idle.hop.t)) : 0), lift: mix(0.15, mix(0.17 + 0.50 * s.lift, 0.14 + 0.74 * s.lift, hover), strong) /* higher up than down, as crows do */ + 0.012 * Math.sin(time * 9 + i), bend: mix(0.16, s.bend, strong), reach: mix(-0.10, s.reach, strong) + 0.35 * hover, tilt: mix(0.02, 0.30, hover) + 0.10 * s.speed * strong + k * lean * 0.10, speed: s.speed * strong - 0.35 * (1 - strong), late: lag(me.n, mix(0.58, 0.78, hover) * strong) })
      }
      bird.position.copy(seen)
      bird.position.y += ((0.030 * heave(me.n) * strong + 0.02 * Math.sin(time * 1.3)) * (1 - stands) + (sits && idle.hop ? 0.10 * Math.sin(Math.PI * clamp(idle.hop.t)) : 0)) * big
      if (show < 1) {
        if (rising && from) {
          const s = 1 - (1 - show) ** 1.8, far = from.distanceTo(seen)
          ahead.copy(look_).sub(from).normalize()
          way.crossVectors(ahead, UP).normalize()
          to.copy(from).addScaledVector(ahead, -big * 2.2).addScaledVector(way, big * 1.9).addScaledVector(UP, big * 0.7)
          push.copy(from).addScaledVector(ahead, Math.min(far * 0.5, big * 5)).addScaledVector(way, -big * 1.2).addScaledVector(UP, big * 0.5)
          bird.position.set(0, 0, 0).addScaledVector(to, (1 - s) ** 2).addScaledVector(push, 2 * s * (1 - s)).addScaledVector(seen, s * s)
        } else if (!rising) bird.position.addScaledVector(ahead.set(Math.sin(me.head), 0.42, Math.cos(me.head)), big * 26 * (1 - show) ** 1.6)
        if (last.lengthSq() && dt) { to.copy(bird.position).sub(last); if (to.length() > big * dt * 0.8) { face.lookAt(to.normalize(), push.set(0, 0, 0), UP); bird.quaternion.slerp(q.setFromRotationMatrix(face), 1 - show ** 3) } }
      }
      // Into a painting, and out of it again
      if (me.into) {
        const e = ease(me.into.k * 1.2)
        way.copy(me.into.at).sub(bird.position)
        if (e > 0.001 && way.lengthSq() > 0.01) { face.lookAt(way.normalize().multiplyScalar(me.into.out ? -1 : 1), push.set(0, 0, 0), UP); bird.quaternion.slerp(q.setFromRotationMatrix(face), Math.min(1, e * 3)) }
        bird.position.lerp(me.into.at, e)
      }
      lit_.uKeyDir.value.copy(from ?? eye).sub(bird.position).normalize().add(way.set(0, 0.75, 0)).normalize()
      last.copy(bird.position)
      bird.scale.setScalar(big * (me.into ? 1 - 0.75 * ease((me.into.k - 0.35) / 0.5) : 1) * (rising ? (from ? 1 : Math.max(0.001, ease(show * 2))) : Math.max(0.001, ease(show * 3))))
      return strong > 0.4 && fold < 0.3 && Math.floor(me.n) !== Math.floor(me.n - dt * 3) // a beat has begun
    },
  }
}
