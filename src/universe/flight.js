import { AdditiveBlending, CircleGeometry, Color, CylinderGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, Object3D, Quaternion, ShaderMaterial, Vector3 } from 'three'
import { beat, createBird, heave, lag, spring } from './bird'
import { light, noise } from './glsl'
import { clamp, ease, v } from './kit'
import { loadSolid } from './solid'

// The flight: the visitor is the raven, and the whole world lies under it. The king's
// ledge is the corner of it. The hanging way leads down to the realms on the tree, the
// Bifrost runs over the sea to the halls.
const UP = v(0, 1, 0), Z = v(0, 0, 1), mix = (a, b, t) => a + (b - a) * t
const clampTo = (x, a, b) => Math.min(b, Math.max(a, x))
const damp = (a, b, rate, dt) => mix(a, b, 1 - Math.exp(-rate * dt))
const turnBy = (d) => Math.atan2(Math.sin(d), Math.cos(d))
const FREE = 36 // how far from the ways the raven may go

// Everything it can do is in its hands: forward where the visitor looks, to the sides, up
// and down. Walls, planks, branches and rock hold it back.
const REST = 0.30 // how far the view looks down by itself

// spots: { id, x, z, floor, high, far, reach, top, back, tint }. high: how far over the floor it
// flies by itself. far: how far behind it the eye is. top: how high the house is.
export function createFlight(models, citadel, low, { feathers, wood }, spots, ways) {
  // The moon and the northern lights fall on it from all sides, so it stands out against
  // the dark land.
  const lit_ = { ...citadel.uniforms, uKeyCol: { value: new Color(9.5, 9.4, 9.2) }, uRimCol: { value: new Color(6.5, 9.5, 12.5) }, uAmb: { value: new Color(2.7, 3.0, 3.5) }, uGone: { value: 0 } }
  const group = new Group(), bird = new Group(), frame = createBird(models, lit_, feathers, low)
  frame.group.position.set(0, -0.22, 0)
  bird.add(frame.group)
  group.add(bird)
  group.visible = false

  // A light stands over every place. It is cold until the raven has been there.
  const beams = new InstancedMesh(new CylinderGeometry(1, 1, 1, low ? 14 : 26, 1, true).translate(0, 0.5, 0), new ShaderMaterial({
    uniforms: { uTime: citadel.uniforms.uTime, uNoise: citadel.uniforms.uNoise, uShow: { value: 0 } }, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, premultipliedAlpha: true,
    vertexShader: 'attribute vec4 own; varying vec3 vN, vP; varying vec2 vUv; varying vec4 vT; void main() { vUv = uv; vT = own; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vN, vP; varying vec2 vUv; varying vec4 vT; uniform float uTime, uShow; ${noise} void main() { vec3 V = cameraPosition - vP; V.y *= .2; float f = abs(dot(normalize(vN), normalize(V))), n = vnoise(vec3(vUv.x * 22., vUv.y * 5. - uTime * .7, vT.x * 9.)), core = pow(f, 5.) + .25 * pow(f, 2.); float a = core * pow(max(1. - vUv.y, 0.), 1.6) * smoothstep(0., .06, vUv.y) * (.35 + .9 * n); gl_FragColor = vec4(vT.rgb * a * uShow * (.32 + 1.5 * vT.w), 0.); }`,
  }), spots.length)
  beams.frustumCulled = false
  beams.renderOrder = 4
  const own = new InstancedBufferAttribute(new Float32Array(spots.length * 4), 4), put = new Object3D()
  beams.geometry.setAttribute('own', own)
  spots.forEach((s, i) => { put.position.set(s.x, s.floor, s.z); put.scale.set(s.far * 0.058, s.far + s.top, s.far * 0.058); put.updateMatrix(); beams.setMatrixAt(i, put.matrix) })
  group.add(beams)
  // Under everything lies a sea of clouds.
  const clouds = new Mesh(new CircleGeometry(1, 40).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms: citadel.uniforms, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vP; varying float vR; void main() { vR = length(position.xz); vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vP; varying float vR; uniform float uTime; ${noise} ${light}
      float bank_(vec2 p) { float t = uTime * .012; vec2 w = vec2(vnoise(vec3(p * .030, t * 3.)), vnoise(vec3(p * .030 + 40., t * 3.))) * 9.; return fbm3(vec3((p + w) * .034 + t, 2.)) * .62 + fbm3(vec3((p + w * 1.4) * .115 - t * 2., 5.)) * .30 + vnoise(vec3(p * .52, t * 9.)) * .08; }
      void main() { vec2 p = vP.xz; vec3 V = normalize(cameraPosition - vP); float h = bank_(p), hx = bank_(p + vec2(1.6, 0.)), hz = bank_(p + vec2(0., 1.6)); vec3 N = normalize(vec3((h - hx) * 7., 1., (h - hz) * 7.));
        float body = smoothstep(.34, .72, h), key = max(dot(N, uKeyDir), 0.), rim = pow(max(dot(N, normalize(uRimDir + vec3(0., .35, 0.))), 0.), 2.);
        vec3 c = vec3(.030, .042, .060) * (.5 + body) + vec3(.050, .064, .086) * uKeyCol * .30 * key * body + vec3(.10, .052, .022) * uRimCol * .16 * rim * body; c *= .85 + 1.3 * smoothstep(.42, .8, h);
        gl_FragColor = vec4(haze(c, length(cameraPosition - vP) * .8, -V), (.55 + .42 * body) * smoothstep(1., .55, vR)); }`,
  }))
  clouds.scale.setScalar(230)
  clouds.renderOrder = -2
  clouds.frustumCulled = false
  group.add(clouds)
  // The branch of the raven grows from a rock of its own.
  const rock = new Mesh(models.ledge, citadel.stone), foot = v(0, 99, 0), at_ = v(0, 0, 0)
  wood.updateWorldMatrix(true, true)
  wood.traverse((o) => { const q = o.geometry?.attributes.position; if (o.isMesh && !o.isInstancedMesh && q) for (let i = 0; i < q.count; i += 3) { at_.fromBufferAttribute(q, i).applyMatrix4(o.matrixWorld); if (at_.y < foot.y) foot.copy(at_) } })
  rock.rotation.y = 0.5
  rock.scale.set(0.36, 0.5, 0.36)
  rock.position.copy(foot).add(v(0.1, 0.12, 0.2))
  group.add(rock)
  let under = null
  const lit = new Set(), warm = spots.map(() => 0)

  const pos = v(0, 0, 0), eye = v(0, 0, 0), centre = v(0, 0, 0), to = v(0, 0, 0), ahead = v(0, 0, 0), face = new Matrix4(), q = new Quaternion(), way = v(0, 0, 0)
  const vel = v(0, 0, 0), seen = v(0, 0, 0), push = v(0, 0, 0), last = v(0, 0, 0) // seen: where it is drawn, a little softer than it moves
  const bank = spring(1.1, 0.95), tilt = spring(1.3, 0.9)
  // el: how far the view looks down. input: right, forward, up. self: the view and the height
  // look after themselves, for a thumb on a phone.
  const me = { az: 0, el: REST, head: 0, speed: 0, far: 12, zoom: 1, free: 0, input: [0, 0, 0], fast: false, self: false, goal: null, face: null, stuck: 0, near: null, n: 0, power: 1, climb: 0, show: 0, room: 1, hit: 0 }
  let solid = null
  let asked = false // the walls are only needed by those who fly

  // What the land is like at a place: a mix of the places around it.
  const land = (x, z, key) => { let sum = 0, all = 0; for (const s of spots) { const w = 1 / (0.6 + (x - s.x) ** 2 + (z - s.z) ** 2) ** 1.5; sum += key(s) * w; all += w } return sum / all }
  const height = (x, z) => land(x, z, (s) => s.floor + s.high + s.top * ease((s.back - Math.hypot(x - s.x, z - s.z)) / (s.back * 0.55)))
  const floor = (x, z) => land(x, z, (s) => s.floor)
  const nearest = (p, out) => { let best = 1e9; for (const [a, b] of ways) { const dx = b.x - a.x, dz = b.z - a.z, t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)), x = a.x + dx * t, z = a.z + dz * t, d = Math.hypot(p.x - x, p.z - z); if (d < best) { best = d; out.set(x, 0, z) } } return best }
  const spotOf = (id) => spots.find((s) => s.id === id)

  return {
    group, eye, centre, pos, me, lit, spots, ways, height, floor, rock,
    get solid() { return solid },
    // The two realms next to the raven: their pictures are painted.
    near2(id) { const s = spotOf(id), d = Math.hypot(pos.x - s.x, pos.z - s.z); return spots.filter((o) => o.reach === s.reach && Math.hypot(pos.x - o.x, pos.z - o.z) < d).length < 2 },
    // Takes off beside a place. az: from where it is looked at.
    start(id, az) {
      if (!asked) { asked = true; loadSolid('/solid.bin').then((s) => { solid = s }, () => { asked = false }) }
      const s = spotOf(id) ?? spots[0], out = s.reach * 1.15
      pos.set(s.x + Math.sin(az) * out, 0, s.z + Math.cos(az) * out)
      pos.y = floor(pos.x, pos.z) + s.high * 0.62
      seen.copy(pos)
      last.set(0, 0, 0)
      vel.set(0, 0, 0)
      Object.assign(me, { az, el: REST, head: az + Math.PI, speed: 0, far: land(pos.x, pos.z, (o) => o.far), zoom: 1, free: 0, input: [0, 0, 0], fast: false, goal: null, near: null, room: 1, hit: 0 })
      bank.set(0); tilt.set(0)
      under = null
    },
    steer(x, y, up, fast) { const m = Math.hypot(x, y); me.input = m > 1 ? [x / m, y / m, up] : [x, y, up]; me.fast = fast; if (m > 0.05 || up) me.goal = null },
    self(on) { me.self = on },
    turn(dx, dy) { me.az -= dx; me.el = clampTo(me.el + dy, -1.05, 1.38); me.free = 2.6 },
    zoom(by) { me.zoom = clampTo(me.zoom * by, 0.5, 2.4) },
    // To a place, or to a point on the land.
    goTo(id, x, z) { const s = spotOf(id); me.stuck = 0; me.face = null; if (!s) { me.goal = { x, z, id: null }; return } const a = s.front ?? Math.atan2(pos.x - s.x, pos.z - s.z), r = s.reach * 0.92; me.goal = { x: s.x + Math.sin(a) * r, z: s.z + Math.cos(a) * r, id } },
    light(id) { lit.add(id) },
    // room: on a tall screen the view stays further away.
    // from, look: where the page is seen from. The raven comes from behind the visitor, and
    // on the way down it flies on ahead.
    tick(dt, time, show, rising, from, look_, room = 1) {
      me.show = show
      me.far = damp(me.far, land(pos.x, pos.z, (s) => s.far), 2.2, dt)
      const size = me.far / 6.8, body = size * 0.31, top = me.far * (me.fast ? 2.5 : 1.15) * Math.min(1.5, Math.sqrt(me.zoom))
      // Where to: right, forward and up count as the visitor sees them. Looking far up or
      // down takes the way there as well.
      const [x, y, h] = me.input, f = me.az + Math.PI, look = REST - me.el, steep = Math.sign(look) * Math.max(0, Math.abs(look) - 0.16)
      let pull = Math.hypot(x, y, h), most = top
      if (me.goal && pull < 0.05) {
        const dx = me.goal.x - pos.x, dz = me.goal.z - pos.z, d = Math.hypot(dx, dz), rise = height(pos.x + (dx / (d || 1)) * me.far * 0.6, pos.z + (dz / (d || 1)) * me.far * 0.6) * (d > me.far * 0.7 ? 1 : 0.55) + floor(pos.x, pos.z) * (d > me.far * 0.7 ? 0 : 0.45) - pos.y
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
      for (let i = 0; i < steps; i++) {
        pos.addScaledVector(vel, dt / steps)
        if (!solid?.out(pos, body, push)) continue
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
      if (out > FREE) { pos.x += ((to.x - pos.x) / out) * (out - FREE) * Math.min(1, dt * 3); pos.z += ((to.z - pos.z) / out) * (out - FREE) * Math.min(1, dt * 3) }
      // It keeps its height over the land, which falls from place to place.
      const now_ = floor(pos.x, pos.z), roof = land(pos.x, pos.z, (s) => s.top + s.high)
      if (!hit) pos.y += now_ - before
      const low_ = now_ - me.far * 0.62, high_ = now_ + roof + me.far * 1.9
      if (pos.y < low_) { pos.y = damp(pos.y, low_, 6, dt); vel.y = Math.max(0, vel.y) } else if (pos.y > high_) { pos.y = damp(pos.y, high_, 6, dt); vel.y = Math.min(0, vel.y) }
      const was = seen.y
      seen.x = damp(seen.x, pos.x, 22, dt); seen.y = damp(seen.y, pos.y, 14, dt); seen.z = damp(seen.z, pos.z, 22, dt)
      me.climb = damp(me.climb, (seen.y - was) / Math.max(dt, 0.001) / me.far, 6, dt)
      me.speed = Math.hypot(vel.x, vel.z)
      // It turns to where it flies.
      let turn = 0
      if (me.speed > me.far * 0.07) { turn = clampTo(turnBy(Math.atan2(vel.x, vel.z) - me.head) * 6.5, -5.2, 5.2); me.head += turn * dt }

      // With a thumb, or on a flight by itself, the view follows slowly.
      me.free -= dt
      if ((me.self || me.goal) && me.free < 0 && me.speed > me.far * 0.12) { const d = turnBy(me.head - me.az - Math.PI); if (Math.abs(d) < 2.6) me.az += Math.sin(d) * dt * 1.15 * Math.min(1, me.speed / (me.far * 0.7)); me.el = damp(me.el, REST, 0.6, dt) }
      // There, it looks at the place it came for.
      if (me.face) { me.az += turnBy(me.face.az - me.az) * (1 - Math.exp(-dt * 2)); me.el = damp(me.el, REST, 2, dt); me.face.t -= dt; if (me.face.t < 0 || me.free > 0 || me.input.some(Boolean)) me.face = null }
      // The eye stays behind it, and comes closer when something stands between them.
      const D = me.far * me.zoom * room, a = me.az, el = me.el, flat = Math.cos(el)
      centre.set(seen.x, seen.y + D * 0.13, seen.z)
      to.set(Math.sin(a) * flat, Math.sin(el), Math.cos(a) * flat).multiplyScalar(D).add(centre)
      const free = solid ? Math.max(0.16, solid.clear(centre, to)) : 1
      me.room = damp(me.room, free, free < me.room ? 16 : 2.4, dt)
      eye.lerpVectors(centre, to, me.room)

      // The nearest place
      let best = null, close = 1
      for (const s of spots) { const d = Math.hypot(pos.x - s.x, pos.z - s.z) / s.reach / (s.wide ?? 1.3); if (d < close && Math.abs(pos.y - s.floor) < s.top + s.high + s.far) { close = d; best = s } }
      me.near = best?.id ?? null
      spots.forEach((s, i) => { warm[i] = damp(warm[i], lit.has(s.id) ? 1 : 0, 1.6, dt); const [r, g, b] = s.tint, w = warm[i], glow = 0.10 + 0.90 * ease((Math.hypot(pos.x - s.x, pos.z - s.z) / s.reach - 0.75) / 0.9); own.setXYZW(i, mix(r * 0.7, 1.0, w) * glow, mix(g * 0.7, 0.60, w) * glow, mix(b * 0.7, 0.26, w) * glow, 0.20 + 0.30 * w) })
      own.needsUpdate = true
      beams.material.uniforms.uShow.value = show
      const deep = floor(pos.x, pos.z) - 13
      under = under === null ? deep : damp(under, deep, 0.8, dt)
      clouds.position.set(pos.x, under, pos.z)

      // The bird: strong beats to climb and to speed up, long glides on the level,
      // and on the spot it stands in the air.
      const fly = clamp(me.speed / (me.far * 0.5)), hover = 1 - ease(fly * 1.3), go = clamp(0.30 + me.climb * 2.2 + (me.fast ? 0.5 : 0) + Math.abs(turn) * 0.10), glide = 0.5 + 0.5 * Math.sin(time * 0.62)
      me.power = damp(me.power, Math.max(hover, me.climb < -0.35 ? 0.15 : go > 0.45 ? go : ease((glide - 0.42) * 5)), 2.6, dt)
      const strong = clamp(me.power)
      me.n += dt * mix(2.7, 3.7, Math.max(hover, clamp(me.climb * 2)))
      const s = beat(me.n), lean = bank.to(clampTo(-turn * 0.22, -0.75, 0.75) * (1 - hover * 0.6), dt)
      ahead.set(Math.sin(me.head), clampTo(me.climb * 0.9, -0.9, 0.7) * (1 - hover), Math.cos(me.head)).normalize()
      face.lookAt(ahead, to.set(0, 0, 0), UP)
      bird.quaternion.setFromRotationMatrix(face).multiply(q.setFromAxisAngle(Z, lean))
      const pitch = tilt.to(mix(0.56, -0.10, hover) + 0.05 * heave(me.n + 0.2) * strong, dt)
      frame.body({ lean: pitch, sway: 0 }, { swing: mix(1.35, 0.45, hover) })
      frame.look({ pitch: -0.05 + 0.22 * hover, yaw: clampTo(turn * 0.12, -0.5, 0.5), roll: -lean * 0.85, still: 0, y: -0.02 * (1 - hover), z: 0.02 * (1 - hover) })
      frame.feathers({ puff: 0.02, ruff: 0.04, fan: 0.12 + 0.6 * hover + Math.abs(lean) * 0.5, tail: mix(-0.12, 0.30, hover) + 0.05 * heave(me.n) * strong })
      frame.jaw.rotation.x = 0
      for (const i of [0, 1]) {
        const k = i ? 1 : -1
        frame.wing(i, { open: 1, lift: mix(0.15, 0.06 + 0.80 * s.lift + 0.08 * hover, strong) + 0.012 * Math.sin(time * 9 + i), bend: mix(0.16, s.bend, strong), reach: mix(-0.10, s.reach, strong) + 0.35 * hover, tilt: mix(0.02, 0.30, hover) + 0.10 * s.speed * strong + k * lean * 0.10, speed: s.speed * strong - 0.35 * (1 - strong), late: lag(me.n, 0.80 * strong) })
      }
      bird.position.copy(seen)
      bird.position.y += (0.030 * heave(me.n) * strong + 0.02 * Math.sin(time * 1.3)) * size
      if (show < 1) {
        if (rising && from) {
          const s = 1 - (1 - show) ** 1.8, far = from.distanceTo(seen)
          ahead.copy(look_).sub(from).normalize()
          way.crossVectors(ahead, UP).normalize()
          to.copy(from).addScaledVector(ahead, -size * 2.2).addScaledVector(way, size * 1.9).addScaledVector(UP, size * 0.7)
          push.copy(from).addScaledVector(ahead, Math.min(far * 0.5, size * 5)).addScaledVector(way, -size * 1.2).addScaledVector(UP, size * 0.5)
          bird.position.set(0, 0, 0).addScaledVector(to, (1 - s) ** 2).addScaledVector(push, 2 * s * (1 - s)).addScaledVector(seen, s * s)
        } else if (!rising) bird.position.addScaledVector(ahead.set(Math.sin(me.head), 0.42, Math.cos(me.head)), size * 26 * (1 - show) ** 1.6)
        if (last.lengthSq() && dt) { to.copy(bird.position).sub(last); if (to.length() > size * dt * 0.8) { face.lookAt(to.normalize(), push.set(0, 0, 0), UP); bird.quaternion.slerp(q.setFromRotationMatrix(face), 1 - show ** 3) } }
      }
      last.copy(bird.position)
      bird.scale.setScalar(size * (rising ? (from ? 1 : Math.max(0.001, ease(show * 2))) : Math.max(0.001, ease(show * 3))))
      return strong > 0.4 && Math.floor(me.n) !== Math.floor(me.n - dt * 3) // a beat has begun
    },
  }
}
