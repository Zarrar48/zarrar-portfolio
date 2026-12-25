import { CanvasTexture, CatmullRomCurve3, CircleGeometry, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, Mesh, PlaneGeometry, SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createFire } from './carve'
import { flat, lathe, sheet } from './housekit'
import { beam, clamp, ease, many, piece, rnd, TAU, timbers, v } from './kit'

// What stands in the middle of each house. Every one shows the work of that job and
// answers to a click. The visitor comes from -z, and +x is on their left. y is 0 on
// top of the round step, and the floor lies FLOOR below it.
// at: [text, where, chosen]. A name without text can still be clicked.
// tell(k): the visitor sees line k of the job at work.
const FLOOR = -0.62
const gold = (k = 0.7, scale = 1.6) => `bronze(vO * ${scale.toFixed(1)}, ${k.toFixed(2)}, N, base, rough, metal);`
const ringRunes = (n, from, to, light = '.4') => `if (r > ${from.toFixed(2)} && r < ${to.toFixed(2)}) { float q = a / 6.28318 * ${n.toFixed(1)}, cut = smoothstep(.08, .04, rune(vec2((fract(q) - .5) * 1.2, (r - ${((from + to) / 2).toFixed(3)}) / ${(to - from).toFixed(3)}), floor(q))); base *= 1. - .7 * cut; glow = uTint * cut * ${light}; }`

/* 1. Team lead. Five fires, one for each part of the work, run down bronze channels
   and become one hearth. When all five have come together the whole hall lights up. */
