import { CatmullRomCurve3, Color, CylinderGeometry, Group, Matrix4, Mesh, Quaternion, Scene, SphereGeometry, TorusGeometry, Vector3, Vector4 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { craft } from './carve'
import { sculpted } from './citadel'
import { clamp, ease, v } from './kit'
import { ARM, wing } from './plumage'

// The raven in the air, with a sealed scroll in its claws. It lives in front of
// the camera, so it can deliver from anywhere.
export function createCourier(models, citadel, shared, low, feathers) {
  const scene = new Scene()
  const own = { ...citadel.uniforms, uShadeK: { value: new Vector4(0, 0, 0, 0) }, uKeyDir: { value: v(0, 1, 0) }, uKeyCol: { value: new Color(3.4, 2.9, 2.4) }, uRimDir: { value: v(0, 1, 0) }, uRimCol: { value: new Color(2.2, 3.8, 5.2) }, uAmb: { value: new Color(0.7, 0.75, 0.85) }, uGone: { value: 0 }, uFireAt: { value: new Vector4() }, uPalm: { value: 0 } }
  const plumage = sculpted(own, { low })
  const air = new Group() // moves with the camera
  const bird = new Group()
  const trunk = new Group() // pitched forward out of the pose it stands in
  const head = new Group()
  head.position.set(0, 0.345, 0.088)
  head.add(new Mesh(models.ravenHead, plumage), new Mesh(models.ravenJaw, plumage), new Mesh(feathers.head, plumage))
  trunk.add(new Mesh(models.raven, plumage), new Mesh(feathers.body, plumage), head)
  const PITCH = 0.62
  trunk.position.set(0, -0.17, -0.10)
  trunk.rotation.x = PITCH
  head.rotation.x = -PITCH * 0.42
  bird.add(trunk)
  const wings = [-1, 1].map((s) => {
    const [a, h] = wing(s), shoulder = new Group(), wrist = new Group()
    shoulder.position.set(s * 0.045, 0.075, 0.045)
    wrist.position.set(s * ARM, 0.004, 0.018)
    wrist.add(new Mesh(h, plumage))
    shoulder.add(new Mesh(a, plumage), wrist)
    bird.add(shoulder)
    return { s, shoulder, wrist }
  })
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
  bird.traverse((o) => { if (o.isMesh) o.frustumCulled = false })
  air.add(bird, scroll)
  scene.add(air)

  const DROP = 1.95, LAND = 2.75, END = 4.3
  let t = -1, done = null, told = false, path = null, side = 1
  const at = v(0, 0, 0), next = v(0, 0, 0), face = new Matrix4(), turnTo = new Quaternion(), roll2 = new Quaternion(), fell = v(0, 0, 0), ahead = v(0, 0, 1)
  const claws = v(0, -0.17, 0.03), viewer = v(0.10, 0.20, 1)
  return {
    scene,
    get on() { return t >= 0 },
    fly(finish, wide) {
      side = Math.random() < 0.5 ? -1 : 1
      const x = wide ? 1 : 0.42
      path = new CatmullRomCurve3([v(side * 4.6 * x, 2.4, -13), v(side * 2.7 * x, 1.0, -7.5), v(side * 0.8 * x, 0.02, -3.5), v(0, 0.12, -2.15), v(-side * 0.42 * x, 0.42, -1.6), v(-side * 1.9 * x, 1.7, -0.7), v(-side * 3.6 * x, 2.8, 0.2)], false, 'centripetal')
      t = 0
      told = false
      done = finish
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
      const slow = Math.exp(-(((t - DROP) / 0.55) ** 2)) // hangs in the air
      ahead.copy(next).sub(at)
      if (ahead.lengthSq() > 1e-8) ahead.normalize()
      const bank = clamp(Math.abs(ahead.x)) * Math.sign(ahead.x) * -0.55 * (1 - slow)
      ahead.lerp(viewer, slow * 0.86) // it looks at whoever it is for
      face.lookAt(ahead, v(0, 0, 0), v(0, 1, 0))
      turnTo.setFromRotationMatrix(face)
      roll2.setFromAxisAngle(v(0, 0, 1), bank)
      bird.quaternion.copy(turnTo).multiply(roll2)
      const beat = t * (13 + 6 * slow), glide = 1 - 0.55 * Math.exp(-(((t - 1.05) / 0.35) ** 2)), flap = Math.sin(beat) * (0.62 + 0.10 * slow) * glide
      bird.position.copy(at)
      bird.position.y -= Math.cos(beat) * 0.022 * glide
      for (const { s, shoulder, wrist } of wings) {
        shoulder.rotation.set(-0.10 + 0.16 * Math.cos(beat) * glide, s * -0.10, s * (0.16 + flap))
        wrist.rotation.set(0, s * (0.10 + 0.32 * Math.max(0, Math.cos(beat)) * glide), s * (-0.10 + 0.50 * Math.sin(beat - 1.0) * glide))
      }
      // The scroll hangs in its claws, then falls into the visitor's hands.
      bird.updateMatrix()
      if (t < DROP) { scroll.position.copy(claws).applyMatrix4(bird.matrix); scroll.quaternion.copy(bird.quaternion).multiply(roll2.setFromAxisAngle(v(0, 0, 1), Math.PI / 2)); fell.copy(scroll.position) } else {
        const k = (t - DROP) / (LAND - DROP)
        scroll.position.set(fell.x * (1 - ease(k)), fell.y + 0.12 * k - 1.25 * k * k, fell.z + 0.25 * k)
        scroll.rotation.set(k * 2.2, k * 1.1 * side, Math.PI / 2 + k * 0.7)
        scroll.visible = k < 1.25
      }
      if (t < DROP) scroll.visible = true
      if (!told && t > LAND) { told = true; done?.() }
      if (t > END) t = -1
    },
  }
}
