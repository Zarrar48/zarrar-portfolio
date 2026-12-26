import { CylinderGeometry, DoubleSide, Group, Mesh, PlaneGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { craft, createFire } from './carve'
import { sculpted } from './citadel'
import { rnd, v } from './kit'
import { SEAT } from './reign'
import { createSmithy } from './smithy'

// What stands around the king: his throne on three steps, two wolves of stone that watch
// over the way up to it, fires, and banners at the edge of the rock. The shapes are
// sculpted in tools/figure/court.mjs.
// Where the fires burn: beside the throne, and at both sides of the way
const FIRES = [[-2.30, 0, -14.35], [4.05, 0, -13.55], [-3.6, 0, -1.7], [3.6, 0, -1.7]]
const FLAGS = [[-5.0, -4.6], [5.0, -4.6]]
const RIM = 1.34

export function createCourt(models, citadel, shared, carved, low) {
  const group = new Group()
  const { uCourt: fires, uHush: hush } = citadel.uniforms // how much the fires light, and how much of it all is seen
  const uniforms = { ...citadel.uniforms, uGone: { value: 0 }, uPalm: { value: 0 }, uRunes: { value: 1 } }
  const carving = sculpted(uniforms, { low, court: true }), stone = sculpted(uniforms, { low, rock: true, court: true })

  const throne = new Mesh(models.throne, carving)
  throne.add(new Mesh(models.boughs, carving), new Mesh(models.gems, carving))
  for (const k of [-1, 1]) { const m = new Mesh(models.warg, carving); m.position.set(k * 0.50, 1.0, 0.255); m.scale.setScalar(0.190); throne.add(m) } // the wolves at the ends of its arms
  throne.position.set(SEAT.x, SEAT.y, SEAT.z + 0.14)
  group.add(throne)
  for (const k of [-1, 1]) { const m = new Mesh(models.wolf, stone); m.position.set(k * 2.75, citadel.ground(k * 2.75, -8.9) - 0.03, -8.9); m.rotation.y = -k * 0.22; group.add(m) }
  for (const [x, , z] of FIRES) { const m = new Mesh(models.basket, carving); m.position.set(x, citadel.ground(x, z) - 0.02, z); m.rotation.y = x * 3; group.add(m) }
  const at = FIRES.map(([x, , z]) => [x, citadel.ground(x, z) + RIM, z])

  // Banners in the wind, on poles at the edge of the rock
  const cloth = (() => { const g = new PlaneGeometry(1.05, 3.3, low ? 5 : 10, low ? 14 : 30); g.translate(0.62, 3.05, 0); return g })()
  const poles = [], flags = []
  FLAGS.forEach(([x, z], i) => {
    const y = citadel.ground(x, z) - 0.3, turn = Math.atan2(-x, 6 - z) + (rnd(i, 4) - 0.5) * 0.3, place = (g) => g.rotateY(turn).translate(x, y, z)
    poles.push(...[new CylinderGeometry(0.035, 0.060, 5.4, low ? 7 : 11).translate(0, 2.7, 0), new CylinderGeometry(0.026, 0.026, 1.35, 6).rotateZ(Math.PI / 2).translate(0.56, 4.72, 0), new CylinderGeometry(0.004, 0.055, 0.30, 7).translate(0, 5.5, 0)].map(place))
    flags.push(place(cloth.clone()))
  })
  const near = /* glsl */ `for (int i = 0; i < 4; i++) { vec3 L = uCourt[i].xyz - vP; float d2 = dot(L, L); more += base * vec3(5.2, 2.2, .72) * uCourt[i].w * max(dot(N, L / sqrt(d2)) * .7 + .3, 0.) / (d2 + .5); } base *= uHush; more *= uHush; metal *= uHush;`
  // The corner of the smith, racks with shields, and the runner
  const smithy = createSmithy(citadel, shared, carved, fires, hush, near, low)
  group.add(...smithy.list)
  const fire = createFire(shared, [...at.map(([x, y, z]) => [x, y - 0.12, z, 0.62]), smithy.flame])
  group.add(fire.mesh)
  const banner = new Mesh(mergeGeometries(flags), craft({ ...shared, ...carved, uCourt: fires, uHush: hush }, /* glsl */ `if (dot(N, V) < 0.) N = -N; vec2 q = vUv * 2. - 1.; float end = .10 + .22 * abs(q.x), tear = vnoise(vec3(vUv.x * 26., 2., 1.)) * .035; if (vUv.y < end * .42 + tear) discard;
    float thread = sin(vUv.x * 520.) * sin(vUv.y * 1500.) * .5 + .5, fold = vnoise(vec3(vUv.x * 5., vUv.y * 2., 3.)); base = vec3(.020, .032, .072) * (.65 + .5 * fold + .2 * thread * close); rough = .94;
    // A border of gold thread, and the tree in the middle
    float side = abs(q.x), y_ = vUv.y * 3.3, gold = smoothstep(.02, .0, abs(side - .86) - .025) + smoothstep(.02, .0, abs(side - .74) - .008);
    vec2 t = vec2(side * .52, y_ - 1.25); float trunk = abs(t.x) - .035 * smoothstep(-.1, 1.5, 1.4 - t.y); float d = max(trunk, abs(t.y - .65) - .75);
    for (int i = 0; i < 4; i++) { float f = float(i), h = .45 + f * .30, w = .38 - .05 * f, c = h + .34 * pow(clamp(t.x / w, 0., 1.), .62); d = min(d, max(abs(t.y - c) - .016, t.x - w)); d = min(d, length(t - vec2(w, h + .34)) - .036); }
    for (int i = 0; i < 2; i++) { float f = float(i), w = .22 + .14 * f, c = -.06 - .02 * f - (.20 - .10 * f) * pow(clamp(t.x / w, 0., 1.), 1.6); d = min(d, max(abs(t.y - c) - .014, t.x - w)); }
    gold = clamp(gold + smoothstep(.012, -.004, d), 0., 1.); base = mix(base, vec3(.46, .29, .10) * (.55 + .6 * thread), gold); metal = gold * .55; rough = mix(rough, .45, gold); ${near}`, {
    extra: 'uniform vec4 uCourt[4]; uniform float uHush;', more: { side: DoubleSide },
    vary: 'float loose = 1. - uv.y; float t_ = uTime * 1.35 + position.x * .7 + position.z * .4; vec3 out_ = normal; p += out_ * (.16 * loose * sin(t_ - loose * 4.2) + .05 * loose * sin(t_ * 2.3 - loose * 9. + uv.x * 3.)); p.y += .05 * loose * loose * abs(sin(t_ * .8)); n = normalize(n + vec3(0., .5, 0.) * loose * cos(t_ - loose * 4.2));',
  }))
  banner.frustumCulled = false
  const pole = new Mesh(mergeGeometries(poles), craft({ ...shared, ...carved, uCourt: fires, uHush: hush }, `oak(vO * vec3(2., .8, 2.), vec3(0., 1., 0.), close, N, base, rough); base *= .8; ${near}`, { extra: 'uniform vec4 uCourt[4]; uniform float uHush;' }))
  group.add(pole, banner)

  // The arm of the left banner, where a raven can sit and look at the throne
  const [px, pz] = FLAGS[0], pole_ = Math.atan2(-px, 6 - pz) + (rnd(0, 4) - 0.5) * 0.3, arm = v(0.40, 4.75, 0).applyAxisAngle(v(0, 1, 0), pole_).add(v(px, citadel.ground(px, pz) - 0.3, pz))
  return {
    group, throne, fires, arm,
    // power: how brightly the fires burn, light: how much of the rest is seen, 0 to 1.
    tick(time, power, light, still) {
      hush.value = light
      fire.uniforms.uShow.value = power
      citadel.uniforms.uCoals.value = 0.35 + 0.65 * power
      at.forEach(([x, y, z], i) => { const f = still ? 0.9 : 0.84 + 0.10 * Math.sin(time * 9.1 + i * 4) * Math.sin(time * 5.7 + i * 2.3) + 0.06 * Math.sin(time * 14.3 + i); fires.value[i].set(x, y + 0.30, z, power * f) })
    },
  }
}
