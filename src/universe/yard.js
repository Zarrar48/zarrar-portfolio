import { CatmullRomCurve3, CylinderGeometry, DoubleSide, Mesh, Path, PlaneGeometry, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector2 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { carvedWood, dragon, mirror } from './carver'
import { lanterns } from './houses'
import { flat, gabled, patterns, rake, sheet, wallShape } from './housekit'
import { beam, ease, many, piece, v } from './kit'
import { courses, mason, slope } from './mason'

// What the places on the tree are built with: a yard that collects their parts, small
// houses, frames, arches and signs.
export const ENDS = [-1, 1]

// How the coloured shingles lie on a roof, a pattern for every place.
const OWN = ['cut', 'shake', 'board', 'deck']
/* A yard collects boards, walls and roofs, and makes them into a few big meshes. */
export function yard(kit) {
  const bins = { roof: [], wall: [], stone: [], cut: [], shake: [], curl: [], gold: [], iron: [], rope: [], board: [], deck: [], carve: [], turned: [] }, beams = [], panes = [], lamps = []
  let T = [0, 0, 0, 0], laid = 0
  const m_ = () => mason(kit.low, 60 + laid++)
  const spot = (x, y, z) => { const c = Math.cos(T[3]), s = Math.sin(T[3]); return [T[0] + x * c + z * s, T[1] + y, T[2] - x * s + z * c] }
  const self = {
    spot, panes,
    // Laid piece by piece, see mason.js: y.lay('cut', (m) => m.wall(...))
    turned: () => T[3],
    lay(bin, make) { const m = m_(); make(m); return self.geo(bin, m.done()) },
    at(x, y, z, turn, make) { const was = T; T = [...spot(x, y, z), was[3] + turn]; make(self); T = was; return self },
    // The same for something long that takes breaks
    *slowly(x, y, z, turn, make) { const was = T; T = [...spot(x, y, z), was[3] + turn]; yield* make(self); T = was },
    geo(bin, g) { bins[bin].push(g.rotateY(T[3]).translate(T[0], T[1], T[2])); return self },
    // A roof with two sides and a ridge along z (or x, with turn), shingle by shingle.
    roof(profile, z0, z1, { turn = 0, x = 0, y: up = 0, z = 0, row } = {}) {
      const line = slope(profile), long = z1 - z0, on = m_(), place = (g) => self.at(x, up, z, turn, () => self.geo(g === on ? 'shake' : 'roof', g === on ? on.done() : g))
      for (const s of ENDS) on.shakes((a, d, out) => { const [q, h, nx, ny] = line.at(d); return [s * (q + nx * out), h + ny * out + 0.015, s > 0 ? z1 - a * long : z0 + a * long] }, line.long, () => long, { dyed: patterns[kit.index], open: true, ...(row && !kit.low ? { row, col: row * 0.92 } : {}) })
      place(gabled(profile, z0, z1)); place(on)
      return self
    },
    // Middle, size, which way it runs (0 x, 1 y, 2 z), carved (2: gilt), iron bands, lean, tip, turn
    beam(x, y, z, a, b, c, axis = 1, braid = 0, bands = 0, tilt = 0, tip = 0, turn = 0) { beams.push([...spot(x, y, z), a, b, c, axis, braid, bands, tilt, tip, turn + T[3]]); return self },
    from(p, q, w, h = w, braid = 0, bands = 0) { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d); return self.beam((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, l, h, w, 0, braid, bands, Math.asin(d[1] / l), 0, Math.atan2(-d[2], d[0])) },
    rope(points, r = 0.05, along = 24) { return self.geo('rope', new TubeGeometry(new CatmullRomCurve3(points.map((p) => v(...p))), along, r, 5)) },
    pane(x, y, z, turn, w, h, light = 1) { panes.push([...spot(x, y, z), turn + T[3], w, h, light]); return self },
    lamp(x, y, z) { lamps.push(spot(x, y, z)); return self },
    done(shingle = {}) {
      const out = {}, made = { roof: () => kit.tiles(shingle), wall: () => kit.staves(), stone: () => kit.blocks(), cut: () => kit.stones(), shake: () => kit.shakes(shingle), iron: () => kit.iron(), gold: () => kit.metal(kit.outside, 0.85), rope: () => kit.rope(), board: () => kit.timber(), deck: () => kit.timber(true), carve: () => carvedWood(kit, kit.outside), turned: () => piece(kit.outside, `bool inner_ = false; oak(vO * vec3(2.2, 1.4, 2.2), vec3(0., 1., 0.), close, N, base, rough); base *= .95; ${kit.snowy.replace('* .72', '* .4')} ${kit.heart} ${kit.fade}`, { extra: kit.extra }) }
      for (const k of Object.keys(bins)) if (bins[k].length) { const g = OWN.includes(k) ? mergeGeometries(bins[k]) : flat(bins[k]); out[k] = k === 'curl' ? kit.curls(g) : new Mesh(g, made[k]()); bins[k] = [] } // the single parts are done with
      if (beams.length) out.wood = kit.wood(kit.outside, beams)
      if (panes.length) out.panes = kit.panes(panes)
      const candles = []
      if (lamps.length) out.lamps = lanterns(kit, kit.outside, lamps, candles)
      return { ...out, list: Object.values(out), candles }
    },
  }
  return self
}
export const holed = (points, holes = []) => { const s = new Shape(points.map(([x, y]) => new Vector2(x, y))); for (const h of holes) s.holes.push(new Path(h.map(([x, y]) => new Vector2(x, y)))); return wallShape(s) }
export const box = (x, y0, y1, w) => [[x - w, y0], [x + w, y0], [x + w, y1], [x - w, y1]]
export const arch = (x, y0, y1, w) => { const p = [[x - w, y0], [x + w, y0]]; for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; p.push([x + Math.cos(a) * w, y1 - w + Math.sin(a) * w]) } return p }

