import { CatmullRomCurve3, CylinderGeometry, Group, Mesh, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { craft, createFire } from './carve'
import { many, rnd, v } from './kit'
import { FLOOR } from './realm'

const UP = new Vector3(0, 1, 0)
const RIM = 5.0 // how far the edge of a stone is from its middle
const STEP = 0.66 // from one plank to the next

// Where each way runs. The tree is laid out under them, and keeps its twigs off.
export function legsOf(worldAt) {
  return worldAt.map((to, i) => { // the first one comes out of the mist
    const from = i ? worldAt[i - 1] : to.clone().add(v(16, 10, -62))
    const dir = to.clone().sub(from).setY(0).normalize(), a = from.clone().add(v(0, FLOOR + 0.06, 0)).addScaledVector(dir, i ? RIM : 0), b = to.clone().add(v(0, FLOOR + 0.06, 0)).addScaledVector(dir, -RIM)
    const sag = (k, down) => a.clone().lerp(b, k).add(v(0, -down, 0))
    return new CatmullRomCurve3([a, sag(0.10, 0.8), sag(0.35, 2.5), sag(0.62, 2.4), sag(0.90, 0.7), b], false, 'centripetal')
  })
}

// The way from each realm to the next: planks on ropes, with a lantern now and
// then. It always leads down, so every realm is seen from above first.
export function createPath(shared, legs, low) {
  const group = new Group()
  const planks = [], posts = [], lamps = [], tubes = []
  const p = v(0, 0, 0), t = v(0, 0, 0), side = v(0, 0, 0)
  legs.forEach((curve, i) => {
    const long = curve.getLength(), n = Math.floor(long / STEP), every = 11
    const rails = [-1, 1].map((s) => ({ s, foot: [], hand: [] }))
    for (let k = 0; k <= n; k++) {
      curve.getPointAt(k / n, p)
      curve.getTangentAt(k / n, t)
      side.crossVectors(UP, t).normalize()
      const lit = Math.max(0, 1 - Math.abs(((k + every / 2) % every) - every / 2) / 3.2)
      if (rnd(k, i + 3) > 0.035 || k < 2 || k > n - 2) planks.push({ p: p.clone(), t: t.clone(), w: 2.05 + rnd(k, i) * 0.35, roll: (rnd(k, i + 7) - 0.5) * 0.10, lit, seed: rnd(k, i + 11) })
      const post = k % every === 0
      for (const r of rails) {
        const at = p.clone().addScaledVector(side, r.s * 1.08)
        if (k % 2 === 0 || k === n) r.foot.push(at.clone().add(v(0, -0.05, 0)))
        // The hand rope hangs between the posts.
        const f = (k % every) / every, drop = Math.min(1, 4 * f * (1 - f)) * 0.42
        if (post || k === n || k % 3 === 0) r.hand.push(at.clone().add(v(0, 1.28 - drop, 0)))
        if (post) {
          posts.push({ p: at.clone(), lean: (rnd(k, r.s + 5) - 0.5) * 0.09, seed: rnd(k, r.s + 9) })
          if (((k / every) % 2 === 0) === (r.s > 0)) lamps.push(at.clone().addScaledVector(side, -r.s * 0.20).add(v(0, 1.14, 0)))
        }
      }
    }
    for (const r of rails) for (const [pts, size] of [[r.foot, 0.036], [r.hand, 0.030]]) tubes.push(new TubeGeometry(new CatmullRomCurve3(pts, false, 'centripetal'), Math.round(long * (low ? 0.7 : 1.6)), size, low ? 4 : 6))
  })

  const wood = craft({ ...shared }, 'oak(vO * 1.7 + vT.x * 40., vec3(1., 0., 0.), 1., N, base, rough); base *= .75 + .6 * vT.x; float end_ = smoothstep(.92, 1.06, abs(vO.x)); base *= 1. - .45 * end_; float moss = smoothstep(.56, .78, fbm3(vP * .7)) * max(N.y, 0.); base = mix(base, vec3(.035, .050, .014), moss * .7); more += base * vec3(3.4, 1.35, .38) * vT.y * vT.y * max(N.y, .15) * (.9 + .1 * sin(uTime * 8. + vT.x * 20.));')
  const boards = many(new RoundedBoxGeometry(1, 0.085, 0.50, low ? 1 : 2, 0.028), wood, planks.length)
  planks.forEach((b, i) => {
    boards.userData.tone(i, b.seed, b.lit, 0, 0)
    boards.userData.put(i, (o) => { o.position.copy(b.p); o.up.copy(UP); o.lookAt(b.p.clone().add(b.t)); o.rotateZ(b.roll); o.rotateY((b.seed - 0.5) * 0.08); o.scale.set(b.w, 1, 0.9 + 0.2 * b.seed) })
  })
  const stake = many(mergeGeometries([new CylinderGeometry(0.060, 0.085, 1.75, low ? 7 : 10).translate(0, 0.55, 0), new SphereGeometry(0.088, 10, 8).translate(0, 1.45, 0), new TorusGeometry(0.074, 0.018, 6, 14).rotateX(Math.PI / 2).translate(0, 1.27, 0)]), craft({ ...shared }, 'if (vO.y > 1.38 || abs(vO.y - 1.27) < .03) { iron(vO * 3., N, base, rough, metal); base *= 1.4; } else oak(vO * 2. + vT.x * 20., vec3(0., 1., 0.), 1., N, base, rough);'), posts.length)
  posts.forEach((b, i) => { stake.userData.tone(i, b.seed, 0, 0, 0); stake.userData.put(i, (o) => { o.position.copy(b.p); o.rotation.set(b.lean, b.seed * 6, b.lean) }) })
  const cage = many(mergeGeometries([0, 1, 2, 3].map((k) => new CylinderGeometry(0.010, 0.010, 0.30, 5).translate(0.088, 0, 0).rotateY((k * Math.PI) / 2)).concat([new CylinderGeometry(0.115, 0.115, 0.022, 12).translate(0, -0.15, 0), new CylinderGeometry(0.022, 0.125, 0.085, 12).translate(0, 0.185, 0), new TorusGeometry(0.035, 0.008, 5, 12).translate(0, 0.255, 0)])), craft({ ...shared }, 'iron(vO * 4., N, base, rough, metal); base *= 1.3; more += base * vec3(5., 2., .6) * smoothstep(.2, .0, abs(vO.y));'), lamps.length)
  lamps.forEach((b, i) => cage.userData.put(i, (o) => { o.position.copy(b) }))
  const rope = new Mesh(mergeGeometries(tubes), craft({ ...shared }, 'float w = fract(vUv.x * 900. + vUv.y * 2.), g = abs(w - .5) * 2.; base = mix(vec3(.030, .022, .014), vec3(.17, .125, .075), g) * (.7 + .5 * vnoise(vP * 9.)); ao = .5 + .5 * g; rough = .9;'))
  const fire = createFire(shared, lamps.map((b) => [b.x, b.y - 0.17, b.z, 0.26]))
  for (const m of [boards, stake, cage, rope]) m.frustumCulled = false
  tubes.forEach((g) => g.dispose())
  group.add(boards, stake, cage, rope, fire.mesh)
  return { group }
}
