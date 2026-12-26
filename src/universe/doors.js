import { CylinderGeometry, Group, TorusGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createFire } from './carve'
import { carvedWood, comb, dragon, log, mirror, serpents, woodpile } from './carver'
import { cloth, goods, shields } from './houses'
import { ease, many, piece, rnd, v } from './kit'
import { mason } from './mason'
import { disc, ENDS, heads, sign, yard } from './yard'

/* 3. Kaamlo Android, one app with three faces: a long house with three doors, one for
   each kind of user. Every door is a phone. */
const GAP = 6.5, WIDE = 4.3, HIGH = WIDE * 2.12, FOOT = 1.98, W = 20.6, D = 2.7, EAVE = 13.0, LOW = 1.44
const ROOF = [[D + 1.5, EAVE - 0.55], [D, EAVE + 0.2], [D * 0.5, EAVE + 2.0], [0.01, EAVE + 4.3]], HOOD = [[3.25, 0], [2.6, 0.5], [1.3, 1.9], [0.01, 4.0]]
// How high a gable is, u metres from its middle
const under = (line, u) => { const a = Math.abs(u); for (let i = 1; i < line.length; i++) if (a >= line[i][0]) { const [p, q] = [line[i], line[i - 1]]; return p[1] + ((q[1] - p[1]) * (a - p[0])) / (q[0] - p[0]) } return line.at(-1)[1] }

