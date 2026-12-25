import { CatmullRomCurve3, CylinderGeometry, Group, TorusGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createFire } from './carve'
import { serpents } from './carver'
import { lathe, patterns, round } from './housekit'
import { goods, table } from './houses'
import { clamp, ease, rnd, v } from './kit'
import { courses, mason, slope } from './mason'
import { awning, cottage, disc, ENDS, heads, lining, room, sign, stall, surround, throwAt, vaulted, WARM, wisps, yard } from './yard'

/* 2. Kaamlo Web, home services: a market square in front of the town hall. A call goes from
   a house to the hall, its bell rings, and the hall sends somebody to help. */
const W = 15.4, D = 2.4, ZH = -3.6, CY = 12.1, FLOOR = 6.4
// x, z, which way it looks. The last of each side is a stall.
const HOMES = [[-9.2, -1.7, 0.55], [-8.4, 3.3, 0.85], [-5.3, 6.7, 0.75], [9.2, -1.7, -0.55], [8.4, 3.3, -0.85], [4.7, 5.9, -0.70]]

export function* town({ kit, low, hang, shared }) {
  const group = new Group(), hall = yard(kit), homes = yard(kit), square = yard(kit), row = low ? 0.98 : 0.74, awnings = [], stock = []
  /* The town hall: three arches of stone, a balcony, and a floor of oak that carries the screen */
  const gates = [[-4.75, 1.5, 3.1, 0.60], [0, 1.9, 3.3, 0.72], [4.75, 1.5, 3.1, 0.60]], rows = [...courses(-0.3, FLOOR - 0.4, row, 6), [FLOOR - 0.4, FLOOR, 0.24]], ROOF = [[D + 1.15, 16.4], [D, 17.1], [D * 0.5, 18.5], [0.01, 20.4]]
  yield* hall.slowly(0, 0, ZH, 0, function* () {
    hall.lay('cut', (m) => vaulted(m, (u, y, d) => [u, y, D + d], -W / 2, W / 2, rows, gates, low))
    for (const k of ENDS) hall.lay('cut', (m) => { const face = k > 0 ? (u, y, d) => [W / 2 + d, y, -u] : (u, y, d) => [-W / 2 - d, y, u]; m.sheet(face, -D, D, -0.3, FLOOR, 1, 3).wall(face, -D, D, rows) })
    hall.lay('cut', (m) => { const face = (u, y, d) => [-u, y, -D - d]; m.sheet(face, -W / 2, W / 2, -0.3, FLOOR, 2, 3).wall(face, -W / 2, W / 2, rows, { size: 1.6 }) })
    for (const g of gates) hall.lay('cut', (m) => lining(m, g, D - 0.85, D, low))
    yield
    // The floor above, in boards, between posts with serpents
    const top = (u) => { const a = Math.abs(u); return a > D * 0.5 ? 17.1 + 1.4 * (1 - (a - D * 0.5) / (D * 0.5)) : 18.5 + 1.9 * (1 - a / (D * 0.5)) }
    hall.lay('board', (m) => m.boards((u, y, d) => [u, y, D + d], -W / 2, W / 2, FLOOR, 17.0, { holes: [[0, CY, 6.1, 3.5]] }).boards((u, y, d) => [-u, y, -D - d], -W / 2, W / 2, FLOOR, 17.0, { wide: 0.9 }))
    for (const k of ENDS) {
      yield
      hall.lay('board', (m) => m.boards(k > 0 ? (u, y, d) => [W / 2 + d, y, -u] : (u, y, d) => [-W / 2 - d, y, u], -D, D, FLOOR, (u) => top(u) - 0.08))
      hall.beam(k * (W / 2 - 0.02), 11.7, D + 0.06, 0.66, 10.6, 0.66, 1).beam(k * (W / 2), 11.7, -D, 0.5, 10.6, 0.5, 1, 1)
      for (const g of serpents((u, y, d) => [k * (W / 2 - 0.02) + u, y + 7.5, D + 0.39 + d], 0.58, 9.2, { loops: low ? 7 : 11, body: 0.078, thick: 0.07, low, seed: 5 })) hall.geo('carve', g)
      for (const q of [FLOOR + 0.2, 11.4, 16.8]) hall.beam(k * (W / 2 + 0.08), q, 0, 0.28, 0.34, 2 * D, 2, 1)
      hall.from([k * (W / 2 + 0.10), FLOOR + 0.5, D - 0.3], [k * (W / 2 + 0.10), 11.2, -D + 0.3], 0.20, 0.28).from([k * (W / 2 + 0.10), 11.6, -D + 0.3], [k * (W / 2 + 0.10), 16.6, D - 0.3], 0.20, 0.28).pane(k * (W / 2 + 0.09), 18.1, 0, (k * Math.PI) / 2, 0.30, 0.42)
      for (let i = 0; i < 3; i++) for (const e of ENDS) hall.from([k * (W / 2 + 0.95), ROOF[i][1], e * ROOF[i][0]], [k * (W / 2 + 0.95), ROOF[i + 1][1], e * ROOF[i + 1][0]], 0.14, 0.42, 1)
    }
    yield
    hall.roof(ROOF, -W / 2 - 0.9, W / 2 + 0.9, { turn: Math.PI / 2 }).beam(0, 20.5, 0, W + 1.9, 0.28, 0.32, 0, 1)
    yield
    heads(hall, W / 2 + 0.5, 20.45, 0, 0.55, low)
    for (let i = 0; i < 13; i++) hall.beam(-7.2 + i * 1.2, 16.6, D + 0.55, 0.17, 0.24, 1.3, 2, 0, 0, 0, 0.5)
    yield
    // The balcony: brackets, a floor, and a rail on turned posts
    for (let i = 0; i < 7; i++) { const x = -7.2 + i * 2.4; hall.from([x, FLOOR - 0.95, D + 0.16], [x, FLOOR - 0.05, D + 1.0], 0.20, 0.24).beam(x, FLOOR + 0.02, D + 0.62, 0.22, 0.24, 1.35, 2) }
    hall.beam(0, FLOOR + 0.12, D + 1.18, W + 0.5, 0.32, 0.24, 0, 1, 1).lay('deck', (m) => m.boards((u, q, o) => [q, FLOOR + 0.20 + o, D + 0.62 + u], -0.56, 0.56, -W / 2, W / 2, { wide: 0.28 }))
    hall.beam(0, 7.46, D + 1.16, W + 0.5, 0.14, 0.20, 0)
    const spindle = lathe([[0, 0.92], [0.07, 0.92], [0.05, 0.80], [0.095, 0.62], [0.045, 0.40], [0.085, 0.16], [0.05, 0.06], [0.08, 0], [0, 0]], low ? 6 : 10)
    for (let i = 0; i < (low ? 20 : 34); i++) hall.geo('turned', spindle.clone().translate(-W / 2 + 0.05 + (i / (low ? 19 : 33)) * (W - 0.1), FLOOR + 0.24, D + 1.16))
    for (const x of [-W / 2 - 0.1, -W / 6, W / 6, W / 2 + 0.1]) hall.beam(x, 6.95, D + 1.16, 0.24, 1.35, 0.24, 1, 1)
    surround(hall, 12.8, 7.5, CY, D + 0.22)
    yield
    // The belfry
    for (const x of ENDS) for (const z of ENDS) hall.beam(x * 0.95, 20.6, z * 0.95, 0.26, 3.2, 0.26, 1, 1).from([x * 0.95, 21.2, z * 0.95], [x * 0.35, 22.0, z * 0.95], 0.13)
    for (const z of ENDS) hall.beam(0, 19.7, z * 0.95, 2.2, 0.24, 0.24, 0, 1).beam(0, 22.0, z * 0.95, 2.3, 0.24, 0.24, 0, 1).beam(z * 0.95, 19.7, 0, 0.24, 0.24, 2.2, 2).beam(z * 0.95, 22.0, 0, 0.24, 0.24, 2.3, 2)
    hall.lay('board', (m) => { for (const f of [(u, y, d) => [u, y, 1.0 + d], (u, y, d) => [-u, y, -1.0 - d], (u, y, d) => [1.0 + d, y, -u], (u, y, d) => [-1.0 - d, y, u]]) m.boards(f, -1.0, 1.0, 18.4, 19.7, { wide: 0.28 }) })
    const cap = [[1.75, 21.85], [1.15, 22.7], [0.5, 24.0], [0.03, 25.7]], line = slope(cap), corner = (a, s, d) => { const [r, h, nx, ny] = line.at(s), q = (((a % 1) + 1) % 1) * 4, f = Math.floor(q), t = (q - f) * 2 - 1, p = r + nx * d, c = [[t * r, p], [p, -t * r], [-t * r, -p], [-p, t * r]][f % 4]; return [c[0], h + ny * d, c[1]] }
    hall.geo('shake', mason(low, 71).shakes(corner, line.long, (s) => 8 * line.at(s)[0], { dyed: patterns[1], row: 0.34, col: 0.36 }).done()).geo('roof', round(cap.map(([x, y]) => [x * 1.40, y - 0.02]), 4).rotateY(Math.PI / 4)).geo('gold', lathe([[0, 26.9], [0.05, 26.6], [0.15, 26.3], [0.05, 26.05], [0.07, 25.6]], 10))
    for (const k of ENDS) hall.lamp(k * 2.75, 4.5, D + 0.72).lamp(k * 7.1, 4.5, D + 0.72)
  })
  yield
  // Behind the arches: a long desk, and the fire of the hall
  const inside = [], den = room(kit, [-W / 2 + 0.2, W / 2 - 0.2], [-0.3, FLOOR - 0.1], [ZH - D + 0.3, ZH + D - 0.8], [0.4, 1.3, ZH - 1.2], 26)
  for (const x of [-4.7, 0, 4.7]) table(inside, x, ZH + 0.6, 2.6, 0, false)
  const desks = kit.wood(kit.outside, inside)
  for (const [k, x, z, s] of [['barrel', -6.6, ZH - 0.8, 1.2], ['barrel', 6.5, ZH - 0.6, 1.2], ['sack', 5.7, ZH - 0.9, 1.0], ['jar', -5.7, ZH - 1.0, 1.0]]) stock.push([k, x, 0, z, s])
  const screen = hang({ w: 12.8, h: 7.5 })
  screen.group.position.set(0, CY, ZH + D + 0.16)

  /* The houses of the trades, and two stalls */
  const own = HOMES.map(([x, z, turn], i) => {
    const from = homes.panes.length, open = i % 3 === 2
    homes.at(x, 0, z, turn, () => {
      if (open) stall(homes, awnings, { w: 3.0 })
      else cottage(homes, { w: 3.5 - 0.3 * (i % 2), d: 3.7, h: 2.7 + 0.35 * (i % 3), rise: 2.6 + 0.3 * (i % 2), low, row: 0.34 })
      // The arm of iron its sign hangs on
      const q = open ? 0.95 : 1.85, up = 4.86
      if (open) homes.beam(0, 3.9, -0.95, 0.14, 2.1, 0.14, 1).geo('iron', new RoundedBoxGeometry(0.07, 0.07, 2.4, 1, 0.02).translate(0, up, 0.2))
      else homes.geo('iron', new RoundedBoxGeometry(0.07, 0.07, 1.0, 1, 0.02).translate(0, up, q + 0.5)).geo('iron', new TorusGeometry(0.30, 0.022, 5, 14, Math.PI / 2).rotateY(Math.PI / 2).translate(0, up - 0.34, q + 0.46))
      for (const k of ENDS) homes.geo('iron', new CylinderGeometry(0.014, 0.014, 0.32, 5).translate(k * 0.22, up - 0.17, open ? 1.35 : 2.6))
    })
    return [from, homes.panes.length]
  })
  yield
  HOMES.forEach(([x, z, turn], i) => {
    const c = Math.cos(turn), s = Math.sin(turn), put = (kind, a, y, b, size) => stock.push([kind, x + a * c + b * s, y, z - a * s + b * c, size])
    if (i % 3 === 2) { for (let k = 0; k < 5; k++) put(['basket', 'jar', 'basket', 'bucket', 'basket'][k], -1.15 + k * 0.56, 1.05, 0.28, 0.46 + 0.05 * (k % 2)); for (let k = 0; k < 4; k++) put(k % 2 ? 'jar' : 'sack', -1.1 + k * 0.7, 1.93, -0.86, 0.42); put('barrel', 2.0, 0, 0.5, 0.95); put('sack', -1.95, 0, 0.6, 0.85); put('sack', -2.1, 0, -0.1, 0.8) } else { const e = i % 2 ? 1 : -1; put('barrel', e * 1.25, 0, 2.62, 0.95); put(i % 2 ? 'bucket' : 'basket', e * 1.95, 0, 2.72, 0.62) }
  })

  /* The well in the middle of the square */
  const wz = 3.2, R = 1.12, ring = (r) => (u, y, d) => { const a = u / R; return [Math.sin(a) * (r + d), y, wz + Math.cos(a) * (r + d)] }, C = Math.PI * R
  square.lay('cut', (m) => { m.sheet(ring(R), -C, C, -0.2, 0.84, 24, 1).wall(ring(R), -C, C, courses(-0.2, 0.74, 0.36, 3), { loop: true, size: 0.62, bevel: 0.05 }).wall((u, y, d) => { const a = -u / R; return [Math.sin(a) * y, 0.92 + d, wz + Math.cos(a) * y] }, -C, C, [[0.74, 1.24, 0, 0.70]], { loop: true, bevel: 0.05, deep: 0.2 }); const inner = (u, y, d) => { const a = -u / R; return [Math.sin(a) * (0.78 - d), y, wz + Math.cos(a) * (0.78 - d)] }; m.sheet(inner, -C, C, -0.3, 0.84, 24, 1).wall(inner, -C, C, courses(-0.2, 0.84, 0.36, 5), { loop: true, size: 0.6 }) })
  for (const k of ENDS) square.beam(k * 1.32, 1.5, wz, 0.20, 3.1, 0.20, 1, 1, 1).from([k * 1.32, 2.2, wz], [k * 0.7, 2.86, wz], 0.12).from([k * 1.32, 0.1, wz + 0.8], [k * 1.32, 1.2, wz + 0.08], 0.13).geo('iron', new TorusGeometry(0.13, 0.025, 5, 14).rotateY(Math.PI / 2).translate(k * 1.46, 2.05, wz))
  square.roof([[1.05, 2.82], [0.55, 3.28], [0.01, 4.05]], -1.65, 1.65, { turn: Math.PI / 2, z: wz, row: 0.30 }).beam(0, 2.95, wz, 2.9, 0.18, 0.18, 0).beam(0, 4.1, wz, 3.4, 0.14, 0.16, 0, 1)
  square.geo('turned', new CylinderGeometry(0.13, 0.13, 2.4, 12).rotateZ(Math.PI / 2).translate(0, 2.05, wz)).geo('iron', new CylinderGeometry(0.022, 0.022, 0.42, 6).translate(1.52, 2.26, wz)).geo('iron', new CylinderGeometry(0.022, 0.022, 0.30, 6).rotateZ(Math.PI / 2).translate(1.66, 2.46, wz))
  for (let i = 0; i < 7; i++) square.geo('rope', new TorusGeometry(0.145, 0.024, 5, 16).rotateY(Math.PI / 2).translate(-0.17 + i * 0.05, 2.05, wz))
  square.rope([[0.05, 1.92, wz + 0.14], [0.05, 1.6, wz + 0.14], [0.05, 1.32, wz + 0.14]], 0.022, 4)
  stock.push(['bucket', 0.05, 0.86, wz + 0.14, 0.46], ['bucket', -1.7, 0, wz + 1.0, 0.55])
  const loose = mason(low, 24); for (let i = 0; i < (low ? 10 : 24); i++) { const s = 0.08 + 0.16 * rnd(i, 32) ** 2; loose.rock(-W / 2 + rnd(i, 33) * W, s * 0.3, ZH + D + 0.32 + rnd(i, 34) * 0.3, s) }
  square.geo('cut', loose.done())
  yield

  const a = hall.done(), b = homes.done({ more: 1.6 }), c = square.done({ more: 1.2 })
  yield
  // The bell. It rings when somebody calls.
  const bell = new Group()
  { const y = yard(kit); y.geo('gold', lathe([[0, 0], [0.16, -0.02], [0.24, -0.14], [0.29, -0.55], [0.40, -0.86], [0.52, -0.98], [0.50, -1.03], [0.38, -0.92], [0.24, -0.5], [0, -0.3]], low ? 18 : 36)).geo('iron', new CylinderGeometry(0.03, 0.03, 0.8, 6).translate(0, -0.6, 0)).geo('iron', new RoundedBoxGeometry(0.12, 0.2, 0.12, 1, 0.02).translate(0, 0.08, 0)).beam(0, 0.22, 0, 1.9, 0.18, 0.18, 0); bell.add(...y.done().list) }
  bell.position.set(0, 21.55, ZH)
  // The trades of the houses, on signs that swing
  const trades = sign(kit, HOMES.length, disc()), doors = HOMES.map(([x, z, turn], i) => { const q = i % 3 === 2 ? 1.35 : 2.6; return v(x + Math.sin(turn) * q, 2.2, z + Math.cos(turn) * q) }), gate = v(0, 4.4, ZH + D + 1.2)
  const calls = wisps(kit, 24), strings = yard(kit), bulbs = [], festoon = [[-7.6, 5.6, 3.4, -1.7, 6.7, ZH + D + 1.2], [7.6, 5.6, 3.4, 1.7, 6.7, ZH + D + 1.2], [-5.4, 4.9, 6.5, -7.6, 5.6, 3.4], [4.7, 4.9, 5.8, 7.6, 5.6, 3.4]]
  festoon.forEach(([x, y, z, x2, y2, z2], k) => { const p = v(x, y, z), q = v(x2, y2, z2), n = k < 2 ? 8 : 4, mid = p.clone().lerp(q, 0.5).add(v(0, k < 2 ? -0.9 : -0.35, 0)), curve = new CatmullRomCurve3([p, mid, q]); strings.rope([[x, y, z], mid.toArray(), [x2, y2, z2]], 0.02, 22); for (let i = 1; i < n; i++) bulbs.push(curve.getPointAt(i / n).add(v(0, -0.14, 0))) })
  const cords = strings.done(), bulb = wisps(kit, bulbs.length), cloths = awning(kit, awnings), kept = goods(kit, stock, kit.outside)
  bulbs.forEach((p, i) => bulb.userData.put(i, (o) => { o.position.copy(p); o.scale.setScalar(0.085) }))
  const fire = createFire(shared, [...a.candles, [0.4, 0.95, ZH - 1.0, 1.3]])
  group.add(...a.list, ...b.list, ...c.list, den, desks, bell, screen.group, trades, calls, ...cords.list, bulb, cloths, ...kept, fire.mesh)
  const lit = new Float32Array(HOMES.length), trips = [0, 1, 2].map((i) => ({ t: -i * 1.7, a: i, b: 5 - i }))
  let ring_ = 0, swing = 0
  return {
    group, screen, hearth: v(0, 3.4, 1.4), parts: [[screen.back, a.wood], [b.wood, b.board, b.panes, trades, cloths], [calls, bell.children[0]], [den, a.cut]],
    at: [v(0, 17.4, 0.2), v(-8.4, 7.2, 3.4), v(3.6, 5.0, 4.4), v(0, 6.9, 0.6)],
    tick(t, o, chosen, eye, dt) {
      trips.forEach((q, k) => {
        q.t += dt * 0.36
        if (q.t > 2.5) { q.t = -0.4; q.a = Math.floor(Math.random() * 6); q.b = (q.a + 1 + Math.floor(Math.random() * 5)) % 6 }
        if (q.t > 0 && q.t < 0.2) lit[q.a] = 1
        if (q.t > 1.0 && q.t < 1.06) ring_ = 1
        if (q.t > 2.0 && q.t < 2.2) lit[q.b] = 1
        for (let j = 0; j < 8; j++) { const s = q.t - j * 0.028, up = s < 1.05, k1 = up ? clamp(s) : clamp(s - 1.1); throwAt(calls, k * 8 + j, up ? doors[q.a] : gate, up ? gate : doors[q.b], o > 0.5 ? k1 : 0, up ? 3.2 : 4.0, 0.17 * (1 - j * 0.10) * (chosen === 2 ? 1.5 : 1), up ? [0.5, 0.75, 1] : WARM) }
      })
      ring_ *= Math.exp(-dt * 0.45); swing += dt * 4.4
      bell.rotation.x = 0.42 * ring_ * Math.sin(swing)
      HOMES.forEach((h, i) => {
        lit[i] *= Math.exp(-dt * 0.7)
        trades.userData.tone(i, i, 0.35 + 1.4 * lit[i], rnd(i), 0)
        trades.userData.put(i, (m) => { m.position.copy(doors[i]).add(v(0, 1.75, 0)); m.rotation.set(0.10 * Math.sin(t * 0.9 + i) + 0.25 * lit[i] * Math.sin(t * 5), h[2], 0) })
        for (let k = own[i][0]; k < own[i][1]; k++) { const p = homes.panes[k]; b.panes.userData.tone(k, p[4], p[5], rnd(k, i), (0.55 + 1.7 * lit[i]) * ease(o * 2.4 - 0.2 * i)) }
      })
      bulbs.forEach((_, i) => bulb.userData.tone(i, ...WARM, ease(o * 3 - i * 0.06) * (0.55 + 0.2 * Math.sin(t * 2 + i * 1.7))))
    },
  }
}