function council(u, { low, shared, tell }) {
  const group = new Group(), n = 5, REACH = 4.6
  const names = ['Reviews', 'Calls and chat', 'Bank data', 'Apps', 'Servers'], tone = [[1, 0.56, 0.18], [0.24, 0.62, 1], [0.22, 0.95, 0.58], [0.74, 0.42, 1], [1, 0.30, 0.26]]
  const way = names.map((_, i) => { const a = (i - 2) * 0.60; return v(-Math.sin(a), 0, Math.cos(a)) }), tall = [1.85, 2.65, 3.35, 2.65, 1.85]
  const fall = (i, s) => { const r = REACH - 0.42 + (1.02 - REACH + 0.42) * s; return v(way[i].x * r, 1.02 + (tall[i] - 0.98) * (1 - s) ** 1.75, way[i].z * r) }
  // Pillars of stone, each with the sign of its work
  const pillar = many(lathe([[0, 1.0], [0.46, 1.0], [0.50, 0.965], [0.50, 0.93], [0.40, 0.90], [0.36, 0.86], [0.34, 0.24], [0.42, 0.18], [0.56, 0.12], [0.62, 0.05], [0.62, 0]], low ? 18 : 40), piece(u, `float a = atan(vO.x, vO.z), h = vO.y; vec3 Tt = normalize(vec3(vO.z, 0., -vO.x)); hewn(vec3(vO.x, h, vO.z) * 2.2 + vT.a * 7., close, N, base, rough); base *= 1.1; if (h > vS.y * .27 && h < vS.y * .84) { float q = a / 6.28318 * 4., y = (h - vS.y * .27) / (vS.y * .57), cut = smoothstep(.055, .025, rune(vec2((fract(q) - .5) * 1.5, (y - .5) * 1.35), vT.a * 5. + floor(q))); base *= 1. - .7 * cut; glow = vT.rgb * cut * .55; } if (vO.y > vS.y * .93) { iron(vO * 2., N, base, rough, metal); base *= 1.3; }`), n)
  const bowl = many(flat([lathe([[0, 0.10], [0.36, 0.14], [0.60, 0.36], [0.66, 0.36], [0.62, 0.22], [0.40, 0.03], [0.16, -0.02], [0, -0.02]], low ? 20 : 44), new TorusGeometry(0.64, 0.035, 6, low ? 24 : 48).rotateX(Math.PI / 2).translate(0, 0.36, 0)]), piece(u, `iron(vO * 1.8, N, base, rough, metal); base *= 1.3; if (vO.y > .325) bronze(vO * 2., .7, N, base, rough, metal); float r = length(vO.xz); if (r < .56 && vO.y > .08) { base = vec3(.02, .012, .008); metal = 0.; glow = vT.rgb * (.35 + 1.1 * pow(vnoise(vec3(vO.xz * 9., uTime * .9 + vT.a * 5.)), 2.)) * smoothstep(.58, .30, r); }`), n)
  // The channels, and the fire that runs in them
  const uRun = { value: new Float32Array(n).fill(-1) }, uCore = { value: 0 }
  const across = way.map((w) => v(w.z, 0, -w.x)), half = 0.17
  const trough = mergeGeometries(way.map((_, i) => sheet((s, b) => { const a = (b - 0.5) * Math.PI * 1.06, t = 1 + 0.10 * (1 - s); return fall(i, s).addScaledVector(across[i], Math.sin(a) * half * t).add(v(0, -Math.cos(a) * half * t, 0)) }, low ? 20 : 44, low ? 8 : 14, (s, b) => [s * 3.4 + i * 7, b])))
  const lava = mergeGeometries(way.map((_, i) => sheet((s, b) => fall(i, s).addScaledVector(across[i], (b - 0.5) * half * 1.72).add(v(0, -0.055, 0)), low ? 20 : 44, 2, (s, b) => [s * 0.998 + i, b])))
  const channel = new Mesh(trough, piece(u, `if (dot(N, V) < 0.) N = -N; iron(vec3(vUv.x * .9, vUv.y, 1.) * 2.2, N, base, rough, metal); base *= 1.25; float e = abs(vUv.y - .5); if (e > .44) { bronze(vO * 1.7, .7, N, base, rough, metal); } float rib = smoothstep(.44, .48, abs(fract(vUv.x * 1.2) - .5)); base *= 1. + .5 * rib; ao = .55 + .45 * smoothstep(.0, .4, e);`, { more: { side: DoubleSide } }))
  const flow = new Mesh(lava, piece({ ...u, uRun, uCore, uTone: { value: tone.map((c) => v(...c)) } }, `int k = int(floor(vUv.x) + .5); float s = fract(vUv.x), p = uRun[k], e = 1. - abs(vUv.y - .5) * 2.; vec3 c = uTone[k]; float n_ = fbm3(vec3(s * 9. - uTime * 1.1, vUv.y * 2.2, float(k) * 5.)), bed = smoothstep(.30, .75, n_ + .25 * e); float surge = p < 0. ? 0. : smoothstep(p + .03, p - .02, s) * smoothstep(p - .55, p - .10, s); base = vec3(.012, .008, .006); rough = .6; glow = c * bed * (.16 + 3.4 * surge) + mix(c, vec3(1., .8, .5), .6) * exp(-pow((s - p) / .035, 2.)) * step(0., p) * 3.6; glow = mix(glow, vec3(1.4, .62, .18) * bed, smoothstep(.80, 1., s) * .8);`, { extra: 'uniform float uRun[5], uCore; uniform vec3 uTone[5];' }))
  const props = many(lathe([[0, 1], [0.13, 0.985], [0.10, 0.94], [0.045, 0.90], [0.05, 0.18], [0.12, 0.10], [0.17, 0]], low ? 10 : 18), piece(u, 'iron(vO * 2.4 + vT.x, N, base, rough, metal); base *= 1.3;'), n)
  // The hearth
  const hearth = new Mesh(lathe([[0, 0.52], [0.70, 0.56], [1.02, 0.74], [1.12, 0.92], [1.36, 0.95], [1.42, 0.90], [1.40, 0.76], [1.26, 0.70], [1.22, 0.30], [1.34, 0.22], [1.56, 0.14], [1.60, 0.02], [1.60, -0.02]], low ? 48 : 110), piece({ ...u, uCore }, `float a = atan(vO.x, vO.z), r = length(vO.xz), h = vO.y; vec3 Tt = normalize(vec3(vO.z, 0., -vO.x)); hewn(vO * 1.7, close, N, base, rough); float s = a / 6.28318 * 14. + step(.5, h) * .5, e = abs(fract(s) - .5); base *= (.75 + .4 * hash(vec3(floor(s), 2., 1.))) * (1. - .6 * smoothstep(.485, .495, e)); if (h > .33 && h < .68 && r > 1.1) { vec4 b = relief(uBraid, vec2((h - .33) / .35, a * 1.72), vec3(0., 1., 0.), Tt, 1.9, N); base *= .3 + b.b; ao = .4 + .6 * b.b; } if (h > .72 && r > 1.10) { bronze(vO * 1.5, .75, N, base, rough, metal); ao = 1.; ${ringRunes(26, 1.14, 1.34, '(.35 + 2.4 * uCore)')} } if (r < 1.06 && h > .5) { base = vec3(.02, .012, .008); metal = 0.; float n_ = fbm3(vec3(vO.xz * 3.4, uTime * .25)); glow = vec3(1.5, .42, .07) * smoothstep(.36, .70, n_) * (.7 + 2.2 * uCore); }`, { extra: 'uniform float uCore;' }))
  const logs = many(new CylinderGeometry(0.13, 0.15, 1.5, 9, 6).rotateZ(Math.PI / 2), piece({ ...u, uCore }, 'oak(vO * 1.4 + vT.x * 9., vec3(1., 0., 0.), close, N, base, rough); float char_ = smoothstep(.75, .25, abs(vO.x) + .4 * (fbm3(vO * 6.) - .5)); base = mix(base, vec3(.010), char_); vec3 k = abs(fract(vO * vec3(5., 9., 9.)) - .5); glow = vec3(1.6, .34, .05) * char_ * smoothstep(.40, .49, max(k.x, k.y)) * (.5 + .9 * vnoise(vec3(vO.x * 7., uTime * .8, vT.x * 9.)) + 1.5 * uCore);', { extra: 'uniform float uCore;' }), 6)
  for (let i = 0; i < 6; i++) { logs.userData.tone(i, rnd(i, 2), 0, 0, 0); logs.userData.put(i, (o) => { o.position.set(0, 0.78 + (i > 2 ? 0.22 : 0), 0); o.rotation.set(0, i * 1.05 + (i > 2 ? 0.5 : 0), (i % 2 ? 1 : -1) * 0.10); o.scale.setScalar(i > 2 ? 0.8 : 1) }) }
  way.forEach((w, i) => {
    pillar.userData.size(i, 1, tall[i] - FLOOR, 1); pillar.userData.tone(i, ...tone[i], i); bowl.userData.tone(i, ...tone[i], i)
    pillar.userData.put(i, (o) => { o.position.set(w.x * REACH, FLOOR, w.z * REACH); o.scale.set(1, tall[i] - FLOOR, 1) })
    bowl.userData.put(i, (o) => o.position.set(w.x * REACH, tall[i], w.z * REACH))
    const p = fall(i, 0.55)
    props.userData.put(i, (o) => { o.position.set(p.x, 0, p.z); o.scale.set(1, p.y - half, 1) })
  })
  const core = [[0, 0.95, 0, 2.0], [0.42, 0.85, 0.2, 1.1], [-0.38, 0.85, 0.28, 1.0], [0.05, 0.85, -0.45, 1.05]], small = way.map((w, i) => [w.x * REACH, tall[i] + 0.18, w.z * REACH, 1.05, ...tone[i]])
  const fire = createFire(shared, [...core, ...small])
  const sparks = many(new SphereGeometry(1, 6, 5), beam({ ...u, uGrow: { value: 1 } }, 'c = vec3(1., .55, .18) * vT.a * 3.;'), low ? 20 : 44)
  group.add(pillar, bowl, channel, flow, props, hearth, logs, fire.mesh, sparks)
  const up_ = new Float32Array(n), fed = new Set()
  let count = 0, wait = 1.2, next = 0, feast = 0, burst = 0
  const send = (i) => { if (uRun.value[i] < 0) { uRun.value[i] = 0; up_[i] = 1; tell(i) } }
  const self = {
    group, flash: 0,
    at: [...names.map((name, i) => [name, v(way[i].x * REACH, tall[i] + 1.75, way[i].z * REACH), () => uRun.value[i] >= 0]), [() => (count ? `Merged: ${count}` : 'One hearth'), v(0, 0.30, -1.6), () => uCore.value > 0.3]],
    poke(i) { if (i >= 0 && i < n) send(i); else names.forEach((_, k) => { if (uRun.value[k] < 0) uRun.value[k] = -0.0001 - k * 0.16 }); wait = 6 },
    tick(t, dt, near, eye, still) {
      const f = uRun.value
      wait -= dt
      if (near && wait < 0 && !still) { send([2, 1, 3, 0, 4][next++ % n]); wait = 4 }
      uCore.value *= Math.exp(-dt * 0.9); feast *= Math.exp(-dt * 0.45); burst *= Math.exp(-dt * 0.7); self.flash = feast
      for (let i = 0; i < n; i++) {
        if (f[i] > -0.95) { const was = f[i]; f[i] += dt * 0.40; if (was < 0 && f[i] >= 0) up_[i] = 1; if (f[i] > 1.02) { f[i] = -1; count++; uCore.value = 1; burst = Math.max(burst, 0.5); fed.add(i); if (fed.size === n) { fed.clear(); feast = burst = 1 } } }
        up_[i] *= Math.exp(-dt * 0.9)
        fire.at.setW(4 + i, 0.92 + 0.75 * up_[i])
      }
      core.forEach((c, i) => fire.at.setW(i, c[3] * (1 + 0.35 * uCore.value + 0.55 * feast)))
      fire.at.needsUpdate = true
      for (let i = 0; i < sparks.count; i++) { const s = (t * (0.16 + 0.12 * rnd(i, 3)) + rnd(i, 1)) % 1, a = rnd(i, 5) * TAU + s * 3 + t * 0.2, r = 0.25 + s * (0.5 + 0.9 * rnd(i, 7)); sparks.userData.put(i, (o) => { o.position.set(Math.cos(a) * r, 1.1 + s * (3.2 + 4 * burst), Math.sin(a) * r); o.scale.setScalar(0.020 * (1 - s) * (0.4 + burst) + 0.0001) }); sparks.userData.tone(i, 1, 1, 1, (1 - s) * (0.35 + burst)) }
    },
  }
  return self
}

/* 2. Business systems. Gold and lead fly from two chests into a great balance, and a
   counting frame behind it keeps the tally. */
