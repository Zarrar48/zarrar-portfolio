import { BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Group, Mesh, ShaderMaterial, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { bowlShape } from './beacon'
import { FLOOR } from './realm'
import { aurora } from './road'
import { createFire } from './carve'
import { noise } from './glsl'
import { many, piece, rnd, TAU, timbers, v } from './kit'
import { barkMaterial, bough, falling, foliage, limb } from './tree'

// Where everything stands: on a wide screen the tree spreads, on a tall one it
// grows up. The sizes in between lie in between. [wide, tall]
const spots = {
  realms: [[[-12.4, 1.5, 0.0], [-4.5, 3.9, 0.2]], [[-9.0, 6.1, -2.6], [-4.7, 8.7, -2.6]], [[-4.9, 10.0, -2.6], [-3.4, 13.8, -2.2]], [[0.3, 12.0, -3.8], [0.6, 18.2, -4.0]], [[5.4, 10.0, -2.6], [3.9, 13.2, -2.2]], [[9.4, 6.1, -2.6], [4.8, 8.2, -2.8]], [[12.6, 1.5, 0.0], [4.6, 3.7, 0.0]]],
  fork: [[0.1, 4.9, -4.9], [0.1, 8.0, -4.9]],
  armoury: [[-7.0, -1.3, 0.6], [-3.5, -2.0, 5.2]],
  beacon: [[-3.4, -3.1, 2.7], [-0.6, -3.7, 6.0]],
  perch: [[-4.5, 4.5, -2.0], [-1.9, 7.6, -1.6]],
  bridge: [[[3.9, -0.02, 1.9], [3.6, -0.02, 3.0]], [[6.2, -0.10, 2.7], [5.3, -0.25, 4.0]], [[7.9, -0.55, 3.0], [5.7, -1.10, 5.6]], [[9.3, -1.25, 2.7], [4.5, -1.9, 7.2]]],
  room: [[15.0, 10.6], [6.6, 15.4]],
}

// The whole portfolio as one World Tree, around the ledge of the king: the realms
// in its crown, the forge and the armoury at its foot, the Bifrost at its side.
// wide: 1 on a wide screen, 0 on a tall one, or in between.
export function createAtlas(shared, carved, { rock, stone, forge, skills, dome, wide, low, projects }) {
  const group = new Group()
  const n = (x) => Math.max(5, Math.round(x * (low ? 0.55 : 1)))
  const mix = ([a, b]) => v(...a.map((x, i) => b[i] + (x - b[i]) * wide))
  const at = spots.realms.map(mix), size = (1.08 + 0.30 * wide) / 5 // of a realm
  const bark = barkMaterial(shared, low, v(0.36, 0.95, 1.55), { moss: 0.9, frost: 0.25 })
  bark.uniforms.uFlow = { value: 0.22 }
  const foot = v(0.1, 0.0, -4.7), fork = mix(spots.fork), tall = fork.y
  // Small rocks of their own for the armoury and the beacon.
  const isles = [mix(spots.armoury), mix(spots.beacon)], perch = mix(spots.perch)

  /* The tree */
  const list = [limb([foot.clone().add(v(0, -1.8, 0)), foot, foot.clone().lerp(fork, 0.45).add(v(0.36, 0, 0.14)), foot.clone().lerp(fork, 0.8).add(v(-0.2, 0, 0)), fork.clone().add(v(0, 0.6, 0))], 1.38, 0.72, { along: n(150), around: n(64), flare: 0.85, ribs: 9, seed: 2 })]
  const stems = []
  const fine = [{ count: 6, reach: 2.3, along: 20, around: 7, rise: 0.30 }, { count: 5, reach: 1.15, along: 8, around: 5, stems: 6, rise: 0.25 }]
  // One great branch for each realm. It bends under the weight and holds the stone from below.
  at.forEach((p, i) => {
    const out = Math.sign(p.x - fork.x) || 1, end = p.clone().add(v(0, (FLOOR - 4.6) * size, 0)), start = foot.clone().lerp(fork, [0.60, 0.80, 0.96, 1, 0.98, 0.84, 0.66][i]), far = Math.hypot(end.x - start.x, end.z - start.z)
    const pts = i === 3
      ? [start.clone().add(v(0, -0.8, 0)), start.clone().lerp(end, 0.35).add(v(-0.45, 0, 0.3)), start.clone().lerp(end, 0.72).add(v(0.35, 0, 0)), end]
      : [start.clone().add(v(-out * 0.2, -0.5, 0)), start.clone().lerp(end, 0.22).add(v(0, 0.10 * far * 0.5, 0.2)), start.clone().lerp(end, 0.52).add(v(0, -0.07 * far, 0.3)), start.clone().lerp(end, 0.85).add(v(0, -0.11 * far, 0.1)), end]
    bough(list, stems, pts, i === 3 ? 0.60 : 0.54, { r1: 0.15, low, seed: i * 1.7 + 1, id: i + 1, from: 0.20, along: 84, around: 18, flare: 0.55, ribs: 5, leaf: 0.44, levels: fine })
  })
  // The crown above, the raven's own branch, and roots that hold the rock.
  for (let i = 0; i < (low ? 6 : 10); i++) {
    const a = (i / (low ? 6 : 10)) * TAU + 0.5, r = 2.2 + 2.6 * wide + rnd(i, 4) * 1.6, top = fork.clone().add(v(Math.cos(a) * r, 1.6 + tall * 0.34 + rnd(i, 6) * tall * 0.42, Math.sin(a) * r * 0.75))
    bough(list, stems, [fork.clone().add(v(0, -0.9, 0)), fork.clone().lerp(top, 0.42).add(v(0, 0.6, 0)), fork.clone().lerp(top, 0.74).add(v(rnd(i, 8) - 0.5, 0.3, rnd(i, 9) - 0.5)), top], 0.34, { r1: 0.03, low, seed: i * 2.9 + 20, from: 0.30, along: 46, around: 12, leaf: 0.44, levels: fine })
  }
  const lean = foot.clone().lerp(fork, 0.52)
  bough(list, stems, [lean.clone().add(v(0.1, -0.5, 0)), lean.clone().lerp(perch, 0.35).add(v(0, 0.15, 0.3)), lean.clone().lerp(perch, 0.75).add(v(0, -0.12, 0.1)), perch.clone().add(v(0, -0.085, 0)), perch.clone().add(v(-0.8, 0.10, 0.25)), perch.clone().add(v(-1.5, 0.55, 0.3))], 0.26, { r1: 0.02, low, seed: 71, id: 9, from: 0.86, along: 70, around: 13, flare: 0.5, leaf: 0.40, levels: [{ count: 3, reach: 0.9, along: 8, around: 5, stems: 6 }] })
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * TAU + 0.2, c = Math.cos(a), s = Math.sin(a), wob = (k) => (rnd(i, k) - 0.5) * 1.1, deep = 4.4 + rnd(i, 8) * 3
    list.push(limb([foot.clone().add(v(c * 0.55, 1.5 + rnd(i, 9) * 0.5, s * 0.55)), foot.clone().add(v(c * 1.25, 0.72, s * 1.15)), foot.clone().add(v(c * 2.1, 0.22, s * 1.8)), foot.clone().add(v(c * 3.1, -0.35, s * 2.5)), foot.clone().add(v(c * 2.9 + wob(1), -1.9, s * 2.4 + wob(2))), foot.clone().add(v(c * 1.7 + wob(3), -deep * 0.7, s * 1.5 + wob(4))), foot.clone().add(v(c * 0.7 + wob(5), -deep, s * 0.6 + wob(6)))], 0.42, 0.015, { along: n(90), around: n(14), seed: i + 40, ribs: 4 }))
  }
  // Two long roots carry the small rocks.
  isles.forEach((p, i) => list.push(limb([foot.clone().add(v(-0.6, -1.2, 0.4)), foot.clone().lerp(p, 0.35).add(v(0, -1.8, 0)), foot.clone().lerp(p, 0.75).add(v(0, -1.6, 0)), p.clone().add(v(0, -0.95, 0)), p.clone().add(v(i ? 1.1 : -1.0, -0.45, 0.45)), p.clone().add(v(i ? 1.4 : -1.3, 0.35, 0.2))], 0.36, 0.02, { along: n(80), around: n(14), seed: i + 60, ribs: 4 })))
  const tree = new Mesh(mergeGeometries(list), bark)
  list.forEach((g) => g.dispose())
  const crown = foliage(shared, stems, { green: 0.52 })
  const drift = falling(shared, low ? 90 : 220, v(0, tall + 2.5, -2.2), v(5 + 6 * wide, tall * 0.9, 4.5), tall + 9)
  group.add(tree, crown, drift)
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

  /* The Bifrost, small: the oak road over northern light, and the first of its halls. */
  const path = new CatmullRomCurve3(spots.bridge.map(mix))
  const K = 70, pos = new Float32Array((K + 1) * 6), uv = new Float32Array((K + 1) * 4), idx = []
  for (let i = 0; i <= K; i++) {
    const t = i / K, p = path.getPoint(t), side = path.getTangent(t).cross(v(0, 1, 0)).normalize().multiplyScalar(0.56)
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
  const hall = dome.clone()
  const end = path.getPoint(1), way = path.getTangent(1)
  // Only its outside is seen from here.
  hall.getObjectsByProperty('name', 'hall').forEach((o) => o.removeFromParent())
  // The road hides a station while nobody is near it, and a copy would stay hidden.
  hall.traverse((o) => { o.visible = true; if (o.isMesh && !o.userData.bare) o.layers.enable(0) }) // its parts may have been out of sight
  hall.position.copy(end).addScaledVector(way, 0.85).add(v(0, -0.02, 0))
  hall.scale.setScalar(0.072 + 0.030 * wide)
  hall.rotation.set(0, Math.atan2(-way.x, -way.z), 0)
  group.add(ribbon, hall)

  // The names hang under the things they belong to, or stand over them.
  const pins = {
    top: v(0, 2.35, 0), services: forge.clone().add(v(0, 1.15, 0)), skills: rackAt.clone().add(v(0, 2.15, 0)), contact: beaconAt.clone().add(v(0, 1.75, 0)),
    experience: hall.position.clone().add(v(0, 1.55 + 0.45 * wide, 0)), guide: perch.clone().add(v(0, -0.22, 0)),
  }
  const under = new Set(['guide'])
  const names = projects.map((p, i) => { under.add(p.id); return at[i].clone().add(v(0, FLOOR * size - 0.32, 0)) })
  const room = mix([[...spots.room[0], 0], [...spots.room[1], 0]]), high = at[3].y + 3.1, deep = isles[1].y - 1.2 - 1.9 * wide
  return {
    group, at, size, pins, names, under, wide, perch, crown, bark, foot, fork,
    centre: v(0.15, (high + deep) / 2, -1.2), room: [room.x, room.y],
    // Shakes the tree: the leaves tremble, and some let go.
    shake(k = 1) { gust = Math.min(1.6, gust + k) },
    // place: which branch carries light now.
    tick(dt, place, tint, still) {
      fire.uniforms.uShow.value = 1
      gust *= Math.exp(-dt * 0.75)
      crown.material.uniforms.uGust.value = still ? 0 : gust
      drift.visible = !still
      drift.material.uniforms.uMuch.value = Math.min(1, 0.10 + gust * 0.8)
      const b = bark.uniforms, id = place === 'guide' ? 9 : projects.findIndex((p) => p.id === place) + 1
      if (id > 0 && b.uLit.value !== id && b.uLitK.value < 0.05) { b.uLit.value = id; lit.set(tint); b.uLitCol.value.set(lit.r, lit.g, lit.b).multiplyScalar(1.7) }
      b.uLitK.value += ((id > 0 && b.uLit.value === id ? 1 : 0) - b.uLitK.value) * (1 - Math.exp(-dt * 7))
    },
    dispose() { for (const m of [tree, crown, drift, bowl, ribbon, fire.mesh, tablets, rack.children[0]]) { m.geometry.dispose(); m.material.dispose() } },
  }
}