/* A small house: a footing of stone, a frame of oak filled with boards, a door on iron
   straps, windows with shutters, one steep roof and a chimney. Its gable looks along +z. */
export function cottage(y, { w = 3.4, d = 3.8, h = 2.6, rise = 2.5, over = 0.7, low, door = true, light = 1, size = 1, row, chimney = 1 }) {
  const a = w / 2, z = d / 2, slope_ = rise / a, eave = [a + over, h - over * slope_ * 0.5], roof = [eave, [a, h + 0.06], [a * 0.5, h + rise * 0.42], [0.01, h + rise]]
  const under = (u) => { const q = Math.abs(u); return (q > a * 0.5 ? h + 0.06 + (rise * 0.42 - 0.06) * ((a - q) / (a * 0.5)) : h + rise * 0.42 + rise * 0.58 * (1 - q / (a * 0.5))) - 0.06 }
  y.roof(roof, -z - 0.6, z + 0.6, { row })
  y.lay('cut', (m) => m.block([-a - 0.14, a + 0.14], [-0.35, 0.30], [-z - 0.14, z + 0.14], { bevel: 0.05, ledge: 0.3 }))
  y.lay('board', (m) => {
    const wide = low ? 0.62 : 0.36, look = { wide, split: 9 }
    m.boards((u, q, o) => [u, q, z + o], -a, a, 0.3, under, look).boards((u, q, o) => [-u, q, -z - o], -a, a, 0.3, under, look)
    m.boards((u, q, o) => [a + o, q, -u], -z, z, 0.3, h, look).boards((u, q, o) => [-a - o, q, u], -z, z, 0.3, h, look)
  })
  for (const k of ENDS) {
    y.beam(k * a, 0.38, 0, 0.30, 0.24, d + 0.34, 2).beam(k * (a + 0.02), h - 0.05, 0, 0.24, 0.24, d + 0.3, 2)
    y.from([k * (a + 0.05), 0.5, z - 0.2], [k * (a + 0.05), h - 0.2, z * 0.42], 0.13, 0.18).from([k * (a + 0.05), 0.5, 0.2 - z], [k * (a + 0.05), h - 0.2, -z * 0.42], 0.13, 0.18)
    y.pane(k * (a + 0.08), h * 0.58, 0, (k * Math.PI) / 2, 0.17 * size, 0.22 * size, light)
    for (const e of ENDS) {
      y.beam(k * (a + 0.10), h * 0.58, e * 0.42 * size, 0.06, 0.72 * size, 0.30 * size, 1, 0, 1)
      y.beam(k * a, h / 2 + 0.1, e * z, 0.28 * size, h, 0.28 * size, 1, 1)
      // The boards on the gable cross at the top.
      for (let i = 0; i < roof.length - 1; i++) { const last = i === roof.length - 2, q = last ? [-0.26, h + rise + 0.26 * (rise * 0.58) / (a * 0.5)] : roof[i + 1], [x, r, l, t] = rake([k * roof[i][0], roof[i][1]], [k * q[0], q[1]]); y.beam(x, r + 0.02, e * (z + 0.60 + (k > 0 ? 0.05 : 0)), l + 0.08, 0.27 * size, 0.09, 0, 1, 0, t) }
    }
  }
  for (const e of ENDS) y.beam(0, h, e * (z + 0.03), w + 0.1, 0.24, 0.18, 0, 1).beam(0, h + rise * 0.42, e * (z + 0.03), a + 0.1, 0.18, 0.14, 0)
  y.beam(0, h + rise + 0.03, 0, 0.17, 0.20, d + 1.2, 2, 1).pane(0, h + rise * 0.25, z + 0.10, 0, 0.17 * size, 0.18 * size, light)
  for (const e of ENDS) y.beam(e * 0.36 * size, h + rise * 0.25, z + 0.10, 0.22 * size, 0.62 * size, 0.06, 1, 0, 1)
  if (door) {
    y.lay('board', (m) => m.boards((u, q, o) => [u, q, z + 0.09 + o], -0.52, 0.52, 0.3, 2.06, { wide: 0.21, split: 9, deep: 0.04 }))
    y.beam(-0.64, 1.24, z + 0.10, 0.20, 2.0, 0.20, 1, 1).beam(0.64, 1.24, z + 0.10, 0.20, 2.0, 0.20, 1, 1).beam(0, 2.24, z + 0.11, 1.66, 0.22, 0.24, 0, 1)
    for (const q of [0.68, 1.68]) y.geo('iron', new RoundedBoxGeometry(0.84, 0.085, 0.05, 1, 0.015).translate(-0.06, q, z + 0.145))
    y.geo('iron', new TorusGeometry(0.085, 0.016, 6, 16).translate(0.36, 1.14, z + 0.155)).lay('cut', (m) => m.block([-0.75, 0.75], [-0.3, 0.17], [z + 0.12, z + 0.72], { bevel: 0.04, ledge: 0.25 }))
  }
  if (chimney) y.lay('cut', (m) => m.block([a * 0.28, a * 0.28 + 0.66], [h + rise * 0.30, h + rise + 0.55], [-z * 0.55 - 0.33, -z * 0.55 + 0.33], { bevel: 0.04, ledge: 0.18, size: 0.5 }))
  return y
}
// A market stall: a counter under a striped awning. awnings: where the cloth is noted.
export function stall(y, awnings, { w = 3.0, d = 1.9, h = 2.7 } = {}) {
  for (const k of ENDS) { y.beam(k * w / 2, h / 2, -d / 2, 0.15, h + 0.5, 0.15, 1).beam(k * w / 2, h / 2 - 0.2, d / 2, 0.15, h - 0.4, 0.15, 1, 1).beam(k * w / 2, h - 0.08, 0, 0.11, 0.11, d + 0.5, 2, 0, 0, 0, 0.14).beam(k * w * 0.42, 0.5, d / 2 - 0.35, 0.12, 1.0, 0.12, 1).beam(k * w * 0.42, 0.5, d / 2 - 1.05, 0.12, 1.0, 0.12, 1).from([k * w / 2, 1.0, d / 2], [k * w / 2, h - 0.35, d / 2 - 0.6], 0.09) }
  y.lay('deck', (m) => m.boards((u, q, o) => [q, 1.0 + o, d / 2 - 0.7 + u], -0.52, 0.52, -w / 2 + 0.05, w / 2 - 0.05, { wide: 0.26 })).lay('board', (m) => m.boards((u, q, o) => [u, q, d / 2 - 0.22 + o], -w / 2 + 0.12, w / 2 - 0.12, 0.08, 0.94, { wide: 0.30 }))
  y.beam(0, h + 0.18, -d / 2, w + 0.3, 0.13, 0.13, 0).beam(0, h - 0.33, d / 2 + 0.08, w + 0.3, 0.13, 0.13, 0).beam(0, 1.9, -d / 2 + 0.1, w, 0.06, 0.34, 0)
  const [x, yy, z] = y.spot(0, 0, 0); awnings.push([x, yy, z, y.turned(), w + 0.5, d, h])
  return y
}
export function awning(kit, list) {
  const g = list.map(([x, y, z, turn, w, d, h]) => sheet((a, b) => { const over = Math.min(1, b / 0.8), hang = Math.max(0, b - 0.8) / 0.2, s = 0.07 * Math.sin(Math.PI * over) * (0.6 + 0.4 * Math.cos(a * 25)); return v((a - 0.5) * w, h + 0.27 - over * 0.53 - s - hang * 0.34, -d / 2 - 0.1 + over * (d + 0.36) + hang * 0.05 * Math.sin(a * 40)) }, kit.low ? 16 : 40, 12, (a, b) => [a * w, b]).rotateY(turn).translate(x, y, z))
  return new Mesh(flat(g), piece(kit.outside, `bool inner_ = false; if (dot(N, V) < 0.) N = -N; float s = vUv.x / .52, k = abs(fract(s) - .5) * 2., tip = .985 - .10 * k * k * k; if (vUv.y > tip) discard; float th = vnoise(vec3(vUv.x * 70., vUv.y * 130., 1.)) * .5 + vnoise(vec3(vUv.x * 9., vUv.y * 14., 2.)) * .5; bool odd = mod(floor(s), 2.) < 1.; base = odd ? vec3(.40, .335, .235) : mix(uTint * uTint * .34, vec3(.17, .040, .022), .45); base *= .5 + .8 * th; if (vUv.y > tip - .016 || (vUv.y > .78 && vUv.y < .795)) base *= .45; float dirt = smoothstep(.45, .75, fbm3(vec3(vUv * vec2(1.4, 3.), 4.))); base = mix(base, vec3(.10, .085, .062), dirt * .5); rough = .95; more += base * vec3(1., .55, .22) * .35 * max(-N.y, 0.); ${kit.heart} ${kit.fade}`, { extra: kit.extra, more: { side: DoubleSide } }))
}
// A room behind an arch, dark, with a fire at [x, y, z] that lights its walls.
export const room = (kit, [x0, x1], [y0, y1], [z0, z1], fire, power = 17) => new Mesh(flat([
  new PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, z0), new PlaneGeometry(x1 - x0, z1 - z0).rotateX(Math.PI / 2).translate((x0 + x1) / 2, y1, (z0 + z1) / 2),
  ...ENDS.map((k) => new PlaneGeometry(z1 - z0, y1 - y0).rotateY((-k * Math.PI) / 2).translate(k > 0 ? x1 : x0, (y0 + y1) / 2, (z0 + z1) / 2)),
]), piece(kit.outside, `vec3 q = vO * vec3(.9, 1.25, .9); float r_ = floor(q.y), c_ = q.x + q.z + .5 * mod(r_, 2.); hewn(vO * 1.4, close, N, base, rough); float j = max(smoothstep(.44, .49, abs(fract(q.y) - .5)), smoothstep(.45, .49, abs(fract(c_ * .8) - .5))); base *= .30 * (1. - .6 * j) * (.6 + .7 * hash(vec3(floor(c_ * .8), r_, 3.))); vec3 l_ = vO - vec3(${fire.map((n) => n.toFixed(2)).join(', ')}); more += base * vec3(1., .45, .14) * (${power.toFixed(1)} + 2.5 * sin(uTime * 7.) * sin(uTime * 4.3)) / (.7 + dot(l_, l_)); ${kit.fade}`, { extra: kit.extra }))
// Dragon heads on both ends of a ridge that runs along x, at (±x, y, z).
export const heads = (y, x, q, z, s, low, tilt = 0.35) => { for (const k of ENDS) { const g = dragon(tilt, low).scale(s, s, s); y.geo('carve', (k > 0 ? g : mirror(g)).translate(k * x, q, z)) } return y }
// Carved posts and beams round a screen w wide and h high, in the middle of a wall.
export function surround(y, w, h, cy, z, t = 0.62, tip = 0) {
  for (const k of ENDS) y.beam(k * (w / 2 + t / 2), cy, z, t, h + t * 2.4, t * 0.9, 1, 1, 0, 0, tip)
  y.beam(0, cy + h / 2 + t / 2, z + 0.02, w + t * 3.2, t, t * 0.86, 0, 2, 1).beam(0, cy - h / 2 - t / 2, z + 0.02, w + t * 2.6, t, t * 0.86, 0, 1, 1)
}
// Small things that say what a house or a tablet is for.
export const icons = /* glsl */ `float icon(vec2 p, float id) { vec2 q = vec2(abs(p.x), p.y); float d;
  if (id < .5) d = min(line(p, vec2(0., -.42), vec2(0., .12)) - .02, max(abs(p.x) - .30, abs(p.y - .26) - .11)); // hammer
  else if (id < 1.5) { vec2 k = p - vec2(0., -.12); d = abs(length(k) - .26); d = k.y > .12 ? min(line(q, vec2(.225, 0.), vec2(0., .44)), 9.) : d; } // drop
  else if (id < 2.5) d = min(line(p, vec2(.12, .44), vec2(-.16, -.02)), min(line(p, vec2(-.16, -.02), vec2(.14, .02)), line(p, vec2(.14, .02), vec2(-.10, -.44)))); // flash
  else if (id < 3.5) d = min(line(p, vec2(0., .44), vec2(0., -.10)), min(line(q, vec2(0., -.10), vec2(.22, -.42)), min(line(p, vec2(0., -.10), vec2(0., -.42)), line(q, vec2(0., -.10), vec2(.10, -.42))))); // broom
  else if (id < 4.5) d = min(abs(length(p - vec2(0., .22)) - .17), min(line(p, vec2(0., .05), vec2(0., -.44)), min(line(p, vec2(0., -.44), vec2(.17, -.44)), line(p, vec2(0., -.28), vec2(.14, -.28))))); // key
  else if (id < 5.5) d = min(min(line(q, vec2(.28, -.42), vec2(.28, .42)), min(line(q, vec2(0., .42), vec2(.28, .42)), line(q, vec2(0., -.42), vec2(.28, -.42)))), min(line(q, vec2(0., .16), vec2(.15, .16)), line(q, vec2(0., -.10), vec2(.15, -.10)))); // page
  else if (id < 6.5) d = min(line(q, vec2(.14, .42), vec2(.24, .30)), min(line(q, vec2(.24, .30), vec2(.24, .10)), min(line(q, vec2(.24, .10), vec2(.36, 0.)), min(line(q, vec2(.36, 0.), vec2(.24, -.10)), min(line(q, vec2(.24, -.10), vec2(.24, -.30)), line(q, vec2(.24, -.30), vec2(.14, -.42))))))); // braces
  else d = min(abs(length(p) - .38), min(line(p, vec2(0.), vec2(0., .26)), line(p, vec2(0.), vec2(.17, -.08)))); // hours
  return d; }`