function counting(u, { low, tell }) {
  const group = new Group(), scales = new Group(), H = 3.75, ARM = 2.05, DROP = 1.95, BIG = 1.22
  const stand = new Mesh(lathe([[0, H + 0.62], [0.06, H + 0.60], [0.10, H + 0.42], [0.20, H + 0.32], [0.10, H + 0.22], [0.16, H + 0.12], [0.18, H - 0.22], [0.11, H - 0.40], [0.12, 2.35], [0.24, 2.25], [0.24, 2.10], [0.13, 1.98], [0.17, 0.95], [0.32, 0.80], [0.34, 0.62], [0.24, 0.52], [0.62, 0.26], [1.02, 0.18], [1.10, 0.10], [1.10, 0]], low ? 40 : 84), piece(u, `${gold(0.72)} float a = atan(vO.x, vO.z), r = length(vO.xz); vec3 Tt = normalize(vec3(vO.z, 0., -vO.x)); if (vO.y > .98 && vO.y < 1.94) { float w = fract(a / 6.28318 * 3. + vO.y * 1.1), g = smoothstep(.12, .0, abs(w - .5)); base *= 1. - .55 * g; N = normalize(N + Tt * (w - .5) * .5); } if (r > .66 && r < .98 && vO.y < .30) { float q = a / 6.28318 * 18., cut = smoothstep(.08, .04, rune(vec2((fract(q) - .5) * 1.2, (r - .82) / .28), floor(q))); base *= 1. - .7 * cut; glow = uTint * cut * .4; }`))
  const arm = new Group()
  arm.position.y = H
  const rod = new Mesh(flat([new CylinderGeometry(0.055, 0.12, ARM, 14, 6).rotateZ(-Math.PI / 2).translate(ARM / 2, 0, 0), new CylinderGeometry(0.055, 0.12, ARM, 14, 6).rotateZ(Math.PI / 2).translate(-ARM / 2, 0, 0), new SphereGeometry(0.12, 18, 12).translate(ARM, 0, 0), new SphereGeometry(0.12, 18, 12).translate(-ARM, 0, 0), new TorusGeometry(0.075, 0.022, 8, 20).translate(ARM, -0.16, 0), new TorusGeometry(0.075, 0.022, 8, 20).translate(-ARM, -0.16, 0), new CylinderGeometry(0.2, 0.2, 0.30, 26).rotateX(Math.PI / 2), new CylinderGeometry(0.008, 0.045, 0.95, 8).rotateZ(Math.PI).translate(0, -0.52, -0.20)]), piece(u, `${gold(0.85, 2.2)} float s = abs(vO.x); float band = smoothstep(.03, .0, abs(fract(s * 2.2) - .5) - .42); base *= .75 + .4 * band; if (length(vO.xy) < .19 && abs(vO.z) > .14) { float cut = smoothstep(.075, .035, rune(vO.xy / .34, 21.)); base *= 1. - .7 * cut; glow = uTint * cut; }`))
  arm.add(rod)
  const pans = [1, -1].map((s) => {
    const g = new Group(), bits = [lathe([[0, -DROP], [0.45, -DROP + 0.03], [0.74, -DROP + 0.07], [0.92, -DROP + 0.17], [0.96, -DROP + 0.18], [0.82, -DROP + 0.01], [0.48, -DROP - 0.09], [0, -DROP - 0.13]], low ? 36 : 72)]
    for (let k = 0; k < 3; k++) { const a = k * (TAU / 3) + 0.5; bits.push(new TubeGeometry(new CatmullRomCurve3([v(0, -0.2, 0), v(Math.sin(a) * 0.45, -DROP * 0.62, Math.cos(a) * 0.45), v(Math.sin(a) * 0.92, -DROP + 0.18, Math.cos(a) * 0.92)]), 24, 0.020, 6)) }
    g.add(new Mesh(flat(bits), piece(u, `${gold(0.7, 2)} float r = length(vO.xz); if (vO.y > ${(-DROP + 0.27).toFixed(2)}) { float link = sin(vO.y * 95.); N = normalize(N + vec3(0., link * .7, 0.)); base *= .6 + .4 * link; } else { float a = atan(vO.x, vO.z); base *= 1. - .35 * smoothstep(.04, .0, abs(r - .62)); }`, { more: { side: DoubleSide } })))
    g.position.x = s * ARM
    arm.add(g)
    return g
  })
  // Gold on one side, lead on the other
  const max = 22, coinShape = lathe([[0, 0.03], [0.120, 0.03], [0.128, 0.042], [0.145, 0.042], [0.150, 0.03], [0.150, -0.03], [0.145, -0.042], [0.128, -0.042], [0.120, -0.03], [0, -0.03]], low ? 16 : 28)
  const coins = many(coinShape, piece(u, 'bronze(vO * 5. + vT.x * 9., 1., N, base, rough, metal); base *= vec3(1.45, 1.22, .66); rough *= .72; float cut = smoothstep(.06, .03, rune(vO.xz / .20, floor(vT.x * 40.))); base *= 1. - .55 * cut;'), max)
  const leads = many(lathe([[0, 0.24], [0.05, 0.24], [0.07, 0.20], [0.045, 0.15], [0.11, 0.12], [0.135, 0.09], [0.15, -0.09], [0.135, -0.11], [0, -0.11]], low ? 14 : 24), piece(u, 'iron(vO * 3. + vT.x * 7., N, base, rough, metal); base *= 1.15; if (abs(vO.y + .01) < .05) { float a = atan(vO.x, vO.z) / 6.28318 * 7.; float cut = smoothstep(.09, .05, rune(vec2((fract(a) - .5) * 1.4, (vO.y + .01) / .10), floor(a) + floor(vT.x * 30.))); base *= 1. - .6 * cut; }'), max)
  const place = (i, lead) => { // a small heap
    const ring = i < 1 ? 0 : i < 7 ? 1 : i < 11 ? 0.6 : i < 17 ? 1.2 : 0.7, layer = i < 7 ? 0 : i < 17 ? 1 : 2, a = i * 2.4 + layer
    return v(Math.sin(a) * ring * 0.42, -DROP + (lead ? 0.20 : 0.10) + layer * (lead ? 0.28 : 0.13) + ring * ring * 0.03, Math.cos(a) * ring * 0.42)
  }
  pans[0].add(coins)
  pans[1].add(leads)
  scales.add(stand, arm)
  scales.scale.setScalar(BIG)
  // Two chests on the floor
  const box = new RoundedBoxGeometry(1, 1, 1, 2, 0.04), chest = (x, k) => {
    const g = new Group(), W = 2.0, D = 1.25, T = 0.95
    const wood = `vec3 q_ = vO * vS; oak(q_ * 1.1 + uSeed, vec3(1., 0., 0.), close, N, base, rough); base *= .9; float band = min(abs(abs(q_.x) - ${(W * 0.32).toFixed(2)}), abs(abs(q_.x) - ${(W * 0.5 - 0.06).toFixed(2)})); if (band < .065) { iron(q_ * 2.4, N, base, rough, metal); base *= 1.3; vec2 r_ = vec2(band, (fract(q_.y / .22) - .5) * .22); if (length(r_) < .026) base *= 1.7; }`
    const own = { ...u, uSeed: { value: k * 3 + 5 } }, extra = 'uniform float uSeed;'
    const side = many(box.clone(), piece(own, wood, { extra }), 5)
    ;[[0, T / 2, D / 2, W, T, 0.10], [0, T / 2, -D / 2, W, T, 0.10], [W / 2, T / 2, 0, 0.10, T, D], [-W / 2, T / 2, 0, 0.10, T, D], [0, 0.06, 0, W, 0.12, D]].forEach(([a, b, c, w, h, d], i) => { side.userData.size(i, w, h, d); side.userData.put(i, (o) => { o.position.set(a, b, c); o.scale.set(w, h, d) }) })
    const lid = new Mesh(flat([new CylinderGeometry(D / 2, D / 2, W, low ? 12 : 24, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.72, 1), ...[-1, 1].map((e) => new CircleGeometry(D / 2, low ? 12 : 24, 0, Math.PI).rotateY(Math.PI / 2).scale(1, 0.72, 1).translate((e * W) / 2, 0, 0))]).translate(0, 0, -D / 2), piece(own, `if (dot(N, V) < 0.) N = -N; ${wood.replace('vO * vS', 'vO')}`, { extra, more: { side: DoubleSide } }))
    lid.position.set(0, T, D / 2); lid.rotation.x = 1.75
    const heap = new Mesh(sheet((a, b) => { const p = (a - 0.5) * 2, q = (b - 0.5) * 2; return v(p * (W / 2 - 0.05), T - 0.10 + 0.30 * (1 - p * p) * (1 - q * q) + 0.035 * Math.sin(a * 41) * Math.sin(b * 37), -q * (D / 2 - 0.05)) }, low ? 16 : 34, low ? 10 : 22, (a, b) => [a * W, b * D]), piece(u, /* glsl */ `if (N.y < 0.) N = -N; vec2 g = vUv * 5.2, id = floor(g); float best = 9.; vec2 w = vec2(0.), who = vec2(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = id + vec2(float(x), float(y)); vec3 h = hash3(vec3(c, ${(k + 2).toFixed(1)})); vec2 d = g - c - .2 - .6 * h.xy; float o = length(d) + h.z * .22; if (o < best) { best = o; w = d; who = c; } } vec3 h = hash3(vec3(who, 5.)); float r = length(w);
      ${k ? 'iron(vO * 3. + h * 5., N, base, rough, metal); base *= .8 + .6 * h.x;' : 'bronze(vO * 4. + h * 9., 1., N, base, rough, metal); base *= vec3(1.5, 1.2, .62) * (.65 + .6 * h.x); rough *= .7; glow = vec3(.20, .11, .02) * h.y;'} N = normalize(N + vec3(h.x - .5, 0., h.y - .5) * .9 + vec3(w.x, 0., w.y) * smoothstep(.40, .52, r) * 1.2); ao = smoothstep(.75, .35, r) * .8 + .2;`))
    g.add(side, lid, heap)
    g.position.set(x, FLOOR, 0.9); g.rotation.y = k ? 0.42 : -0.42
    group.add(g)
    return g
  }
  chest(5.0, 0); chest(-5.0, 1)
  // The frame: five wires with ten rings on each
  const FW = 5.6, rows = 5, y0 = 1.75, gap = 0.74, back = 4.6
  group.add(timbers(u, [[FW / 2 + 0.2, 2.35, back, 0.36, 6.0, 0.36, 1, 1, 1], [-FW / 2 - 0.2, 2.35, back, 0.36, 6.0, 0.36, 1, 1, 1], [0, 5.30, back, FW + 1.1, 0.46, 0.42, 0, 1, 0], [0, 1.0, back, FW + 0.6, 0.34, 0.34, 0, 1, 0]]))
  const wires = many(new CylinderGeometry(0.028, 0.028, FW, 8).rotateZ(Math.PI / 2), piece(u, 'iron(vO * 3., N, base, rough, metal); base *= 1.4;'), rows)
  for (let r = 0; r < rows; r++) wires.userData.put(r, (o) => o.position.set(0, y0 + r * gap, back))
  const beads = many(lathe([[0.05, 0.13], [0.16, 0.12], [0.26, 0.06], [0.285, 0], [0.26, -0.06], [0.16, -0.12], [0.05, -0.13]], low ? 14 : 28).rotateZ(Math.PI / 2), piece(u, 'if (vT.x > .5) { bronze(vO * 3. + vT.y * 9., 1., N, base, rough, metal); base *= vec3(1.35, 1.1, .7); } else if (vT.x > .2) { iron(vO * 3. + vT.y * 9., N, base, rough, metal); base *= 1.3; } else { rock(vO * 3. + vT.y * 9., .3, N, base, rough); base = uTint * uTint * .22 * (.6 + vnoise(vO * 9.)); rough = .3; } glow += uTint * vT.z * .8;'), rows * 10)
  group.add(scales, wires, beads)
  const heap = [{ n: 7, at: Array(max).fill(1) }, { n: 6, at: Array(max).fill(1) }], digit = new Float32Array(rows), lit = new Float32Array(rows), sum = [0, 0]
  const start = [v(5.0 / BIG - ARM, FLOOR / BIG - H + 0.9, 0.9 / BIG), v(-5.0 / BIG + ARM, FLOOR / BIG - H + 0.9, 0.9 / BIG)]
  let angle = 0, speed = 0, wait = 2.5, turn = 1, page = 0
  const drop = (k) => { const h = heap[k]; tell(page++ % 4); if (h.n >= max) { heap.forEach((q) => { q.n = 5; q.at.fill(1) }); return } h.at[h.n] = 0; h.n++ }
  return {
    group,
    at: [[() => `Income: ${sum[0]}`, v(ARM * BIG, (H - DROP - 0.42) * BIG, -0.9), () => sum[0] > sum[1]], [() => `Expense: ${sum[1]}`, v(-ARM * BIG, (H - DROP - 0.42) * BIG, -0.9), () => sum[1] > sum[0]], [() => { const d = sum[0] - sum[1]; return d === 0 ? 'Balanced' : `Balance: ${d > 0 ? '+' : '\u2212'}${Math.abs(d)}` }, v(0, (H + 0.85) * BIG, 0), () => sum[0] === sum[1]], ['', v(5, 0.5, 0.9)], ['', v(-5, 0.5, 0.9)]],
    poke(i) { drop(i === 1 || i === 4 ? 1 : i === 0 || i === 3 ? 0 : heap[0].n > heap[1].n ? 1 : 0); wait = 6 },
    tick(t, dt, near, eye, still) {
      wait -= dt
      if (near && wait < 0 && !still) { drop(turn = heap[0].n > heap[1].n + 1 ? 1 : heap[1].n > heap[0].n ? 0 : 1 - turn); wait = 4.2 }
      heap.forEach((h, k) => { sum[k] = h.at.slice(0, h.n).reduce((a, x) => a + (x >= 1 ? 1 : 0), 0) })
      const goal = clamp(((sum[0] - sum[1]) * 0.055 + 0.3) / 0.6) * 0.6 - 0.3
      speed += ((goal + angle) * -11 - speed * 1.9) * dt // the arm on their left goes down when there is more gold
      angle += speed * dt
      arm.rotation.z = angle + 0.006 * Math.sin(t * 0.9)
      pans.forEach((p, i) => { p.rotation.z = -arm.rotation.z - speed * 0.10; p.rotation.y = 0.06 * Math.sin(t * 0.4 + i * 2) })
      heap.forEach((h, k) => {
        const m = k ? leads : coins
        for (let i = 0; i < max; i++) {
          if (h.at[i] < 1) { h.at[i] = Math.min(1, h.at[i] + dt * 0.72); if (h.at[i] === 1) speed += (k ? 1 : -1) * 0.30 }
          const p = place(i, k), s = h.at[i], f = 1 - s, e = ease(s)
          m.userData.put(i, (o) => { o.position.copy(start[k]).lerp(p, e); o.position.y += 2.6 * Math.sin(Math.PI * s) * f; o.rotation.set((rnd(i, 3) - 0.5) * (k ? 0.12 : 0.5) + f * 9, rnd(i, 5) * 6, (rnd(i, 4) - 0.5) * (k ? 0.12 : 0.5) + f * 4); o.scale.setScalar(i < h.n ? (k ? 1.3 : 1.45) : 0.0001) })
          m.userData.tone(i, rnd(i, 8), 0, 0, 0)
        }
      })
      // The tally, from the top: tens and ones of gold, of lead, and what is left
      const show = [Math.min(10, Math.abs(sum[0] - sum[1])), sum[1] % 10, Math.floor(sum[1] / 10), sum[0] % 10, Math.floor(sum[0] / 10)]
      for (let r = 0; r < rows; r++) {
        const was = digit[r]
        digit[r] += (show[r] - digit[r]) * Math.min(1, dt * 3.2)
        lit[r] = Math.max(lit[r] * Math.exp(-dt * 1.4), Math.min(1, Math.abs(digit[r] - was) * 9))
        for (let i = 0; i < 10; i++) { const s = ease(digit[r] - i), left = FW / 2 - 0.30 - i * 0.29, right = left - (FW - 10 * 0.29 - 0.32); beads.userData.put(r * 10 + i, (o) => { o.position.set(right + (left - right) * s, y0 + r * gap, back); o.rotation.x = s * 3 + i }); beads.userData.tone(r * 10 + i, r > 2 ? 1 : r > 0 ? 0.3 : 0, rnd(i, r + 2), lit[r] * s, 1) }
      }
    },
  }
}

