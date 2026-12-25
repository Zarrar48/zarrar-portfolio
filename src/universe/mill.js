import { CatmullRomCurve3, CylinderGeometry, Group, Mesh, PlaneGeometry, SphereGeometry, TorusGeometry, TubeGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createFire } from './carve'
import { dragon, mirror, serpents } from './carver'
import { flat, lathe, rake, tapered } from './housekit'
import { clamp, ease, many, piece, rnd, TAU, v } from './kit'
import { courses, mason, slope } from './mason'
import { barkMaterial, foliage, limb } from './tree'
import { ENDS, lining, room, surround, vaulted, yard } from './yard'

/* 1. LoralaiOps, orders and stock of an olive oil brand: the oil mill. Olives go under the
   edge stones, the beam press brings out the oil, it is kept in jars, and a hoist takes the
   crates up to the loft. The screen hangs on the front of the mill house. */
const X = 7.5, FRONT = -2.6, BACK = -7.4, FLOOR = 6.2, CY = 10.85, W = 12.4, H = 7.2
const EAVE = [[8.7, 13.75], [7.5, 14.85], [3.8, 18.0], [0.02, 21.5]], GABLE = slope([...EAVE].reverse())
const roofAt = (u) => { const a = Math.abs(u); for (let i = 1; i < EAVE.length; i++) if (a >= EAVE[i][0]) { const [p, q] = [EAVE[i], EAVE[i - 1]]; return p[1] + ((q[1] - p[1]) * (a - p[0])) / (q[0] - p[0]) } return EAVE.at(-1)[1] }
const GEAR = [-3.4, 2.3], PRESS = [2.7, 1.5], SCREW = 6.7

