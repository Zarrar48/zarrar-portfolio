import { CatmullRomCurve3, CylinderGeometry, Group, Mesh, TorusGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createFire } from './carve'
import { flat, lathe } from './housekit'
import { goods } from './houses'
import { clamp, ease, many, piece, rnd, TAU, v } from './kit'
import { mason } from './mason'
import { cottage, disc, ENDS, heads, sign, surround, throwAt, wisps, yard } from './yard'

/* 5. NafaFlow, bookings: a wheel of hours turns behind the calendar. When a lantern
   falls out, the next one waiting in the tower takes its place. */
const CY = 11.7, R = 9.1, N = 18, Z = -2.8, W = 12.6, H = 7.3, HALF = 0.62

export function* wheel({ kit, low, hang, shared }) {
  const group = new Group(), y = yard(kit), tower = yard(kit), wheel_ = new Group(), out = kit.outside
  /* The wheel: two rims of oak, planks between them, spokes, and an axle in iron */
  const n = low ? 72 : 144, bar = (r, w, d, z) => lathe([[r - w, z - d], [r + w, z - d], [r + w, z + d], [r - w, z + d], [r - w, z - d]], n).rotateX(Math.PI / 2)
  const rim = new Mesh(flat(ENDS.flatMap((e) => [bar(R, 0.42, 0.14, e * HALF), bar(R - 1.75, 0.18, 0.11, e * HALF)])), piece(out, `bool inner_ = false; float r = length(vO.xy), a = atan(vO.x, vO.y); vec3 M = normalize(mat3(modelMatrix) * vec3(vO.xy / r, 0.)), T_ = normalize(mat3(modelMatrix) * vec3(vO.y / r, -vO.x / r, 0.)); float part_ = a / 6.28318 * 9., id = floor(part_ + .5); oak(vec3(a * 9., r + id * 3., vO.z) * .9, vec3(1., 0., 0.), close, N, base, rough); base *= .75 + .5 * hash(vec3(id, step(8., r), 1.));
    if (vO.z > .74 && r > 8.72 && r < 9.48) { vec4 b = relief(uBraid, vec2((r - 8.72) / .76, a * 9.), M, T_, 1.9, N); vec3 b2; float r2, m2; bronze(vO, .7, N, b2, r2, m2); float g = smoothstep(.5, .62, b.b) * smoothstep(.72, .5, fbm3(vO * .8)) * .8; base = mix(base, b2, g) * (.3 + .95 * b.b); rough = mix(rough, r2, g); metal = m2 * g; ao = .4 + .6 * b.b; }
    // Where two pieces meet: a dark joint, a plate of iron over it, four bolts
    float j = abs(fract(part_) - .5), away = (.5 - j) / 9. * 6.28318 * r; vec2 bolt = vec2(abs(away - .26), abs(abs(r - 9.1) - .22)); if (away < .012) base *= .15; else if (away < .42 && r > 8.) { iron(vO * 2., N, base, rough, metal); base *= length(bolt) < .055 ? 1.9 : 1.15; ao = 1.; }
    more += base * uTint * (.4 + .75 * exp(-abs(r - 9.) * 1.4)); ${kit.heart} ${kit.fade}`, { extra: kit.extra }))
  wheel_.add(rim)
  const spoke = yard(kit)
  for (let i = 0; i < N / 2; i++) { const a = (i / (N / 2)) * TAU, s = Math.sin(a), c = Math.cos(a); for (const e of ENDS) spoke.from([s * 0.8, c * 0.8, e * (HALF - 0.05)], [s * (R - 0.25), c * (R - 0.25), e * (HALF - 0.05)], 0.22, 0.36, 0, 1); if (!low || i % 3 === 0) spoke.beam(s * 4.6, c * 4.6, 0, 0.16, 0.16, 2 * HALF, 2) }
  for (let i = 0; i < N * 2; i++) { const a = ((i + 0.5) / (N * 2)) * TAU; spoke.beam(Math.sin(a) * (R - 0.05), Math.cos(a) * (R - 0.05), 0, 0.07, 0.78, 2 * HALF - 0.18, 2, 0, 0, -a) }
  spoke.geo('turned', new CylinderGeometry(0.42, 0.42, 3.6, low ? 14 : 26).rotateX(Math.PI / 2))
  for (const e of ENDS) { spoke.geo('iron', new CylinderGeometry(0.98, 0.98, 0.12, low ? 18 : 36).rotateX(Math.PI / 2).translate(0, 0, e * (HALF + 0.12))).geo('iron', new TorusGeometry(0.46, 0.06, 6, 24).translate(0, 0, e * 1.2)).geo('iron', new TorusGeometry(0.98, 0.05, 6, 36).translate(0, 0, e * (HALF + 0.18))); for (let i = 0; i < 9; i++) { const a = ((i + 0.5) / 9) * TAU; spoke.geo('iron', new CylinderGeometry(0.07, 0.07, 0.10, 6).rotateX(Math.PI / 2).translate(Math.sin(a) * 0.78, Math.cos(a) * 0.78, e * (HALF + 0.21))) } }
  const spokes = spoke.done()
  wheel_.add(...spokes.list)
  wheel_.position.set(0, CY, Z)
  // The hours: plates of bronze with a rune, between the lanterns
  const hours = many(new RoundedBoxGeometry(0.62, 0.74, 0.08, 2, 0.05), piece(out, `bool inner_ = false; bronze(vO * 2.4 + vT.x * 3., .75, N, base, rough, metal); vec2 e = vec2(.31, .37) - abs(vO.xy); float edge = min(e.x, e.y), cut = vO.z > .03 ? smoothstep(.10, .05, rune(vO.xy / .50, vT.x)) : 0.; if (abs(edge - .055) < .012) base *= .3; base *= 1. - .7 * cut; glow = uTint * cut * (.12 + 2. * vT.y); ${kit.heart} ${kit.fade}`, { extra: kit.extra }), N)
  /* Two trestles on piers of stone, braced both ways */
  for (const k of ENDS) for (const z of [Z - 1.75, Z + 1.75]) {
    y.lay('cut', (m) => m.block([k * 6.5 - 0.95, k * 6.5 + 0.95], [-0.4, 0.95], [z - 0.62, z + 0.62], { bevel: 0.07, ledge: 0.42 }))
    y.from([k * 6.6, 0.8, z], [k * 0.42, CY + 0.3, z], 0.62, 0.62, z > Z ? 1 : 0, 1)
    y.geo('iron', new RoundedBoxGeometry(0.95, 0.42, 0.80, 1, 0.03).rotateZ(k * 0.55).translate(k * 6.35, 1.14, z))
  }
  yield
  for (const k of ENDS) y.from([k * 6.2, 1.5, Z - 1.6], [k * 4.2, 5.2, Z + 1.6], 0.24, 0.28).from([k * 6.2, 1.5, Z + 1.6], [k * 4.2, 5.2, Z - 1.6], 0.24, 0.28).beam(k * 4.1, 5.3, Z, 0.34, 0.34, 3.9, 2)
  for (const z of [Z - 1.75, Z + 1.75]) { y.beam(0, 4.6, z, 9.0, 0.46, 0.44, 0, 0, 1).beam(0, CY - 0.62, z, 2.0, 0.5, 0.62, 0, 0, 1).beam(0, CY + 0.62, z, 1.7, 0.36, 0.60, 0, 0, 1); for (const k of ENDS) y.from([k * 0.3, 4.8, z], [k * 2.0, 8.2, z], 0.22, 0.26) }

  /* The frame of the calendar, on two posts of its own, under a small roof */
  const F = -0.15
  for (const k of ENDS) {
    y.beam(k * 7.0, 8.6, F - 0.08, 0.58, 16.0, 0.58, 1, 1, 1).lay('cut', (m) => m.block([k * 7.0 - 0.62, k * 7.0 + 0.62], [-0.4, 0.72], [F - 0.70, F + 0.54], { bevel: 0.06, ledge: 0.32 })).from([k * 7.0, 0.7, F + 2.2], [k * 7.0, 4.6, F + 0.2], 0.28, 0.32).from([k * 6.8, 5.4, F - 0.08], [k * 5.0, 7.4, F - 0.08], 0.26, 0.30)
    y.from([k * 7.0, 15.2, F - 0.1], [k * 5.6, 16.4, F - 0.1], 0.24, 0.28)
  }
  surround(y, W, H, CY, F + 0.05, 0.50)
  const cap = [[1.55, 16.35], [0.95, 17.0], [0.01, 18.45]]
  y.beam(0, 16.5, F - 0.08, 15.4, 0.42, 0.46, 0, 2, 1).roof(cap, -7.9, 7.9, { turn: Math.PI / 2, z: F - 0.08 }).beam(0, 18.52, F - 0.08, 16.0, 0.24, 0.26, 0, 1)
  for (const k of ENDS) { y.lay('board', (m) => m.boards(k > 0 ? (u, q, d) => [7.35 + d, q, F - 0.08 - u] : (u, q, d) => [-7.35 - d, q, F - 0.08 + u], -0.95, 0.95, 16.6, (u) => 18.4 - Math.abs(u) * 1.5, { wide: 0.3 })); for (const e of ENDS) for (let i = 0; i < 2; i++) y.from([k * 7.95, cap[i][1], F - 0.08 + e * cap[i][0]], [k * 7.95, cap[i + 1][1], F - 0.08 + e * cap[i + 1][0]], 0.12, 0.34, 1) }
  heads(y, 7.8, 18.5, F - 0.08, 0.50, low)
  yield

  /* The bath house beside it, where people wait */
  y.at(-8.0, 0, 3.4, 0.55, () => {
    cottage(y, { w: 4.2, d: 4.4, h: 3.0, rise: 3.0, low, size: 1.1 })
    y.geo('iron', new RoundedBoxGeometry(0.07, 0.07, 1.1, 1, 0.02).translate(0, 5.05, 2.75)); for (const k of ENDS) y.geo('iron', new CylinderGeometry(0.014, 0.014, 0.30, 5).translate(k * 0.22, 4.9, 3.0))
    y.beam(1.62, 0.50, 2.86, 1.7, 0.10, 0.50, 0); for (const k of ENDS) y.beam(1.62 + k * 0.65, 0.24, 2.86, 0.12, 0.46, 0.42)
  })
  const mark = sign(kit, 1, disc())
  mark.userData.put(0, (o) => { o.position.set(-8.0 + Math.sin(0.55) * 3.0, 4.06, 3.4 + Math.cos(0.55) * 3.0); o.rotation.y = 0.55 })

  /* The tower where the next ones wait: four posts, braces, a ladder, and the chute on top */
  const chan = [v(12.2, 23.3, Z), v(8.6, 22.3, Z), v(4.6, 21.6, Z), v(1.6, 21.25, Z)], flume = new CatmullRomCurve3(chan), T = [[8.4, 21.6], [10.6, 22.2]]
  for (const [x, h] of T) for (const e of ENDS) tower.beam(x, h / 2 + 0.3, Z + e * 0.95, 0.40, h, 0.40, 1, e > 0 ? 1 : 0, 1).lay('cut', (m) => m.block([x - 0.45, x + 0.45], [-0.6, 0.6], [Z + e * 0.95 - 0.45, Z + e * 0.95 + 0.45], { bevel: 0.05, ledge: 0.25 }))
  yield
  for (let q = 1.2; q < 19; q += 4.5) {
    for (const e of ENDS) { tower.from([8.4, q, Z + e * 0.95], [10.6, q + 4.1, Z + e * 0.95], 0.17, 0.22).from([10.6, q, Z + e * 0.95], [8.4, q + 4.1, Z + e * 0.95], 0.17, 0.22).beam(9.5, q + 4.3, Z + e * 0.98, 2.8, 0.28, 0.26, 0) }
    for (const [x] of T) tower.beam(x, q + 4.3, Z, 0.26, 0.28, 2.3, 2)
  }
  for (const e of ENDS) tower.beam(10.9, 10.2, Z + 0.1 + e * 0.30, 0.09, 20.4, 0.11, 1)
  for (let i = 0; i < 34; i++) tower.beam(10.9, 0.9 + i * 0.58, Z + 0.1, 0.07, 0.07, 0.66, 2)
  for (let i = 0; i < 3; i++) { const p = chan[i], q = chan[i + 1]; for (const s of ENDS) tower.from([p.x, p.y, p.z + s * 0.46], [q.x, q.y, q.z + s * 0.46], 0.09, 0.56); tower.from([p.x, p.y - 0.30, p.z], [q.x, q.y - 0.30, q.z], 0.92, 0.10) }
  for (let i = 0; i < 9; i++) { const p = flume.getPointAt(0.06 + i * 0.11); tower.beam(p.x, p.y - 0.42, p.z, 0.16, 0.16, 1.35, 2); for (const s of ENDS) tower.beam(p.x, p.y - 0.05, p.z + s * 0.54, 0.12, 0.72, 0.10) }
  tower.from([8.4, 18.6, Z + 0.95], [5.4, 21.4, Z + 0.55], 0.24, 0.28).from([8.4, 18.6, Z - 0.95], [5.4, 21.4, Z - 0.55], 0.24, 0.28)
  // Little things at the foot
  const loose = mason(low, 26); for (let i = 0; i < (low ? 12 : 30); i++) { const s = 0.08 + 0.18 * rnd(i, 32) ** 2, k = i % 2 ? 1 : -1; loose.rock(k * (6.5 + (rnd(i, 33) - 0.5) * 2.6), s * 0.3, Z + (i % 4 > 1 ? 1.75 : -1.75) + (rnd(i, 34) - 0.3) * 1.6, s) }
  y.geo('cut', loose.done())
  const kept = goods(kit, [['barrel', -5.2, 0, 5.1, 1.0], ['bucket', -4.5, 0, 5.6, 0.62], ['barrel', 7.4, 0, 1.4, 1.15], ['basket', 6.4, 0, 2.0, 0.75], ['jar', 8.3, 0, 1.9, 0.9]], out)
  const a = y.done({ more: 1.4 }), b = tower.done(), screen = hang({ w: W, h: H })
  screen.group.position.set(0, CY, F)
  // Each place on the wheel is a lantern
  const cage = [0, 1, 2, 3, 4, 5].map((k) => new CylinderGeometry(0.022, 0.022, 0.56, 5).translate(0.345, 0, 0).rotateY((k * TAU) / 6))
  const lamp = many(flat([lathe([[0, 0.62], [0.10, 0.60], [0.36, 0.36], [0.40, 0.30], [0.31, 0.27], [0.31, -0.27], [0.40, -0.30], [0.36, -0.40], [0.12, -0.46], [0, -0.52]], low ? 10 : 24), ...cage, new TorusGeometry(0.13, 0.035, 6, 14).translate(0, 0.74, 0)]), piece(out, 'float a = atan(vO.x, vO.z) / 6.28318 * 6., r = length(vO.xz), glass_ = step(abs(vO.y), .265) * step(r, .322); iron(vO * 3., N, base, rough, metal); base *= 1.3; more += base * vT.rgb * vT.a * 1.5; if (glass_ > .5) { base = vec3(.02); metal = 0.; rough = .2; glow = vT.rgb * vT.a * (.35 + 1.1 * exp(-dot(vO.xy, vO.xy) * 14.) + .5 * fbm3(vec3(vO.xy * 5., uTime * .7 + vT.a * 9.))) * (.45 + .8 * max(dot(N, V), 0.)); }'), N + 6)
  const sparks = wisps(kit, 14)
  group.add(wheel_, ...a.list, ...b.list, screen.group, lamp, hours, mark, sparks, ...kept)
  const fire = createFire(shared, a.candles.length ? a.candles : [[0, -9, 0, 0.01]])
  group.add(fire.mesh)
  const full = new Float32Array(N).fill(1), p = v(0, 0, 0), q = v(0, 0, 0), front = Z + HALF + 0.42
  let gone = -1, drop = 0, fill = 0, wait = 3, line = 0
  const place = (i, turn, to) => { const c = (i / N) * TAU + turn; return to.set(Math.sin(c) * (R + 0.05), CY + Math.cos(c) * (R + 0.05) - 0.72, front) }
  return {
    group, screen, hearth: v(-3, 3.6, 5), parts: [[screen.back], [sparks, lamp], [rim, ...spokes.list, hours], [a.board, a.shake, mark]],
    at: [v(-3.4, 16.2, 0.4), v(8.2, 19.9, -1.6), v(-7.6, 17.2, -1.6), v(-8.0, 7.6, 3.4)],
    tick(t, o, chosen, eye, dt) {
      const turn = t * 0.075
      wheel_.rotation.z = -turn
      // Somebody cancels: a lantern near the right side goes dark and falls.
      wait -= dt
      if (gone < 0 && wait < 0 && o > 0.8) { gone = Array.from({ length: N }, (_, i) => i).sort((x, w) => Math.abs((((x / N) * TAU + turn) % TAU) - 5.35) - Math.abs((((w / N) * TAU + turn) % TAU) - 5.35))[0]; drop = 0; fill = 0 }
      if (gone >= 0) {
        drop += dt
        const c = ((gone / N) * TAU + turn) % TAU
        if (drop > 1.2 && fill === 0 && (c < 0.35 || c > TAU - 0.06)) fill = 0.001
        if (fill > 0) { fill = Math.min(1, fill + dt * 0.9); if (fill === 1) { full[gone] = 1; gone = -1; wait = 4; line = 0 } }
      }
      line = Math.min(1, line + dt * 0.8)
      for (let i = 0; i < N; i++) {
        place(i, turn, p)
        const away = i === gone, f = away ? Math.max(0, drop - 0.7) : 0
        if (away && fill > 0) p.lerp(flume.getPointAt(1, q), 1 - ease(fill))
        lamp.userData.tone(i, ...(away && fill === 0 ? [1, 0.18, 0.10] : [0.45, 1, 0.72]), (away ? (fill > 0 ? 2.4 : Math.exp(-drop * 1.4) * 1.6) : 1.15) * ease(o * 2.6 - i * 0.09))
        lamp.userData.put(i, (m) => { m.position.copy(p); if (away && fill === 0) m.position.y -= 4.5 * f * f; m.rotation.z = 0.08 * Math.sin(t * 1.1 + i) + f * 1.5; m.scale.setScalar(away && fill === 0 ? Math.max(0.0001, 1.25 * (1 - f / 1.6)) : 1.25) })
        const c = ((i + 0.5) / N) * TAU + turn, near = Math.max(0, Math.cos(c)) ** 12
        hours.userData.tone(i, i * 1.7 + 1, near * o + 0.6 * (chosen === 2), 0, 0); hours.userData.put(i, (m) => { m.position.set(Math.sin(c) * R, CY + Math.cos(c) * R, Z + HALF + 0.19); m.rotation.z = -c })
      }
      for (let i = 0; i < 6; i++) { flume.getPointAt(clamp(0.97 - (i + (1 - line)) * 0.15), p); lamp.userData.tone(N + i, 1, 0.70, 0.30, 1.1 * ease(o * 2 - 0.4)); lamp.userData.put(N + i, (m) => { m.position.set(p.x, p.y + 0.42, p.z); m.rotation.z = 0.05 * Math.sin(t + i); m.scale.setScalar(1.0) }) }
      for (let i = 0; i < 14; i++) { const s = (t * 0.6 + i / 14) % 1; flume.getPointAt(1, q); place(gone < 0 ? 0 : gone, turn, p); throwAt(sparks, i, q, p, fill > 0 ? s : 0, 0.6, 0.12, [0.5, 1, 0.75]) }
      mark.userData.tone(0, 7, 0.4 + 0.8 * (chosen === 3), 0.3, 0)
    },
  }
}