/* 3. Backend. Requests run in along the channels in the floor. What a memory stone
   still knows is answered at once. The rest has to go down the well, and is
   remembered for a while. */
function wellspring(u, { low, tell }) {
  const group = new Group(), WATER = 0.36, BIG = 1.12, KEYS = 6
  const pool = new Group()
  const wall = new Mesh(lathe([[1.42, 0.10], [1.43, 0.58], [1.48, 0.66], [1.92, 0.70], [1.98, 0.64], [1.96, 0.52], [1.84, 0.47], [1.84, 0.14], [2.00, 0.07], [2.04, -0.02]], low ? 60 : 130), piece(u, `float r = length(vO.xz), a = atan(vO.x, vO.z), h = vO.y; vec3 Tt = normalize(mat3(modelMatrix) * vec3(vO.z, 0., -vO.x)), Rr = normalize(mat3(modelMatrix) * vec3(vO.x, 0., vO.z)); rock(vO * 1.7, 1., N, base, rough); base *= 1.15; float s = a / 6.28318 * 22., e = abs(fract(s) - .5); base *= .8 + .35 * hash(vec3(floor(s), 3., 1.)); float joint = smoothstep(.485, .495, e); base *= 1. - .7 * joint; ao = 1. - .5 * joint;
    if (r > 1.80 && h > .15 && h < .46) { vec4 b = relief(uBraid, vec2((h - .15) / .31, a * 2.6), vec3(0., 1., 0.), Tt, 1.8, N); base *= .35 + .95 * b.b; ao = .4 + .6 * b.b; } if (h > .64 && r > 1.50 && r < 1.90) { float q = a / 6.28318 * 28., cut = smoothstep(.08, .04, rune(vec2((fract(q) - .5) * 1.2, (r - 1.70) / .34), floor(q))); base *= 1. - .7 * cut; glow = uTint * cut * (.18 + .5 * pow(.5 + .5 * sin(uTime * .8 - floor(q) * .5), 4.)); } float wet = smoothstep(.5, .25, h) * step(r, 1.46); base *= 1. - .5 * wet; rough = mix(rough, .2, wet);`))
  const uRing = { value: [v(0, 0, 9), v(0, 0, 9), v(0, 0, 9), v(0, 0, 9)] }, uDeep = { value: 0 }
  const water = new Mesh(new CircleGeometry(1.45, low ? 50 : 90).rotateX(-Math.PI / 2).translate(0, WATER, 0), piece({ ...u, uRing, uDeep }, /* glsl */ `vec2 p = vO.xz; vec2 g = vec2(vnoise(vec3(p * 3.4, uTime * .5)) - .5, vnoise(vec3(p * 3.4 + 7., uTime * .5)) - .5) * .10; float lit = 0.;
    for (int i = 0; i < 4; i++) { vec2 d = p - uRing[i].xy; float r = length(d), age = uRing[i].z, w = exp(-pow((r - age * .75) * 7., 2.)) * exp(-age * 1.1); g += d / max(r, .01) * cos((r - age * .75) * 22.) * w * .75; lit += w; }
    vec3 X = normalize(mat3(modelMatrix) * vec3(1., 0., 0.)), Z = normalize(mat3(modelMatrix) * vec3(0., 0., 1.)); N = normalize(vec3(0., 1., 0.) + X * g.x + Z * g.y); base = vec3(.004, .010, .014); rough = .05;
    vec3 l = vec3(dot(V, X), max(V.y, .15), dot(V, Z)); vec3 deep = vec3(0.); for (int i = 0; i < 4; i++) { float z = .35 + float(i) * .55; vec2 k = p - l.xz / l.y * z * .75 + g * z; float a = atan(k.x, k.y), r = length(k); float ring = smoothstep(.10, .0, abs(r - (1.05 - float(i) * .17))); float q = a / 6.28318 * 16.; float cut = smoothstep(.12, .04, rune(vec2((fract(q) - .5) * 1.3, (r - (1.05 - float(i) * .17)) / .22), floor(q) + float(i) * 20.)); deep += uTint * (cut * .55 + ring * .05) * exp(-float(i) * .55) * (.5 + 1.6 * uDeep); } glow = deep * (1. - .5 * pow(1. - max(dot(N, V), 0.), 4.)) + uTint * lit * .25;`, { extra: 'uniform vec3 uRing[4]; uniform float uDeep;' }))
  // Roots of the tree reach the water
  const roots = [0.5, 1.75, 2.9, 4.3, 5.4].map((a, i) => { const p = (r, y, b = 0) => v(Math.sin(a + b) * r, y, Math.cos(a + b) * r); return new TubeGeometry(new CatmullRomCurve3([p(2.9 + i * 0.12, -0.55, -0.5), p(2.35, 0.12, -0.34), p(2.06, 0.66, -0.16), p(1.70, 0.86 + 0.1 * (i % 2), 0), p(1.36, 0.70, 0.12), p(1.16, 0.22, 0.2)]), low ? 24 : 48, 0.105 - i * 0.008, low ? 7 : 11) })
  const bark = new Mesh(mergeGeometries(roots), piece(u, 'float a = vUv.y * 6.28318; oak(vec3(vUv.x * 5., sin(a) * .5, cos(a) * .5) * 1.4, vec3(1., 0., 0.), 1., N, base, rough); base *= .95; float vein = smoothstep(.05, .0, abs(fbm3(vO * 3.) - .5)); glow = uTint * vein * .16;', { vary: 'float b_ = uv.y * 6.28318; p += n * .020 * sin(b_ * 5. + uv.x * 24.);' }))
  pool.add(wall, water, bark)
  pool.scale.set(BIG, 1.15, BIG)
  // The stones that remember
  const stones = many(new IcosahedronGeometry(0.46, low ? 2 : 4).scale(0.86, 1.25, 0.46), piece(u, 'rock(vO * 2.0 + vT.y * 7., .5, N, base, rough); base *= 1.15; float d = rune(vO.xy / vec2(.74, .92), vT.y * 40.), cut = smoothstep(.060, .026, d) * step(.05, abs(vO.z)); base *= 1. - .75 * cut; glow = mix(uTint, vec3(1.), .25 * vT.x) * cut * (.05 + 1.9 * vT.x + 3. * vT.z); more += base * uTint * vT.x * .9 * smoothstep(.35, .0, d);'), KEYS)
  const band = new Mesh(flat([new TorusGeometry(2.05, 0.035, 6, low ? 60 : 120).rotateX(Math.PI / 2), new TorusGeometry(2.30, 0.022, 6, low ? 60 : 120).rotateX(Math.PI / 2)]), piece(u, `${gold(0.8, 2)} glow = uTint * .10;`))
  band.position.y = 2.05
  const N = low ? 6 : 9, orbs = many(new SphereGeometry(1, 14, 10), beam({ ...u, uGrow: { value: 1 } }, 'c = vT.rgb * (pow(face, 2.) * 2.6 + pow(face, 9.) * 2.5);'), N), tails = many(new CylinderGeometry(0.0, 1, 1, 8, 1, true).translate(0, 0.5, 0), beam({ ...u, uGrow: { value: 1 } }, 'c = vT.rgb * pow(1. - vUv.y, 2.) * face * .9;'), N)
  const column = new Mesh(new CylinderGeometry(0.55, 1.25, 7, low ? 20 : 36, 1, true).translate(0, 3.6, 0), beam({ ...u, uGrow: { value: 1 }, uDeep }, 'float n_ = fbm3(vec3(vO.x * 1.6, vO.y * .7 - uTime * .7, vO.z * 1.6)); c = uTint * pow(face, 1.6) * n_ * n_ * smoothstep(1., .1, vUv.y) * (.10 + .75 * uDeep);', {}))
  column.material.fragmentShader = column.material.fragmentShader.replace('uniform float uOn,', 'uniform float uDeep, uOn,')
  group.add(pool, stones, band, orbs, tails, column)
  const known = new Float32Array(KEYS).map((_, i) => (i % 2 ? 1 : 0)), beat = new Float32Array(KEYS), where = Array.from({ length: KEYS }, () => v(0, 0, 0)), names = where.map((p) => ['', p])
  let slot = 0, quick = 0, slow = 0
  const list = Array.from({ length: N }, (_, i) => ({ t: -1 - i * 0.85, key: 0, hit: true, from: 0, to: 0, a: 0 })), p = v(0, 0, 0), q = v(0, 0, 0), path = v(0, 0, 0)
  // Along a channel in the floor, r metres from the middle, then up over the wall.
  const lane = (k, r, out) => out.set(Math.sin((k * TAU) / 8) * r, r > 3.4 ? FLOOR + 0.16 : FLOOR + 0.16 + (2.0 - FLOOR) * ease((3.4 - r) / 1.0), Math.cos((k * TAU) / 8) * r)
  const IN = 2.2, UP = 0.5, UNDER = 2.4, RISE = 0.9, OUT = 2.2
  const long = (o) => (o.hit ? IN + UP + OUT : IN + UP + UNDER + RISE + OUT)
  const place = (o, t, out) => {
    const stone = where[o.key]
    if (t < IN) return lane(o.from, 11.5 - 9.1 * (t / IN), out)
    t -= IN
    if (o.hit) { if (t < UP) return lane(o.from, 2.4, out).lerp(stone, ease(t / UP)); t -= UP } else {
      const x = Math.sin(o.a * 9) * 0.6, z = Math.cos(o.a * 5) * 0.6
      if (t < UP) { const s = t / UP; return lane(o.from, 2.4, out).lerp(q.set(x, WATER, z), s).add(path.set(0, 1.1 * Math.sin(Math.PI * s), 0)) }
      t -= UP
      if (t < UNDER) return out.set(x, WATER - 1.5 * Math.sin((t / UNDER) * Math.PI), z)
      t -= UNDER
      if (t < RISE) return out.set(x, WATER, z).lerp(stone, ease(t / RISE))
      t -= RISE
    }
    const s = clamp(t / OUT)
    return s < 0.2 ? out.copy(stone).lerp(lane(o.to, 2.4, q), ease(s / 0.2)) : lane(o.to, 2.4 + 9.1 * ((s - 0.2) / 0.8), out)
  }
  const splash = (o) => { uRing.value[slot++ % 4].set(Math.sin(o.a * 9) * 0.6 / BIG, Math.cos(o.a * 5) * 0.6 / BIG, 0) }
  const was_ = v(0, 0, 0)
  return {
    group,
    at: [...names, [() => `From memory: ${quick}`, v(2.0, 3.35, -0.3), () => beat.some((b) => b > 0.35)], [() => `From the depths: ${slow}`, v(-2.0, 3.35, -0.3), () => uDeep.value > 0.5], ['The database', v(0, -0.12, -2.4)]],
    poke(i) { if (i >= 0 && i < KEYS) { known[i] = known[i] > 0.02 ? 0 : 1; beat[i] = 1; tell(2) } else { let k = 0; list.forEach((o) => { if (o.t < 0 && k < 4) { o.t = -0.01 - k++ * 0.22 } }); tell(0) } },
    tick(t, dt, near, eye, still) {
      let deep = 0.10
      for (let i = 0; i < KEYS; i++) {
        const a = (i / KEYS) * TAU + t * 0.10
        where[i].set(Math.sin(a) * 2.17, 2.10 + 0.06 * Math.sin(t * 0.9 + i * 2), Math.cos(a) * 2.17)
        if (!still) known[i] = Math.max(0, known[i] - dt / 15)
        beat[i] *= Math.exp(-dt * 1.8)
        stones.userData.tone(i, Math.min(1, known[i] * 2.4), (i + 1) / 8, beat[i], 1)
        stones.userData.put(i, (o) => { o.position.copy(where[i]); o.rotation.y = a + beat[i] * 1.2; o.scale.setScalar(1 + 0.10 * beat[i]) })
      }
      uRing.value.forEach((r) => { r.z += dt })
      if (still) return
      list.forEach((o, i) => {
        const was = o.t
        o.t += dt
        if (was < 0 && o.t >= 0) { o.a = Math.random(); o.key = Math.floor(Math.random() ** 1.6 * KEYS); o.from = [0, 1, 2, 6, 7, 3, 5][Math.floor(Math.random() * 7)]; o.to = [1, 7, 2, 6, 4, 3, 5][Math.floor(Math.random() * 7)]; o.hit = true }
        const meets = was < IN && o.t >= IN
        if (meets) { o.hit = known[o.key] > 0.02; if (!o.hit && near) tell(1) }
        const arrive = IN + UP + (o.hit ? 0 : UNDER + RISE)
        if (was < arrive && o.t >= arrive) { beat[o.key] = 1; if (o.hit) quick++; else { slow++; known[o.key] = 1 } }
        if (!o.hit) { const d = IN + UP; if ((was < d && o.t >= d) || (was < d + UNDER && o.t >= d + UNDER)) splash(o); if (o.t > d && o.t < d + UNDER) deep = 1 }
        const end = long(o), on = o.t > 0 && o.t < end, d0 = IN + UP, under = !o.hit && o.t > d0 && o.t < d0 + UNDER, back = o.t > arrive
        if (o.t > end) o.t = -0.4 - Math.random() * 2.4
        place(o, Math.max(0, o.t), p); was_.copy(p)
        place(o, Math.max(0, o.t - 0.05), p)
        path.copy(p).sub(was_)
        const size = on && !under ? 0.105 * ease(o.t * 3) * ease((end - o.t) * 3) : 0, c = back ? [1.0, 0.72, 0.34] : [0.45, 0.72, 1.0], d = Math.min(1.3, path.length() * 6)
        orbs.userData.tone(i, ...c, 1); tails.userData.tone(i, ...c, 1)
        orbs.userData.put(i, (b) => { b.position.copy(was_); b.scale.setScalar(size + 0.0001) })
        tails.userData.put(i, (b) => { b.position.copy(was_); if (path.lengthSq() > 1e-8) b.quaternion.setFromUnitVectors(v(0, 1, 0), path.normalize()); b.scale.set(size * 0.8 + 0.0001, size ? d + 0.0001 : 0.0001, size * 0.8 + 0.0001) })
      })
      uDeep.value += (deep - uDeep.value) * Math.min(1, dt * 2)
    },
  }
}

