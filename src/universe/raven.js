import { Group, Mesh, Quaternion, SphereGeometry, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { craft } from './carve'
import { ARM, coat, wing } from './plumage'
import { barkMaterial, limb } from './tree'

const v = (x, y, z) => new Vector3(x, y, z)
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const UP = v(0, 1, 0)
// A bump that rises, stays and falls again: from a to b, soft over s seconds.
const span = (t, a, b, s) => { const k = clamp(Math.min(t - a, b - t) / s, 0, 1); return k * k * (3 - 2 * k) }
// What it does when somebody plays with it, and how long that takes.
const tricks = { flap: 2.3, ruffle: 1.6, bow: 1.9, hop: 1.7, wink: 1.2 }

// The king's raven. It knows everything about this portfolio, and looks at
// whoever asks.
export function createRaven(models, citadel, shared, low) {
  const group = new Group()
  group.position.set(-2.55, 0, 0.9)
  const y = citadel.ground(-2.55, 0.9)
  const perch = 1.62 - y
  const material = barkMaterial(shared, low, v(0.36, 0.95, 1.55))
  material.uniforms.uFlow = { value: 0.7 }
  const branch = [
    limb([v(-1.0, -0.7, -0.6), v(-0.62, 0.45, -0.34), v(-0.34, perch - 0.16, -0.12), v(0.12, perch - 0.055, 0.02), v(0.62, perch + 0.06, 0.02), v(1.15, perch + 0.34, -0.12)], 0.20, 0.018, { along: low ? 60 : 110, around: low ? 12 : 20, seed: 3, flare: 0.6, ribs: 4 }),
    limb([v(-0.40, perch - 0.20, -0.14), v(-0.62, perch + 0.36, -0.30), v(-0.50, perch + 0.86, -0.42), v(-0.72, perch + 1.35, -0.62)], 0.075, 0.010, { along: 40, around: 9, seed: 8 }),
    limb([v(0.50, perch + 0.02, 0.02), v(0.74, perch - 0.14, 0.18), v(1.02, perch - 0.12, 0.34)], 0.030, 0.006, { along: 24, around: 7, seed: 5 }),
    limb([v(-0.55, perch + 0.55, -0.36), v(-0.28, perch + 0.86, -0.34), v(0.02, perch + 1.02, -0.46)], 0.030, 0.006, { along: 24, around: 7, seed: 6 }),
  ]
  const wood = new Mesh(mergeGeometries(branch), material)
  const bird = new Group()
  const home = perch + 0.005
  bird.position.set(0.10, home, 0.02)
  bird.scale.setScalar(1.35)
  const feathers = coat(models, low)
  const body = new Group(), plumes = new Mesh(feathers.body, citadel.steel), hackles = new Mesh(feathers.head, citadel.steel)
  body.add(new Mesh(models.raven, citadel.steel), plumes)
  const head = new Group()
  head.position.set(0, 0.345, 0.088)
  const jaw = new Mesh(models.ravenJaw, citadel.steel)
  head.add(new Mesh(models.ravenHead, citadel.steel), jaw, hackles)
  // Wet, dark eyes, and lids that close over them
  const eye = (out) => craft({ ...shared, ...citadel.uniforms, uLook: { value: out } }, /* glsl */ `vec3 q = normalize(vO), a = normalize(uLook); float d = dot(q, a), ring = smoothstep(.52, .60, d) * smoothstep(.90, .84, d); base = mix(vec3(.004), vec3(.16, .075, .022) * (.4 + 1.1 * vnoise(q * vec3(9., 16., 9.))), ring); rough = .06; glow = uRuneCol * ring * .012; float wet = pow(max(dot(reflect(-V, N), normalize(vec3(.3, .8, .5))), 0.), 90.); more += vec3(1.) * wet * .9;`, { extra: 'uniform vec3 uLook, uRuneCol;' })
  const lidShape = new SphereGeometry(0.0082, 14, 7, 0, Math.PI * 2, 0, Math.PI * 0.52), skin = craft({ ...shared, ...citadel.uniforms }, 'base = vec3(.030, .031, .034) * (.6 + .8 * vnoise(vO * 900.)); rough = .55;')
  const lids = [-1, 1].map((s) => {
    const out = v(s * 0.86, 0.10, 0.46).normalize(), ball = new Mesh(new SphereGeometry(0.0076, 20, 14), eye(out)), lid = new Mesh(lidShape, skin)
    ball.position.set(s * 0.0335, 0.046, 0.0320)
    lid.position.copy(ball.position)
    head.add(ball, lid)
    return { lid, open: new Quaternion().setFromUnitVectors(UP, v(s * -0.55, 0.62, -0.55).normalize()), shut: new Quaternion().setFromUnitVectors(UP, out), k: 0 }
  })
  // Wings that only show when it opens them
  const wings = [-1, 1].map((s) => {
    const [arm, hand] = wing(s), shoulder = new Group(), wrist = new Group()
    shoulder.position.set(s * 0.066, 0.262, 0.030)
    wrist.position.set(s * ARM, 0.004, 0.018)
    wrist.add(new Mesh(hand, citadel.steel))
    shoulder.add(new Mesh(arm, citadel.steel), wrist)
    shoulder.visible = false
    body.add(shoulder)
    return { s, shoulder, wrist }
  })
  bird.add(body, head)
  group.position.y = y
  group.add(wood, bird)

  const eyes = group.position.clone().add(v(0.10, perch + 0.50, 0.14))
  const want = { yaw: 0, tilt: 0, roll: 0 }
  let next = 0
  let talk = 0
  let blink = 2, shut = 0
  let act = null, since = 0, turn = 0
  return {
    group, bird, eyes, wood, feathers,
    say(seconds) { talk = Math.max(talk, seconds) },
    hush() { talk = 0 },
    get talking() { return talk > 0 },
    // Does a trick. Without a name it takes the next one. Gives back which one.
    trick(name) { const names = Object.keys(tricks); act = tricks[name] ? name : names[turn++ % names.length]; since = 0; return act },
    // look: where the visitor's pointer is, -1 to 1. facing: which way the bird faces.
    tick(time, dt, look, facing, still) {
      if (act) { since += dt; if (since > tricks[act] || still) act = null }
      const t = since, is = (name) => act === name
      const spread = is('flap') ? span(t, 0, 2.3, 0.28) : 0, puff = is('ruffle') ? span(t, 0, 1.6, 0.35) : 0, bow = is('bow') ? span(t, 0.05, 1.9, 0.45) : 0, wink = is('wink') ? span(t, 0.15, 0.95, 0.12) : 0
      const leap = is('hop') ? [0.15, 0.62, 1.09].reduce((y, a) => { const k = (t - a) / 0.38; return k > 0 && k < 1 ? 4 * k * (1 - k) : y }, 0) : 0, step = is('hop') ? Math.sin(clamp(t / 1.6, 0, 1) * Math.PI) : 0
      const beat = t * 15, flap = Math.sin(beat)
      const crouch = is('flap') ? span(t, 0, 0.3, 0.12) : 0, rise = is('flap') ? span(t, 0.35, 2.1, 0.5) : 0

      bird.rotation.y = facing - 0.62 + step * 0.35
      bird.position.set(0.10 + step * 0.10, home + leap * 0.055 + rise * (0.075 + 0.012 * Math.cos(beat)) - crouch * 0.012, 0.02)
      body.rotation.set((still ? 0 : Math.sin(time * 1.6) * 0.012) + bow * 0.50 - rise * 0.16, 0, puff * 0.05 * Math.sin(t * 46))
      body.position.y = -0.02 * bow
      plumes.scale.setScalar(1 + puff * 0.075 + 0.004 * Math.sin(time * 1.6))
      plumes.position.y = -0.016 * puff
      hackles.scale.setScalar(1 + puff * 0.13 + (talk > 0 ? 0.045 : 0))
      for (const { s, shoulder, wrist } of wings) {
        shoulder.visible = spread > 0.01
        if (!shoulder.visible) continue
        shoulder.scale.setScalar(0.35 + 0.65 * spread)
        shoulder.rotation.set(-0.25 + 0.16 * Math.cos(beat), s * (-0.10 + 1.15 * (1 - spread)), s * (0.25 + 0.62 * flap) * spread)
        wrist.rotation.set(0, s * (0.10 + 1.3 * (1 - spread) + 0.30 * Math.max(0, Math.cos(beat))), s * (-0.10 + 0.48 * Math.sin(beat - 1)))
      }

      talk = Math.max(0, talk - dt)
      next -= dt
      // Birds do not glide, they jerk.
      if (next <= 0 || Math.abs(clamp(0.62 + look.x * 0.75, -1, 1.3) - want.yaw) > 0.34) {
        next = 0.5 + Math.random() * 1.8
        want.yaw = clamp(0.62 + look.x * 0.75, -1, 1.3) + (Math.random() - 0.5) * 0.10
        want.tilt = clamp(-look.y * 0.35, -0.4, 0.4) + (Math.random() - 0.5) * 0.08
        want.roll = (Math.random() - 0.5) * (talk > 0 ? 0.42 : 0.24)
      }
      const k = still ? 1 : 1 - Math.exp(-dt * 15)
      head.rotation.set(head.rotation.x + (want.tilt + bow * 0.55 - head.rotation.x) * k, head.rotation.y + (want.yaw * (1 - bow) - head.rotation.y) * k, head.rotation.z + (want.roll + wink * 0.38 - head.rotation.z) * k, 'YXZ')
      const open = talk > 0 && !still ? Math.max(0, Math.sin(time * 15) * 0.5 + Math.sin(time * 23) * 0.5) * 0.36 : is('flap') ? 0.20 * spread : 0
      jaw.rotation.x += (open - jaw.rotation.x) * Math.min(1, dt * 26)
      head.position.set(0, 0.345 + (still ? 0 : Math.sin(time * 1.6) * 0.003 + (talk > 0 ? Math.sin(time * 7) * 0.004 : 0)) - bow * 0.115, 0.088 + bow * 0.125 - rise * 0.02)
      // It blinks, and it winks at whoever plays with it.
      blink -= dt
      if (blink < 0) { blink = 1.8 + Math.random() * 3.6; shut = 0.16 }
      shut = Math.max(0, shut - dt)
      lids.forEach((l, i) => { const to = still ? 0 : Math.max(shut > 0 ? 1 : 0, i === 0 ? wink : 0, bow > 0.6 ? 1 : 0); l.k += (to - l.k) * Math.min(1, dt * 30); l.lid.quaternion.slerpQuaternions(l.open, l.shut, l.k) })
    },
  }
}
