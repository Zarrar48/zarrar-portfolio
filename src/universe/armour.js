import { AdditiveBlending, Box3, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, Group, LinearMipmapLinearFilter, Matrix4, Mesh, Points, Quaternion, ShaderMaterial, Vector3, Vector4 } from 'three'
import { noise } from './glsl'
import { sculpted } from './citadel'
import { beam, many, panel, rnd, solid } from './kit'
import { SEAT } from './reign'

const TAU = Math.PI * 2
const v = (x, y, z) => new Vector3(x, y, z)
const clamp = (x) => Math.min(1, Math.max(0, x))
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const short = { 'Entity Framework Core': 'EF', SignalR: 'SR' }

// Where each piece hangs while the visitor looks at it, seen from where he sits, how big
// it is, and the side it is seen from. One piece for each set of skills.
export const pieces = [
  { name: 'crown', at: [0, 2.15, 0.02], r: 0.36, az: 0.24, el: 0.10 },
  { name: 'arm', at: [-0.30, 1.34, 0.95], r: 0.46, az: -0.62, el: 0.16 },
  { name: 'chest', at: [0, 1.30, 0.95], r: 0.56, az: 0.16, el: 0.05 },
  { name: 'belt', at: [0.02, 1.10, 0.90], r: 0.46, az: -0.30, el: 0.12 },
  { name: 'legs', at: [0.02, 0.86, 0.95], r: 0.72, az: 0.34, el: 0.08 },
  // The cloak hangs beside him, with its outside to the visitor.
  { name: 'cape', at: [-2.35, 1.12, 0.90], r: 1.16, az: 0.10, el: 0.06, shift: -0.115 },
]

// Every icon on one picture, eight in a row.
function atlasOf(skills, icons) {
  const S = 128, c = document.createElement('canvas')
  c.width = S * 8
  c.height = S * 4
  const g = c.getContext('2d')
  g.fillStyle = '#000'
  g.fillRect(0, 0, c.width, c.height)
  g.fillStyle = '#fff'
  skills.flatMap((s) => s.tools).forEach(([name, icon], n) => {
    g.save()
    g.translate((n % 8) * S, Math.floor(n / 8) * S)
    if (icon && icons[icon]) { g.translate(20, 20); g.scale(88 / 24, 88 / 24); g.fill(new Path2D(icons[icon])) } else {
      g.font = '600 70px Grenze, serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(short[name] ?? name[0], S / 2, S / 2 + 4)
    }
    g.restore()
  })
  const t = new CanvasTexture(c)
  t.minFilter = LinearMipmapLinearFilter
  t.anisotropy = 8
  return t
}