/* 4. Mobile. One pattern, two looms: one shuttle weaves the same screen on both. */
const pages = [
  (g) => { head(g, 'Shop'); [['Oak shield', '40'], ['Iron axe', '65'], ['Wool cloak', '30']].forEach(([a, b], i) => { const y = 210 + i * 190; card(g, y, 166); g.fillStyle = ['#7c4a2a', '#4d5a63', '#7a2f2f'][i]; round(g, 48, y + 22, 122, 122, 18); g.fillStyle = '#f0e6d2'; mark(g, 109, y + 83, i); g.fillStyle = '#f4ecdc'; g.font = '600 38px Grenze, serif'; g.fillText(a, 196, y + 74); g.fillStyle = '#d9a75a'; g.font = '600 34px Grenze, serif'; g.fillText(`${b} gold`, 196, y + 118) }); button(g, 'Add the shield') },
  (g) => { head(g, 'Cart'); card(g, 210, 166); g.fillStyle = '#7c4a2a'; round(g, 48, 232, 122, 122, 18); g.fillStyle = '#f0e6d2'; mark(g, 109, 293, 0); g.fillStyle = '#f4ecdc'; g.font = '600 38px Grenze, serif'; g.fillText('Oak shield', 196, 284); g.fillStyle = '#d9a75a'; g.fillText('1 \u00d7 40 gold', 196, 330); g.fillStyle = '#b8ad98'; g.font = '600 34px Grenze, serif'; g.fillText('Total', 48, 640); g.textAlign = 'right'; g.fillStyle = '#f4ecdc'; g.font = '600 47px Grenze, serif'; g.fillText('40 gold', 464, 642); g.textAlign = 'left'; button(g, 'Pay') },
  (g) => { head(g, 'Paid'); g.strokeStyle = '#d9a75a'; g.lineWidth = 10; g.beginPath(); g.arc(256, 430, 104, 0, 7); g.stroke(); g.lineWidth = 16; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(208, 434); g.lineTo(244, 472); g.lineTo(308, 394); g.stroke(); g.textAlign = 'center'; g.fillStyle = '#f4ecdc'; g.font = '600 45px Grenze, serif'; g.fillText('Payment received', 256, 624); g.fillStyle = '#b8ad98'; g.font = '600 34px Grenze, serif'; g.fillText('Your shield is on its way', 256, 672); g.textAlign = 'left'; button(g, 'Back to the shop') },
]
const round = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill() }
const card = (g, y, h) => { g.fillStyle = '#26221e'; round(g, 28, y, 456, h, 24) }
const mark = (g, x, y, i) => { g.save(); g.translate(x, y); g.strokeStyle = g.fillStyle; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); if (i === 0) { g.arc(0, 0, 36, 0, 7); g.moveTo(9, 0); g.arc(0, 0, 9, 0, 7) } else if (i === 1) { g.moveTo(-6, 40); g.lineTo(6, -38); g.moveTo(4, -30); g.quadraticCurveTo(40, -30, 34, 8); g.quadraticCurveTo(18, -4, 0, -4) } else { g.moveTo(-14, -34); g.lineTo(14, -34); g.lineTo(34, 36); g.lineTo(-34, 36); g.closePath() } g.stroke(); g.restore() }
const head = (g, title) => { g.fillStyle = '#f4ecdc'; g.font = '600 63px Grenze, serif'; g.fillText(title, 32, 150) }
const button = (g, text) => { g.fillStyle = '#d9a75a'; round(g, 28, 850, 456, 96, 26); g.fillStyle = '#1c1409'; g.font = '600 40px Grenze, serif'; g.textAlign = 'center'; g.fillText(text, 256, 911); g.textAlign = 'left' }


