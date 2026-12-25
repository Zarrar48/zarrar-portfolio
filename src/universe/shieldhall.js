import { Group, Mesh, TorusGeometry } from 'three'
import { createFire } from './carve'
import { dragon, mirror, serpents } from './carver'
import { patterns, rake } from './housekit'
import { cloth, goods, shields, table } from './houses'
import { clamp, ease, rnd, TAU, v } from './kit'
import { mason, slope } from './mason'
import { arcStep, disc, ENDS, room, sign, throwAt, WARM, wisps, yard } from './yard'

/* 6. Campus Connect, university clubs: the hall where everybody meets. Its two arms reach
   round the fire, every club has its shield in them, and the news hangs over the door. */
const X = 7.8, BACK = -8.2, FRONT = -4.7, CY = 12.2, UP = 7.0, EAVE = 16.6, ARMS = [0.96, 1.44, 1.92], REACH = 8.75

export function* shieldHall({ kit, low, hang, shared }) {
  const group = new Group(), hall = yard(kit), arms = yard(kit), yard_ = yard(kit), stock = [], round_ = []
  /* The hall. Below, an open front between pillars with serpents; above, the wall of the news */
  hall.lay('cut', (m) => { m.block([-X - 0.5, X + 0.5], [-0.6, 0.5], [BACK - 0.3, FRONT + 0.7], { bevel: 0.07, ledge: 0.9 }); m.block([-4.6, 4.6], [-0.3, 0.24], [FRONT + 0.6, FRONT + 1.7], { bevel: 0.06, ledge: 0.7 }) })
  for (const x of [-X, -4.6, -1.55, 1.55, 4.6, X]) {
    const corner = Math.abs(x) === X, w = corner ? 0.66 : 0.56
    hall.beam(x, 3.9, FRONT, w, 6.8, w, 1).beam(x, 0.72, FRONT, w + 0.26, 0.42, w + 0.26, 1).beam(x, 6.5, FRONT, w + 0.3, 0.36, w + 0.3, 1, 0, 0)
    for (const g of serpents((u, q, d) => [x + u, q + 1.0, FRONT + w / 2 + d], w * 0.92, 5.2, { loops: low ? 4 : 6, body: 0.075, thick: 0.07, low, seed: 9 })) hall.geo('carve', g)
    for (const k of ENDS) if (Math.abs(x + k * 1.2) < X) hall.from([x + k * w * 0.4, 5.2, FRONT], [x + k * 1.25, 6.75, FRONT], 0.20, 0.26)
  }
  yield
  hall.beam(0, 6.95, FRONT, 2 * X + 0.7, 0.52, 0.62, 0, 1, 1)
  const top = (u) => { const a = Math.abs(u); return a > 6.0 ? EAVE + (a > X ? 0 : ((X - a) / (X - 6.0)) * 1.5) : 18.2 }
  hall.lay('board', (m) => m.boards((u, q, d) => [u, q, FRONT + 0.05 + d], -X, X, UP, (u) => Math.min(EAVE + 0.4, top(u)), { holes: [[0, CY, 6.2, 3.4]] }).boards((u, q, d) => [-u, q, BACK - d], -X, X, 0.4, EAVE + 0.3, { wide: 0.9 }))
  for (const k of ENDS) {
    hall.lay('board', (m) => m.boards(k > 0 ? (u, q, d) => [X + d, q, -u] : (u, q, d) => [-X - d, q, u], k > 0 ? -FRONT : BACK, k > 0 ? -BACK : FRONT, 0.4, EAVE + 0.3))
    hall.beam(k * X, 11.8, FRONT + 0.08, 0.62, 9.6, 0.62, 1).beam(k * X, 8.4, BACK, 0.5, 16.4, 0.5, 1, 1)
    for (const g of serpents((u, q, d) => [k * X + u, q + 7.5, FRONT + 0.39 + d], 0.56, 8.4, { loops: low ? 6 : 10, body: 0.075, thick: 0.07, low, seed: 11 })) hall.geo('carve', g)
    for (const q of [0.7, UP, 11.8, EAVE]) hall.beam(k * (X + 0.08), q, (BACK + FRONT) / 2, 0.28, 0.36, FRONT - BACK + 0.4, 2, 1)
    hall.from([k * (X + 0.1), UP + 0.3, FRONT - 0.2], [k * (X + 0.1), 11.6, BACK + 0.2], 0.2, 0.28).from([k * (X + 0.1), 12.0, BACK + 0.2], [k * (X + 0.1), EAVE - 0.2, FRONT - 0.2], 0.2, 0.28).pane(k * (X + 0.1), 14.4, (BACK + FRONT) / 2, (k * Math.PI) / 2, 0.26, 0.44)
  }
  yield
  // The gallery roof over the pillars
  hall.lay('shake', (m) => { const line = slope([[2.15, 6.85], [1.1, 7.6], [0.05, 8.75]]); m.shakes((a, s, d) => { const [r, h, nx, ny] = line.at(s); return [(a * 2 - 1) * (X + 0.75), h + ny * d, FRONT + 0.1 + r + nx * d] }, line.long, () => 2 * X + 1.5, { open: true, dyed: patterns[3] }) })
  hall.lay('deck', (m) => m.boards((u, q, d) => [q, 6.80 + 0.88 * u - d * 0.7, FRONT + 2.2 - u * 1.05], 0.05, 1.95, -X - 0.7, X + 0.7, { wide: 0.5 }))
  for (let i = 0; i <= 12; i++) hall.from([-X - 0.5 + i * ((2 * X + 1) / 12), 6.64, FRONT + 2.25], [-X - 0.5 + i * ((2 * X + 1) / 12), 8.4, FRONT + 0.1], 0.13, 0.20)
  hall.beam(0, 6.72, FRONT + 2.22, 2 * X + 1.6, 0.26, 0.14, 0, 1)
  for (const k of ENDS) hall.from([k * (X + 0.78), 6.72, FRONT + 2.3], [k * (X + 0.78), 8.85, FRONT + 0.05], 0.12, 0.38, 1).lamp(k * 3.08, 5.0, FRONT + 0.7).lamp(k * 6.2, 5.0, FRONT + 0.7)
  // The great roof in two tiers, with a beast on every corner
  const cz = (BACK + FRONT) / 2, deep = (FRONT - BACK) / 2
  const skirt = (profile, grow) => { // the same slope on all four sides
    const line = slope(profile)
    hall.lay('shake', (m) => { for (let f = 0; f < 4; f++) { const c = Math.round(Math.cos((f * TAU) / 4)), s = Math.round(Math.sin((f * TAU) / 4)), side = f % 2; m.shakes((a, l, d) => { const [r, h, nx, ny] = line.at(l), o = r + (side ? grow : 0) + nx * d, w = (r + (side ? 0 : grow)) * (a * 2 - 1); return [w * c + o * s, h + ny * d, cz - w * s + o * c] }, line.long, (l) => 2 * (line.at(l)[0] + (side ? 0 : grow)), { open: true, dyed: patterns[3] }) } })
    for (const k of ENDS) for (const e of ENDS) { for (let i = 0; i < profile.length - 1; i++) { const [p, q] = [profile[i], profile[i + 1]]; hall.from([k * (p[0] + grow), p[1] + 0.05, cz + e * p[0]], [k * (q[0] + grow), q[1] + 0.05, cz + e * q[0]], 0.22, 0.24, 1) } const g = dragon(0.5, low).scale(0.42, 0.42, 0.42).rotateY(-Math.atan2(e, k)); hall.geo('carve', g.translate(k * (profile[0][0] + grow + 0.05), profile[0][1] + 0.06, cz + e * (profile[0][0] + 0.05))) }
    for (const e of ENDS) hall.beam(0, profile[0][1] - 0.04, cz + e * profile[0][0], 2 * (profile[0][0] + grow), 0.28, 0.14, 0, 1).beam(e * (profile[0][0] + grow), profile[0][1] - 0.04, cz, 0.14, 0.28, 2 * profile[0][0], 2, 1)
  }
  skirt([[deep + 1.35, 16.15], [deep + 0.4, 16.9], [0.95, 18.5]], X - deep)
  yield
  for (let i = 0; i < 13; i++) hall.beam(-7.8 + i * 1.3, 16.3, FRONT + 0.75, 0.17, 0.26, 1.5, 2, 0, 0, 0, 0.45)
  const N = 4.9, tz = 0.95, ridge = [[tz + 0.9, 19.55], [tz * 0.9, 20.45], [0.01, 23.6]], high = (u) => 23.5 - Math.abs(u) * 3.4
  hall.lay('board', (m) => { m.boards((u, q, d) => [u, q, cz + tz + d], -N, N, 18.3, 20.0, { wide: 0.4 }).boards((u, q, d) => [-u, q, cz - tz - d], -N, N, 18.3, 20.0, { wide: 0.8 }); for (const k of ENDS) m.boards(k > 0 ? (u, q, d) => [N + d, q, cz - u] : (u, q, d) => [-N - d, q, cz + u], -tz, tz, 18.3, (u) => high(u), { wide: 0.4 }) })
  for (let i = -2; i <= 2; i++) hall.pane(i * 1.75, 19.05, cz + tz + 0.10, 0, 0.26, 0.24).beam(i * 1.75 + 0.875, 19.1, cz + tz + 0.10, 0.16, 1.5, 0.14, 1, 1)
  hall.roof(ridge, -N - 0.7, N + 0.7, { turn: Math.PI / 2, z: cz }).beam(0, 23.68, cz, 2 * N + 1.7, 0.26, 0.28, 0, 1)
  for (const k of ENDS) { const g = dragon(0.35, low).scale(0.62, 0.62, 0.62); hall.geo('carve', (k > 0 ? g : mirror(g)).translate(k * (N + 0.5), 23.62, cz)); for (const e of ENDS) for (let i = 0; i < 2; i++) hall.from([k * (N + 0.75), ridge[i][1], cz + e * ridge[i][0]], [k * (N + 0.75), ridge[i + 1][1], cz + e * ridge[i + 1][0]], 0.12, 0.34, 1) }
  yield
  // A steep gable in the middle of it, that looks at the fire
  const gable = [[3.0, 18.95], [2.45, 19.6], [1.2, 21.7], [0.01, 24.5]], front = cz + 2.35
  const over = (u) => { const b = Math.abs(u); return b > 2.45 ? 19.6 : b > 1.2 ? 21.7 - ((b - 1.2) / 1.25) * 2.1 : 24.5 - (b / 1.2) * 2.8 }
  hall.roof(gable, cz - 1.6, front + 0.75, { z: 0 }).lay('board', (m) => m.boards((u, q, d) => [u, q, front + d], -2.45, 2.45, 17.3, (u) => over(u) - 0.08, { wide: 0.36, holes: [[0, 20.35, 0.62, 0.62, 1]] })).beam(0, 24.56, cz + 0.6, 0.24, 0.26, 4.6, 2, 1)
  for (const k of ENDS) {
    for (let i = 0; i < 3; i++) { const p = gable[i], q = i === 2 ? [-0.18, 24.92] : gable[i + 1], [x, r, l, t] = rake([k * p[0], p[1]], [k * q[0], q[1]]); hall.beam(x, r + 0.03, front + 0.78 + (k > 0 ? 0.05 : 0), l + 0.1, 0.36, 0.12, 0, 1, 0, t) }
    const g = dragon(1.1, low).scale(0.44, 0.44, 0.44); hall.geo('carve', (k > 0 ? g : mirror(g)).translate(k * 0.10, 24.75, front + 0.80)).beam(k * 2.4, 18.6, front + 0.05, 0.28, 2.4, 0.28, 1, 1)
    hall.lay('board', (m) => m.boards(k > 0 ? (u, q, d) => [2.45 + d, q, front - 0.7 - u] : (u, q, d) => [-2.45 - d, q, front - 0.7 + u], -0.7, 0.7, 17.0, 19.5, { wide: 0.35 }))
  }
  yield
  hall.beam(0, 19.55, front + 0.08, 5.0, 0.26, 0.22, 0, 1).geo('iron', new TorusGeometry(0.62, 0.07, 6, low ? 18 : 36).translate(0, 20.35, front + 0.10)).pane(0, 20.35, front + 0.02, 0, 0.60, 0.02, 0.9)
  for (let i = 0; i < 3; i++) hall.beam(0, 20.35, front + 0.09, 1.2, 0.07, 0.07, 0, 0, 0, (i * Math.PI) / 3)
  // The beam the news hangs from
  hall.beam(0, 16.5, FRONT + 0.62, 14.6, 0.34, 0.34, 0, 2, 1)
  for (let i = 0; i < 9; i++) hall.geo('iron', new TorusGeometry(0.14, 0.032, 6, 16).translate(-6.4 + i * 1.6, 16.32, FRONT + 0.78))
  // Inside: a fire, tables, shields on the wall
  const den = room(kit, [-X + 0.2, X - 0.2], [0.4, UP - 0.1], [BACK + 0.3, FRONT - 0.2], [0, 1.6, BACK + 1.4], 30), inside = []
  for (const x of [-4.9, 4.9]) table(inside, x, FRONT - 1.35, 3.2, 0, true)
  inside.forEach((q) => { q[1] += 0.48 })
  const desks = kit.wood(kit.outside, inside), wall = shields(kit, [-6.4, -4.4, -2.4, 2.4, 4.4, 6.4].map((x, i) => [x, 4.2 + 0.25 * (i % 2), BACK + 0.45, 0, 0, 0.72]), kit.outside)
  for (const [k, x, z, s] of [['barrel', -2.9, BACK + 1.0, 1.2], ['barrel', 2.9, BACK + 0.9, 1.2], ['barrel', 3.8, BACK + 1.0, 1.1], ['jar', -3.8, BACK + 0.9, 0.9]]) stock.push([k, x, 0.48, z, s])

  /* Two arms with a roof, that follow the circle: a bay for each club */
  const at = (a, r, h) => [Math.sin(a) * r, h, Math.cos(a) * r], inR = 7.55, outR = 9.75, crest = 8.85
  for (const k of ENDS) {
    const from = 0.72, to = 2.16, n = 3, seg = (a0, a1) => (k > 0 ? [a0, a1] : [-a1, -a0])
    arms.lay('cut', (m) => arcStep(m, inR - 0.35, outR + 0.35, -0.4, 0.20, ...seg(from - 0.03, to + 0.03), { low }))
    for (const [line, turn] of [[slope([[outR + 0.55, 3.45], [9.4, 4.1], [crest, 5.15]]), 1], [slope([[inR - 0.75, 3.75], [7.95, 4.25], [crest, 5.15]]), -1]]) arms.lay('shake', (m) => {
      const [a0, a1] = seg(from - 0.09, to + 0.09), wide = (a1 - a0) * line.at(0)[0]
      m.shakes((a, s, d) => { const [r, h, nx, ny] = line.at(s), q = turn > 0 ? a0 + (a1 - a0) * a : a1 - (a1 - a0) * a, l = turn > 0 ? 1 : -1; return [Math.sin(q) * (r + l * Math.abs(nx) * d), h + Math.abs(ny) * d, Math.cos(q) * (r + l * Math.abs(nx) * d)] }, line.long, () => wide, { open: true, row: 0.34, col: 0.32, dyed: patterns[0] })
    })
    // The wall at the back, posts, plates and rafters
    arms.lay('board', (m) => { const [a0, a1] = seg(from, to); m.boards((u, q, d) => { const a = -u / outR; return [Math.sin(a) * (outR - d), q, Math.cos(a) * (outR - d)] }, -a1 * outR, -a0 * outR, 0.2, 3.7, { wide: 0.42 }).boards((u, q, d) => { const a = u / outR; return [Math.sin(a) * (outR + 0.12 + d), q, Math.cos(a) * (outR + 0.12 + d)] }, a0 * outR, a1 * outR, 0.2, 3.7, { wide: 0.6 }) })
    for (let i = 0; i <= n; i++) {
      const a = k * (from + ((to - from) * i) / n), q = at(a, inR, 2.1), e = at(a, outR, 2.0)
      arms.beam(q[0], q[1], q[2], 0.36, 3.9, 0.36, 1, 1, 1, 0, 0, a).beam(e[0], e[1], e[2], 0.30, 3.8, 0.30, 1, 0, 0, 0, 0, a).from(at(a, inR - 0.65, 3.72), at(a, crest, 5.02), 0.15, 0.22).from(at(a, outR + 0.45, 3.42), at(a, crest, 5.02), 0.15, 0.22).from(at(a, inR, 3.75), at(a, outR, 3.75), 0.18, 0.24)
      if (i < n) for (let j = 0; j < 3; j++) { const b0 = a + (k * (to - from) * j) / n / 3, b1 = b0 + (k * (to - from)) / n / 3; arms.from(at(b0, inR, 4.02), at(b1, inR, 4.02), 0.26, 0.28, 1).from(at(b0, crest, 5.16), at(b1, crest, 5.16), 0.20, 0.22, 1).from(at(b0, outR, 3.78), at(b1, outR, 3.78), 0.24, 0.24) }
      if (i < n) { const b = a + (k * (to - from)) / n / 2; for (const h of ENDS) { const p = at(b + h * 0.15, 9.1, 0.42); arms.beam(p[0], p[1], p[2], 0.14, 0.46, 0.44, 1, 0, 0, 0, 0, b) } const p = at(b, 9.1, 0.69); arms.beam(p[0], p[1], p[2], 3.4, 0.10, 0.54, 0, 0, 0, 0, 0, b); for (const h of [-0.115, 0.115]) round_.push([...at(b + h, outR - 0.16, 2.35), 0, b + Math.PI, 0.52]) }
    }
    // The end that looks to the road: a beast over a carved post
    const a = k * (from - 0.09), p = at(a, crest, 5.15), g = dragon(0.7, low).scale(0.40, 0.40, 0.40); arms.geo('carve', g.rotateY(k > 0 ? Math.PI + a : a).translate(...p))
    // The two shields at the entrance stand on posts of their own.
    const f = k * 0.48, s = at(f, REACH, 0)
    arms.at(s[0], 0, s[2], f + Math.PI, () => { arms.beam(0, 2.45, 0, 0.42, 5.0, 0.42, 1, 1, 1).lay('cut', (m) => m.block([-0.5, 0.5], [-0.3, 0.5], [-0.5, 0.5], { bevel: 0.05, ledge: 0.28 })).roof([[0.72, 4.72], [0.36, 5.1], [0.01, 5.7]], -1.25, 1.25, { turn: Math.PI / 2, row: 0.28 }).beam(0, 5.76, 0, 2.7, 0.14, 0.16, 0, 1); for (const e of ENDS) arms.from([0, 3.9, 0], [e * 0.95, 4.75, 0], 0.14, 0.18) })
  }
  yield

  /* The fire in the middle, with a ring of stone and four curved benches */
  yard_.lay('cut', (m) => { arcStep(m, 1.55, 2.25, -0.1, 0.66, -Math.PI, 0, { low, size: 0.7 }); arcStep(m, 1.55, 2.25, -0.1, 0.66, 0, Math.PI, { low, size: 0.7 }) })
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const a = 0.785 + (i * Math.PI) / 2 + (j - 1) * 0.30, p = at(a, 4.3, 0.56); yard_.beam(p[0], p[1], p[2], 1.36, 0.14, 0.56, 0, 0, 0, 0, 0, a); if (j !== 1) { const q = at(a, 4.3, 0.25); yard_.beam(q[0], q[1], q[2], 0.18, 0.5, 0.46, 1, 0, 0, 0, 0, a) } }
  const logs = yard(kit)
  for (let i = 0; i < 7; i++) logs.beam((rnd(i, 3) - 0.5) * 0.3, 0.34 + (i > 3 ? 0.30 : 0), (rnd(i, 4) - 0.5) * 0.3, 2.5, 0.32, 0.32, 0, 0, 0, 0.10 * (i % 2 ? 1 : -1), 0, i * 0.9)
  for (const [k, x, z, s, q = 0] of [['barrel', -3.95, FRONT + 1.15, 1.0, 0.22], ['jar', 4.05, FRONT + 1.15, 0.85, 0.22], ['basket', 5.0, 2.0, 0.7], ['sack', -5.2, 1.8, 0.8]]) stock.push([k, x, q, z, s])
  const a = hall.done({ more: 1.3 }), b = arms.done({ more: 1.3 }), c = yard_.done(), wood = logs.done(), screen = hang({ w: 13.0, h: 7.6, sway: 0.30, sx: 7.2, sy: 4.35, cloth: true })
  yield
  screen.group.position.set(0, CY - 0.15, FRONT + 0.85)
  // The shields of the clubs. Both faces carry it, so it can be read from every side.
  const ring = [-1.92, -1.44, -0.96, -0.48, 0.48, 0.96, 1.44, 1.92], hangs = ring.map((q) => (Math.abs(q) < 0.6 ? REACH : inR - 0.35)), emblems = sign(kit, ring.length * 2, disc()), spots = ring.map((q, i) => v(Math.sin(q) * hangs[i], Math.abs(q) < 0.6 ? 3.35 : 2.95, Math.cos(q) * hangs[i]))
  const ash = new Mesh(arcAsh(low), kit.stones()), big = createFire(shared, [[0, 0.55, 0, 3.3], [0.6, 0.45, 0.3, 1.8], [-0.6, 0.45, 0.2, 1.9], [0, 0.9, BACK + 1.5, 1.7], ...a.candles]), news = wisps(kit, 30)
  const flags = cloth(kit, kit.outside, ENDS.map((k) => [k * (X + 0.55), 12.6, cz, (k * Math.PI) / 2, 0.85]))
  group.add(...a.list, ...b.list, ...c.list, den, desks, wall, shields(kit, round_, kit.outside), screen.group, emblems, ash, ...wood.list, big.mesh, news, flags, ...goods(kit, stock, kit.outside))
  const glad = new Float32Array(ring.length), trips = [0, 1, 2].map((i) => ({ t: -i * 0.7, a: i, b: i + 3 })), fire = v(0, 3.2, 0), sheet_ = v(0, 9.6, -3.2)
  return {
    group, screen, hearth: v(0, 3.2, 1), parts: [[screen.back], [news], [emblems, b.wood], [...c.list, ...wood.list]],
    at: [v(0, 17.2, FRONT + 1), v(1.6, 7.0, 0.4), v(-7.4, 6.2, 3.0), v(0, 4.4, 0.6)],
    tick(t, o, chosen, eye, dt) {
      trips.forEach((q, k) => {
        q.t += dt * 0.42
        if (q.t > 2.3) { q.t = 0; q.a = Math.floor(Math.random() * ring.length); q.b = (q.a + 1 + Math.floor(Math.random() * (ring.length - 1))) % ring.length }
        if (q.t > 1.9) glad[q.b] = 1
        if (q.t > 0 && q.t < 0.2) glad[q.a] = 1
        for (let j = 0; j < 10; j++) { const s = q.t - j * 0.03, one = s < 1.05, to = k === 2 ? sheet_ : fire; throwAt(news, k * 10 + j, one ? spots[q.a] : to, one ? to : spots[q.b], o > 0.5 ? clamp(one ? s : s - 1.1) : 0, 2.4, 0.15 * (1 - j * 0.07) * (chosen === 1 ? 1.5 : 1), one ? [0.78, 0.55, 1] : WARM) }
      })
      ring.forEach((q, i) => {
        glad[i] *= Math.exp(-dt * 0.8)
        for (let k = 0; k < 2; k++) { const gap = Math.abs(q) < 0.6 ? 0.29 : 0.075; emblems.userData.tone(i * 2 + k, [2, 6, 5, 0, 7, 1, 4, 3][i], (0.35 + 1.5 * glad[i]) * ease(o * 2.6 - i * 0.2), rnd(i, 3), 0); emblems.userData.put(i * 2 + k, (m) => { m.position.copy(spots[i]).add(v(Math.sin(q) * (k ? gap : -gap), 0, Math.cos(q) * (k ? gap : -gap))); m.rotation.y = q + (k ? 0 : Math.PI); m.scale.setScalar(Math.abs(q) < 0.6 ? 1.3 : 1.2) }) }
      })
      ;[3.3, 1.8, 1.9].forEach((s, i) => big.at.setW(i, s * (0.35 + 0.65 * ease(o * 1.6)))); big.at.needsUpdate = true
    },
  }
}
// Stones and embers inside the ring
function arcAsh(low) {
  const m = mason(low, 27)
  for (let i = 0; i < (low ? 24 : 60); i++) { const a = rnd(i, 1) * TAU, r = 1.5 * Math.sqrt(rnd(i, 2)); m.rock(Math.sin(a) * r, 0.06, Math.cos(a) * r, 0.14 + 0.16 * rnd(i, 3)) }
  return m.done()
}
