import { CatmullRomCurve3, CylinderGeometry, DoubleSide, Group, Mesh, TorusGeometry, TubeGeometry, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { craft, createFire } from './carve'
import { many, rnd, v } from './kit'
import { knob, stake } from './bifrost'
import { mason } from './mason'
import { FLOOR, gate } from './realm'

const UP = new Vector3(0, 1, 0)
const STEP = 0.66 // from one plank to the next

// Where each way runs: it leaves a realm in front, swings round, and comes in before the next
// one, between its two fires, so that whoever walks it sees the front of the station ahead. The
// tree keeps its twigs off. rims: how far the edge of each stone is from its middle. from: where
// the first one begins and which way it sets off, when that is not the ledge of the king.
export function legsOf(worldAt, rims, from = null) {
  const out = (a) => v(Math.sin(a), 0, Math.cos(a)), edge = (i, a) => worldAt[i].clone().add(v(0, FLOOR + 0.06, 0)).addScaledVector(out(a), rims[i] + 0.1)
  return worldAt.map((to, i) => {
    const way = out(gate(i).come), b = edge(i, gate(i).come)
    if (!i && !from) { // the first one leaves the ledge of the king, and swings round to the lowest bough
      const a = v(0.4, 2.90 + FLOOR, 1.8), low = b.y
      return new CatmullRomCurve3([a, a.clone().add(v(0.6, -0.9, 13)), a.clone().add(v(7, -2.4, 29)), v(to.x * 0.36, low - 1.6, to.z * 0.45), v(to.x * 0.70, low - 1.9, to.z * 0.66), v(to.x * 0.93, low - 1.3, to.z * 0.80), b.clone().addScaledVector(way, 5).setY(low - 0.35), b], false, 'centripetal')
    }
    const off = i ? out(gate(i - 1).go) : from[1], a = i ? edge(i - 1, gate(i - 1).go) : from[0], far = a.distanceTo(b), p1 = a.clone().addScaledVector(off, far * 0.36), p2 = b.clone().addScaledVector(way, far * 0.40), n = 12
    return new CatmullRomCurve3(Array.from({ length: n + 1 }, (_, k) => {
      const t = k / n, u = 1 - t, s = 0.45 * t + 0.55 * t * t * (3 - 2 * t)
      return v(0, 0, 0).addScaledVector(a, u * u * u).addScaledVector(p1, 3 * u * u * t).addScaledVector(p2, 3 * u * t * t).addScaledVector(b, t * t * t).setY(a.y + (b.y - a.y) * s - 2.3 * 4 * t * u)
    }), false, 'centripetal')
  })
}

// The way from each realm to the next: split planks, tied down one by one on two ropes,
// with a net at the sides and a lantern now and then. It always leads down, so every
// realm is seen from above first.
const EVERY = 5 // planks from post to post. Every second post has a lantern, left and right in turn.
export function* createPath(shared, legs, low) {
  const group = new Group(), floor = mason(low, 9)
  const posts = [], lamps = [], tubes = [], net = [], ties = []
  for (const [i, curve] of legs.entries()) {
    yield
    const long = curve.getLength(), n = Math.floor(long / STEP), p = v(0, 0, 0), t = v(0, 0, 0), side = v(0, 0, 0), top = v(0, 0, 0)
    // u to the right, k in planks along the way, h over them
    const on = (u, k, h) => { const f = Math.min(1, Math.max(0, k / n)); curve.getPointAt(f, p); curve.getTangentAt(f, t); side.crossVectors(t, UP).normalize(); top.crossVectors(side, t); return [p.x + side.x * u + top.x * h, p.y + side.y * u + top.y * h, p.z + side.z * u + top.z * h] }
    const point = (u, k, h) => v(...on(u, k, h))
    for (let k = 0; k <= n; k++) {
      const seed = k + i * 311, a = rnd(seed, 1), w = 0.90 + 0.06 * a
      { // every plank is there: a way that people trust
        const l = -1.13 - 0.16 * rnd(seed, 4), e = 1.13 + 0.16 * rnd(seed, 5), roll = (rnd(seed, 6) - 0.5) * 0.06, skew = (rnd(seed, 7) - 0.5) * 0.05
        floor.stone((u, q, h) => on(u, q + skew * u, h + roll * u), l, e, k - w / 2, k + w / 2, { bevel: 0.030, gap: 0.004, deep: 0.075, push: 0.018, worn: 0.42 })
        if (!low && k % 2 === 0) for (const s of [-1, 1]) ties.push([s, k, i, point(s * 1.03, k, -0.015), t.clone(), 0.27 * w / 0.86 + 0.03])
      }
    }
    for (const s of [-1, 1]) {
      const foot = [], hand = [], waist = [], drop = (k) => { const f = (k % EVERY) / EVERY; return 4 * f * (1 - f) }
      for (let k = 0; k <= n; k++) {
        if (k % 2 === 0 || k === n) foot.push(point(s * 1.03, k, -0.065))
        if (k % 1 === 0) { hand.push(point(s * 1.12, k, 1.10 - 0.17 * drop(k))); waist.push(point(s * 1.10, k, 0.60 - 0.10 * drop(k))) }
        if (k % EVERY === 0) {
          const j = k / EVERY
          posts.push({ p: point(s * 1.11, k, -0.08), lean: (rnd(k, s + 5) - 0.5) * 0.07, seed: rnd(k, s + 9), k })
          if (j % 2 === 0 && ((j / 2) % 2 === 0) === (s < 0)) { const c = point(s * 0.90, k, 0.98); lamps.push(c) }
        } else if (k < n) for (const [k0, h0, k1, h1] of low ? [[k, -0.04, k, 1.10 - 0.17 * drop(k)]] : [[k, -0.04, k + 0.5, 1.10 - 0.17 * drop(k + 0.5)], [k, -0.04, k - 0.5, 1.10 - 0.17 * drop(k - 0.5)]]) net.push([point(s * 1.03, k0, h0), point(s * 1.12, k1, h1)])
      }
      for (const [pts, size] of [[foot, 0.040], [hand, 0.036], [waist, 0.022]]) tubes.push(new TubeGeometry(new CatmullRomCurve3(pts, false, 'centripetal'), Math.round(long * (low ? 0.8 : 1.9)), size, low ? 4 : 6))
    }
  }
  yield

  // The light of the lanterns lies on what is near them.
  const near = (k, u) => /* glsl */ `{ float j_ = floor(${k} / 10. + .5), s_ = mod(j_, 2.) < 1. ? -1. : 1.; vec2 q_ = vec2((${k} - j_ * 10.) * ${STEP.toFixed(2)}, ${u} - s_ * .90); more += base * vec3(1., .47, .17) * (.92 + .08 * sin(uTime * 8. + j_ * 5.)) * 1.15 / (.30 + dot(q_, q_) * 1.7) * ao; }`
  const moss = 'float moss = smoothstep(.52, .74, fbm3(vP * .7)) * smoothstep(.3, .9, Rn.y); base = mix(base, vec3(.035, .050, .014) * (.5 + vnoise(vP * 30.)), moss * .75);'
  const boards = new Mesh(floor.done(), craft({ ...shared }, /* glsl */ `if (dot(N, V) < 0.) N = -N; vec3 Rn = N; float id = vOwn.x, lv = vOwn.y, x = vUv.x, s = vUv.y * ${STEP.toFixed(2)}, id2 = fract(id * 17.31), fib = vnoise(vec3(x * 3.4, s * 84., id * 90.)), far_ = smoothstep(22., 3., dist);
    oak(vec3(x, id * 23., s) * 1.7, vec3(1., 0., 0.), close, N, base, rough); N = normalize(mix(Rn, N, .8)); base *= .42 + .80 * id2;
    float crack = smoothstep(.036, .0, abs(vnoise(vec3(x * .8, s * 15., id * 40.)) - .5)) * far_; base *= 1. - .78 * crack; vec3 T = normalize(cross(dFdx(vP) * dFdy(x) - dFdy(vP) * dFdx(x) + 1e-7, Rn)); N = normalize(N + T * (fib - .5) * .5 * far_);
    base = mix(base, vec3(.150, .145, .134) * (.40 + .85 * fib), .60 * smoothstep(.40, .70, fbm3(vec3(x * .6, s * .5, 2.)) + .25 * (id - .5))); float worn = smoothstep(.95, .1, abs(x)); base = mix(base, base * 1.4 + .006, worn * .6);
    ao = mix(.12, 1., smoothstep(.0, .72, lv)); base = mix(base, base * 1.6 + .006, smoothstep(.40, .62, lv) * smoothstep(1., .78, lv) * .7); base *= mix(.45, 1., smoothstep(1.32, 1.12, abs(x)));
    ${moss} float snow = smoothstep(.62, .76, fbm3(vP * .55 + 20.) + .10 * smoothstep(.6, 1.2, abs(x))) * smoothstep(.5, .9, Rn.y); base = mix(base, vec3(.34, .37, .41), snow * .8); ${near('vUv.y', 'x')}`, { attrs: 'attribute vec2 own;', declare: 'varying vec2 vOwn;', vary: 'vOwn = own;', more: { side: DoubleSide } }))
  yield
  const hemp = 'base = mix(vec3(.034, .025, .015), vec3(.190, .142, .088), g) * (.7 + .5 * vnoise(vP * 9.)); ao = .5 + .5 * g; rough = .93;'
  const rope = new Mesh(mergeGeometries(tubes), craft({ ...shared }, `float w = fract(vUv.x * 900. + vUv.y * 2.), g = abs(w - .5) * 2.; ${hemp}`))
  const cord = many(new CylinderGeometry(0.011, 0.011, 1, 4, 1, true).rotateX(Math.PI / 2), craft({ ...shared }, `float w = fract(vO.z * vT.x * 26. + atan(vO.x, vO.y) * .32), g = abs(w - .5) * 2.; ${hemp}`), net.length)
  net.forEach(([a, b], i) => { const l = a.distanceTo(b); cord.userData.tone(i, l, 0, 0, 0); cord.userData.put(i, (o) => { o.position.copy(a).lerp(b, 0.5); o.lookAt(b); o.scale.set(1, 1, l) }) })
  const loop = new TubeGeometry(new CatmullRomCurve3([[-1, 0.6], [-0.86, 1], [0.86, 1], [1, 0.6], [1, -0.9], [-1, -0.9]].map(([z, y]) => v(0, y * 0.062, z)), true, 'centripetal'), 14, 0.018, 4, true)
  const tie = many(mergeGeometries([loop.clone().translate(-0.022, 0, 0), loop.clone().translate(0.022, 0, 0)]), craft({ ...shared }, `float w = fract(vUv.x * 26. + vUv.y), g = abs(w - .5) * 2.; ${hemp}`), Math.max(1, ties.length))
  yield
  ties.forEach(([, , , p, t, w], i) => tie.userData.put(i, (o) => { o.position.copy(p); o.up.copy(UP); o.lookAt(p.clone().add(t)); o.scale.set(1, 1, w) }))
  const stakes = many(stake(low), craft({ ...shared }, `vec3 Rn = N; ${knob} ${moss} { float d_ = length(vO - vec3(0., 1.1, 0.)); more += base * vec3(1., .47, .17) * vT.y * 1.6 / (.4 + d_ * d_ * 2.); }`), posts.length)
  posts.forEach((b, i) => { const lit = lamps.some((q) => q.distanceTo(b.p) < 1.3); stakes.userData.tone(i, b.seed, lit ? 1 : 0.12, 0, 0); stakes.userData.put(i, (o) => { o.position.copy(b.p); o.rotation.set(b.lean, b.seed * 6, b.lean); o.scale.setScalar(lit ? 0.95 : 0.84) }) })
  const cage = many(mergeGeometries([0, 1, 2, 3, 4, 5].map((k) => new CylinderGeometry(0.010, 0.010, 0.30, 5).translate(0.098, 0, 0).rotateY((k * Math.PI) / 3)).concat([new CylinderGeometry(0.122, 0.122, 0.022, 12).translate(0, -0.15, 0), new CylinderGeometry(0.022, 0.138, 0.095, 12).translate(0, 0.19, 0), new TorusGeometry(0.035, 0.008, 5, 12).translate(0, 0.26, 0), new CylinderGeometry(0.008, 0.008, 0.10, 4).translate(0, 0.33, 0)])), craft({ ...shared }, 'iron(vO * 4., N, base, rough, metal); base *= 1.3; more += base * vec3(5., 2., .6) * smoothstep(.2, .0, abs(vO.y));'), lamps.length)
  lamps.forEach((b, i) => cage.userData.put(i, (o) => { o.position.copy(b) }))
  // The arm that every lantern hangs on, from its post
  const arm = many(new TubeGeometry(new CatmullRomCurve3([[-0.21, 0.24], [-0.10, 0.44], [0.02, 0.45], [0.03, 0.37], [-0.03, 0.36]].map(([x, y]) => v(x, y, 0))), low ? 8 : 16, 0.016, 5), craft({ ...shared }, 'iron(vO * 4., N, base, rough, metal); base *= 1.3; more += base * vec3(1.4, .6, .2);'), lamps.length)
  lamps.forEach((b, i) => { const q = posts.reduce((a, c) => (c.p.distanceTo(b) < a.p.distanceTo(b) ? c : a)); arm.userData.put(i, (o) => { o.position.copy(b); o.rotation.y = Math.atan2(-(b.z - q.p.z), b.x - q.p.x) }) })
  const fire = createFire(shared, lamps.map((b) => [b.x, b.y - 0.17, b.z, 0.26]))
  const all = [boards, stakes, cage, arm, rope, cord, ...(ties.length ? [tie] : [])]
  for (const m of all) m.frustumCulled = false
  tubes.forEach((g) => g.dispose())
  group.add(...all, fire.mesh)
  return { group }
}
