import { BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Group, Mesh, ShaderMaterial, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { bowlShape } from './beacon'
import { FLOOR } from './realm'
import { SEAT } from './reign'
import { aurora } from './road'
import { createFire } from './carve'
import { noise } from './glsl'
import { many, piece, rnd, timbers, v } from './kit'
import { createPath, legsOf } from './path'
import { barkMaterial, bough, createTree, falling, FOOT, growTree, heart, limb } from './tree'
import { canopy } from './worldtree'

// Where everything stands: on a wide screen the tree spreads, on a tall one it
// grows up. The sizes in between lie in between. [wide, tall]
const spots = {
  realms: [
    [[-16.4, -0.1, -4.5], [-4.4, 5.4, -8.0]], [[-14.2, 3.9, -8.0], [-4.9, 9.0, -10.5]], [[-10.4, 7.0, -12.0], [-4.4, 12.6, -13.0]], [[-5.5, 9.2, -16.0], [-2.9, 16.2, -15.5]], [[0.0, 10.4, -19.5], [0.8, 19.7, -17.5]],
    [[5.5, 9.2, -16.0], [3.8, 15.9, -15.5]], [[10.4, 7.0, -12.0], [4.9, 12.3, -13.0]], [[14.2, 3.9, -8.0], [5.0, 8.7, -10.5]], [[16.4, -0.1, -4.5], [4.6, 5.1, -8.0]],
  ],
  foot: [[0, 0, -28.0], [0.1, 0, -26.0]],
  armoury: [[-8.6, -1.9, 2.0], [-4.4, -1.3, 3.2]],
  beacon: [[-4.4, -3.3, 4.6], [-4.2, -2.6, 6.2]],
  perch: [[-7.6, 3.0, -6.5], [-0.9, 8.6, -12.5]],
  bridge: [[[6.9, -0.02, 0.6], [5.1, -0.03, 5.6]], [[8.2, -0.25, 1.0], [4.9, -0.12, 6.8]], [[9.6, -0.9, 1.9], [3.6, -0.40, 7.9]], [[12.5, -2.2, 3.1], [1.4, -0.80, 7.9]], [[15.2, -3.7, 3.9], [-0.9, -1.20, 7.2]]],
  room: [[16.8, 12.3], [6.8, 17.0]],
}

// The whole portfolio as one World Tree, round the ledge of the king. It is the tree that
// stands in the world, made by the same hands (tree.js, wood.js, path.js), only closer
// together: the same trunk, boughs, cradles and bridges, with every realm in its place.
// wide: 1 on a wide screen, 0 on a tall one, or in between.
export function* createAtlas(shared, sky, carved, { rock, stone, forge, skills, stations, wide, low, projects, rims, leaves }) {
  const group = new Group(), grown = new Group()
  const mix = ([a, b]) => v(...a.map((x, i) => b[i] + (x - b[i]) * wide))
  const at = spots.realms.map(mix), size = (1.08 + 0.30 * wide) / 5 // of a realm
  // The great tree is seen from the land of the king, which lies on its other side: here it is
  // turned round, and one unit of it is `size`.
  const W = (p) => v(-p.x / size, p.y / size, -p.z / size), foot = mix(spots.foot), F = W(foot), worldAt = at.map(W)
  grown.rotation.y = Math.PI
  grown.scale.setScalar(size)
  group.add(grown)
  const bark = barkMaterial(shared, low, v(0.36, 0.95, 1.55), { moss: 0.72, frost: 0.30, tone: 1.35, relief: 1.4, fine: 1 / size })
  bark.uniforms.uFlow = { value: 0.22 }

  /* The tree. It stands in the sea behind the rock. */
  const k = 0.40, SEA = -11.3 / size, fork = worldAt[4].y + 7.5, slope = (fork - SEA) / 152
  const Y = (y) => (y < 46 ? SEA + (y + 106) * slope : fork + (y - 46) * 0.27), back = (y) => (y < fork ? (y - SEA) / slope - 106 : 46 + (y - fork) / 0.27)
  const put = (p) => v(F.x + (p.x - FOOT.x) * k, Y(p.y), F.z + (p.z - FOOT.z) * k), middle = (y) => put(heart(back(y)))
  const wood = yield* growTree(worldAt, true, { heart: middle, put, k, thick: (far) => 1.7 + far * 0.018 })
  const legs = legsOf(worldAt, rims, [W(v(-6.3, 0.02, -8)), v(1, 0, -0.1).normalize()]), near = yield* createTree(shared, worldAt, legs, true, wood, bark), path = yield* createPath(shared, legs, true)
  near.group.remove(near.drift)
  grown.add(near.group, path.group)
  // The crown: over the realms and behind them, never before them
  const list = [wood.core, ...wood.strands.map((s) => s.made), ...wood.ways.map((s) => s.made)], stems = []
  const clear = (p, r = 0) => worldAt.every((q) => p.z > q.z + 9 + r || Math.abs(p.x - q.x) > 9 + r * 0.6 || p.y > q.y + 12.5 + r * 0.6) && (p.y > fork - 8 || p.z > F.z - 6)
  for (const [i, s] of wood.strands.entries()) { bough(list, stems, s.pts, s.thick, { made: s.made, size: s.size, low, seed: i * 2.3 + 1, from: 0.66, leaf: 4.6, free: clear, levels: [{ count: 12, reach: 19, along: 12, around: 7, rise: 0.16 }, { count: 8, reach: 10, along: 6, around: 5, rise: 0.20, stems: low ? 7 : 11 }] }); yield }
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4 + 0.5, p = middle(fork + 2 + i * 1.6), d = v(Math.sin(a), 0, Math.cos(a)), r = 24 - i * 2
    bough(list, stems, [p, p.clone().addScaledVector(d, r * 0.3).add(v(0, 4, 0)), p.clone().addScaledVector(d, r * 0.7).add(v(0, 8, 0)), p.clone().addScaledVector(d, r).add(v(0, 10, 0))], 1.4, { r1: 0.15, low, onto: wood.trunk, seed: i * 3.1 + 40, from: 0.20, along: 24, around: 8, leaf: 4.4, free: clear, levels: [{ count: 11, reach: 15, along: 10, around: 5, rise: 0.22 }, { count: 8, reach: 9, along: 6, around: 4, rise: 0.26, stems: low ? 7 : 11 }] })
    yield
  }
  // The raven has a bough of its own, and two more carry the small rocks. A root holds the king's.
  const isles = [mix(spots.armoury), mix(spots.beacon)], perch = mix(spots.perch), own = (p) => W(v(...p)), m = (p, x, y, z) => W(p.clone().add(v(x, y, z)))
  const from = (y) => middle(y / size)
  bough(list, stems, [from(perch.y - 3.2), m(foot.clone().lerp(perch, 0.40), perch.x * 0.42, -0.6, 0), m(foot.clone().lerp(perch, 0.76), perch.x * 0.24, perch.y * 0.66 - perch.y * 0.76, 0), m(perch, 0, -0.085, 0), m(perch, -0.8, 0.10, 0.25), m(perch, -1.5, 0.55, 0.3)], 1.7, { r1: 0.08, low: false, id: 20, onto: wood.trunk, seed: 71, from: 0.90, along: 64, around: 13, leaf: 2.2, tile: 2.6, levels: [{ count: 3, reach: 3.4, along: 8, around: 5, stems: 4 }] })
  const grip = limb([from(-6), own([-0.6, -6.6, -21]), own([-1.0, -5.6, -15]), own([-1.4, -5.0, -8]), own([-1.6, -4.4, -2]), own([-1.4, -3.6, 1.5])], 3.4, 1.0, { along: 60, around: 18, seed: 5, ribs: 5, onto: wood.trunk, tile: 3 }), under_ = [grip.userData.limb]
  isles.forEach((p, i) => list.push(limb([own([-1.2, -5.6, i ? -9 : -12]), own([p.x * 0.45 - (i ? 0.2 : 0.8), -5.4 + (p.y + 2) * 0.4, -5 + i * 2]), m(p, i ? 0.2 : 0.9, -1.9, -3), m(p, 0, -1.10, 0), m(p, i ? 1.0 : -0.9, -0.55, 0.75), m(p, i ? 1.3 : -1.2, 0.30, 0.5)], 1.9, 0.12, { along: 54, around: 14, seed: i + 60, ribs: 4, onto: under_, tile: 2.6 })))
  list.push(grip)
  yield
  const tree = new Mesh(mergeGeometries(list), bark), crown = canopy({ ...shared, ...sky.uniforms }, stems, middle(fork + 4), v(46, 22, 40), 5, 2.3)
  list.forEach((g) => g.dispose())
  crown.material.uniforms.map.value = leaves
  for (const o of [tree, crown]) o.frustumCulled = false
  crown.userData.bare = crown.userData.whole = true
  grown.add(tree, crown)
  yield
  const tall = fork * size, drift = falling(shared, low ? 90 : 220, v(0, tall + 1.5, -12), v(5 + 7 * wide, tall * 0.9, 9), tall + 9)
  group.add(drift)
  const leafy = [crown, ...near.parts.filter((o) => o.material !== bark)]
  let gust = 0
  const lit = new Color()

  /* At the foot of the tree */
  const [rackAt, beaconAt] = isles
  isles.forEach((p, i) => { const m = new Mesh(rock, stone); m.scale.set(1.55, 0.95, 1.35); m.rotation.y = i ? 2.2 : 0.5; m.position.copy(p).add(v(0, -0.42, 0)); group.add(m) })
  const u = { ...shared, ...carved, uTint: { value: new Color('#ffb35c') }, uGrow: { value: 1 }, uScale: { value: 0.35 }, uBurn: { value: 0.8 }, uFire: { value: [beaconAt.clone().add(v(0, 0.95, 0)), beaconAt.clone().add(v(0, 0.95, 0))] } }
  // The armoury: an oak rack with one rune tablet for each group of skills.
  const rack = new Group()
  rack.add(timbers(u, [[-0.62, 0.62, 0, 0.12, 1.3, 0.13, 1, 1, 1], [0.62, 0.62, 0, 0.12, 1.3, 0.13, 1, 1, 1], [0, 1.18, 0, 1.6, 0.11, 0.12, 0, 1], [0, 0.66, 0, 1.3, 0.07, 0.10, 0], [0, 0.14, 0, 1.4, 0.08, 0.16, 0]]))
  const tablets = many(new BoxGeometry(1, 1, 1), piece(u, 'rock(vO * 2. + vT.a * 9., .3, N, base, rough); base *= .9; vec2 q = vO.xy / vS.x; float k = smoothstep(.09, .05, rune(q * 1.5, floor(vT.a * 11.))); base *= 1. - k * .6; glow = vT.rgb * k * 1.9;'), 6)
  skills.slice(0, 6).forEach((s, i) => { const c = new Color(s.colour); tablets.userData.size(i, 0.27, 0.36, 0.07); tablets.userData.tone(i, c.r, c.g, c.b, (i + 0.5) / 11); tablets.userData.put(i, (o) => { o.position.set((i % 3 - 1) * 0.36, i < 3 ? 0.90 : 0.40, 0.03); o.rotation.x = -0.08; o.scale.set(0.27, 0.36, 0.07) }) })
  rack.add(tablets)
  rack.position.copy(rackAt)
  rack.rotation.y = 0.35
  rack.scale.setScalar(1.6)
  // The beacon: a bowl of fire on a carved foot.
  const bowl = new Mesh(bowlShape(), piece(u, 'bronze(vO * 2.4, .6, N, base, rough, metal); glow = vec3(2.2, .60, .09) * smoothstep(.78, .92, vO.y) * step(length(vO.xz), .30);'))
  bowl.position.copy(beaconAt)
  const fire = createFire(shared, [[beaconAt.x, beaconAt.y + 0.88, beaconAt.z, 0.95]])
  group.add(rack, bowl, fire.mesh)

  /* The Bifrost, small: the oak road over northern light, with its halls. */
  const path_ = new CatmullRomCurve3(spots.bridge.map(mix))
  const K = 70, pos = new Float32Array((K + 1) * 6), uv = new Float32Array((K + 1) * 4), idx = []
  for (let i = 0; i <= K; i++) {
    const t = i / K, p = path_.getPoint(t), side = path_.getTangent(t).cross(v(0, 1, 0)).normalize().multiplyScalar(0.60)
    pos.set([p.x - side.x, p.y, p.z - side.z, p.x + side.x, p.y, p.z + side.z], i * 6)
    uv.set([0, t, 1, t], i * 4)
    if (i < K) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3)
  }
  const strip = new BufferGeometry()
  strip.setAttribute('position', new BufferAttribute(pos, 3))
  strip.setAttribute('uv', new BufferAttribute(uv, 2))
  strip.setIndex(idx)
  const ribbon = new Mesh(strip, new ShaderMaterial({
    uniforms: { ...shared }, side: DoubleSide,
    vertexShader: 'varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec2 vUv; varying vec3 vP; uniform float uTime; ${noise} ${aurora} void main() {
      float x = abs(vUv.x * 2. - 1.), s = vUv.y * 34., i = floor(s), f = abs(fract(s) - .5), grain = fbm3(vec3(vUv.x * 3., s * 9., i * 7.)), curb = smoothstep(.80, .84, x), gap = smoothstep(.43, .49, f) * (1. - curb), snow = smoothstep(.54, .64, fbm3(vec3(vUv.x * 2.2, vUv.y * 9., 4.)) + .10 * smoothstep(.3, .9, x));
      vec3 wood = mix(vec3(.050, .034, .022), vec3(.150, .102, .062), grain) * (.65 + .6 * fract(sin(i * 12.9) * 43758.5)); wood = mix(wood, vec3(.17, .118, .070) * (.5 + .8 * vnoise(vec3(s * 3., x * 9., 2.))), curb);
      vec3 light = hue(vUv.y * 1.6 - uTime * .03) * (.45 + .55 * pow(.5 + .5 * sin(vUv.y * 9. - uTime * .9), 3.)); wood = mix(wood * 1.5, vec3(.30, .33, .38) * (.7 + .5 * grain), snow * .85); vec3 c = mix(wood, wood * .12 + light * .30, gap) + light * (.02 + .42 * smoothstep(.95, 1., x)); gl_FragColor = vec4(c, 1.); }`,
  }))
  // Its four halls, one after the other
  const halls = (wide > 0.35 ? [0.30, 0.53, 0.76, 0.99] : [0.44, 0.98]).map((t, i) => {
    const hall = stations[wide > 0.35 ? i : i * 3].clone(), p = path_.getPointAt(t), way = path_.getTangentAt(t)
    // Only its outside is seen from here.
    hall.getObjectsByProperty('name', 'hall').forEach((o) => o.removeFromParent())
    // The road hides a station while nobody is near it, and a copy would stay hidden.
    hall.traverse((o) => { o.visible = true; if (o.isMesh && !o.userData.bare) o.layers.enable(0) }) // its parts may have been out of sight
    hall.position.copy(p).add(v(0, -0.02, 0))
    hall.scale.setScalar(0.060 + 0.008 * wide)
    hall.rotation.set(0, Math.atan2(-way.x, -way.z), 0)
    return hall
  })
  // Where it begins: the wide landing on the rock, plank by plank, with a rail of beams
  const boards = Array.from({ length: 9 }, (_, i) => [3.34 + i * 0.45, -0.07 + rnd(i, 2) * 0.02, 0.7 + (rnd(i, 3) - 0.5) * 0.2, 0.43, 0.09, 10.0 + rnd(i, 4) * 0.5, 2])
  for (const z of [-3.6, -1.0, 1.9, 4.6]) boards.push([5.1, -0.22, z, 4.2, 0.20, 0.24, 0])
  for (const z of wide > 0.35 ? [-4.35, 5.75] : [-4.35]) { boards.push([5.2, 0.62, z, 4.0, 0.10, 0.12, 0, 1]); for (const x of [3.4, 5.2, 7.0]) boards.push([x, 0.32, z, 0.16, 0.86, 0.16, 1, 1, 1]) }
  for (const [a, b] of [[-4.3, -0.4], [1.7, 5.7]]) { boards.push([7.05, 0.62, (a + b) / 2, 0.12, 0.10, b - a, 2]); for (const z of [a, b]) boards.push([7.05, 0.32, z, 0.17, 0.90, 0.17, 1, 1, 1]) }
  const landing = timbers(u, boards)
  group.add(ribbon, ...halls, landing)

  // The names hang under the things they belong to, or stand over them.
  const pins = {
    top: v(SEAT.x, SEAT.y + 3.5, SEAT.z), services: forge.clone().add(v(0, 1.15, 0)), skills: rackAt.clone().add(v(0, 2.15, 0)), contact: beaconAt.clone().add(v(0, 1.75, 0)),
    experience: halls[wide > 0.35 ? 1 : 0].position.clone().add(v(0, 1.75 + 0.25 * wide, 0)), guide: perch.clone().add(v(0, -0.22, 0)),
  }
  const under = new Set(['guide'])
  const names = projects.map((p, i) => { under.add(p.id); return at[i].clone().add(v(0, FLOOR * size - 0.32, 0)) })
  const room = mix([[...spots.room[0], 0], [...spots.room[1], 0]]), high = tall + 4.6, deep = isles[1].y - 4.4 + 1.4 * wide
  return {
    group, at, size, pins, names, under, wide, perch, crown, bark, foot,
    centre: v(0.15, (high + deep) / 2, -7.5), room: [room.x, room.y],
    // Shakes the tree: the leaves tremble, and some let go.
    shake(k = 1) { gust = Math.min(1.6, gust + k) },
    // place: which branch carries light now.
    tick(dt, place, tint, still) {
      fire.uniforms.uShow.value = 1
      gust *= Math.exp(-dt * 0.75)
      for (const o of leafy) o.material.uniforms.uGust.value = still ? 0 : gust
      drift.visible = !still
      drift.material.uniforms.uMuch.value = Math.min(1, 0.10 + gust * 0.8)
      const b = bark.uniforms, id = place === 'guide' ? 9 : projects.findIndex((p) => p.id === place) + 1
      if (id > 0 && b.uLit.value !== id && b.uLitK.value < 0.05) { b.uLit.value = id; lit.set(tint); b.uLitCol.value.set(lit.r, lit.g, lit.b).multiplyScalar(0.5) }
      b.uLitK.value += ((id > 0 && b.uLit.value === id ? 1 : 0) - b.uLitK.value) * (1 - Math.exp(-dt * 7))
    },
    dispose() { grown.traverse((o) => { o.geometry?.dispose(); o.material?.dispose() }); for (const m of [drift, bowl, ribbon, landing, fire.mesh, tablets, rack.children[0]]) { m.geometry.dispose(); m.material.dispose() } },
  }
}