export function* createArmour(models, citadel, shared, skills, icons, low) {
  const group = new Group()
  const uniforms = { ...citadel.uniforms, uHeat: { value: 0 }, uGone: { value: 0 } }
  // Two of each: one that hangs before the visitor, and one that he wears. A piece never
  // moves through him. It burns away, its sparks fly round him, and it is forged again.
  const looks = () => ({ ...uniforms, uHeat: { value: 0 }, uGone: { value: 0 }, uWave: { value: new Vector4(0, 1, 0, 0) }, uHush: { value: 1 }, uLit: { value: new Vector3(0, 0, 0) } })
  const own = pieces.map(looks), worn_ = pieces.map(looks)
  const kit = pieces.map((p, k) => {
    const hold = new Group()
    const inner = new Group()
    hold.add(inner)
    const how = { low, cloth: p.name === 'cape', gone: true, burns: true, court: true }, material = sculpted(own[k], how), dress = sculpted(worn_[k], { ...how, sway: p.name === 'cape' ? 1 : 0 }), box = new Box3(), one = new Box3()
    const all = new Group(), on = new Group(), from = []
    citadel.group.updateMatrixWorld(true)
    if (p.name === 'crown') {
      // The same seven points the face wears, in the same place.
      citadel.face.crown.matrixWorld.decompose(all.position, all.quaternion, all.scale)
      on.position.copy(all.position); on.quaternion.copy(all.quaternion); on.scale.copy(all.scale)
      citadel.face.points.forEach((m) => { for (const [to, look] of [[all, material], [on, dress]]) { const c = new Mesh(m.geometry, look); c.position.copy(m.userData.home); c.frustumCulled = false; to.add(c) } })
      on.updateMatrixWorld(true)
      box.setFromObject(on)
      inner.userData.mid = all.position.clone().add(v(0, 0.045, 0))
    } else {
      // The same pieces the king wears, in the place where he wears them. They stay on him when he moves.
      const put = (to, look, geometry, matrix) => { const m = new Mesh(geometry, look); m.frustumCulled = false; m.matrixAutoUpdate = false; m.matrix.copy(matrix); to.add(m); return m }
      const named = (...names) => citadel.parts.filter((m) => names.includes(models_(m)))
      const models_ = (m) => Object.keys(models).find((n) => models[n] === m.geometry)
      const mine = { arm: () => citadel.left.meshes, legs: () => citadel.legs, chest: () => named('torso'), belt: () => named('belt'), cape: () => named('cape', 'capeTrim') }[p.name]()
      for (const m of mine) from.push([put(on, dress, m.geometry, m.matrixWorld), m])
      // A cloak that nobody wears hangs straight down.
      const shown = p.name === 'cape' ? ['cloak', 'cloakTrim'].map((n) => [models[n], new Matrix4()]) : mine.map((m) => [m.geometry, m.matrixWorld])
      for (const [g, matrix] of shown) { put(all, material, g, matrix); g.computeBoundingBox(); box.union(one.copy(g.boundingBox).applyMatrix4(matrix)) }
      inner.userData.mid = box.getCenter(v(0, 0, 0))
      if (p.name === 'cape') { box.makeEmpty(); for (const m of mine) { m.geometry.computeBoundingBox(); box.union(one.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld)) } }
    }
    inner.add(all)
    all.position.sub(inner.userData.mid)
    group.add(hold, on)
    return { ...p, k, hold, inner, on, from, box, mid: p.name === 'cape' ? box.getCenter(v(0, 0, 0)) : inner.userData.mid, float: v(...p.at).add(SEAT), spin: 0, push: 0, n: skills[k].tools.length, chosen: 0, tint: new Color(skills[k].colour) }
  })

  // One stone for each tool, with its sign cut into it.
  const total = skills.reduce((n, s) => n + s.tools.length, 0)
  const u = { ...shared, uTint: { value: new Color('#8fd3ff') }, uGrow: { value: 1 }, uScale: { value: 1 }, uAtlas: { value: atlasOf(skills, icons) } }
  const stones = many(panel(1, 1, 0.20, 0.20), solid(u, {
    base: [0.105, 0.108, 0.112], rough: 0.72, extra: 'uniform sampler2D uAtlas; float cutAt(vec2 p, vec2 cell) { p = clamp(p * 1.22 + .5, .02, .98); return texture2D(uAtlas, vec2((cell.x + p.x) / 8., 1. - (cell.y + 1. - p.y) / 4.)).r; }',
    more: `vec2 p = vO.xy, cell = vec2(mod(vId, 8.), floor(vId / 8.)); float front = step(.5, N.z * 0. + step(.04, vO.z)), on = vT.a; vec3 q3 = vO * 7. + vId * 3.1; float s = fbm3(q3), s2 = fbm3(q3 * 4.3);
      vec3 gr = vec3(fbm3(q3 + vec3(.25, 0., 0.)), fbm3(q3 + vec3(0., .25, 0.)), fbm3(q3 + vec3(0., 0., .25))) - s; N = normalize(N - gr * 1.3 - (s2 - .5) * .18);
      float a = cutAt(p, cell) * front, e = .012; vec2 g2 = vec2(cutAt(p + vec2(e, 0.), cell) - cutAt(p - vec2(e, 0.), cell), cutAt(p + vec2(0., e), cell) - cutAt(p - vec2(0., e), cell)) * front; vec3 T = normalize(dFdx(vP)), side = normalize(cross(N, vec3(0., 1., 0.)) * -1.); N = normalize(N + side * g2.x * .9 + vec3(0., 1., 0.) * g2.y * .9);
      float rim = smoothstep(.40, .45, max(abs(p.x), abs(p.y))); base *= .55 + .9 * s; base = mix(base, vec3(.62, .42, .17) * (.7 + .5 * s2), rim * on * front); metal = rim * on * front; rough = mix(rough, .34, metal);
      ao = mix(1., .4, a); base = mix(base, vec3(.02), a * .8); glow = mix(vec3(.30, .84, 1.35), vT.rgb * 1.7, .35 + .4 * on) * a * (.62 + 1.1 * on) * (.88 + .12 * sin(uTime * 1.6 + vId));`,
  }), total)
  const threads = many(new CylinderGeometry(1, 1, 1, 5, 1, true), beam({ ...u }, 'float s = fract(vUv.y - uTime * .45 + vT.g); c = mix(vec3(.30, .84, 1.35), vec3(1.4, .7, .25), vT.a * .6) * vT.r * (.10 + 1.6 * pow(s, 9.));'), total)
  const list = []
  let c = 0
  kit.forEach((p) => {
    // Hung in a half ring over the piece, facing the visitor of this stop.
    const right = v(Math.cos(p.az), 0, -Math.sin(p.az)), up = v(-Math.sin(p.az) * Math.sin(p.el), Math.cos(p.el), -Math.cos(p.az) * Math.sin(p.el)), front = right.clone().cross(up)
    const wide = p.n > 6 ? [206, 2] : p.n > 3 ? [192, 18] : [174, 30]
    for (let i = 0; i < p.n; i++) {
      const a = ((wide[0] + ((wide[1] - wide[0]) * (i + 0.5)) / p.n) / 360) * TAU, R = p.r * (p.n > 6 ? 1.16 : 1.12)
      const off = right.clone().multiplyScalar(Math.cos(a) * R * 1.08).addScaledVector(up, Math.sin(a) * R * 0.94).addScaledVector(front, p.r * 0.14)
      list.push({ c: c++, k: p.k, i, off, a, size: p.r * (p.n > 8 ? 0.245 : p.n > 6 ? 0.29 : 0.34), on: 0, at: v(0, 0, 0), s: 0 })
    }
  })
  group.add(stones, threads)

  // The sparks, taken from the surface of each piece.
  const EACH = low ? 420 : 1300, points = new Float32Array(EACH * kit.length * 3), rand = new Float32Array(EACH * kit.length * 4), corner = v(0, 0, 0)
  kit.forEach((p, k) => {
    const meshes = []
    p.on.updateMatrixWorld(true)
    p.on.traverse((o) => { if (o.isMesh) { if (!o.matrixAutoUpdate) o.updateMatrixWorld(true); meshes.push(o) } })
    const count = meshes.reduce((n, m) => n + m.geometry.attributes.position.count, 0)
    for (let i = 0; i < EACH; i++) {
      let n = Math.floor(rnd(i, k + 1) * count), m = 0
      while (n >= meshes[m].geometry.attributes.position.count) n -= meshes[m++].geometry.attributes.position.count
      corner.fromBufferAttribute(meshes[m].geometry.attributes.position, n).applyMatrix4(meshes[m].matrixWorld)
      const a = (k * EACH + i)
      rand.set([rnd(i, k + 11), rnd(i, k + 21), rnd(i, k + 31), clamp((corner.y - p.box.min.y) / (p.box.max.y - p.box.min.y))], a * 4)
      points.set([corner.x - p.mid.x, corner.y - p.mid.y, corner.z - p.mid.z], a * 3)
    }
  })
  yield
  const cloud = new BufferGeometry()
  cloud.setAttribute('position', new BufferAttribute(points, 3))
  cloud.setAttribute('rand', new BufferAttribute(rand, 4))
  const sparks = new Points(cloud, new ShaderMaterial({
    uniforms: { uTime: shared.uTime, uSeat: { value: SEAT }, uFrom: { value: new Matrix4() }, uMid: { value: v(0, 0, 0) }, uT: { value: 0 }, uIn: { value: 0 }, uPx: { value: 900 }, uBack: { value: 0 } },
    transparent: true, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
    vertexShader: `attribute vec4 rand; uniform mat4 uFrom; uniform vec3 uMid, uSeat; uniform float uTime, uT, uIn, uPx, uBack; varying vec3 vC; ${noise}
      void main() {
        vec3 a = (uFrom * vec4(position, 1.)).xyz, b = uMid + position; float t, far = distance(a, b), fade;
        if (uIn > .5) { // gathers out of the dark for a piece that is about to appear
          t = clamp((uT * 1.5 - rand.w * .42 - rand.x * .08), 0., 1.); vec3 way = vec3(rand.x - .5, rand.y - .35, rand.z - .5); b = a; a += way * (.55 + .5 * rand.y); t = 1. - (1. - t) * (1. - t); fade = smoothstep(0., .25, t) * smoothstep(1., .86, t) * .8; b = mix(a, b, t);
        } else {
          t = clamp((uT * 1.62 - rand.w * .40 - rand.x * .20), 0., 1.); fade = smoothstep(.0, .06, t) * smoothstep(1., .93, t); t = t * t * (3. - 2. * t);
          // Round him, never through him: what belongs on his far side goes the long way.
          float side = sign(b.x - .001 + (rand.y - .5) * .04), hidden = uBack > 0. ? smoothstep(-.10, .12, b.z - uSeat.z) : smoothstep(.06, -.10, b.z - uSeat.z);
          vec3 c = mix(a, b, .5); c.x += side * (.10 + .20 * rand.y + .62 * hidden); c.y += (.10 + .22 * rand.z) * (1. - .4 * hidden); c.z += uBack > 0. ? 0. : .10 * rand.x;
          b = mix(mix(a, c, t), mix(c, b, t), t);
        }
        vec3 q = b * 3.4 + rand.xyz * 5.; b += (vec3(vnoise(q + uTime * .5), vnoise(q + 7. + uTime * .5), vnoise(q + 13.)) - .5) * .11 * sin(3.1416 * t);
        vec4 e = modelViewMatrix * vec4(b, 1.); gl_Position = projectionMatrix * e; float flick = .55 + .45 * sin(uTime * 21. + rand.x * 90.);
        gl_PointSize = clamp(uPx * (.0032 + .0052 * rand.z * rand.z) / -e.z, 1.2, 9.); vC = mix(vec3(2.6, 1.0, .24), vec3(1.7, .34, .05), rand.y) * fade * flick;
      }`,
    fragmentShader: 'varying vec3 vC; void main() { vec2 q = gl_PointCoord * 2. - 1.; float d = dot(q, q); if (d > 1.) discard; gl_FragColor = vec4(vC * (1. - d) * (1. - d), 0.); }',
  }))
  sparks.frustumCulled = false
  sparks.renderOrder = 4
  group.add(sparks)
  const spark = sparks.material.uniforms
  // The burning edge runs over a piece from bottom to top, the way fire climbs.
  const edge = (u, centre, tall) => u.uWave.value.set(0, 1 / tall, 0, centre / tall - 0.5)
  let landed = -1

  // The crown lowers itself onto his head, wherever he looks.
  const worn = new Matrix4(), rest = v(0, 0, 0), size = v(1, 1, 1), way = new Quaternion(), turn = new Quaternion(), crown_ = kit[0]
  const crowned = (k) => {
    citadel.face.crown.updateWorldMatrix(true, false)
    worn.copy(citadel.face.crown.matrixWorld)
    worn.decompose(rest, way, size)
    worn.decompose(crown_.on.position, crown_.on.quaternion, crown_.on.scale)
    if (k <= 0) return
    // From where it hangs to where it is worn: first over his head, then straight down.
    const down = k * k * (3 - 2 * k), all = crown_.inner.children[0]
    rest.add(dir.set(0, 0.045, 0).applyQuaternion(way).multiply(size))
    crown_.hold.position.lerp(rest, down)
    crown_.hold.scale.setScalar(1.35 + (1 - 1.35) * down)
    turn.copy(all.quaternion).invert().premultiply(way)
    crown_.inner.quaternion.slerp(turn, down)
  }

  // What the pointer can take hold of: rows of balls along each piece, seen from where he sits.
  const grips = [
    [[0, 1.80, 0.02, 0.19]],
    [[0.24, 1.40, 0, 0.12], [0.36, 1.27, -0.03, 0.12], [0.47, 1.16, -0.05, 0.12], [0.58, 1.20, 0.10, 0.12], [0.63, 1.23, 0.25, 0.11]],
    [[0, 1.36, 0.08, 0.20], [0, 1.22, 0.10, 0.20]],
    [[0, 1.02, 0.10, 0.17], [-0.12, 1.00, 0.10, 0.13], [0.12, 1.00, 0.10, 0.13]],
    [...[-1, 1].flatMap((s) => [[0.13 * s, 0.88, 0.22, 0.12], [0.16 * s, 0.86, 0.40, 0.13], [0.18 * s, 0.66, 0.46, 0.13], [0.18 * s, 0.46, 0.48, 0.13], [0.18 * s, 0.28, 0.52, 0.14]])],
    [[-0.36, 1.36, -0.05, 0.17], [-0.55, 1.05, 0, 0.17], [-0.62, 0.85, 0, 0.20], [0.70, 0.90, -0.05, 0.18], [0, 1.52, -0.04, 0.16]],
  ].map((row) => row.map(([x, y, z, r]) => ({ at: v(x, y, z).add(SEAT), r })))
  // Where the name of a piece stands
  const spots = [[-0.36, 1.90, 0.12], [0.50, 1.06, 0.12], [0, 1.24, 0.24], [0, 0.93, 0.26], [0, 0.60, 0.62], [-0.62, 0.86, 0.10]].map((p) => v(...p).add(SEAT))
  const dir = v(0, 0, 0)
  const axis = v(0, 1, 0)
  const flat = v(0, 0, 0)
  return {
    group, kit, list, sparks, onLand: null, spots,
    pick: -1, // the piece that is lit, while the visitor chooses
    // Which piece a line of sight meets: the one it passes closest to the middle of.
    under(ray) {
      let best = -1, least = 1
      grips.forEach((row, k) => row.forEach(({ at, r }) => { const d = ray.distanceToPoint(at) / r + (k === 5 ? 0.25 : 0); if (d < least) { least = d; best = k } }))
      return best
    },
    // x: which set the visitor is at, counted from 0, with everything in between.
    tick(time, dt, x, eye, still) {
      kit.forEach((p, k) => {
        const first = p.name === 'crown', seen = smooth(k - 0.44, k - 0.10, x), left = first ? (x < k + 0.62 ? 0 : 1) : smooth(k + 0.10, k + 0.42, x), put = first ? left : smooth(k + 0.30, k + 0.62, x)
        const tall = p.box.max.y - p.box.min.y
        p.seen = seen * (1 - left)
        // While he chooses, the piece under the pointer shines, and the others step back.
        const choosing = smooth(kit.length - 0.6, kit.length - 0.1, x), mine = this.pick === k
        p.lit = (p.lit ?? 0) + ((mine ? choosing : 0) - (p.lit ?? 0)) * Math.min(1, dt * 9)
        worn_[k].uLit.value.set(p.tint.r, p.tint.g, p.tint.b).multiplyScalar(p.lit)
        worn_[k].uHush.value += ((this.pick >= 0 && !mine ? 1 - 0.45 * choosing : 1) - worn_[k].uHush.value) * Math.min(1, dt * 7)
        // On him: glowing at first, then cold
        p.on.visible = put > 0.001
        if (p.on.visible) for (const [m, real] of p.from) m.matrix.copy(real.matrixWorld)
        if (p.on.visible) { worn_[k].uGone.value = 1 - put; worn_[k].uHeat.value = 0.02 + 0.24 * (1 - smooth(k + 0.40, k + 0.80, x)) ** 1.6; worn_[k].uRunes.value = 1; edge(worn_[k], p.mid.y, tall) }
        p.hold.visible = p.seen > 0.001 || (seen > 0 && left < 1)
        if (first && !p.hold.visible) crowned(0)
        if (!p.hold.visible) return
        if (!p.held) { p.spin += (p.push + (still ? 0 : 0.16 * p.seen)) * dt; p.push *= Math.exp(-dt * 2) }
        p.hold.position.copy(p.float)
        p.hold.position.y += (left - (1 - seen)) * (first ? 0 : 0.05) + (still ? 0 : Math.sin(time * 0.9 + k) * 0.012)
        p.inner.rotation.set(still ? 0 : Math.sin(time * 0.5 + k) * 0.05, p.name === 'cape' ? Math.PI + p.az + Math.sin(time * 0.24) * (still ? 0 : 0.34) + p.push * 0.4 : p.spin + 0.25, 0)
        p.hold.scale.setScalar(first ? 1.35 : 1.06)
        if (first) crowned(clamp((x - k - 0.10) / 0.46))
        own[k].uGone.value = Math.max(1 - seen, left)
        own[k].uHeat.value = 0.02 + 0.20 * Math.max(1 - seen, smooth(0, 0.7, left))
        own[k].uRunes.value = 1
        edge(own[k], p.hold.position.y, tall * p.hold.scale.x)
      })
      // One cloud of sparks at a time: on its way to him, or gathering for the next piece
      const n = Math.max(0, Math.floor(x)), f = x - n, going = x >= 1 && f > 0.08 && f < 0.66 && n < kit.length, coming = !going && Math.ceil(x) < kit.length && x - Math.ceil(x) > -0.48 && x - Math.ceil(x) < -0.06
      sparks.visible = !still && (going || coming)
      if (sparks.visible) {
        const p = kit[going ? n : Math.ceil(x)]
        cloud.setDrawRange(p.k * EACH, EACH)
        p.hold.updateMatrixWorld(true)
        spark.uFrom.value.copy(p.inner.matrixWorld)
        spark.uMid.value.copy(p.mid)
        spark.uIn.value = going ? 0 : 1
        spark.uBack.value = 0
        spark.uT.value = going ? clamp((f - 0.08) / 0.58) : clamp((x - Math.ceil(x) + 0.48) / 0.42)
      }
      const on = Math.floor(x + 0.42)
      if (on !== landed) { if (on > landed && on > 0 && on <= kit.length) this.onLand?.(on - 1); landed = on }
      for (const s of list) {
        const p = kit[s.k]
        s.s = smooth(s.k - 0.30 + s.i * 0.012, s.k - 0.02, x) * (1 - smooth(s.k + 0.04, s.k + 0.24 + s.i * 0.010, x))
        s.on += ((s.i === p.chosen ? 1 : 0) - s.on) * Math.min(1, dt * 7)
        const bob = still ? 0 : Math.sin(time * 0.8 + s.c * 1.9) * 0.014
        s.at.copy(p.hold.position).addScaledVector(s.off, s.s * (1 - s.on * 0.05)).addScaledVector(flat.copy(eye).sub(p.hold.position).normalize(), s.on * p.r * 0.28 * s.s)
        s.at.y += bob
        const size = Math.max(0.00001, s.size * s.s * (1 + 0.20 * s.on))
        stones.userData.put(s.c, (b) => { b.position.copy(s.at); b.lookAt(eye); b.rotateY((still ? 0 : Math.sin(time * 0.55 + s.c) * 0.10) - Math.cos(s.a) * 0.22); b.rotateX(Math.sin(s.a) * 0.10); b.scale.setScalar(size) })
        stones.userData.tone(s.c, p.tint.r, p.tint.g, p.tint.b, s.on)
        dir.copy(s.at).sub(p.hold.position)
        const len = Math.max(0.0001, dir.length() - s.size * 0.5)
        threads.userData.put(s.c, (b) => { b.position.copy(p.hold.position).addScaledVector(dir.normalize(), len / 2); b.quaternion.setFromUnitVectors(axis, dir); b.scale.set(p.r * 0.0045, len * Math.min(1, s.s * 1.0001) + 0.00001, p.r * 0.0045) })
        threads.userData.tone(s.c, s.s * (0.5 + 0.8 * s.on), (s.c * 0.37) % 1, 0, s.on)
      }
    },
  }
}