// Round or square signs. list is set later. tone: icon, light, its own number, 1 for a tablet.
export const sign = (kit, count, plate) => many(plate, piece(kit.outside, /* glsl */ `vec2 p = vO.xy; bool front = abs(normalize(vN).z) > .0 && abs(vO.z) > .045; float id = floor(vT.x + .5); if (vT.w > .5) { rock(vO * 1.7 + vT.z * 9., .5, N, base, rough); base *= 1.15; } else { oak(vO * 1.6 + vT.z * 9., vec3(0., 1., 0.), close, N, base, rough); base *= .9; float r = length(p); if (r > .60 && r < .73) { iron(vO * 3., N, base, rough, metal); base *= 1.4; } }
  float cut = front ? smoothstep(.062, .030, icon(p / (vT.w > .5 ? 1.05 : .92), id)) : 0.; base *= 1. - .7 * cut; glow = mix(uTint, vec3(1., .80, .52), .35) * cut * (.10 + 2.2 * vT.y); more += base * uTint * vT.y * .5;`, { extra: icons }), count)
export const disc = () => new CylinderGeometry(0.72, 0.72, 0.12, 28).rotateX(Math.PI / 2)
// Sparks that fly from one place to another.
export const wisps = (kit, count) => many(new SphereGeometry(1, 10, 8), beam({ ...kit.outside, uGrow: { value: 1 } }, 'c = vT.rgb * vT.a * (pow(face, 2.) * 2.2 + pow(face, 9.) * 2.6);'), count)
export const throwAt = (m, i, from, to, s, high, size, colour) => { m.userData.put(i, (o) => { o.position.copy(from).lerp(to, ease(s)); o.position.y += high * Math.sin(Math.PI * s); o.scale.setScalar(s > 0 && s < 1 ? size * Math.sin(Math.PI * s) ** 0.3 : 0.0001) }); m.userData.tone(i, ...colour, 1) }
export const WARM = [1, 0.62, 0.26]


