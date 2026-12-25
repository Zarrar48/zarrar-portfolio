import { CatmullRomCurve3, Color, CylinderGeometry, Group, Matrix4, Mesh, Quaternion, Scene, SphereGeometry, TorusGeometry, Vector3, Vector4 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { beat, createBird, heave, keys, spring, lag } from './bird'
import { craft } from './carve'
import { clamp, ease, v } from './kit'

// The raven in the air, with a sealed scroll in its claws. It lives in front of
// the camera, so it can deliver from anywhere.
export function createCourier(models, citadel, shared, low, feathers) {
  const scene = new Scene()
  const own = { ...citadel.uniforms, uShadeK: { value: new Vector4(0, 0, 0, 0) }, uKeyDir: { value: v(0, 1, 0) }, uKeyCol: { value: new Color(3.4, 2.9, 2.4) }, uRimDir: { value: v(0, 1, 0) }, uRimCol: { value: new Color(2.2, 3.8, 5.2) }, uAmb: { value: new Color(0.7, 0.75, 0.85) }, uGone: { value: 0 }, uFireAt: { value: new Vector4() }, uPalm: { value: 0 } }
  const air = new Group() // moves with the camera
  const bird = new Group() // points where it flies
  const frame = createBird(models, own, feathers, low)
  frame.group.position.set(0, -0.22, 0)
  bird.add(frame.group)
  // The scroll: parchment on two turned rods, tied, with a wax seal.
  const paper = { ...shared, ...own }
  const skin = 'float f = fbm3(vO * 30.); base = mix(vec3(.38, .25, .12), vec3(.72, .56, .34), smoothstep(.2, .75, f)); base *= .8 + .4 * step(.25, fract((length(vO.yz) + .02) * 120.)); rough = .85;'
  const roll = new CylinderGeometry(0.032, 0.032, 0.24, 22, 1)
  const knobs = [-1, 1].flatMap((s) => [new CylinderGeometry(0.012, 0.012, 0.05, 12).translate(0, s * 0.14, 0), new SphereGeometry(0.019, 14, 10).translate(0, s * 0.166, 0)])
  const scroll = new Group()
  scroll.add(
    new Mesh(roll, craft(paper, skin)),
    new Mesh(mergeGeometries(knobs), craft(paper, 'oak(vO * 6., vec3(0., 1., 0.), 1., N, base, rough); base *= 1.2;')),
    new Mesh(new TorusGeometry(0.0335, 0.004, 8, 30).rotateX(Math.PI / 2), craft(paper, 'base = vec3(.42, .03, .02); rough = .6;')),
    new Mesh(new CylinderGeometry(0.020, 0.022, 0.009, 22).rotateX(Math.PI / 2).translate(0, 0, 0.036), craft(paper, 'float d = rune(vO.xy * 28., 4.); N = bend(N, slope(vO * 60., .3), .4); base = vec3(.50, .025, .018) * (1. - .5 * smoothstep(.10, .04, d)); rough = .32;')),
  )
  scroll.traverse((o) => { if (o.isMesh) o.frustumCulled = false })
  air.add(bird, scroll)
  scene.add(air)

  const DROP = 1.95, LAND = 2.75, END = 4.3
  let t = -1, done = null, told = false, path = null, side = 1, n = 0
  const at = v(0, 0, 0), next = v(0, 0, 0), face = new Matrix4(), turnTo = new Quaternion(), roll2 = new Quaternion(), fell = v(0, 0, 0), ahead = v(0, 0, 1), way = v(0, 0, 1)
  const claws = v(0, 0, 0), viewer = v(0.10, 0.10, 1), Z = v(0, 0, 1), swing = spring(0.9, 0.35), bank = spring(1.4, 0.9), tilt = spring(2.2, 0.8)
  return {
    scene,
    get on() { return t >= 0 },
    fly(finish, wide) {
      side = Math.random() < 0.5 ? -1 : 1
      const x = wide ? 1 : 0.42
      // It comes in low, swings up in front of the visitor to brake, and climbs away.
      path = new CatmullRomCurve3([v(side * 4.6 * x, 2.6, -13), v(side * 2.9 * x, 0.9, -7.5), v(side * 0.9 * x, -0.20, -3.6), v(0, 0.10, -2.15), v(-side * 0.42 * x, 0.36, -1.65), v(-side * 1.9 * x, 1.5, -0.8), v(-side * 3.6 * x, 2.9, 0.2)], false, 'centripetal')
      t = 0
      n = 0
      told = false
      done = finish
      swing.set(0); bank.set(0); tilt.set(0)
    },
    tick(dt, camera) {
      if (t < 0) return
      t += dt
      air.position.copy(camera.position)
      air.quaternion.copy(camera.quaternion)
      own.uKeyDir.value.set(-0.45, 0.75, 0.55).normalize().applyQuaternion(camera.quaternion)
      own.uRimDir.value.set(0.55, 0.45, -0.75).normalize().applyQuaternion(camera.quaternion)
      // Fast from afar, slow where it lets go, fast away.
      const u = t < DROP ? 0.52 * (1 - (1 - t / DROP) ** 1.7) : 0.52 + 0.48 * clamp((t - DROP) / (END - DROP)) ** 1.6
      path.getPoint(Math.min(1, u), at)
      path.getPoint(Math.min(1, u + 0.02), next)
      const slow = Math.exp(-(((t - DROP) / 0.50) ** 2)) // hangs in the air
      ahead.copy(next).sub(at)
      if (ahead.lengthSq() > 1e-8) ahead.normalize()
      // It leans into its turns.
      const lean = bank.to(clamp(Math.abs(ahead.x) * 0.9) * Math.sign(ahead.x) * -0.75 * (1 - slow), dt)
      way.copy(ahead).setY(ahead.y * (1 - slow)).lerp(viewer, slow * 0.86) // it looks at whoever it is for
      face.lookAt(way, v(0, 0, 0), v(0, 1, 0))
      turnTo.setFromRotationMatrix(face)
      bird.quaternion.copy(turnTo).multiply(roll2.setFromAxisAngle(Z, lean))

      // Beats, a long glide, hard strokes against the air to stop, and beats to climb
      const strong = keys(t, [[0, 0.85], [0.62, 0.8], [0.80, 0], [1.36, 0], [1.52, 1], [3.6, 1], [END, 0.8]])
      n += dt * keys(t, [[0, 4.2], [1.3, 4.2], [1.6, 5.2], [2.3, 5.4], [3.0, 4.4]])
      const s = beat(n), brake = keys(t, [[1.22, 0], [1.62, 1], [2.15, 0.85], [2.55, 0]])
      const pitch = tilt.to(mix(0.56, -0.34, brake) + 0.05 * heave(n + 0.2) * strong, dt)
      const legs = mix(keys(t, [[2.4, 0.75], [2.9, 1.35]]), 0.10, brake)
      frame.body({ lean: pitch, sway: 0 }, { swing: legs })
      frame.look({ pitch: -0.10 + 0.25 * slow, yaw: 0, roll: -lean * 0.85, still: 0, y: -0.02 * (1 - brake), z: 0.02 * (1 - brake) })
      frame.feathers({ puff: 0.02, ruff: 0.04, fan: 0.12 + 0.85 * brake + Math.abs(lean) * 0.5, tail: mix(-0.12, 0.42, brake) + 0.05 * heave(n) * strong })
      frame.jaw.rotation.x = 0.22 * keys(t, [[0.70, 0], [0.80, 1], [1.05, 0]])
      for (const i of [0, 1]) {
        const k = i ? 1 : -1
        frame.wing(i, { open: 1, lift: mix(0.13, 0.10 + 0.80 * s.lift + 0.10 * brake, strong) + 0.012 * Math.sin(t * 9 + i), bend: mix(0.18, s.bend, strong), reach: mix(-0.10, s.reach, strong) + 0.5 * brake, tilt: mix(0.02, 0.42, brake) + 0.10 * s.speed * strong + k * lean * 0.10, speed: s.speed * strong - 0.35 * (1 - strong), late: lag(n, 0.80 * strong) })
      }
      bird.position.copy(at)
      bird.position.y += 0.030 * heave(n) * strong

      // The scroll hangs in its claws, swings behind, then falls into the visitor's hands.
      bird.updateMatrix()
      if (t < DROP) {
        frame.grip(claws).add(frame.group.position).applyMatrix4(bird.matrix)
        scroll.position.copy(claws)
        scroll.quaternion.copy(bird.quaternion).multiply(roll2.setFromAxisAngle(Z, Math.PI / 2 + swing.to(-lean * 0.6 + 0.12 * Math.sin(t * 6), dt)))
        fell.copy(scroll.position)
        scroll.visible = true
      } else {
        const k = (t - DROP) / (LAND - DROP)
        scroll.position.set(fell.x * (1 - ease(k)), fell.y + 0.05 * k - 1.20 * k * k, fell.z + 0.25 * k)
        scroll.rotation.set(k * 2.2, k * 1.1 * side, Math.PI / 2 + k * 0.7)
        scroll.visible = k < 1.25
      }
      if (!told && t > LAND) { told = true; done?.() }
      if (t > END) t = -1
    },
  }
}
const mix = (a, b, t) => a + (b - a) * t