function looms(u, { low, tell }) {
  const group = new Group(), W = 2.2, H = 4.0, TOP = 4.75, SIDE = 2.12, TURN = 0.20, DEEP = 0.75
  const paper = document.createElement('canvas')
  paper.width = 512; paper.height = 1024
  const map = new CanvasTexture(paper)
  map.colorSpace = SRGBColorSpace; map.anisotropy = 8
  const draw = (page) => { const g = paper.getContext('2d'); g.fillStyle = '#171411'; g.fillRect(0, 0, 512, 1024); g.fillStyle = '#b8ad98'; g.font = '600 29px Grenze, serif'; g.fillText('9:41', 34, 52); round(g, 440, 32, 40, 20, 6); pages[page](g); map.needsUpdate = true }
  draw(0)
  const uLine = { value: 1 }, uBeat = { value: 0 }, uX = { value: 0 }
  // Threads that hang down, and the cloth that grows from the top
  const cloth = piece({ ...u, uPage: { value: map }, uLine, uX }, /* glsl */ `if (dot(N, V) < 0.) N = -N; float x = vUv.x, y = 1. - vUv.y; vec3 X = normalize(mat3(modelMatrix) * vec3(-1., 0., 0.)); float bow = uLine + .006 * sin(x * 9.), th = fract(x * 46.) - .5;
    if (y > bow) { if (abs(th) > .17) discard; float id = floor(x * 46.); base = vec3(.34, .29, .21) * (.65 + .5 * hash(vec3(id, 1., 1.))); N = normalize(N + X * th * 2.6); rough = .92; glow = uTint * exp(-(y - bow) * 34.) * step(uLine, .995) * 1.1; ao = .8; }
    else { vec2 g = vec2(x * 170., y * 310.); vec2 c = (floor(g) + .5) / vec2(170., 310.), f = fract(g) - .5; float over = mod(floor(g.x) + floor(g.y), 2.); vec3 pic = mix(texture2D(uPage, vec2(c.x, 1. - c.y)).rgb, texture2D(uPage, vUv).rgb, .45); float yarn = .78 + .5 * vnoise(vec3(over > .5 ? g * vec2(.35, 1.) : g * vec2(1., .35), 2.)); base = pic * .60 * yarn; N = normalize(N + (over > .5 ? vec3(0., -f.y, 0.) : X * f.x) * 1.1 * close); ao = mix(1., .72 + .5 * (1. - max(abs(f.x), abs(f.y)) * 1.4), close); rough = .95; glow = pic * pic * .62 + uTint * exp(-(bow - y) * 46.) * step(uLine, .995) * 1.7; float edge = min(x, 1. - x); if (edge < .022) { base = uTint * uTint * .3 * yarn; glow = vec3(0.); } }`, { extra: 'uniform sampler2D uPage; uniform float uLine, uX;', more: { side: DoubleSide } })
  const stone_ = [], frames = [1, -1].map((s) => {
    const g = new Group(), X = W / 2 + 0.20
    const wall = new Mesh(new PlaneGeometry(W, H, 1, 1).rotateY(Math.PI), cloth)
    wall.position.set(0, TOP - 0.16 - H / 2, 0)
    g.add(wall, timbers(u, [[X, 2.05, 0.10, 0.26, 2 * (2.05 - FLOOR), 0.30, 1, 1, 1], [-X, 2.05, 0.10, 0.26, 2 * (2.05 - FLOOR), 0.30, 1, 1, 1], [0, 0.42, 0.16, 2 * X + 0.1, 0.22, 0.20, 0, 1, 0]]))
    const rods = new Mesh(flat([new CylinderGeometry(0.17, 0.17, 2 * X + 0.75, low ? 12 : 22).rotateZ(Math.PI / 2).translate(0, TOP, 0.04), ...[-1, 1].flatMap((e) => [new TorusGeometry(0.17, 0.05, 6, 20).rotateY(Math.PI / 2).translate(e * (X + 0.18), TOP, 0.04), new CylinderGeometry(0.06, 0.24, 0.18, 16).rotateZ((-e * Math.PI) / 2).translate(e * (X + 0.46), TOP, 0.04)])]), piece(u, 'oak(vO * 1.2, vec3(1., 0., 0.), close, N, base, rough); float x = abs(vO.x); if (x > 1.18) { bronze(vO * 2., .7, N, base, rough, metal); } else { float s = vO.x * 5.4, a = atan(vO.y - 4.75, vO.z - .04), cut = smoothstep(.09, .05, rune(vec2((fract(s) - .5) * 1.2, (a + 1.6) * 1.1), floor(s))); base *= 1. - .7 * cut; glow = uTint * cut * .5; }'))
    const heddle = new Mesh(flat([0.34, 0.62].map((y) => new CylinderGeometry(0.045, 0.045, 2 * X + 0.2, 8).rotateZ(Math.PI / 2).translate(0, y * H, -0.24))), piece(u, 'oak(vO * 2., vec3(1., 0., 0.), close, N, base, rough); base *= 1.2;'))
    g.add(rods, heddle)
    g.position.set(s * SIDE, 0, DEEP)
    g.rotation.y = s * TURN
    group.add(g)
    for (let i = 0; i < 12; i++) stone_.push([g, -W / 2 + 0.1 + (i / 11) * (W - 0.2), i + (s > 0 ? 0 : 12)])
    return { g, heddle }
  })
  const weights = many(new TorusGeometry(0.075, 0.045, 7, 14).scale(1, 1.15, 0.9), piece(u, 'rock(vO * 6. + vT.x * 9., .4, N, base, rough); base *= 1.2;'), stone_.length)
  // The shuttle: a small boat of light that carries the thread
  const shuttle = new Mesh(lathe([[0, 0.40], [0.03, 0.34], [0.075, 0.18], [0.085, 0], [0.075, -0.18], [0.03, -0.34], [0, -0.40]], low ? 10 : 18).rotateZ(Math.PI / 2).scale(1, 0.75, 1.1), piece({ ...u, uBeat }, 'oak(vO * 3., vec3(1., 0., 0.), close, N, base, rough); if (abs(vO.x) > .24) bronze(vO * 4., 1., N, base, rough, metal); if (abs(vO.x) < .19 && normalize(vO.yz).y > .55) { base = vec3(0.); glow = uTint * 3.2; } glow += uTint * .25;', { extra: 'uniform float uBeat;' }))
  const trail = new Mesh(new PlaneGeometry(1, 1).translate(-0.5, 0, 0), beam({ ...u, uGrow: { value: 0 } }, 'c = uTint * pow(1. - abs(vUv.y - .5) * 2., 5.) * pow(vUv.x, 1.6) * 1.8;'))
  trail.material.side = DoubleSide
  // The pattern both are woven from
  const post = new Mesh(lathe([[0.0, 0.60], [0.30, 0.60], [0.34, 0.54], [0.22, 0.44], [0.17, 0.24], [0.34, 0.10], [0.42, 0.0], [0.42, -0.05]], low ? 26 : 50), piece(u, gold(0.7, 2)))
  post.position.z = -1.35
  const stone = new Mesh(new IcosahedronGeometry(0.42, low ? 2 : 4).scale(1, 1.15, 0.5), piece({ ...u, uBeat }, 'rock(vO * 2.2, .45, N, base, rough); base *= 1.2; vec2 q = vec2(vO.x + vO.y, vO.x - vO.y) * 1.7; vec2 e = abs(abs(q) - .22); float d = min(max(e.x, abs(q.y) - .55), max(e.y, abs(q.x) - .55)), cut = smoothstep(.055, .025, d) * step(.05, abs(vO.z)); base *= 1. - .7 * cut; glow = uTint * cut * (.8 + .3 * sin(uTime * 1.6) + 5. * uBeat);', { extra: 'uniform float uBeat;' }))
  const wires = [1, -1].map((s) => new TubeGeometry(new CatmullRomCurve3([v(0, 0.62, -1.35), v(s * 0.36, 0.22, -1.20), v(s * 1.0, 0.05, -0.70), v(s * 1.55, 0.10, 0.0), v(s * 2.0, 0.45, 0.62)]), low ? 30 : 60, 0.022, 7))
  const wire = new Mesh(mergeGeometries(wires), piece({ ...u, uBeat, uLine }, 'bronze(vO * 4., .8, N, base, rough, metal); glow = uTint * (.20 + 2.2 * step(uLine, .995) * pow(.5 + .5 * sin(vUv.x * 14. - uTime * 5.), 8.) + 3. * uBeat * exp(-pow((vUv.x - 1. + uBeat) / .12, 2.)));', { extra: 'uniform float uBeat, uLine;' }))
  group.add(weights, shuttle, trail, post, stone, wire)
  let page = 0, wait = 3, phase = 0, x = 0 // phase 0: done, 1: the old one comes off, 2: weaving
  const next = () => { if (phase) return; phase = 1; uBeat.value = 1; tell((page + 1) % pages.length) }
  const front = (px, out) => { const s = Math.sign(px) || 1, d = px - s * SIDE, c = Math.cos(TURN), k = Math.sin(s * TURN), lx = Math.max(-1.35, Math.min(1.35, d / c)); return out.set(s * SIDE + lx * c - 0.20 * k, 0, DEEP - lx * k - 0.20 * c) }
  const spot = v(0, 0, 0)
  return {
    group,
    at: [['Android', v(SIDE, TOP + 0.55, DEEP), () => phase > 0], ['iPhone', v(-SIDE, TOP + 0.55, DEEP), () => phase > 0], ['One codebase', v(0, 0.22, -1.8), () => phase > 0]],
    poke() { next(); wait = 9 },
    tick(t, dt, near, eye, still) {
      if (near && !still && phase === 0) { wait -= dt; if (wait < 0) next() }
      uBeat.value *= Math.exp(-dt * 1.2)
      if (phase === 1) { uLine.value = Math.max(0.02, uLine.value - dt * (still ? 99 : 0.95)); if (uLine.value <= 0.02) { page = (page + 1) % pages.length; draw(page); phase = 2; x = 0 } }
      if (phase === 2) { x += dt * 2.3; uLine.value = Math.min(1, uLine.value + dt * (still ? 99 : 0.20)); if (uLine.value >= 1) { phase = 0; wait = 5 } }
      const go = Math.sin(x), px = go * 3.35, y = TOP - 0.16 - uLine.value * H, on = phase === 2 ? 1 : 0
      front(px, spot)
      const rest = v(SIDE, 0.62, DEEP - 0.12)
      shuttle.position.set(spot.x, y, spot.z).lerp(rest, on ? 0 : 1)
      shuttle.rotation.set(0, on ? Math.sign(px) * TURN : TURN, 0)
      trail.material.uniforms.uGrow.value += (on * Math.abs(Math.cos(x)) - trail.material.uniforms.uGrow.value) * Math.min(1, dt * 8)
      trail.position.copy(shuttle.position); trail.rotation.y = shuttle.rotation.y; trail.scale.set(1.9 * Math.sign(Math.cos(x) || 1), 0.10, 1)
      frames.forEach(({ heddle }, i) => { heddle.position.z = on * 0.07 * Math.sin(x * 2 + i * 3) })
      stone_.forEach(([g, sx, i]) => { spot.set(sx, 0.42 + TOP - 0.16 - H - 0.30 + 0.02 * Math.sin(t * 0.9 + i) - (i % 2) * 0.10, 0.02 * Math.sin(t * 0.7 + i * 1.7)).applyMatrix4(g.matrix); weights.userData.tone(i, rnd(i, 4), 0, 0, 0); weights.userData.put(i, (o) => { o.position.copy(spot); o.rotation.y = i }) })
      stone.position.set(0, 1.10 + 0.035 * Math.sin(t * 1.1), -1.35)
      stone.rotation.y = Math.PI + 0.3 * Math.sin(t * 0.6)
    },
  }
}

export const rites = [council, counting, wellspring, looms]