export function* threeDoors({ kit, low, hang, shared }) {
  const group = new Group(), y = yard(kit), steps = yard(kit), stock = [], doors = [-1, 0, 1].map((k) => k * GAP)
  // Three steps of cut stone
  const cut = mason(low, 50)
  ;[[W + 3.4, 0, 0.66, 8.6], [W + 2.0, 0.66, 1.32, 7.2], [W + 0.8, 1.32, 1.96, 6.0]].forEach(([a, b0, b1, c]) => cut.block([-a / 2, a / 2], [b0, b1], [0.4 - c / 2, 0.4 + c / 2]))
  steps.geo('cut', cut.done())
  yield

  /* The long house: boards in a frame, round posts with serpents, dragons on the ridge */
  y.roof(ROOF, -W / 2 - 1.0, W / 2 + 1.0, { turn: Math.PI / 2 })
  yield
  y.lay('board', (m) => m.boards((u, q, d) => [u, q, D + d], -W / 2, W / 2, FOOT, EAVE, { holes: doors.map((x) => [x, FOOT + HIGH / 2, WIDE / 2 - 0.1, HIGH / 2 - 0.1]) }).boards((u, q, d) => [-u, q, -D - d], -W / 2, W / 2, FOOT, EAVE, { wide: 0.9 }))
  for (const k of ENDS) {
    y.lay('board', (m) => m.boards(k > 0 ? (u, q, d) => [W / 2 + d, q, -u] : (u, q, d) => [-W / 2 - d, q, u], -D, D, FOOT, (u) => under(ROOF, u) - 0.08))
    for (const q of [FOOT + 0.2, 7.4, EAVE - 0.2]) y.beam(k * (W / 2 + 0.08), q, 0, 0.30, 0.38, 2 * D + 0.3, 2, 1)
    y.from([k * (W / 2 + 0.10), 2.5, D - 0.3], [k * (W / 2 + 0.10), 7.1, 0.2], 0.20, 0.28).from([k * (W / 2 + 0.10), 2.5, -D + 0.3], [k * (W / 2 + 0.10), 7.1, -0.2], 0.20, 0.28).from([k * (W / 2 + 0.10), 12.6, D - 0.3], [k * (W / 2 + 0.10), 7.7, 0.2], 0.20, 0.28).from([k * (W / 2 + 0.10), 12.6, -D + 0.3], [k * (W / 2 + 0.10), 7.7, -0.2], 0.20, 0.28)
    y.pane(k * (W / 2 + 0.10), 14.4, 0, (k * Math.PI) / 2, 0.32, 0.5)
    for (const e of ENDS) { y.beam((k * W) / 2, 7.6, e * D, 0.62, 11.4, 0.62, 1, e < 0 ? 1 : 0, 1); for (let i = 0; i < 3; i++) { const a = ROOF[i], b = ROOF[i + 1]; y.from([k * (W / 2 + 1.05), a[1], e * a[0]], [k * (W / 2 + 1.05), b[1], e * b[0]], 0.16, 0.46, 1) } }
  }
  // Serpents up the posts between the doors and on the corners
  for (const [x, w, l] of [[-W / 2, 0.54, 11], [W / 2, 0.54, 11], [-GAP / 2, 0.86, 8], [GAP / 2, 0.86, 8]]) {
    if (Math.abs(x) < 9) y.beam(x, 7.45, D + 0.12, 1.06, 10.9, 0.40, 1, 0, 0)
    for (const g of serpents((u, q, d) => [x + u, q + 2.9, D + (Math.abs(x) < 9 ? 0.33 : 0.32) + d], w, 9.2, { loops: low ? l - 3 : l, body: w * 0.13, thick: 0.075, low, seed: 7 })) y.geo('carve', g)
  }
  yield
  y.beam(0, EAVE + 4.4, 0, W + 2.2, 0.36, 0.34, 0, 1, 0).beam(0, EAVE - 0.3, D + 0.1, W + 0.6, 0.62, 0.4, 0, 2, 1)
  heads(y, W / 2 + 0.7, EAVE + 4.4, 0, 0.72, low)
  yield
  for (let i = 0; i < 17; i++) y.beam(-9.9 + i * 1.24, EAVE - 0.12, D + 0.75, 0.18, 0.26, 1.7, 2, 0, 0, 0, 0.5)
  // Three hoods over three doors
  for (const [i, x] of doors.entries()) {
    yield
    const top = EAVE - (i === 1 ? 0.7 : 1.5), line = HOOD.map(([a, b]) => [a, top + b])
    y.at(x, 0, D, 0, () => {
      y.roof(line, -1.4, 1.55).lay('board', (m) => m.boards((u, q, d) => [u, q, 0.95 + d], -2.6, 2.6, top, (u) => under(line, u) - 0.08, { wide: low ? 0.7 : 0.40, holes: [[0, EAVE + (i === 1 ? 1.1 : 0.3), 0.80, 0.80, 1]] }))
      for (const k of ENDS) {
        for (let n = 0; n < 3; n++) { const q = n === 2 ? [-0.22, top + 4.0 + 0.35] : line[n + 1]; y.from([k * line[n][0], line[n][1], 1.60 + (k > 0 ? 0.05 : 0)], [k * q[0], q[1], 1.60 + (k > 0 ? 0.05 : 0)], 0.12, 0.42, 1) }
        // Its post on a foot of stone, and a brace under the hood
        y.beam(k * 2.62, (top + FOOT) / 2 + 0.2, 1.1, 0.46, top - FOOT - 0.1, 0.46, 1, 2, 1).lay('cut', (m) => m.block([k * 2.62 - 0.38, k * 2.62 + 0.38], [FOOT - 0.1, FOOT + 0.42], [0.72, 1.48], { bevel: 0.05, ledge: 0.3 }))
        y.from([k * 2.55, top - 1.5, 1.1], [k * 1.5, top - 0.1, 1.1], 0.2, 0.26).beam(k * 2.62, top - 0.1, 0.4, 0.30, 0.30, 1.6, 2).lamp(k * 3.25, 8.4, 0.95).beam(k * 3.0, 9.95, 0.95, 0.9, 0.10, 0.12, 0)
        const g = dragon(1.0, low).scale(0.42, 0.42, 0.42); y.geo('carve', (k > 0 ? g : mirror(g)).translate(k * 0.12, top + 4.05, 1.62))
      }
      y.beam(0, top + 0.1, 1.1, 6.2, 0.5, 0.5, 0, 1, 1).beam(0, FOOT + 0.02, 0.9, 5.2, 0.16, 0.9, 0)
      // A ring of iron round the sign, with nails
      y.geo('iron', new TorusGeometry(0.80, 0.055, 6, low ? 20 : 40).translate(0, EAVE + (i === 1 ? 1.1 : 0.3), 1.06))
    })
  }
  yield
  // What people left at the doors
  for (const [k, x, z, s] of [['barrel', -8.7, 5.55, 1.25], ['barrel', -7.45, 5.75, 1.1], ['basket', -8.3, 6.75, 0.7], ['sack', 8.9, 5.45, 1.0], ['sack', 7.95, 5.6, 0.85], ['jar', 9.75, 5.5, 0.95], ['bucket', 8.5, 6.5, 0.62]]) stock.push([k, x, -0.02, z, s])
  const pile = woodpile(1.9, 1.5, 9), wood = many(log(low), piece(kit.outside, `bool inner_ = false; oak(vO * vec3(1.6, 1.6, 1.) + vT.x * 9., vec3(0., 0., 1.), close, N, base, rough); float r = length(vO.xy), cut_ = step(.49, abs(vO.z)); base = cut_ > .5 ? mix(vec3(.30, .20, .11), vec3(.17, .10, .05), smoothstep(.3, .6, abs(fract(r * 7. + vT.x) - .5))) : base * .55; ${kit.snowy} ${kit.heart} ${kit.fade}`, { extra: kit.extra }), pile.length)
  pile.forEach(([a, b, c, r, s], i) => { wood.userData.tone(i, s, 0, 0, 0); wood.userData.put(i, (o) => { o.position.set(W / 2 + 0.55 + c, FOOT - 0.55 + b, -1.6 + a); o.rotation.set(0, Math.PI / 2, 0); o.scale.set(r, r, 0.8) }) })
  const base = steps.done(), a = y.done({ more: 1.25 }), names = ['p-home', 'c-home', 'a-home']
  yield
  const glasses = names.map((name, i) => { const s = hang({ w: WIDE, h: HIGH, shot: name, round: 0.42, rim: 0.20, paints: i === 1 }); s.group.position.set(doors[i], FOOT + HIGH / 2 + 0.02, D + 0.75); return s })

  /* The chest in front, with iron bands, a round lid and a lock */
  const badge = sign(kit, 3, disc()), chest = yard(kit), cz = 5.65, cy = -0.02
  chest.lay('deck', (m) => { for (const e of ENDS) m.boards((u, q, d) => [-e * q, cy + 0.62 + u, cz + e * (0.72 + d)], -0.55, 0.55, -1.45, 1.45, { wide: 0.36, split: 9 }) }).lay('board', (m) => { for (const e of ENDS) m.boards((u, q, d) => [e * (1.45 + d), q, cz - e * u], -0.70, 0.70, cy + 0.06, (u) => cy + 1.18 + 0.52 * Math.sqrt(Math.max(0, 1 - (u / 0.75) ** 2)), { wide: 0.3 }) })
  chest.lay('deck', (m) => { const face = (u, q, d) => { const b = u / 0.72; return [q, cy + 1.20 + Math.cos(b) * (0.56 + d), cz + Math.sin(b) * (0.78 + d)] }; m.boards(face, -1.12, 1.12, -1.5, 1.5, { wide: 0.26, split: 9 }) })
  yield
  for (const x of [-1.18, 0, 1.18]) chest.geo('iron', new TorusGeometry(0.70, 0.045, 5, 20, Math.PI).scale(1.17, 0.88, 2.6).rotateY(Math.PI / 2).translate(x, cy + 1.20, cz)).geo('iron', new RoundedBoxGeometry(0.22, 1.14, 0.05, 1, 0.02).translate(x, cy + 0.62, cz + 0.80))
  for (const k of ENDS) chest.beam(0, cy + 0.10, cz + k * 0.74, 3.16, 0.20, 0.14, 0, 1).beam(0, cy + 1.16, cz + k * 0.76, 3.16, 0.15, 0.12, 0, 1).geo('iron', new TorusGeometry(0.20, 0.032, 6, 18).rotateY(Math.PI / 2).translate(k * 1.60, cy + 0.72, cz))
  chest.geo('gold', new RoundedBoxGeometry(0.42, 0.46, 0.09, 2, 0.03).translate(0, cy + 0.92, cz + 0.85)).geo('iron', new CylinderGeometry(0.045, 0.045, 0.12, 10).rotateX(Math.PI / 2).translate(0, cy + 0.98, cz + 0.88))
  const box = chest.done()
  // Shields on the wall, the comb along the ridge, two banners
  const spots = []; for (const x of [-9.35, 9.35]) for (const q of [4.6, 7.4, 10.2]) spots.push([x, q, D + 0.18, 0, 0, 0.72])
  const ridge = many(comb(low), carvedWood(kit, kit.outside, { scales: 0 }), 32)
  for (let i = 0; i < 32; i++) { ridge.userData.tone(i, rnd(i), 0, 0, 0); ridge.userData.put(i, (o) => o.position.set(-9.77 + i * 0.63, EAVE + 4.60, 0)) }
  const flags = cloth(kit, kit.outside, ENDS.map((k) => [k * (W / 2 + 0.55), 9.0, 0, (k * Math.PI) / 2, 0.92]))
  const fire = createFire(shared, a.candles)
  group.add(...base.list, ...a.list, ...glasses.map((g) => g.group), badge, ...box.list, wood, shields(kit, spots, kit.outside), ridge, flags, ...goods(kit, stock, kit.outside), fire.mesh)
  const on = [0, 0, 0], order = [1, 0, 2]
  return {
    group, screen: glasses[1], screens: glasses, hearth: v(0, 5, 8), parts: [[glasses[1].back], [glasses[0].back], [glasses[2].back], box.list],
    at: [v(0, 13.6, D + 2), v(-GAP, 12.8, D + 2), v(GAP, 12.8, D + 2), v(0, 3.6, 5.8)],
    tick(t, o, chosen, eye, dt, inside) {
      glasses.forEach((g, i) => {
        const want = inside < 0.3 ? 0.85 : chosen < 3 && order[chosen] === i ? 1.12 : 0.42
        on[i] += (want * ease(o * 2.2 - Math.abs(i - 1) * 0.5) - on[i]) * Math.min(1, dt * 4)
        g.uniforms.uLit.value = Math.max(on[i], 0.62 * (1 - o)) // from far away they glow already
        badge.userData.tone(i, [0, 4, 5][i], 0.3 + on[i], i, 0)
        badge.userData.put(i, (m) => { m.position.set(doors[i], EAVE + (i === 1 ? 1.1 : 0.3), D + 1.0); m.scale.setScalar(1.02) })
      })
    },
  }
}