export function* mill({ kit, low, hang, shared }) {
  const group = new Group(), house = yard(kit), store = yard(kit), lift = yard(kit), works = yard(kit), row = low ? 0.98 : 0.74, out = kit.outside
  const own = (body, more = {}) => piece(out, `bool inner_ = false; ${body} ${kit.heart} ${kit.fade}`, { extra: kit.extra, ...more })

  /* The mill house. Below: stone, with an arch where the shaft of the gear comes out, and a door. */
  const gates = [[GEAR[0], 2.35, 2.55, 0.80], [3.5, 1.25, 2.2, 0.62]], rows = [...courses(-0.3, FLOOR - 0.42, row, 5), [FLOOR - 0.42, FLOOR, 0.26]]
  house.lay('cut', (m) => vaulted(m, (u, y, d) => [u, y, FRONT + d], -X, X, rows, gates, low))
  yield
  for (const [face, a, b] of [[(u, y, d) => [X + d, y, -u], -FRONT, -BACK], [(u, y, d) => [-X - d, y, u], BACK, FRONT], [(u, y, d) => [-u, y, BACK - d], -X, X]]) house.lay('cut', (m) => m.sheet(face, a, b, -0.3, FLOOR, 2, 4).wall(face, a, b, rows))
  yield
  for (const g of gates) house.lay('cut', (m) => lining(m, g, FRONT - 0.85, FRONT, low))
  // The room behind the arch, dark, with the fire that keeps the paste warm
  const den = room(kit, [-X + 0.3, 1.0], [-0.3, FLOOR - 0.1], [BACK + 0.7, FRONT], [-5.1, 0.9, -6.2])
  house.lay('cut', (m) => m.block([-6.0, -4.2], [-0.3, 0.55], [BACK + 0.7, BACK + 1.9], { bevel: 0.06, ledge: 0.4 }))
  // Above: a frame of oak on the ends of the floor beams, filled with boards
  for (let i = 0; i <= 10; i++) house.beam(-X + 0.35 + i * 1.43, FLOOR + 0.12, FRONT - 0.1, 0.30, 0.34, 1.5, 2)
  house.beam(0, FLOOR + 0.44, FRONT + 0.36, 2 * X + 0.3, 0.42, 0.42, 0, 1, 1)
  const up = FLOOR + 0.6, z = FRONT + 0.22
  house.lay('board', (m) => m.boards((u, y, d) => [u, y, z + d], -X, X, up, (u) => roofAt(u) - 0.05, { holes: [[0, CY, W / 2 - 0.2, H / 2 - 0.2]] }))
  for (const k of ENDS) house.lay('board', (m) => { const face = k > 0 ? (u, y, d) => [X + d, y, -u] : (u, y, d) => [-X - d, y, u]; m.boards(face, k > 0 ? -z : BACK, k > 0 ? -BACK : z, FLOOR, 14.7) })
  yield
  house.lay('board', (m) => m.boards((u, y, d) => [-u, y, BACK - d], -X, X, FLOOR, (u) => roofAt(u) - 0.05, { wide: 0.9 }))
  for (const k of ENDS) {
    house.beam(k * (X - 0.05), 10.4, z + 0.12, 0.62, 8.6, 0.62, 1).beam(k * (X + 0.02), 10.4, BACK - 0.05, 0.5, 8.6, 0.5, 1, 1)
    for (const q of [FLOOR + 0.3, 10.4, 14.55]) house.beam(k * (X + 0.10), q, (z + BACK) / 2, 0.30, 0.36, z - BACK, 2, 1)
    house.from([k * (X + 0.12), FLOOR + 0.5, z - 0.4], [k * (X + 0.12), 10.2, -5.6], 0.24, 0.30).from([k * (X + 0.12), FLOOR + 0.5, BACK + 0.4], [k * (X + 0.12), 10.2, -5.0], 0.24, 0.30)
    house.pane(k * (X + 0.08), 12.6, -4.2, (k * Math.PI) / 2, 0.24, 0.42).pane(k * (X + 0.08), 12.6, -5.8, (k * Math.PI) / 2, 0.24, 0.42)
    // serpents up both corner posts
    for (const g of serpents((u, y, d) => [k * (X - 0.05) + u, y + 6.75, z + 0.43 + d], 0.56, 7.5, { loops: low ? 6 : 9, body: 0.075, thick: 0.07, low, seed: 3 })) house.geo('carve', g)
    // The boards along the gable, with a beast at the top
    for (let i = 0; i < EAVE.length - 1; i++) { const [x, y, l, t] = rake([k * EAVE[i][0], EAVE[i][1]], [k * EAVE[i + 1][0], EAVE[i + 1][1]]); for (const e of [FRONT + 1.35, BACK - 0.8]) house.beam(x, y + 0.02, e, l + 0.12, 0.52, 0.16, 0, 1, 0, t).beam(x, y + 0.34, e - 0.02, l + 0.12, 0.10, 0.30, 0, 0, 0, t) }
    const g = dragon(Math.atan2(3.5, 3.8), low).scale(0.62, 0.62, 0.62)
    house.geo('carve', (k > 0 ? g : mirror(g)).translate(k * 0.02, 21.62, FRONT + 1.36))
    // rafters under the eaves
    for (let i = 0; i < 6; i++) house.beam(k * 8.1, 14.12, BACK + 0.3 + i * 0.95, 1.5, 0.22, 0.18, 0, 0, 0, k * -0.75)
  }
  yield
  for (const [q, w] of [[14.98, 7.4], [18.0, 3.7]]) house.beam(0, q, z + 0.16, 2 * w, 0.40, 0.34, 0, 1, 0)
  for (const k of ENDS) house.from([k * 0.5, 20.4, z + 0.14], [k * 0.5, 18.2, z + 0.14], 0.24, 0.28).pane(k * 2.6, 16.4, z + 0.14, 0, 0.28, 0.44).pane(k * 4.4, 15.95, z + 0.14, 0, 0.22, 0.30)
  house.roof(EAVE, BACK - 0.8, FRONT + 1.35).beam(0, 21.62, (BACK + FRONT) / 2 + 0.2, 0.34, 0.32, 7.0, 2, 1)
  yield
  surround(house, W, H, CY, z + 0.42, 0.46)
  // The mark of the mill: an olive branch of gilded bronze on a round shield
  house.geo('iron', new TorusGeometry(1.06, 0.07, 8, low ? 24 : 48).translate(0, 16.55, z + 0.28)).geo('wall', new CylinderGeometry(1.05, 1.05, 0.14, low ? 24 : 48).rotateX(Math.PI / 2).translate(0, 16.55, z + 0.20))
  const twig = new CatmullRomCurve3([v(-0.52, -0.66, 0), v(-0.20, -0.30, 0), v(0.10, 0.16, 0), v(0.30, 0.72, 0)]), branch = [tapered(twig, 16, 6, (t) => 0.050 * (1 - 0.6 * t))]
  for (let i = 0; i < 6; i++) for (const k of ENDS) { const p = twig.getPoint(0.16 + i * 0.15), a = 0.98 - k * 0.80; branch.push(new SphereGeometry(1, 10, 7).scale(0.215, 0.062, 0.035).translate(0.21, 0, 0).rotateZ(a).translate(p.x, p.y, 0.02)); if (i % 2 === (k > 0 ? 0 : 1) && i < 5) branch.push(new SphereGeometry(0.075, 10, 8).scale(0.85, 1.15, 0.8).translate(p.x + k * 0.17, p.y - 0.09, 0.05)) }
  house.geo('gold', flat(branch).translate(0, 16.55, z + 0.31))
  // The door on the right, ajar, on iron straps
  house.at(3.5 + 1.2, 0, FRONT - 0.15, 0.62, () => { house.lay('board', (m) => { for (const s of ENDS) m.boards((u, y, d) => [u * s - 1.2, y, s * (0.05 + d)], -1.18, 1.18, 0.05, (u) => 2.2 + Math.sqrt(Math.max(0, 1.25 ** 2 - u * u)) - 0.05, { wide: 0.34, deep: 0.05 }) }); for (const q of [0.6, 2.1]) house.geo('iron', new RoundedBoxGeometry(2.0, 0.14, 0.24, 1, 0.02).translate(-1.1, q, 0)) })
  house.lamp(5.5, 3.1, FRONT + 0.75).lamp(-6.6, 3.1, FRONT + 0.75).geo('iron', new RoundedBoxGeometry(0.07, 0.09, 0.95, 1, 0.02).translate(5.5, 5.42, FRONT + 0.42)).geo('iron', new RoundedBoxGeometry(0.07, 0.09, 0.95, 1, 0.02).translate(-6.6, 5.42, FRONT + 0.42))
  yield

  /* The store on the left, under a roof of its own: what is kept at home, whatever the road is like */
  const S = [-X - 0.15, -10.3], sz = [-5.2, -2.0], mid = (S[0] + S[1]) / 2
  store.lay('cut', (m) => m.block([S[1] - 0.1, S[0]], [-0.6, 0.55], [sz[0], sz[1] + 0.15], { bevel: 0.06 }))
  store.lay('board', (m) => m.boards((u, y, d) => [S[1] - d, y, u], sz[0], sz[1], 0.5, 3.9).boards((u, y, d) => [-u, y, sz[0] - d], -S[0], -S[1], 0.5, (u) => 5.6 - (u + S[0]) * 0.62).boards((u, y, d) => [u, y, sz[0] + 0.12 + d], S[1], S[0], 0.5, 4.2))
  for (const x of [S[1] + 0.16, S[0] - 0.14]) store.beam(x, 2.5, sz[1], 0.36, 4.0, 0.36, 1, 1, 1)
  store.beam(mid, 4.35, sz[1] + 0.02, 3.0, 0.40, 0.36, 0, 1).beam(mid, 0.62, (sz[0] + sz[1]) / 2, 2.8, 0.12, 3.2, 0)
  store.lay('shake', (m) => { const a = [-11.05, 3.85], b = [-X + 0.05, 6.1], long = Math.hypot(b[0] - a[0], b[1] - a[1]), c = (b[0] - a[0]) / long, s = (b[1] - a[1]) / long; m.shakes((t, d, h) => [a[0] + c * d - s * h, a[1] + s * d + c * h, sz[1] + 0.65 - t * (sz[1] - sz[0] + 1.1)].map((q, i) => (i === 2 ? q : q)), long, () => sz[1] - sz[0] + 1.1, { open: true, dyed: (r, q) => (r + q) % 5 === 0 }) })
  store.from([-11.0, 3.74, sz[1] + 0.55], [-X + 0.1, 5.98, sz[1] + 0.55], 0.14, 0.34, 1).from([-11.0, 3.74, sz[1] + 0.1], [-X + 0.1, 5.98, sz[1] + 0.1], 0.2, 0.2).from([-11.0, 3.74, sz[0] - 0.2], [-X + 0.1, 5.98, sz[0] - 0.2], 0.2, 0.2)
  for (const q of [1.45, 2.35, 3.25]) store.beam(mid, q, sz[1] - 0.85, 2.5, 0.09, 0.85, 0)
  store.lamp(mid, 3.55, sz[1] + 0.32)

  /* The hoist on the right: a tall narrow house with a jib, and doors at the top */
  const T = [X + 0.1, 10.0], tz = [-5.6, -2.5], tm = (T[0] + T[1]) / 2, peak = 13.9
  lift.lay('cut', (m) => { for (const [face, a, b] of [[(u, y, d) => [u, y, tz[1] + d], T[0], T[1]], [(u, y, d) => [T[1] + d, y, -u], -tz[1], -tz[0]], [(u, y, d) => [-u, y, tz[0] - d], -T[1], -T[0]]]) m.sheet(face, a, b, -0.6, 3.1, 1, 2).wall(face, a, b, [...courses(-0.6, 2.75, row, 9), [2.75, 3.1, 0.16]]) })
  const ridge = (u) => peak - Math.abs(u - tm) * 1.62
  lift.lay('board', (m) => m.boards((u, y, d) => [u, y, tz[1] + d], T[0], T[1], 3.1, ridge, { wide: 0.42 }).boards((u, y, d) => [T[1] + d, y, -u], -tz[1], -tz[0], 3.1, 11.9).boards((u, y, d) => [-u, y, tz[0] - d], -T[1], -T[0], 3.1, (u) => ridge(-u)))
  yield
  for (const x of [T[0] + 0.12, T[1] - 0.05]) lift.beam(x, 7.5, tz[1] + 0.10, 0.34, 8.9, 0.34, 1, 1, 1)
  for (const q of [3.25, 6.1, 8.15, 11.75]) lift.beam(tm, q, tz[1] + 0.12, 2.7, 0.30, 0.30, 0, q > 11 || q < 4 ? 1 : 0)
  lift.from([T[0] + 0.3, 3.45, tz[1] + 0.1], [tm, 6.0, tz[1] + 0.1], 0.20, 0.24).from([T[1] - 0.2, 3.45, tz[1] + 0.1], [tm, 6.0, tz[1] + 0.1], 0.20, 0.24)
  for (const k of ENDS) lift.beam(tm + k * 0.80, 9.6, tz[1] + 0.12, 0.18, 2.7, 0.26, 1, 1).at(tm + k * 0.74, 8.35, tz[1] + 0.20, k * -1.15, () => { lift.lay('board', (m) => { for (const s of ENDS) m.boards((u, y, d) => [u * s + k * 0.36, y, s * (0.04 + d)], -0.35, 0.35, 0.04, 2.46, { wide: 0.24, deep: 0.04 }) }); for (const q of [0.45, 2.0]) lift.geo('iron', new RoundedBoxGeometry(0.62, 0.10, 0.18, 1, 0.02).translate(k * 0.33, q, 0)) })
  lift.beam(tm, 8.24, tz[1] + 0.55, 1.9, 0.14, 1.3, 0).pane(tm, 9.55, tz[1] + 0.09, 0, 0.58, 0.56, 0.7).pane(tm, 5.0, tz[1] + 0.06, 0, 0.16, 0.30)
  lift.roof([[1.95, 11.0], [1.30, 11.95], [0.62, 13.15], [0.02, 14.35]], tz[0] - 0.4, tz[1] + 0.75, { x: tm }).beam(tm, 14.42, (tz[0] + tz[1]) / 2 + 0.2, 0.22, 0.24, 4.4, 2, 1)
  for (const k of ENDS) for (const [p, q] of [[[1.95, 11.0], [1.30, 11.95]], [[1.30, 11.95], [0.62, 13.15]], [[0.62, 13.15], [0.02, 14.35]]]) { const [x, y, l, t] = rake([k * p[0], p[1]], [k * q[0], q[1]]); lift.beam(tm + x, y, tz[1] + 0.75, l + 0.08, 0.30, 0.12, 0, 1, 0, t) }
  lift.beam(tm, 11.62, tz[1] + 1.3, 0.32, 0.36, 3.9, 2, 0, 1).from([tm, 10.9, tz[1] + 0.1], [tm, 11.5, tz[1] + 1.4], 0.20)
  const pulley = [tm, 11.18, tz[1] + 2.85]
  lift.geo('iron', new TorusGeometry(0.20, 0.05, 8, 24).rotateY(Math.PI / 2).translate(...pulley)).geo('iron', new CylinderGeometry(0.05, 0.05, 0.36, 8).rotateZ(Math.PI / 2).translate(...pulley))
  for (const k of ENDS) lift.geo('iron', new RoundedBoxGeometry(0.05, 0.62, 0.12, 1, 0.015).translate(pulley[0] + k * 0.14, pulley[1] + 0.18, pulley[2]))
  // The cart that waits under it
  const cx = tm + 0.05, cz = tz[1] + 2.9
  lift.at(cx, 0, cz, 0.24, () => {
    lift.lay('deck', (m) => m.boards((u, y, d) => [u, 0.98 + d, -y], -0.95, 0.95, -1.5, 1.5, { wide: 0.32 }))
    for (const k of ENDS) { lift.beam(k * 0.78, 0.84, 0.35, 0.16, 0.20, 4.0, 2).beam(k * 0.98, 1.42, 0, 0.08, 0.14, 3.0, 2).beam(k * 0.98, 1.18, 0, 0.08, 0.14, 3.0, 2); for (const e of [-1.35, 0, 1.35]) lift.beam(k * 1.0, 1.2, e, 0.10, 0.62, 0.12, 1) }
    lift.beam(0, 0.72, 0, 2.6, 0.16, 0.18, 0)
    for (const k of ENDS) { const x = k * 1.22, r = 0.70; lift.geo('iron', new TorusGeometry(r, 0.035, 6, low ? 20 : 36).rotateY(Math.PI / 2).translate(x, r + 0.02, 0)); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, b = a + TAU / 16; lift.beam(x, r + 0.02 + Math.sin(a) * 0.36, Math.cos(a) * 0.36, 0.08, 0.60, 0.07, 1, 0, 0, 0, Math.PI / 2 - a).beam(x, r + 0.02 + Math.sin(b) * (r - 0.09), Math.cos(b) * (r - 0.09), 0.13, 0.14, 0.56, 2, 0, 0, 0, -b - Math.PI / 2) } lift.geo('iron', new CylinderGeometry(0.13, 0.13, 0.26, 12).rotateZ(Math.PI / 2).translate(x, r + 0.02, 0)) }
  })

  /* The edge mill: a gantry over a basin of granite, and the gear that turns the stones */
  const [gx, gz] = GEAR
  for (const k of ENDS) works.beam(gx + k * 2.75, 2.6, gz, 0.42, 5.4, 0.42, 1, 1, 1).from([gx + k * 2.7, 4.0, gz], [gx + k * 1.7, 5.15, gz], 0.24, 0.28).lay('cut', (m) => m.block([gx + k * 2.75 - 0.42, gx + k * 2.75 + 0.42], [-0.3, 0.42], [gz - 0.42, gz + 0.42], { bevel: 0.05, ledge: 0.35 }))
  works.beam(gx, 5.32, gz, 6.6, 0.46, 0.46, 0, 1, 1)
  works.lay('cut', (m) => { const R = 2.12, face = (u, y, d) => { const a = u / R; return [gx + Math.sin(a) * (R + d), y, gz + Math.cos(a) * (R + d)] }; m.sheet(face, -Math.PI * R, Math.PI * R, -0.3, 0.72, 30, 1).wall(face, -Math.PI * R, Math.PI * R, courses(-0.3, 0.72, 0.5, 4), { loop: true, size: 0.9 }) })
  yield
  // The press: two pairs of posts that hold the beam, a bed of stone under the mats
  const [px, pz] = PRESS, hinge = [0.55, 3.15]
  for (const k of ENDS) { works.beam(hinge[0], 2.2, pz + k * 0.62, 0.44, 4.8, 0.36, 1, 1, 1).beam(SCREW - 1.35, 2.3, pz + k * 0.62, 0.32, 4.8, 0.30, 1, 0, 1).from([hinge[0], 0.05, pz + k * 1.55], [hinge[0], 1.75, pz + k * 0.72], 0.2) }
  works.beam(hinge[0], 4.72, pz, 0.60, 0.40, 1.9, 2, 1).beam(SCREW - 1.35, 4.72, pz, 0.44, 0.34, 1.8, 2, 0).geo('iron', new CylinderGeometry(0.10, 0.10, 1.75, 10).rotateX(Math.PI / 2).translate(hinge[0], hinge[1], pz))

  // Granite: the basin, the bed of the press, the edge stones and the weight
  const granite = () => own(`float a = atan(vO.x, vO.z), r = length(vO.xz); hewn(vO * 1.5 + 5., close, N, base, rough); base *= 1.05; float speck = vnoise(vO * 60.); base *= .75 + .5 * speck; if (N.y > .5) { float g_ = abs(fract(a * 3.8197 + r * .5) - .5); base *= mix(.45, 1., smoothstep(.04, .10, g_)); ao = mix(.6, 1., smoothstep(.03, .10, g_)); } float oily = smoothstep(.40, .62, fbm3(vO * 1.3 + 3.)); base = mix(base, base * vec3(.62, .54, .26), oily * .8); rough = mix(rough, .24, oily);`)
  const basin = lathe([[0, 0.92], [0.42, 0.92], [0.50, 0.74], [1.62, 0.72], [1.80, 0.92], [1.92, 1.02], [2.24, 1.00], [2.28, 0.88], [2.22, 0.68], [2.0, 0.66]], low ? 28 : 60).translate(gx, 0, gz)
  const bed = lathe([[0, 0.80], [0.92, 0.80], [0.96, 0.72], [1.10, 0.72], [1.16, 0.86], [1.30, 0.86], [1.34, 0.74], [1.26, 0.2], [1.34, -0.1], [1.34, -0.3]], low ? 24 : 52).translate(px, 0, pz)
  const stones = new Mesh(flat([basin, bed, new RoundedBoxGeometry(0.42, 0.16, 0.9, 1, 0.05).translate(px, 0.72, pz + 1.55)]), granite())

  // What turns: the post with the cog wheel, and two edge stones on one axle
  const post = new Group(), turns = yard(kit), COGS = 24, axle = 1.62
  turns.beam(0, 2.95, 0, 0.36, 4.5, 0.36, 1, 0, 1).beam(0, axle, 0, 2.9, 0.20, 0.20, 0, 0, 0)
  for (let i = 0; i < 4; i++) turns.beam(0, 3.72, 0, 2.2, 0.16, 0.18, 0, 0, 0, 0, 0, (i * Math.PI) / 4)
  for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * TAU; turns.beam(Math.sin(a) * 1.08, 3.74, Math.cos(a) * 1.08, 0.60, 0.24, 0.24, 0, 0, 0, 0, 0, a) }
  for (let i = 0; i < COGS; i++) { const a = (i / COGS) * TAU; turns.beam(Math.sin(a) * 1.08, 3.98, Math.cos(a) * 1.08, 0.10, 0.34, 0.10, 1, 0, 0, 0, 0, a) }
  post.add(...turns.done().list)
  post.position.set(gx, 0, gz)
  const wheel_ = lathe([[0, 0.22], [0.20, 0.22], [0.22, 0.27], [0.34, 0.27], [0.36, 0.21], [0.74, 0.21], [0.82, 0.14], [0.84, 0], [0.82, -0.14], [0.74, -0.21], [0.36, -0.21], [0.34, -0.27], [0.22, -0.27], [0.20, -0.22], [0, -0.22]], low ? 24 : 52), face_ = granite(), edge = ENDS.map((k) => { const g = new Group(), m = new Mesh(wheel_, face_); m.rotation.z = Math.PI / 2; g.add(m); g.position.set(k * (k > 0 ? 1.18 : 0.98), axle - 0.05, 0); post.add(g); return g })
  // The shaft from the house, with a lantern pinion that meets the cogs
  const shaft = new Group(), spins = yard(kit)
  spins.beam(0, 0, -3.9, 0.30, 0.30, 7.4, 2, 0, 1)
  for (const e of [-0.28, 0.28]) spins.geo('wall', new CylinderGeometry(0.44, 0.44, 0.09, 18).rotateX(Math.PI / 2).translate(0, 0, e)).geo('iron', new TorusGeometry(0.44, 0.03, 5, 20).translate(0, 0, e))
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; spins.geo('iron', new CylinderGeometry(0.045, 0.045, 0.54, 7).rotateX(Math.PI / 2).translate(Math.sin(a) * 0.35, Math.cos(a) * 0.35, 0)) }
  shaft.add(...spins.done().list)
  shaft.position.set(gx, 4.42, gz - 1.08)

  // Olives: in the basin, in the baskets, and on the ground where some fell
  const bed_ = [], baskets = [[gx - 1.5, 5.9, 0.52], [gx - 0.35, 6.4, 0.46], [gx - 2.6, 5.1, 0.50], [-0.7, 4.5, 0.46]], olives = low ? 260 : 620
  for (let i = 0; i < olives; i++) {
    const a = rnd(i, 1) * TAU
    if (i < olives * 0.55) { const r = 0.56 + 1.05 * Math.sqrt(rnd(i, 2)), hill = 0.14 * Math.max(0, 1 - Math.abs(r - 1.12) / 0.5); bed_.push([gx + Math.sin(a) * r, 0.76 + hill * rnd(i, 3) + 0.02, gz + Math.cos(a) * r, 0.062]) } else if (i < olives * 0.96) { const [x, z_, s] = baskets[i % baskets.length], r = s * 0.86 * Math.sqrt(rnd(i, 2)); bed_.push([x + Math.sin(a) * r, s * 1.06 + 0.16 * (1 - (r / s) ** 2) * (0.6 + 0.6 * rnd(i, 3)), z_ + Math.cos(a) * r, 0.066]) } else { const r = 2.5 + 1.2 * rnd(i, 2); bed_.push([gx + Math.sin(a) * r, 0.05, gz + Math.cos(a) * r, 0.06]) }
  }
  const olive = many(new SphereGeometry(1, low ? 7 : 10, low ? 5 : 7).scale(0.86, 1.18, 0.86), own('float f = 1. - max(dot(N, V), 0.); base = mix(vec3(.060, .078, .014), vec3(.030, .010, .030), smoothstep(.35, .75, vT.x + .2 * vO.y)); base = mix(base, vec3(.10, .075, .10), .25 * vnoise(vO * 3. + vT.x * 40.)); rough = .22;'), bed_.length)
  bed_.forEach(([x, y, z_, s], i) => { olive.userData.tone(i, rnd(i, 5), 0, 0, 0); olive.userData.put(i, (o) => { o.position.set(x, y, z_); o.rotation.set(rnd(i, 6) * 3, rnd(i, 7) * 6, rnd(i, 8) * 3); o.scale.setScalar(s * (0.85 + 0.3 * rnd(i, 9))) }) })
  const wicker = many(lathe([[0.90, 0.98], [0.98, 1.04], [1.06, 1.04], [1.10, 0.98], [1.06, 0.90], [1.00, 0.55], [0.86, 0.06], [0.80, 0], [0, 0]], low ? 16 : 32), own('float a = atan(vO.x, vO.z) * 5.7296, r_ = vO.y * 13., k = mod(floor(r_), 2.), w = sin((a + k * .5) * 3.14159), h_ = abs(fract(r_) - .5) * 2.; base = vec3(.20, .135, .070) * (.42 + .42 * w * w + .34 * (1. - h_)) * (.7 + .6 * vnoise(vO * 9.)); N = normalize(N + vec3(0., (fract(r_) - .5) * .9, 0.)); rough = .9; ao = .55 + .45 * (1. - h_ * h_);'), baskets.length)
  baskets.forEach(([x, z_, s], i) => wicker.userData.put(i, (o) => { o.position.set(x, 0, z_); o.rotation.y = i * 1.3; o.scale.setScalar(s) }))

  /* The press beam with its screw and its weight; the mats under it; the oil */
  const lever = new Group(), arm = yard(kit), reach = SCREW - hinge[0]
  arm.beam(reach / 2 + 0.2, 0, 0, reach + 1.5, 0.66, 0.60, 0, 0, 1).beam(reach / 2 - 0.6, 0.44, 0, reach - 1.6, 0.26, 0.46, 0, 0, 0)
  for (const x of [1.1, 2.9, 4.4]) arm.geo('iron', new RoundedBoxGeometry(0.16, 1.02, 0.66, 1, 0.03).translate(x, 0.12, 0))
  yield
  arm.beam(px - hinge[0], -0.52, 0, 0.72, 0.42, 0.72, 1)
  lever.add(...arm.done().list)
  lever.position.set(hinge[0], hinge[1], pz)
  const screw = new Group(), worm = [], N = low ? 90 : 220
  for (let i = 0; i <= N; i++) { const a = (i / N) * TAU * 13; worm.push(v(Math.sin(a) * 0.20, 1.75 + (i / N) * 3.5, Math.cos(a) * 0.20)) }
  const wood = own('oak(vO * vec3(2., 1.3, 2.), vec3(0., 1., 0.), close, N, base, rough); base *= .9; ao = mix(.4, 1., smoothstep(.17, .25, length(vO.xz)));')
  screw.add(new Mesh(flat([new CylinderGeometry(0.19, 0.19, 4.4, 14).translate(0, 3.2, 0), new TubeGeometry(new CatmullRomCurve3(worm), N, 0.055, 5), new CylinderGeometry(0.30, 0.30, 0.50, 14).translate(0, 1.42, 0)]), wood))
  const bars = yard(kit)
  for (const a of [0, Math.PI / 2]) bars.beam(0, 1.42, 0, 2.5, 0.12, 0.12, 0, 0, 0, 0, 0, a)
  bars.geo('iron', new TorusGeometry(0.31, 0.04, 6, 20).rotateX(Math.PI / 2).translate(0, 1.62, 0)).geo('iron', new TorusGeometry(0.31, 0.04, 6, 20).rotateX(Math.PI / 2).translate(0, 1.22, 0)).geo('iron', new CylinderGeometry(0.07, 0.07, 0.5, 8).translate(0, 1.1, 0))
  screw.add(...bars.done().list)
  const weight = new Mesh(lathe([[0, 0.98], [0.30, 0.98], [0.34, 0.92], [0.70, 0.90], [0.80, 0.80], [0.82, 0.12], [0.76, 0.02], [0, 0.02]], low ? 20 : 40), granite())
  screw.add(weight)
  screw.position.set(SCREW, 0, pz)
  const MATS = 10, mats = many(lathe([[0, 0.052], [0.70, 0.052], [0.80, 0.030], [0.83, 0], [0.80, -0.030], [0.70, -0.052], [0, -0.052]], low ? 24 : 44), own('float r = length(vO.xz), a = atan(vO.x, vO.z), w = abs(fract(r * 16. + a / 6.28318) - .5) * 2., s = abs(fract(a * 24.) - .5) * 2.; base = mix(vec3(.050, .034, .012), vec3(.180, .125, .055), w * .6 + s * .4) * (.7 + .5 * vnoise(vO * 7. + vT.x * 9.)); float wet = smoothstep(.35, .7, fbm3(vec3(a * 1.5, vT.x * 7., uTime * .08))); base = mix(base, vec3(.20, .115, .012), wet * .55); rough = mix(.8, .14, wet); ao = .5 + .5 * w;'), MATS)
  const oilLook = 'float n1 = vnoise(vec3(vO.xz * 3., uTime * .7)), n2 = vnoise(vec3(vO.zx * 3. + 7., uTime * .6)), f = pow(1. - max(dot(N, V), 0.), 3.); N = normalize(N + vec3(n1 - .5, 0., n2 - .5) * .28); base = vec3(.42, .235, .022); rough = .07; metal = .25; glow = vec3(.95, .52, .06) * (.10 + .16 * f + .5 * uOn);'
  // The channel of the bed and the vat it runs into
  const VAT = [px, pz + 2.55], oil = new Mesh(flat([new TorusGeometry(1.02, 0.075, 6, low ? 24 : 48).rotateX(Math.PI / 2).scale(1, 0.4, 1).translate(px, 0.735, pz), new RoundedBoxGeometry(0.20, 0.03, 0.95, 1, 0.01).translate(px, 0.80, pz + 1.55), new CylinderGeometry(0.80, 0.80, 0.02, low ? 20 : 40).translate(VAT[0], 0.70, VAT[1])]), own(oilLook))
  const stream = new Mesh(new CylinderGeometry(0.045, 0.030, 0.36, 8, 6, true).translate(px, 0.63 + 0.02, pz + 2.0), own('float s = vnoise(vec3(atan(vO.x, vO.z) * 2., vO.y * 5. + uTime * 5., 1.)); N = normalize(N + (s - .5) * .5); base = vec3(.46, .26, .02); rough = .05; metal = .25; glow = vec3(.95, .52, .06) * (.14 + .2 * s + .5 * uOn);'))
  const drops = many(new SphereGeometry(1, 8, 6).scale(0.8, 1.4, 0.8), own('base = vec3(.5, .29, .03); rough = .05; metal = .2; glow = vec3(.95, .52, .06) * .35;'), low ? 6 : 12)
  const vat = yard(kit)
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; vat.beam(VAT[0] + Math.sin(a) * 0.90, 0.44, VAT[1] + Math.cos(a) * 0.90, 0.31, 0.92, 0.11, 1, 0, 0, 0, 0, a) }
  for (const q of [0.22, 0.68]) vat.geo('iron', new TorusGeometry(0.965, 0.030, 5, low ? 24 : 48).scale(1, 1, 1.6).rotateX(Math.PI / 2).translate(VAT[0], q, VAT[1]))

  // The jars: three shapes, with handles, sealed or open
  const shape = [[0, 1.02], [0.15, 1.02], [0.19, 1.04], [0.21, 1.00], [0.14, 0.92], [0.13, 0.80], [0.24, 0.68], [0.35, 0.50], [0.36, 0.38], [0.28, 0.16], [0.17, 0.03], [0.18, 0], [0, 0]]
  const handle = (k) => new TubeGeometry(new CatmullRomCurve3([v(k * 0.14, 0.93, 0), v(k * 0.28, 0.95, 0), v(k * 0.33, 0.84, 0), v(k * 0.26, 0.67, 0)]), 8, 0.026, 5)
  const jar = flat([lathe(shape, low ? 16 : 32), handle(1), handle(-1)]), spots = []
  for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) spots.push([mid - 1.02 + i * 0.51, [0.70, 1.50, 2.40][r], sz[1] - 0.85, 0.74 + 0.05 * rnd(i + r * 7, 4), 1])
  for (const [x, z_, s] of [[4.7, 3.7, 1.3], [5.5, 3.5, 1.15], [6.3, 3.75, 1.35], [5.1, 4.5, 1.2], [5.95, 4.55, 1.3], [6.75, 4.6, 1.1], [7.5, 4.0, 1.25], [5.6, 5.4, 1.15], [6.5, 5.45, 1.25], [1.0, 5.0, 1.2], [1.75, 5.45, 1.05]]) spots.push([x, 0, z_, s, 0])
  const jars = many(jar, own('float a = atan(vO.x, vO.z); rock(vO * 5. + vT.x * 9., .2, N, base, rough); base = mix(vec3(.150, .060, .028), vec3(.250, .118, .056), vT.x) * (.62 + .6 * fbm3(vO * 9.)); N = normalize(N + vec3(0., sin(vO.y * 95.) * .10 * close, 0.)); rough = .46; if (abs(vO.y - .44) < .125 && length(vO.xz) > .25) { float q = a * 1.59155, band_ = abs(vO.y - .44), cut = smoothstep(.09, .05, rune(vec2((fract(q) - .5) * 1.1, (vO.y - .44) / .20), floor(q) + vT.x * 30.)); base = mix(base, vec3(.030, .018, .012), smoothstep(.115, .105, band_) * .75); base = mix(base, vec3(.32, .22, .10), cut); glow = vec3(1., .58, .12) * cut * (.10 + 1.5 * vT.y); } if (vO.y > .985 && length(vO.xz) < .165) { if (vT.z > .4) { base = vec3(.42, .235, .022); rough = .06; glow = vec3(1., .55, .08) * (.35 + 1.2 * vT.y); } else { base = vec3(.16, .10, .055) * (.6 + .7 * vnoise(vO * 40.)); rough = .95; } } float wax = smoothstep(.80, .97, vO.y + .10 * vnoise(vec3(a * 3., 1., vT.x * 9.))) * step(vT.z, .4); base = mix(base, vec3(.16, .022, .012), wax * step(.90, vO.y)); float dust = smoothstep(.12, .0, vO.y); base *= 1. - .5 * dust;'), spots.length)
  spots.forEach(([x, y, z_, s], i) => jars.userData.put(i, (o) => { o.position.set(x, y, z_); o.rotation.y = rnd(i, 12) * TAU; o.scale.setScalar(s) }))

  // Crates: some on the cart and in the loft, two that ride on the rope
  const crate = many(new RoundedBoxGeometry(1, 1, 1, 1, 0.03), piece(out, 'vec3 e = .5 - abs(vO); float side = step(e.x, min(e.y, e.z)) + step(e.z, min(e.x, e.y)), gap = abs(fract(vO.y * 4. + .5) - .5); oak(vO * 1.6 + vT.x * 9., vec3(1., 0., 0.), close, N, base, rough); base *= (.9 + .6 * hash(vec3(floor(vO.y * 4. + .5), vT.x * 9., 1.))) * mix(1., smoothstep(.49, .43, gap), side); vec2 k = abs(vec2(e.x < e.z ? vO.z : vO.x, vO.y)); float rim_ = min(.5 - k.x, .5 - k.y); if (rim_ < .09 && side > .5) { base *= .72; ao = 1.; vec2 n_ = vec2(abs(k.x - .455), abs(k.y - .38)); if (length(n_) < .018) iron(vO * 6., N, base, rough, metal); } else ao = .75; float seal = smoothstep(.07, .03, abs(length(vO.xy) - .20)) * step(e.z, .02); base *= 1. - .6 * seal; glow = uTint * seal * (.05 + 1.5 * vT.y);'), 9)
  ;[[cx - 0.32, 1.42, cz + 0.75, 0.78, 0.24], [cx + 0.42, 1.42, cz + 0.35, 0.76, 0.35], [cx - 0.5, 1.40, cz - 0.35, 0.74, 0.1], [cx, 2.16, cz + 0.55, 0.70, 0.6], [9.6, 0.42, 3.2, 0.84, 0.5], [8.7, 0.40, 3.9, 0.80, -0.3], [9.15, 1.22, 3.5, 0.76, 0.2]].forEach(([x, y, z_, s, turn], i) => { crate.userData.tone(i + 2, rnd(i), 0, 0, 0); crate.userData.put(i + 2, (o) => { o.position.set(x, y, z_); o.rotation.y = turn; o.scale.setScalar(s) }) })
  const line = many(new CylinderGeometry(0.028, 0.028, 1, 6).translate(0, -0.5, 0), kit.rope(), 2)

  // An old olive tree beside the store
  const trunk = [], leaves = [], root = v(-8.0, -0.2, 1.4)
  const arms = [[[0, 0, 0], [0.25, 0.9, 0.1], [-0.1, 1.7, 0.1], [-0.7, 2.5, 0.3], [-1.2, 3.4, 0.2]], [[0.05, 1.0, 0.1], [0.5, 1.9, 0.3], [0.9, 2.7, 0.7], [1.0, 3.4, 1.0]], [[-0.1, 1.6, 0.1], [0.1, 2.5, -0.4], [0.3, 3.5, -0.7], [0.1, 4.2, -0.7]], [[-0.6, 2.4, 0.3], [-1.3, 2.7, 0.9], [-1.7, 3.2, 1.2]]]
  arms.forEach((a, j) => {
    const pts = a.map(([x, y, z_]) => v(x, y, z_).add(root)); trunk.push(limb(pts, j ? 0.20 : 0.42, 0.05, { along: low ? 16 : 34, around: low ? 7 : 12, seed: 40 + j, ribs: j ? 3 : 5 }))
    const c = new CatmullRomCurve3(pts); for (let i = 0; i < (low ? 26 : 62); i++) { const t = 0.55 + 0.45 * rnd(i, 50 + j), p = c.getPoint(t), d = v(rnd(i, 51 + j) - 0.5, rnd(i, 52 + j) - 0.35, rnd(i, 53 + j) - 0.5).multiplyScalar(1.5); leaves.push({ at: p.add(d.clone().multiplyScalar(0.62)), way: d.add(v(0, 0.2, 0)), size: 0.40 + 0.22 * rnd(i, 54 + j) }) }
  })
  yield
  const tree = [new Mesh(mergeGeometries(trunk), barkMaterial(shared, low, v(0.36, 0.95, 1.55))), foliage(shared, leaves, { green: 0.55 })]
  // Loose stones at the foot of the walls
  const loose = mason(low, 23); for (let i = 0; i < (low ? 12 : 26); i++) { const s = 0.09 + 0.20 * rnd(i, 32) ** 2; loose.rock(-X + rnd(i, 33) * 2 * X, s * 0.3, FRONT + 0.35 + rnd(i, 34) * 0.4, s) }
  works.geo('cut', loose.done())

  const a = house.done(), b = store.done({ more: 1.2 }), c = lift.done(), d = works.done(), e = vat.done()
  yield
  const screen = hang({ w: W, h: H })
  screen.group.position.set(0, CY, z + 0.40)
  const fire = createFire(shared, [...a.candles, ...b.candles, [-5.1, 0.62, BACK + 1.3, 1.1]])
  group.add(den, ...a.list, ...b.list, ...c.list, ...d.list, ...e.list, stones, post, shaft, olive, wicker, lever, screw, mats, oil, stream, drops, jars, crate, line, ...tree, screen.group, fire.mesh)
  return {
    group, screen, hearth: v(-2.4, 3.6, 4.6), parts: [[a.wood, screen.back], b.list, [crate, ...c.list], [jars, oil, stream, ...e.list]],
    at: [v(0, CY + 4.5, z + 1), v(mid, 5.7, sz[1] + 0.8), v(tm, 7.0, tz[1] + 1.4), v(5.9, 2.4, 4.6)],
    tick(t, o, chosen) {
      const wake = ease(o * 1.6), go = t * 0.34
      post.rotation.y = go
      shaft.rotation.z = go * 3
      edge.forEach((g, i) => { g.rotation.x = -go * (i ? -1.40 : 1.17) * (i ? -1 : 1) })
      // Down it goes for ten seconds, and up again for the next mats.
      const q = (t / 15) % 1, down = q < 0.70 ? ease(q / 0.70) : 1 - ease((q - 0.70) / 0.30), tilt = 0.012 - 0.050 * down, squeeze = 1 - 0.17 * down
      lever.rotation.z = tilt
      screw.rotation.y = -down * TAU * 1.6
      screw.position.y = 0.10 * down
      for (let i = 0; i < MATS; i++) { mats.userData.tone(i, rnd(i, 3), 0, 0, 0); mats.userData.put(i, (m) => { m.position.set(px + 0.03 * (rnd(i, 4) - 0.5), 0.86 + (i + 0.5) * 0.128 * squeeze, pz + 0.03 * (rnd(i, 5) - 0.5)); m.rotation.y = i; m.scale.set(1, squeeze * 1.15, 1) }) }
      stream.scale.set(1, 1, 1)
      for (let i = 0; i < drops.count; i++) { const s = (t * 0.55 + rnd(i, 1)) % 1, a_ = rnd(i, 2) * TAU, r = 0.86; drops.userData.tone(i, 0, 0, 0, 0); drops.userData.put(i, (m) => { m.position.set(px + Math.sin(a_) * r, 0.80 + 1.15 * rnd(i, 3) * (1 - s * s), pz + Math.cos(a_) * r); m.scale.setScalar(0.028 * clamp(s * 8) * (0.3 + 0.7 * down) + 0.0001) }) }
      // Two crates on one rope: one goes up while the other comes down.
      const w = 0.5 + 0.5 * Math.sin(t * 0.24), lo = 2.55, hi = 9.9
      for (let i = 0; i < 2; i++) {
        const y = lo + (hi - lo) * (i ? w : 1 - w), sway = 0.03 * Math.sin(t * 1.1 + i * 2), x = pulley[0] + (i ? 0.22 : -0.22) * 1.9, z_ = pulley[2] + (i ? 0.12 : -0.12)
        crate.userData.tone(i, rnd(i, 3), (0.35 + 0.65 * (chosen === 2)) * wake, 0, 0)
        crate.userData.put(i, (m) => { m.position.set(x + sway, y - 0.42, z_); m.rotation.set(0, 0.24 + 0.2 * Math.sin(t * 0.4 + i), sway); m.scale.setScalar(0.72) })
        line.userData.put(i, (m) => { m.position.set(x, pulley[1] + 0.02, z_); m.rotation.set(0, 0, 0); m.scale.set(1, pulley[1] - y + 0.06, 1) })
      }
      spots.forEach((s, i) => jars.userData.tone(i, rnd(i, 5), (0.15 + 0.4 * Math.max(0, Math.sin(t * 0.8 - i * 0.5)) ** 6 + (chosen === (s[4] ? 1 : 3) ? 0.6 : 0)) * wake, rnd(i, 7), 0))
    },
  }
}