// A stone wall with round arches in it, and the lining of one of them.
// gates: [middle, half as wide, where the bow begins, how long its stones are]
export function vaulted(m, face, u0, u1, rows, gates, low) {
  const half = ([, R, up, V], v) => (v < up ? R : Math.sqrt(Math.max(0, (R + V - 0.10) ** 2 - (v - up) ** 2))), quoin = (r) => (r % 2 ? 0.66 : 1.04), lo = rows[0][0], hi = rows.at(-1)[1]
  m.wall(face, u0, u1, rows, { cut: (v0, v1, r) => gates.flatMap((g) => { const [c, R, up, V] = g, q = v0 < up - 0.35 ? R + quoin(r) : v0 < up ? R + V - 0.1 : v0 < up + R + V - 0.1 ? half(g, v0) : 0; return q ? [[c - q, c + q]] : [] }) })
  let from = u0
  for (const [c, R, up, V] of gates) {
    rows.forEach(([v0, v1], r) => { if (v0 < up - 0.35) for (const e of ENDS) m.stone(face, e > 0 ? c + R : c - R - quoin(r), e > 0 ? c + R + quoin(r) : c - R, v0, v1, { push: 0.09 }) })
    const foot = rows.find(([v0]) => v0 >= up - 0.35)?.[0] ?? up, mid = R + V / 2, bow = (u, v, d) => { const q = u / mid; return face(c + Math.sin(q) * v, up + Math.cos(q) * v, d) }, n = Math.round((Math.PI * mid) / (low ? 1.0 : 0.66)) | 1, step = (Math.PI * mid) / n
    for (let i = 0; i < n; i++) { const key = i === (n - 1) / 2; m.stone(bow, -Math.PI * mid / 2 + i * step, -Math.PI * mid / 2 + (i + 1) * step, R, R + V + (key ? 0.14 : 0), { push: key ? 0.24 : 0.12 }) }
    if (foot < up) for (const e of ENDS) m.stone(face, e > 0 ? c + R : c - R - V, e > 0 ? c + R + V : c - R, foot, up, { push: 0.10 })
    m.sheet(face, from, c - R - 0.05, lo, hi, 3, 5)
    m.sheet((u, v, d) => { const q = up + Math.sqrt(Math.max(0, R * R - (u - c) ** 2)); return face(u, q + (hi - q) * v, d) }, c - R - 0.05, c + R + 0.05, 0, 1, 24, 2)
    from = c + R + 0.05
  }
  return m.sheet(face, from, u1, lo, hi, 3, 5)
}
export function lining(m, [c, R, up], z0, z1, low) {
  const lo = -0.3, side = up - lo, L = side * 2 + Math.PI * R, z = (z0 + z1) / 2, deep = (z1 - z0) / 2
  const face = (u, s, d) => { if (s < side) return [c + R - d, s + lo, z + u]; if (s > L - side) return [c + d - R, L - s + lo, z + u]; const q = (s - side) / R; return [c + Math.cos(q) * (R - d), up + Math.sin(q) * (R - d), z + u] }
  return m.sheet(face, -deep, deep, 0, L, 2, 36).wall(face, -deep, deep, courses(0, L, low ? 0.98 : 0.74, 6), { size: 0.95 })
}
// A step of stone that follows a circle round the middle: from r0 out to r1, y0 up to y1,
// between two angles. [open]: which of its four sides can be seen.
export function arcStep(m, r0, r1, y0, y1, a0, a1, { size = 0.9, low = false } = {}) {
  const mid = (r0 + r1) / 2, rows = courses(y0, y1, 0.5, 3), n = low ? 8 : 16, look = { bevel: 0.055, size }
  const inner = (u, y, d) => [Math.sin(-u / r0) * (r0 - d), y, Math.cos(-u / r0) * (r0 - d)], outer = (u, y, d) => [Math.sin(u / r1) * (r1 + d), y, Math.cos(u / r1) * (r1 + d)], lid = (u, q, d) => [Math.sin(-u / mid) * q, y1 + d - 0.02, Math.cos(-u / mid) * q]
  m.sheet(inner, -a1 * r0, -a0 * r0, y0, y1, n, 1).wall(inner, -a1 * r0, -a0 * r0, rows, look).sheet(outer, a0 * r1, a1 * r1, y0, y1, n, 1).wall(outer, a0 * r1, a1 * r1, rows, look)
  m.sheet(lid, -a1 * mid, -a0 * mid, r0, r1, n, 1).wall(lid, -a1 * mid, -a0 * mid, [[r0, r1]], look)
  for (const [a, e] of [[a0, -1], [a1, 1]]) { const s = Math.sin(a), c = Math.cos(a), end = (u, y, d) => [-e * s * u + e * c * d, y, -e * c * u - e * s * d], p = e > 0 ? [-r1, -r0] : [r0, r1]; m.sheet(end, p[0], p[1], y0, y1, 1, 1).wall(end, p[0], p[1], rows, look) }
  return m
}
// A band of bronze-red paint with runes cut into it, for a serpent of stone.
export const runeBand = (kit) => piece(kit.outside, `bool inner_ = false; hewn(vO * 1.9 + 8., close, N, base, rough); base = mix(base * 1.5, vec3(.150, .032, .018), .50 * smoothstep(.65, .4, fbm3(vO * 1.3))); float s = vUv.x / .74, cut = smoothstep(.062, .030, rune(vec2((fract(s) - .5) * 1.25, (vUv.y - .5) * 1.75), floor(s) + vT.x * 40.) + .02 * (vnoise(vO * 9.) - .5)); base *= 1. - .8 * cut; ao = 1. - .45 * cut; glow = uTint * cut * (.03 + .42 * pow(.5 + .5 * sin(uTime * .55 - floor(s) * .22), 6.) + .15 * uLive); ${kit.snowy.replace('* .72', '* .5')} ${kit.heart} ${kit.fade}`, { extra: kit.extra })
