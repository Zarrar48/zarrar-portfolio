import { Group, Mesh, Quaternion, SphereGeometry, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { beat, createBird, heave, keys, mutter, spring, lag } from './bird'
import { craft } from './carve'
import { coat } from './plumage'
import { barkMaterial, limb } from './tree'

const v = (x, y, z) => new Vector3(x, y, z)
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const any = (a, b) => a + Math.random() * (b - a)
const UP = v(0, 1, 0)
// What it does when somebody plays with it, and how long that takes.
const tricks = { flap: 3.0, ruffle: 2.2, bow: 2.7, hop: 2.0 }
// Beats a second when it flies on the spot, and when the beating starts and ends.
const RATE = 4.6, LIFT = 0.46, DOWN = 2.36
const HOPS = [0.22, 0.80, 1.36], AIR = 0.30
// Small things it does when nobody asks for anything, and how long they take.
const habits = { shift: 1.1, preen: 3.4, shake: 1.5, stretch: 2.6 }

// The king's raven. It knows everything about this portfolio, and looks at
// whoever asks.
export function* createRaven(models, citadel, shared, low) {
  const group = new Group()
  group.position.set(1.60, 0, -12.05) // at the king's left hand
  const y = citadel.ground(1.60, -12.05)
  const perch = 1.86 - y
  const material = barkMaterial(shared, low, v(0.36, 0.95, 1.55), { moss: 0.35, grain: 1.9, relief: 1.9 })
  const branch = [
    limb([v(-0.46, -0.55, -0.44), v(-0.56, 0.24, -0.40), v(-0.42, perch - 0.30, -0.24), v(-0.12, perch - 0.090, -0.01), v(0.12, perch - 0.055, 0.02), v(0.50, perch + 0.03, 0.02), v(0.88, perch + 0.24, -0.10)], 0.150, 0.016, { along: low ? 60 : 110, around: low ? 12 : 20, seed: 3, flare: 0.9, ribs: 4 }),
    limb([v(-0.47, perch - 0.26, -0.30), v(-0.66, perch + 0.26, -0.42), v(-0.52, perch + 0.72, -0.50), v(-0.68, perch + 1.12, -0.64)], 0.062, 0.009, { along: 40, around: 9, seed: 8 }),
    limb([v(0.42, perch + 0.00, 0.02), v(0.62, perch - 0.14, 0.16), v(0.84, perch - 0.13, 0.30)], 0.026, 0.006, { along: 24, around: 7, seed: 5 }),
    limb([v(-0.58, perch + 0.45, -0.46), v(-0.32, perch + 0.74, -0.42), v(-0.06, perch + 0.88, -0.52)], 0.026, 0.006, { along: 24, around: 7, seed: 6 }),
  ]
  const wood = new Mesh(mergeGeometries(branch), material)
  const home = perch + 0.005
  const feathers = yield* coat(models, low)
  yield
  const frame = createBird(models, citadel.steel.uniforms, feathers, low), { group: bird, head, jaw } = frame
  yield
  bird.position.set(0.10, home, 0.02)
  bird.scale.setScalar(1.35)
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
  group.position.y = y
  group.add(wood, bird)

  const eyes = group.position.clone().add(v(0.10, perch + 0.50, 0.14))
  // Everything that has weight
  const s = { lean: spring(2.6, 0.75), sway: spring(1.7, 0.7), low: spring(4.2, 0.62), yaw: spring(6.5, 0.92), pitch: spring(6, 0.9), roll: spring(5, 0.85), out: spring(5, 0.8), fan: spring(3, 0.7), tail: spring(3.4, 0.55), ruff: spring(3.2, 0.8), beak: spring(13, 0.8), turn: spring(3.4, 0.9) }
  const want = { yaw: 0.5, tilt: 0, roll: 0 }, syllables = mutter()
  let hold = 0, talk = 0, blink = 2, shut = 0, slow = 0.09
  let act = null, since = 0, turn = 0
  let habit = null, idle = 0, soon = 6, foot = 1, stand = 0, rest = 1, voice = null, was = 0
  return {
    group, bird, eyes, wood, feathers,
    say(seconds) { talk = Math.max(talk, seconds) },
    hush() { talk = 0 },
    // How loud its voice is at this moment, 0 to 1, or null when nothing is heard.
    hears(run) { voice = run },
    get talking() { return talk > 0 },
    // Does a trick. Without a name it takes the next one. Gives back which one.
    trick(name) { const names = Object.keys(tricks); act = tricks[name] ? name : names[turn++ % names.length]; since = 0; habit = null; return act },
    // look: where the visitor's pointer is, -1 to 1. facing: which way the bird faces.
    tick(time, dt, look, facing, still) {
      if (act) { since += dt; if (since > tricks[act] || still) act = null }
      const t = since, is = (name) => act === name
      const toward = clamp(0.62 + look.x * 0.75, -1, 1.3)

      // Now and then it does something of its own
      if (!act && !still && !habit && talk <= 0) { soon -= dt; if (soon < 0) { const names = Object.keys(habits); habit = names[Math.floor(Math.random() * names.length)]; idle = 0; soon = any(5, 11); if (habit === 'shift') foot = -foot } }
      if (habit) { idle += dt; if (idle > habits[habit] || talk > 0) habit = null }
      const does = (name) => habit === name, h = idle

      // Breath: quick after flying, slow at rest
      rest += ((is('flap') ? 0.2 : 1) - rest) * Math.min(1, dt * 0.5)
      const breath = still ? 0 : Math.sin(time * (3.2 - 1.3 * rest)) * (1.6 - 0.6 * rest)

      let lean = 0.010 * breath, sway = foot * 0.030, down = 0, x = 0, up = 0, open = 0, folds = [0, 0], legs = null, headPitch = 0, headYaw = null, headRoll = 0, out = 0, puff = 0.10 + 0.05 * breath, ruff = puff, twist = 0, phase = 0, fan = 0, tail = 0.02 * breath, beak = 0, steady = 0.7, gone = 0, stroke = null

      if (is('flap')) {
        // Crouches, throws the wings open, jumps into the first stroke, and settles again
        const n = (t - LIFT) * RATE, air = keys(t, [[LIFT, 0], [LIFT + 0.34, 1], [DOWN - 0.30, 0.85], [DOWN, 0]])
        open = keys(t, [[0.10, 0], [0.42, 1], [DOWN - 0.02, 1], [DOWN + 0.50, 0]])
        const strong = keys(t, [[LIFT - 0.10, 0], [LIFT + 0.05, 1], [DOWN - 0.55, 0.82], [DOWN - 0.10, 0.55], [DOWN + 0.12, 0]])
        stroke = beat(Math.max(0, n))
        down = keys(t, [[0, 0], [0.30, 0.046], [LIFT + 0.02, -0.004], [DOWN - 0.03, 0], [DOWN + 0.07, 0.040], [DOWN + 0.34, 0.006], [tricks.flap, 0]])
        up = air * (0.105 + 0.017 * heave(n) * strong) + 0.006 * Math.sin(t * 5.1) * air
        x = air * 0.014 * Math.sin(t * 3.7)
        lean = keys(t, [[0, 0], [0.28, 0.30], [LIFT + 0.1, -0.10], [LIFT + 0.4, -0.40], [DOWN - 0.35, -0.46], [DOWN, -0.10], [DOWN + 0.10, 0.20], [DOWN + 0.5, 0]]) + 0.035 * heave(n + 0.2) * strong
        sway = air * 0.05 * Math.sin(t * 3.7 + 1)
        fan = keys(t, [[0.2, 0], [LIFT, 0.7], [DOWN - 0.4, 0.8], [DOWN, 1], [DOWN + 0.5, 0]])
        tail = keys(t, [[0.1, 0], [LIFT, -0.35], [DOWN - 0.4, 0.30], [DOWN, 0.55], [DOWN + 0.16, -0.12], [DOWN + 0.5, 0]]) + 0.10 * heave(n) * strong
        folds = [0, 1].map((i) => ({ lift: 0.16 + (0.78 * stroke.lift + 0.06) * strong + (1 - strong) * 0.34 + (i ? 1 : -1) * 0.04 * Math.sin(t * 3.7), bend: mixTo(0.16, stroke.bend, strong), reach: stroke.reach * strong, tilt: 0.14 + 0.20 * stroke.speed * 0.5 * strong, speed: stroke.speed * strong, late: lag(n, 0.78 * strong) }))
        if (air > 0.02) legs = { swing: keys(t, [[LIFT, 0], [LIFT + 0.26, 0.62], [DOWN - 0.30, 0.42], [DOWN - 0.04, -0.12], [DOWN + 0.02, 0]]), y: up * 0 }
        puff = 0.02; ruff = 0; steady = 0.86; beak = keys(t, [[0.48, 0], [0.60, 1], [0.95, 0.7], [1.12, 0]]); headPitch = -0.10 * air
      } else if (is('ruffle')) {
        // Every feather rises, a shake runs down from the head, and all of it falls back
        const up_ = keys(t, [[0, 0.1], [0.42, 1], [1.30, 0.85], [2.05, 0.1]]), shake = keys(t, [[0.40, 0], [0.55, 1], [1.05, 0.85], [1.35, 0]])
        puff = up_; ruff = keys(t, [[0, 0.1], [0.30, 1], [1.10, 0.9], [1.80, 0.1]])
        twist = 0.26 * shake; phase = t * 58; headRoll = 0.34 * Math.sin(t * 58 + 1.2) * keys(t, [[0.30, 0], [0.45, 1], [0.95, 0.7], [1.15, 0]])
        lean = keys(t, [[0, 0], [0.40, 0.14], [1.3, 0.10], [1.9, 0]]); down = 0.012 * up_; fan = 0.8 * shake; tail = 0.16 * Math.sin(t * 34) * shake; steady = 0.2; headYaw = 0.1; headPitch = 0.14 * up_
        open = keys(t, [[0.35, 0], [0.55, 0.16], [1.1, 0.14], [1.5, 0]])
        folds = [0, 1].map((i) => ({ lift: -0.3 + 0.2 * Math.sin(t * 58 + i * 3), bend: 0.9 }))
        shut = Math.max(shut, shake > 0.4 ? 0.05 : 0)
      } else if (is('bow')) {
        // The way ravens greet: throat full, forward and low, tail wide, the call, and up
        const b = keys(t, [[0, 0], [0.30, -0.16], [0.95, 1], [2.02, 1], [2.60, 0]]), call = keys(t, [[1.20, 0], [1.34, 1], [1.85, 0.8], [2.0, 0]])
        lean = 0.62 * b - 0.04 * call; down = 0.030 * Math.max(0, b); headPitch = 0.62 * Math.max(0, b) - 0.34 * call; headYaw = toward * (1 - Math.max(0, b) * 0.85); out = 0.050 * Math.max(0, b) + 0.020 * call
        ruff = keys(t, [[0.2, 0.1], [0.8, 0.95], [2.0, 0.8], [2.6, 0.1]]); puff = 0.35 * Math.max(0, b); fan = 0.95 * Math.max(0, b); tail = 0.22 * Math.max(0, b) - 0.10 * call; steady = 0
        open = keys(t, [[0.55, 0], [1.0, 0.24], [1.9, 0.22], [2.4, 0]]); folds = [0, 1].map(() => ({ lift: -0.12, bend: 1.0 })); beak = 0.8 * call
        if (b > 0.7 && call < 0.2) shut = Math.max(shut, 0.03)
      } else if (is('hop')) {
        // Three hops with both feet: down, off, legs under it, down, and the knees give
        HOPS.forEach((a, i) => {
          const k = (t - a) / AIR, land = t - a - AIR
          if (k > 0 && k < 1) { up = 0.082 * 4 * k * (1 - k) * [1, 1, 0.8][i]; lean = 0.06 - 0.16 * k; legs = { swing: 0.55 * Math.sin(Math.PI * Math.min(1, k * 1.15)) - 0.22 * k * k }; tail = -0.30 + 0.75 * k; fan = 0.35; open = Math.max(open, 0.30 * Math.sin(Math.PI * k)) }
          if (t > a - 0.16 && t <= a) { const c = 1 - (a - t) / 0.16; down = Math.max(down, 0.036 * Math.sin(Math.PI * Math.min(1, 0.15 + c * 0.75))); lean = 0.20 * c }
          if (land > 0 && land < 0.30) { const g = Math.exp(-land * 13) * Math.sin(Math.min(1, land / 0.05) * 1.5708); down = Math.max(down, 0.040 * g); lean += 0.16 * g; tail = 0.45 * g }
        })
        const go = HOPS.reduce((sum, a) => sum + clamp((t - a) / AIR, 0, 1), 0)
        stand = go < 2 ? go : go < 2.001 ? 2 : 2 - 2 * (go - 2)
        folds = [0, 1].map(() => ({ lift: 0.2, bend: 0.8 }))
        steady = 0.45
      } else if (does('preen')) {
        // Turns round to its shoulder and draws the beak through the feathers
        const a = keys(h, [[0, 0], [0.45, 1], [2.9, 1], [3.3, 0]]), nib = Math.sin(h * 21) * keys(h, [[0.5, 0], [0.7, 1], [1.5, 0.2], [1.8, 1], [2.7, 0]])
        headYaw = foot * 2.0 * a + toward * (1 - a); headPitch = (0.62 + 0.09 * nib) * a; headRoll = foot * -0.30 * a; out = -0.012 * a; lean = -0.03 * a; sway = foot * -0.10 * a; puff = 0.1 + 0.35 * a; ruff = 0.3 * a; steady = 0; beak = Math.max(0, nib) * 0.35
        open = 0.10 * a; folds = [0, 1].map((i) => ({ lift: (i ? 1 : -1) === foot ? 0.1 : -0.4, bend: 1 }))
        if (a > 0.9) shut = Math.max(shut, 0.03)
      } else if (does('shake')) { const a = keys(h, [[0, 0], [0.25, 1], [0.75, 0.7], [1.2, 0]]); headRoll = 0.22 * Math.sin(h * 52) * a; ruff = 0.8 * a; tail = 0.20 * Math.sin(h * 30) * a; fan = 0.3 * a } else if (does('stretch')) {
        // One wing down and back, with the tail wide on that side
        const a = keys(h, [[0, 0], [0.8, 1], [1.7, 1], [2.5, 0]]); open = 0.72 * a; lean = 0.10 * a; sway = foot * 0.16 * a; fan = 0.7 * a; down = 0.010 * a; tail = 0.1 * a
        folds = [-1, 1].map((k) => (k === foot ? { lift: -0.62 * a, bend: 0.10, reach: -0.5 } : { shut: true }))
      } else if (does('shift')) { sway = foot * 0.030 + foot * -0.060 * (1 - keys(h, [[0, 0], [0.7, 1]])); down = 0.010 * Math.sin(Math.PI * clamp(h / 0.7, 0, 1)); tail = 0.12 * Math.sin(Math.PI * clamp(h / 0.5, 0, 1)) }

      // The voice moves the beak: as loud as it is heard, or in syllables without sound
      talk = Math.max(0, talk - dt)
      if (talk > 0 && !still) {
        const heard = voice?.(), loud = heard ?? syllables(dt)
        beak = Math.max(beak, loud); ruff = Math.max(ruff, 0.30 + 0.35 * loud); lean += 0.02 * loud; headPitch -= 0.05 * loud
      }

      // A bird's head keeps still, then jumps to the next thing. It does not glide.
      hold -= dt
      if (hold <= 0 || Math.abs(toward - want.yaw) > 0.40) {
        hold = Math.random() < 0.3 ? any(0.25, 0.6) : any(1.0, 3.2)
        const away = !act && talk <= 0 && Math.random() < 0.22
        want.yaw = toward + (away ? any(-0.9, 0.5) : any(-0.07, 0.07))
        want.tilt = clamp(-look.y * 0.35, -0.4, 0.4) + (away ? any(-0.2, 0.3) : any(-0.05, 0.05))
        want.roll = Math.random() < 0.35 ? any(-0.34, 0.34) : any(-0.07, 0.07)
        // With a big jump the lids close for a moment
        if (Math.abs(want.yaw - s.yaw.at) > 0.5) shut = Math.max(shut, 0.10)
      }
      const move = (spring_, goal) => (still ? spring_.set(goal) : spring_.to(goal, dt)), quick = Boolean(act)
      const tip = quick ? (s.lean.set(lean), lean) : move(s.lean, lean), side = move(s.sway, sway), sink = quick ? (s.low.set(down), down) : move(s.low, down)
      const facing_ = move(s.turn, facing - 0.62 + 0.16 * stand)
      bird.rotation.y = facing_
      bird.position.set(0.10 + 0.045 * stand, home + (legs || up ? up : 0), 0.02)
      frame.body({ lean: tip, sway: side, x: x / 1.35 - side * 0.045, y: -sink, z: -0.05 * Math.max(0, tip) - 0.03 * sink }, legs)
      const yaw = move(s.yaw, headYaw ?? want.yaw), pitch = move(s.pitch, want.tilt * (is('bow') ? 0 : 1) + headPitch), shaking = twist > 0.01 || does('shake')
      const roll = shaking ? s.roll.set(headRoll) : move(s.roll, habit ? headRoll : want.roll + headRoll)
      frame.look({ pitch, yaw, roll, still: steady * (1 - gone), x: 0, y: -move(s.out, out) * 0.9 - sink * 0.4 * steady, z: s.out.at })
      frame.feathers({ puff: Math.max(0, puff), ruff: Math.max(0, move(s.ruff, ruff)), twist, phase, fan: Math.max(0, move(s.fan, fan)), tail: act === 'ruffle' || does('shake') ? s.tail.set(tail) : move(s.tail, tail) })
      folds.forEach((f, i) => frame.wing(i, { open: f?.shut || !f ? 0 : open, ...(f || {}) }))
      jaw.rotation.x = move(s.beak, clamp(beak, 0, 1) * 0.34)

      // It blinks.
      blink -= dt
      if (blink < 0) { blink = Math.random() < 0.2 ? 0.35 : any(1.8, 5.4); shut = Math.max(shut, slow) }
      shut = Math.max(0, shut - dt)
      lids.forEach((l) => { const to = !still && shut > 0 ? 1 : 0; l.k += (to - l.k) * Math.min(1, dt * (to > l.k ? 34 : 17)); l.lid.quaternion.slerpQuaternions(l.open, l.shut, l.k) })
      was = time
    },
    get at() { return was },
  }
}
const mixTo = (a, b, t) => a + (b - a) * t
