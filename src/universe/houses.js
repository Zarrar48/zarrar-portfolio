import { AdditiveBlending, CatmullRomCurve3, CylinderGeometry, DoubleSide, Group, Mesh, PlaneGeometry, ShaderMaterial, Shape, Path, SphereGeometry, TorusGeometry, Vector2 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { noise } from './glsl'
import { curl, flat, gabled, hipped, lathe, patterns, rake, round, sheet, tapered, thatch, wallOf, wallShape, workshop } from './housekit'
import { beam, clamp, ease, many, piece, rnd, TAU, v } from './kit'
import { carvedWood, comb, dragon, log, mirror, runeStone, serpents, woodpile } from './carver'
import { courses, mason, slope as walk } from './mason'
import { barkMaterial, limb } from './tree'

// The four houses on the road, one for each job, and no two alike: a council hall
// with three roofs, a counting house as tall as a tower, a round well house and a
// weaving house under an upturned ship. The road runs in through one door and out
// through the other. Every measure is in metres.
export const R = 13 // from the middle to a door
const Z = R + 0.35 // where the doors hang
const DOOR = 3.1 // half of the doorway
const HIGH = 5.9 // how high the doors are
const ENDS = [-1, 1]
const shape = (points, door = true) => {
  const s = new Shape(points.map(([x, y]) => new Vector2(x, y)))
  if (door) s.holes.push(new Path([[-DOOR, -0.1], [DOOR, -0.1], [DOOR, HIGH], [-DOOR, HIGH]].map(([x, y]) => new Vector2(x, y))))
  return wallShape(s)
}
const bothEnds = (g, z = Z) => ENDS.map((e) => g.clone().rotateY(e > 0 ? 0 : Math.PI).translate(0, 0, e * z))
const edge = (list, line, at, w, k, thick = 0.2, braid = 1) => { for (let i = 0; i < line.length - 1; i++) { const [x, y, l, a] = rake([k * line[i][0], line[i][1]], [k * line[i + 1][0], line[i + 1][1]]); list.push([x, y + 0.02, at, l + 0.16, w, thick, 0, braid, 0, a]) } }

// ---------------------------------------------------- those who build the houses
// Faces of a wall, u to the right and out towards whoever stands before it.
const front = (e, z = Z) => (u, v_, d) => [e * u, v_, e * (z + d)]
const flank = (k, x) => (k > 0 ? (u, v_, d) => [x + d, v_, -u] : (u, v_, d) => [-x - d, v_, u])
const bent = (r) => (u, v_, d) => { const a = u / r; return [Math.sin(a) * (r + d), v_, Math.cos(a) * (r + d)] }
const off = (face, k) => (u, v_, d) => face(u, v_, d + k)
const DOORWAY = [0, 2.5, DOOR + 0.05, 3.5]
// Everything of one house that is laid piece by piece: boards, stones, shingles, iron.
function builders(kit) {
  const { low, index } = kit, shake = mason(low, 40 + index), wood = mason(low, 50 + index), rock = mason(low, 60 + index), metal = mason(low, 70 + index), plank = mason(low, 80 + index)
  const look = { row: low ? 1.15 : 0.70, col: low ? 1.0 : 0.60, fat: 1.35, dyed: patterns[index % 4] }, used = new Set()
  const self = {
    get shake() { used.add('shake'); return shake }, get wood() { used.add('wood'); return wood }, get rock() { used.add('rock'); return rock }, get metal() { used.add('metal'); return metal }, get plank() { used.add('plank'); return plank },
    // roofs: ['gabled' | 'hipped' | 'round', ...what the function of that name in housekit takes]
    roofs(list, more = {}) { for (const [kind, ...how] of list) thatch[kind](self.shake, ...how, { ...look, ...more }) },
    // A window: [u, v, half width, half height, shutters]. Its glass lies deep in the wall.
    window(face, [u, v_, w, h, shut], stone = false) {
      const W = w + 0.17, lo = v_ - h - w, hi = v_ + h + w, frame = { gap: 0.004, bevel: 0.03, deep: 0.02, worn: 0.5 }, by = stone ? self.rock : self.wood
      for (const e of ENDS) {
        by.stone(face, u + (e > 0 ? w : -W), u + (e > 0 ? W : -w), lo, hi, { ...frame, push: 0.27 })
        if (!shut) continue
        const a = u + e * (W + 0.05), b = a + e * (w * 2 + 0.14), p = Math.min(a, b), q = Math.max(a, b)
        for (let i = 0; i < 2; i++) self.wood.stone(off(face, 0.12), p + ((q - p) * i) / 2, p + ((q - p) * (i + 1)) / 2, lo + 0.03, hi - 0.02, { gap: 0.006, bevel: 0.02, deep: 0.06, push: 0.11, worn: 0.5 })
        for (const t of [0.20, 0.80]) self.metal.stone(face, p + 0.02, q - 0.06, lo + (hi - lo) * t - 0.04, lo + (hi - lo) * t + 0.04, { push: 0.27, deep: 0.1, bevel: 0.015, gap: 0, worn: 0.2 })
      }
      by.stone(face, u - W - 0.10, u + W + 0.10, hi, hi + 0.22, { ...frame, push: 0.34 })
      by.stone(face, u - W - 0.14, u + W + 0.14, lo - 0.20, lo, { ...frame, push: 0.42 })
    },
    // Boards on a footing of cut stone, with everything that opens in them.
    wall(face, u0, u1, top, { v0 = -0.5, foot = 1.0, windows = [], holes = [], door = false, wide } = {}) {
      const open = [...windows.map(([u, v_, w, h]) => [u, v_, w + 0.17, h + w]), ...holes, ...(door ? [DOORWAY] : [])]
      self.wood.boards(off(face, 0.12), u0, u1, foot ? foot : v0, top, { holes: open, ...(wide ? { wide } : {}) })
      for (const w of windows) self.window(face, w)
      if (!foot) return
      const gap = door ? [[-DOOR - 1.2, DOOR + 1.2]] : [], how = { cut: () => gap, bevel: 0.06 }
      self.rock.wall(off(face, 0.20), u0, u1, [...courses(v0, foot - 0.16, 0.52, index + 2), [foot - 0.16, foot + 0.04, 0.10, 1.5]], how)
      for (const [p, q] of door ? [[u0, -DOOR - 1.2], [DOOR + 1.2, u1]] : [[u0, u1]]) self.rock.sheet(off(face, 0.20), p, q, v0, foot, low ? 6 : 16, 1)
    },
    done(more) {
      const made = { shake: () => kit.shakes({ more }), wood: () => kit.timber(), plank: () => kit.timber(true), rock: () => kit.stones(), metal: () => kit.iron() }, all = { shake, wood, plank, rock, metal }
      return [...used].map((k) => new Mesh(all[k].done(), made[k]()))
    },
  }
  return self
}
const every = (step, most, skip = 0) => { const l = []; for (let x = step; x < most; x += step) if (x > skip) l.push(-x, x); if (!skip) l.push(0); return l.sort((a, b) => a - b) }

// The sign over the door, cut in straight strokes.
const signs = [
  'd = min(line(q, vec2(0., -.44), vec2(0., .42)), min(line(p, vec2(0., -.10), vec2(.24, .34)), line(p, vec2(0., -.28), vec2(.42, .12))));', // five ways into one
  'd = min(line(q, vec2(0., -.40), vec2(0., .40)), min(line(p, vec2(0., .26), vec2(.38, .26)), line(p, vec2(0., -.40), vec2(.20, -.40)))); vec2 k = vec2(abs(p.x - .38), q.y); d = min(d, min(line(k, vec2(0., .26), vec2(.14, -.06)), line(k, vec2(0., -.06), vec2(.14, -.06))));', // the scales
  'd = min(line(q, vec2(0., .44), vec2(0., -.06)), line(p, vec2(0., -.06), vec2(.13, .12))); vec2 k = (q - vec2(0., -.20)) * vec2(1., 2.3); d = min(d, min(abs(length(k) - .24), abs(length(k) - .46)) * .62);', // what falls into the well
  'd = min(line(p, vec2(.42, 0.), vec2(0., .42)), line(p, vec2(.42, 0.), vec2(0., -.42))); d = min(d, min(line(q, vec2(-.21, .21), vec2(.21, -.21)), line(q, vec2(-.21, -.21), vec2(.21, .21))));', // the weave
]

// ---------------------------------------------------------------- what all share
function ground(kit, group, { tint, wide = 1 }) {
  const { outside, inside, extra, heart, fade, low, index } = kit, n = (x) => Math.round(x * (low ? 0.5 : 1))
  const rock = lathe([[0, -0.35], [14, -0.38], [19.4, -0.50], [20.6, -0.95], [20.9, -2.0], [18.4, -4.0], [14.6, -6.6], [11.0, -10.6], [7.2, -15.6], [4.0, -21], [1.4, -27], [0, -28]], n(120)).scale(wide, 1, wide)
  const island = new Mesh(rock, piece(outside, 'rock(vO * .42, .8, N, base, rough); base *= .85; float turf = smoothstep(.70, .92, N.y) * smoothstep(.40, .62, fbm3(vO * .5)); base = mix(base, vec3(.040, .050, .020) * (.6 + .8 * vnoise(vO * 9.)), turf * .8); float snow = smoothstep(.50, .84, N.y + (fbm3(vO * .7) - .5) * 1.1); base = mix(base, vec3(.34, .37, .41), snow * .8); ao = smoothstep(-24., -1., vO.y) * .8 + .2; ' + fade, { extra, attrs: 'uniform float uWhich;', vary: `float a_ = atan(p.x, p.z) + uWhich, rr = smoothstep(12., 19., length(p.xz)), dn = smoothstep(-.7, -6., p.y) + rr * .35; p.xz *= 1. + dn * (.10 * sin(a_ * 5. + p.y * .5 + 1.) + .08 * sin(a_ * 11. - p.y * .9) + .05 * sin(a_ * 23. + p.y * 1.7)); p.y += rr * .28 * sin(a_ * 9. + p.x * .7) + dn * 1.1 * sin(a_ * 7. + p.x); vO = p;` }))
  const roots = [[0.5, 1], [1.45, 0.85], [2.5, 1.1], [3.7, 0.95], [4.6, 1], [5.65, 1.05]].map(([a0, k], i) => { // None of them comes up where the bridge runs in and out.
    let a = a0 + index * 0.4
    const e = a + 0.16, near = e - Math.round(e / Math.PI) * Math.PI
    if (Math.abs(near) < 0.46) a += (near < 0 ? -1 : 1) * (0.46 - Math.abs(near))
    const p = (r, y, t = 0) => v(Math.sin(a + t) * r * wide, y, Math.cos(a + t) * r * wide)
    return limb([p(20.6, 0.3, 0.16), p(19.9, -1.6, 0.10), p(17.4, -5.6, 0.02), p(12.6, -10.6, -0.10), p(8.2, -16.5, -0.32), p(5.2, -24, -0.6), p(3.2, -33 * k, -1.0)], 0.35, 1.6, { along: n(70), around: n(12), seed: i * 3.1 + 2 + index, ribs: 4 })
  })
  group.add(island, new Mesh(mergeGeometries(roots), barkMaterial(outside, low, v(0.36, 0.95, 1.55))))

  // The floor, in four kinds
  const boards = /* glsl */ `float b = vO.x / .56, id = floor(b), cut_ = vO.z / 4.2 + hash(vec3(id, 1., 1.)) * 3.; vec3 seed = vec3(id, floor(cut_), uWhich); oak(vec3(vO.x, hash(seed) * 9., vO.z) * .85, vec3(0., 0., 1.), close, N, base, rough); base *= .55 + .6 * hash(seed); float gap = max(smoothstep(.465, .495, abs(fract(b) - .5)), smoothstep(.494, .499, abs(fract(cut_) - .5))); base *= 1. - .8 * gap; ao = 1. - .5 * gap; rough = mix(rough, .42, .45 * smoothstep(.4, .7, fbm3(vO * .9)));
    vec2 nail = vec2(fract(b) - .5, (abs(fract(cut_) - .5) - .47) * 4.2); if (length(vec2((abs(nail.x) - .30) * .56, nail.y)) < .028) iron(vO * 3., N, base, rough, metal);`
  const wool = (inX, inZ, half, when) => /* glsl */ `if (${when}) { float w_ = abs(${inX}), th = vnoise(vec3(vO.x * 70., 1., vO.z * 34.)), e = ${half} - w_; vec2 k = vec2(${inX}, ${inZ}) / 1.12; float dia = abs(fract(k.x + .5) - .5) + abs(fract(k.y) - .5), z_ = abs(fract(${inZ} * 1.6) - .5) * .32; vec3 red = vec3(.115, .020, .014), dark = vec3(.018, .015, .014), wool_ = vec3(.33, .27, .19), own = uTint * uTint * .20; base = dia < .20 ? own : dia < .27 ? wool_ : dia < .42 ? red : dark; if (e < .52) base = e < .06 ? wool_ : e < .12 ? dark : e < .20 + z_ ? own : e < .28 + z_ ? wool_ : e > .47 ? wool_ : red; base *= .62 + .7 * th; N = normalize(F + (X * (th - .5) + Z * (vnoise(vec3(vO.x * 70., 4., vO.z * 34.)) - .5)) * .5); rough = .95; metal = 0.; ao = 1.; }`
  const circle = /* glsl */ `if (r < 5.3) { N = F; float ring = r < 4.42 ? 0. : 1., n = ring < .5 ? 22. : 26., s = a / 6.28318 * n; float q = hash(vec3(floor(s), ring, 4.)); hewn(vO * 1.5 + q * 7., close, N, base, rough); N = normalize(mix(F, N, .45)); base *= .55 + .65 * q; float j = min(min(fract(s), 1. - fract(s)) * 6.28318 * r / n, abs(r - 4.42)); j = min(j, 5.3 - r); base *= 1. - .75 * smoothstep(.05, .015, j); rough = .55 + .2 * q; metal = 0.; ao = 1.; if (ring > .5) { float cut = smoothstep(.075, .04, rune(vec2((fract(s) - .5) * 1.4, (r - 4.86) / .62), floor(s) + uWhich * 31.)); base *= 1. - .7 * cut; glow = uTint * cut * (.10 + .5 * pow(.5 + .5 * sin(uTime * .7 - floor(s) * .48), 5.) + 1.4 * uLive); } }`
  const flags = /* glsl */ `vec2 g = vO.xz / 1.9 + .5, c = floor(g), f_ = abs(fract(g) - .5); float id = hash(vec3(c, 5.)), dark = mod(c.x + c.y, 2.); hewn(vO * 1.2 + id * 7., close * .7, N, base, rough); N = normalize(mix(F, N, .20)); base *= mix(vec3(.62, .72, .68), vec3(.20, .24, .23), dark) * (.8 + .5 * id); rough = .26 + .30 * smoothstep(.35, .7, fbm3(vO * 1.1)); float j = max(f_.x, f_.y); base *= 1. - .7 * smoothstep(.484, .496, j); float inlay = max(smoothstep(.06, .04, abs(abs(vO.x) - 2.85)), smoothstep(.06, .04, abs(abs(abs(vO.x) - 2.85) - .22) + .03)) * step(5.3, r); if (inlay > .02) { vec3 b2; float r2, m2; vec3 N2 = F; bronze(vO * 1.2, .9, N2, b2, r2, m2); base = mix(base, b2, inlay); rough = mix(rough, r2, inlay); metal = m2 * inlay; }`
  const radial = /* glsl */ `float ring = floor(r / 1.7), n = 6. + ring * 6., s = a / 6.28318 * n + ring * .5, id = hash(vec3(floor(s), ring, 4.)); hewn(vO * 1.2 + id * 7., close * .7, N, base, rough); N = normalize(mix(F, N, .16)); base *= vec3(.42, .50, .58) * (.6 + .7 * id); rough = .16 + .34 * smoothstep(.35, .7, fbm3(vO * .8)); float j = min(min(fract(s), 1. - fract(s)) * 6.28318 * r / n, min(fract(r / 1.7), 1. - fract(r / 1.7)) * 1.7); base *= 1. - .7 * smoothstep(.05, .015, j);
    float ch = abs(fract(a / 6.28318 * 8. + .5) - .5) / 8. * 6.28318 * r; if (ch < .30 && r > 3.3 && r < 12.4) { float wave = vnoise(vec3(vO.xz * 5., uTime * .6 + r)) , run_ = pow(.5 + .5 * sin(r * 1.5 + uTime * 2.4), 6.); N = normalize(F + (X * (wave - .5) + Z * (vnoise(vec3(vO.zx * 5., uTime * .6)) - .5)) * .35); base = vec3(.004, .010, .014); rough = .05; glow = uTint * smoothstep(.30, .10, ch) * (.05 + .45 * run_ * wave + .5 * uLive * run_); ao = 1.; } else if (ch < .42 && r > 3.3 && r < 12.5) { bronze(vO * 1.2, .5, N, base, rough, metal); }`
  const kinds = [`${boards} ${wool('vO.x', 'vO.z', '1.9', 'abs(vO.x) < 1.9 && r > 5.5')} ${circle}`, `${flags} ${circle}`, `if (r > 13.25 && abs(vO.x) > 3.2) discard; ${radial}`, `${boards} ${wool('(abs(vO.x) - 5.4)', 'vO.z', '1.5', 'abs(abs(vO.x) - 5.4) < 1.5')} ${wool('(r - 4.6)', '(a * 5.35)', '1.1', 'abs(r - 4.6) < 1.1')}`]
  const floor = new Mesh(new PlaneGeometry(26.4, 2 * R + 0.7).rotateX(-Math.PI / 2), piece(inside, `bool inner_ = true; float r = length(vO.xz), a = atan(vO.x, vO.z); vec3 X = normalize(mat3(modelMatrix) * vec3(1., 0., 0.)), Z = normalize(mat3(modelMatrix) * vec3(0., 0., 1.)), F = N; if (abs(vO.x) > ${[11.6, 11.0, 13.3, 12.4][index].toFixed(1)}) discard; ${kinds[index]} ao *= mix(.55, 1., smoothstep(12.2, 9., abs(vO.x))); ${heart}`, { extra }))
  floor.position.y = 0.03
  const dais = new Mesh(lathe([[0, 0.62], [2.30, 0.62], [2.38, 0.55], [2.38, 0.42], [2.84, 0.40], [2.90, 0.34], [2.90, 0.22], [3.36, 0.20], [3.42, 0.13], [3.42, 0]], n(110)), piece(inside, `float r = length(vO.xz), a = atan(vO.x, vO.z); bool inner_ = true; vec3 Tt = normalize(mat3(modelMatrix) * vec3(vO.z, 0., -vO.x)); hewn(vO * 1.8, close, N, base, rough); base *= .85; float up_ = step(.7, normalize(vN).y); float s = a / 6.28318 * 30. + r * 3.; base *= mix(1., .82 + .3 * hash(vec3(floor(s), floor(r * 2.), 1.)), up_); if (up_ > .5 && r > 1.72 && r < 2.14) { float q = a / 6.28318 * 24., cut = smoothstep(.075, .04, rune(vec2((fract(q) - .5) * 1.15, (r - 1.93) / .40), floor(q) + uWhich * 40.)); base *= 1. - .7 * cut; glow = uTint * cut * (.16 + .5 * pow(.5 + .5 * sin(uTime * .9 - floor(q) * .5), 4.) + 1.2 * uLive); } ${heart}`, { extra }))
  dais.scale.set(0.985, 0.97, 0.985)
  // The three steps, cut in blocks
  const steps = mason(low, 90 + index)
  ;[[3.42, 0.20, 2.86], [2.90, 0.41, 2.34], [2.38, 0.63, 2.18]].forEach(([r, y, r0], i) => {
    const N_ = [22, 19, 16][i], wide_ = (TAU * r) / N_, lid = (u, q, d) => { const a = u / r; return [Math.sin(a) * -q, y + d, Math.cos(a) * -q] }
    steps.wall(bent(r), 0, TAU * r, [[y - 0.22, y - 0.01, 0, wide_]], { loop: true, bevel: 0.035, deep: 0.08 })
    steps.wall(lid, 0, TAU * r, [[-r - 0.02, -r0, 0, wide_]], { loop: true, bevel: 0.035, deep: 0.05, worn: 0.6 })
  })
  const laid = new Mesh(steps.done(), kit.stones(inside))
  // Light from the roof that falls onto the middle
  const shaft = new Mesh(new CylinderGeometry(1.3, 3.4, 18, 40, 1, true).translate(0, 9.2, 0), new ShaderMaterial({
    uniforms: { ...kit.base, uTint: { value: tint } }, side: DoubleSide, transparent: true, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
    vertexShader: 'varying vec3 vO, vP, vN; void main() { vO = position; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vO, vP, vN; uniform float uTime, uLive; uniform vec3 uTint; ${noise} void main() { float f = abs(dot(normalize(vN), normalize(cameraPosition - vP))), h = vO.y / 18.; float dust = fbm3(vec3(vO.x * .7 + uTime * .08, vO.y * .35 - uTime * .12, vO.z * .7)); gl_FragColor = vec4(mix(uTint, vec3(1., .88, .70), .6) * pow(f, 2.2) * dust * dust * (.10 + .8 * uLive) * smoothstep(.0, .12, h), 0.); }`,
  }))
  return [floor, dais, laid, shaft]
}

// ------------------------------------------------------- what people keep in there
// kind: [how it is turned on a lathe, what it is made of]. h: its height is 1.
const STAVED = 'float a = atan(vO.x, vO.z) / 6.28318, r = length(vO.xz), st = a * 14., id = hash(vec3(floor(st), vT.x * 9., 1.)); oak(vec3(st * .16, vO.y, id * 9. + vT.x * 30.) * 1.1, vec3(0., 1., 0.), close, N, base, rough); base *= (.55 + .6 * id) * smoothstep(.5, .43, abs(fract(st) - .5)); ao = .5 + .5 * smoothstep(.5, .40, abs(fract(st) - .5)); float hoop_ = min(min(abs(vO.y - .12), abs(vO.y - .88)), min(abs(vO.y - .33), abs(vO.y - .67))); if (hoop_ < .032 && r > .30) { iron(vO * 3. + vT.x * 9., N, base, rough, metal); base *= 1.2; ao = 1.; }'
const kinds_ = {
  barrel: [[[0, 0.94], [0.33, 0.94], [0.34, 1.0], [0.375, 1.0], [0.42, 0.80], [0.455, 0.5], [0.42, 0.20], [0.375, 0], [0, 0]], STAVED],
  bucket: [[[0, 0.80], [0.30, 0.80], [0.33, 1.0], [0.37, 1.0], [0.34, 0.5], [0.30, 0], [0, 0]], STAVED + ' if (vO.y > .78 && r < .31) { base = vec3(.010, .016, .020); rough = .06; metal = 0.; }'],
  sack: [[[0, 0.93], [0.10, 0.97], [0.15, 0.91], [0.07, 0.80], [0.16, 0.74], [0.33, 0.60], [0.41, 0.36], [0.40, 0.14], [0.30, 0.01], [0, 0]], 'float th = vnoise(vec3(vO.x * 60., vO.y * 60., vO.z * 60.)), f_ = sin(atan(vO.x, vO.z) * 9. + vT.x * 20. + vO.y * 3.); base = mix(vec3(.17, .125, .075), vec3(.10, .070, .045), vT.x) * (.55 + .7 * th); N = normalize(N + (th - .5) * .5 + vec3(-vO.z, 0., vO.x) * f_ * 1.1 * smoothstep(.3, .8, vO.y)); rough = .96; ao = .65 + .35 * smoothstep(.0, .3, vO.y); if (abs(vO.y - .80) < .025) base = vec3(.05, .032, .02);', 'float a_ = atan(position.x, position.z); float k_ = .09 * sin(a_ * 3. + tone.x * 20.) * smoothstep(.9, .3, position.y); p += m * vec3(position.x * k_, .03 * sin(a_ * 2. + tone.x * 9.) * step(.02, position.y), position.z * k_);'],
  jar: [[[0, 0.80], [0.13, 0.82], [0.17, 1.0], [0.21, 1.0], [0.19, 0.90], [0.17, 0.86], [0.30, 0.72], [0.37, 0.50], [0.31, 0.22], [0.20, 0.04], [0.22, 0], [0, 0]], 'float band_ = smoothstep(.03, .02, abs(vO.y - .62)) + smoothstep(.015, .01, abs(vO.y - .55)), ring_ = sin(vO.y * 190.); rock(vO * 3. + vT.x * 9., .25, N, base, rough); base = mix(vec3(.21, .088, .042), vec3(.115, .066, .042), vT.x) * (.7 + .5 * fbm3(vO * 6. + vT.x * 7.)); N = normalize(N + vec3(0., ring_ * .10, 0.)); base = mix(base, vec3(.05, .032, .022), clamp(band_, 0., 1.)); rough = .62; float drip = smoothstep(.50, .62, vnoise(vec3(atan(vO.x, vO.z) * 5., vO.y * .7, vT.x * 9.))) * step(.60, vO.y); base = mix(base, uTint * uTint * .16, drip); rough = mix(rough, .24, drip);'],
  basket: [[[0, 0.55], [0.34, 0.60], [0.42, 1.0], [0.47, 1.0], [0.46, 0.92], [0.37, 0.45], [0.30, 0], [0, 0]], 'float a = atan(vO.x, vO.z) * 12., b_ = vO.y * 13., over = sin(a * 3.14159 * .5) * (mod(floor(b_), 2.) < 1. ? 1. : -1.), e = abs(fract(b_) - .5); base = vec3(.205, .140, .078) * (.45 + .45 * over + .35 * vnoise(vO * 40.)) * smoothstep(.5, .34, e); N = normalize(N + vec3(0., (fract(b_) - .5) * .9, 0.) + vec3(vO.z, 0., -vO.x) * over * .6); rough = .9; ao = .5 + .5 * smoothstep(.5, .3, e); if (vO.y > .5 && length(vO.xz) < .37) { float w_ = vnoise(vO * 17.), k_ = floor(vnoise(vO * 5. + vT.x * 40.) * 4.); base = (k_ < 1. ? uTint * uTint * .3 : k_ < 2. ? vec3(.19, .035, .022) : vec3(.36, .29, .18)) * (.4 + .9 * w_); N = normalize(N + (w_ - .5) * 1.4); ao = 1.; }'],
}
// list: [kind, x, y, z, size]
export function goods(kit, list, u = kit.inside) {
  const { inside, heart, extra, low } = kit, out = []
  for (const [name, [profile, look, vary]] of Object.entries(kinds_)) {
    const own = list.filter(([k]) => k === name)
    if (!own.length) continue
    const m = many(lathe(profile, low ? 14 : 28), piece(u, `bool inner_ = ${u === inside}; ${look} ${heart}`, { extra, ...(vary ? { vary } : {}) }), own.length)
    own.forEach(([, x, y, z, s = 1], i) => { m.userData.tone(i, rnd(i, 61), 0, 0, 0); m.userData.put(i, (o) => { o.position.set(x, y + 0.03, z); o.rotation.y = rnd(i, 62) * TAU; o.scale.setScalar(s * (0.93 + 0.14 * rnd(i, 63))) }) })
    m.userData.loose = true
    out.push(m)
  }
  return out
}
// Furniture, in beams for kit.wood. A table on trestles, with a bench on each side.
export function table(out, x, z, long, turn = 0, benches = true) {
  const c = Math.cos(turn), s = Math.sin(turn), put = (a, y, b, w, h, d, axis = 0, braid = 0, tilt = 0) => out.push([x + a * c + b * s, y, z - a * s + b * c, w, h, d, axis, braid, 0, tilt, 0, turn])
  for (let i = 0; i < 4; i++) put(0, 1.02, -0.45 + i * 0.30, long, 0.09, 0.28)
  for (const e of ENDS) { put(e * long * 0.36, 0.94, 0, 0.14, 0.12, 1.10, 2); for (const k of ENDS) put(e * long * 0.36, 0.49, k * 0.34, 0.12, 0.92, 0.12, 1); put(e * long * 0.36, 0.10, 0, 0.16, 0.12, 1.0, 2) }
  put(0, 0.42, 0, long * 0.72, 0.12, 0.08)
  if (benches) for (const k of ENDS) { put(0, 0.55, k * 1.05, long * 0.94, 0.09, 0.36); for (const e of ENDS) put(e * long * 0.34, 0.27, k * 1.05, 0.10, 0.50, 0.30, 1) }
}
// Shelves against a wall on the left (k -1) or right, full of ledgers and rolls.
function shelves(kit, wood_, spots) {
  const { inside, heart, extra } = kit, books = [], rolls = []
  spots.forEach(([x, z, k, long], n) => {
    for (const e of [-1, 0, 1]) wood_.push([x, 1.5, z + (e * long) / 2, 0.52, 3.0, 0.09, 1, 0, 0])
    for (let r = 0; r < 5; r++) {
      const y = 0.18 + r * 0.66
      wood_.push([x, y, z, 0.54, 0.07, long, 2, 0, 0])
      if (r === 4) continue
      for (let t = -long / 2 + 0.12, i = 0; t < long / 2 - 0.12; i++) { const q = n * 97 + r * 31 + i, w = 0.055 + 0.075 * rnd(q, 1); if (Math.abs(t) < 0.10 || rnd(q, 2) > 0.90) { t += 0.16; continue } if (r === 2 && rnd(n, 5) > 0.3) { rolls.push([x - k * 0.02, y + 0.10 + (i % 2) * 0.115, z + t, 0.055, q]); t += 0.075 } else { books.push([x + k * 0.04, y + 0.035, z + t + w / 2, w, 0.34 + 0.16 * rnd(q, 3), 0.30 + 0.08 * rnd(q, 4), q]); t += w + 0.004 } }
    }
  })
  const book = many(new RoundedBoxGeometry(1, 1, 1, 1, 0.06).translate(0, 0.5, 0), piece(inside, `bool inner_ = true; vec3 q_ = vO * vS; float th = vnoise(q_ * 60. + vT.y * 9.), top_ = step(.9, abs(N.y)); base = (vT.x < .3 ? vec3(.085, .034, .020) : vT.x < .55 ? vec3(.055, .040, .026) : vT.x < .8 ? uTint * uTint * .13 + .008 : vec3(.120, .086, .050)) * (.55 + .7 * th); float rib = smoothstep(.030, .012, abs(abs(vO.y - .5) - .30)); base *= 1. + .7 * rib; if (abs(vO.y - .5) < .05) { vec3 b2; float r2, m2; bronze(q_ * 6., .8, N, b2, r2, m2); base = mix(base, b2, .8); metal = .7; } rough = .72; if (top_ > .5) base = vec3(.30, .25, .17) * (.5 + .5 * abs(sin(q_.z * 340.))); ${heart}`, { extra }), books.length)
  books.forEach(([x, y, z, w, h, d, q], i) => { book.userData.size(i, d, h, w); book.userData.tone(i, rnd(q, 7), rnd(q, 8), 0, 0); book.userData.put(i, (o) => { o.position.set(x, y, z); o.rotation.x = rnd(q, 9) > 0.86 ? 0.16 : 0; o.scale.set(d, h, w) }) })
  const roll = many(new CylinderGeometry(1, 1, 0.42, 10).rotateZ(Math.PI / 2), piece(inside, `bool inner_ = true; float r = length(vO.yz); base = vec3(.34, .27, .17) * (.55 + .6 * vnoise(vO * vec3(9., 3., 3.) + vT.x * 9.)); if (abs(vO.x) > .205) base *= .35 + .65 * step(.5, fract(r * 4.)); if (abs(vO.x) < .025) base = vec3(.12, .02, .014); rough = .9; ${heart}`, { extra }), rolls.length || 1)
  rolls.forEach(([x, y, z, r, q], i) => { roll.userData.tone(i, rnd(q, 7), 0, 0, 0); roll.userData.put(i, (o) => { o.position.set(x, y, z); o.scale.set(1, r, r) }) })
  return [book, roll]
}

// Two doorways: oak leaves with ironwork, wide carved posts, the sign over them.
function doorways(kit, group, out, { boardZ = Z + 0.34, boardY = 8.35, gilt = 2 } = {}) {
  const { outside, extra, heart, fade, low, index } = kit
  for (const e of ENDS) {
    for (const k of ENDS) out.push([k * (DOOR + 0.62), 3.05, e * (Z + 0.18), 1.22, 6.5, 0.62, 1, gilt, 0])
    out.push([0, HIGH + 0.42, e * (Z + 0.18), 2 * DOOR + 2.7, 0.86, 0.66, 0, gilt, 0], [0, 0.02, e * Z, 2 * DOOR + 0.4, 0.16, 1.0, 0, 0, 0])
  }
  const leaf_ = new RoundedBoxGeometry(DOOR - 0.01, HIGH - 0.04, 0.24, 1, 0.03).translate(DOOR / 2, HIGH / 2, 0)
  const oakDoor = piece(outside, /* glsl */ `bool inner_ = distance(vP.xz, uHeart.xz) < 13.4; float face = step(.5, abs(normalize(vNo).z)); vec3 X = normalize(mat3(modelMatrix) * vec3(1., 0., 0.)), Y = vec3(0., 1., 0.); vec2 q = vec2(vO.x / ${DOOR.toFixed(2)}, vO.y / ${HIGH.toFixed(2)}); float id = floor(q.x * 5.); vec3 No = N; oak(vO + id * 3., Y, close, N, base, rough); base *= .8 + .5 * hash(vec3(id, uWhich, 2.));
      if (face > .5) { vec4 c = texture2D(uDoor, q); vec3 N2 = No; relief(uDoor, q, X, Y, 2.1, N2); float hard = smoothstep(.25, .45, c.a); N = normalize(mix(N + (N2 - No), N2, hard)); ao = .35 + .65 * smoothstep(.15, .75, c.b); if (c.a > .25) { vec3 b2; float r2, m2; iron(vO * 2.2, N, b2, r2, m2); float gold = smoothstep(.62, .85, c.a); base = mix(b2 * 1.2, vec3(.56, .36, .15) * (.55 + .7 * fbm3(vO * 8.)), gold); rough = mix(r2, .38, gold); metal = m2; } base *= .55 + .55 * c.b; } ${heart} ${fade}`, { extra: extra + 'uniform sampler2D uDoor;', declare: 'varying vec3 vNo;', vary: 'vNo = normal;' })
  const doors = ENDS.map((s) => ENDS.map((k) => {
    const hinge = new Group(), leaf = new Mesh(leaf_, oakDoor)
    hinge.position.set(k * DOOR, 0.02, s * Z)
    if (k > 0) leaf.rotation.y = Math.PI
    leaf.name = 'leaf' // it opens, so nobody bumps into it
    hinge.add(leaf)
    group.add(hinge)
    return { hinge, k }
  }))
  const sign = new Mesh(flat(ENDS.map((s) => new RoundedBoxGeometry(2.7, 2.3, 0.20, 1, 0.08).rotateY(s < 0 ? Math.PI : 0).translate(0, boardY, s * boardZ))), piece(outside, /* glsl */ `bool inner_ = false; vec3 X = normalize(cross(vec3(0., 1., 0.), N)), Y = vec3(0., 1., 0.); vec2 q = vec2(vO.x * sign(vO.z), vO.y - ${boardY.toFixed(2)}), k_ = abs(q) - vec2(1.35, 1.15); oak(vO * 1.1 + 5., vec3(1., 0., 0.), close, N, base, rough); base *= .75; if (abs(N.y) < .5 && abs(normalize(vN).y) < .3) { float rim = -max(k_.x, k_.y); if (rim < .24) { bool tall_ = k_.x > k_.y; vec4 b = relief(uBraid, vec2(clamp(rim / .24, 0., 1.), (tall_ ? vO.y : vO.x) / .34), tall_ ? X : Y, tall_ ? Y : X, 1.6, N); vec3 b2; float r2, m2; bronze(vO * 1.4, .8, N, b2, r2, m2); base = b2 * (.35 + .9 * b.b); rough = r2; metal = m2; ao = .4 + .6 * b.b; }
      float e = .012, mark = sunk(q / 1.55), mx = sunk((q + vec2(e, 0.)) / 1.55), my = sunk((q + vec2(0., e)) / 1.55); N = normalize(N + (X * (mx - mark) + Y * (my - mark)) * 1.15); base *= 1. - .82 * mark; glow = uTint * mark * mark * (.45 + 1.1 * pow(fbm3(vec3(q * 3., uTime * .22)), 2.) + uLive); } ${fade}`, { extra: extra + `float sunk(vec2 q) { vec2 p = vec2(abs(q.x), q.y); float d; ${signs[index]} return smoothstep(.052, .020, d + (vnoise(vec3(q * 17., 1.)) - .5) * .012); }` }))
  group.add(sign)
  // Fire bowls: four inside, two at the gate
  const bowl = flat([lathe([[0, 1.42], [0.20, 1.45], [0.44, 1.60], [0.56, 1.86], [0.60, 1.86], [0.52, 1.56], [0.26, 1.34], [0.09, 1.28], [0.10, 0.50], [0.20, 0.34], [0.42, 0.22], [0.46, 0]], low ? 15 : 30), new TorusGeometry(0.16, 0.045, 6, 20).rotateX(Math.PI / 2).translate(0, 0.86, 0)])
  const ember = 'iron(vO * 1.6, N, base, rough, metal); base *= 1.15; glow = vec3(2.2, .60, .09) * smoothstep(1.52, 1.84, vO.y) * step(length(vO.xz), .55) * (.4 + .6 * vnoise(vec3(vO.xz * 9., uTime * 1.4)));'
  return { doors, bowls: (u, spots, y) => { const m = many(bowl.clone(), piece(u, ember), spots.length); spots.forEach((p, i) => m.userData.put(i, (o) => o.position.set(p.x, y, p.z))); return m } }
}

// Round things on the walls: shields in the colours of the house.
export function shields(kit, spots, u = kit.inside) {
  const { inside, extra, heart, low } = kit
  const m = many(lathe([[0, 0.26], [0.13, 0.25], [0.24, 0.16], [0.26, 0.10], [0.60, 0.075], [0.90, 0.03], [0.97, 0.05], [1.0, 0.0], [0.97, -0.04], [0, -0.04]], low ? 22 : 44), piece(u, /* glsl */ `bool inner_ = ${u === inside}; float r = length(vO.xz), a = atan(vO.x, vO.z), k = floor(vT.y * 4.); if (r < .27 || r > .93) { iron(vO * 3. + vT.x, N, base, rough, metal); base *= 1.3; } else { oak(vO * 1.4 + vT.x * 9., vec3(1., 0., 0.), close, N, base, rough); float s = k < 1. ? step(.5, fract(a / 6.28318 * 4.)) : k < 2. ? step(.5, fract(a / 6.28318 * 3. + r * .55)) : k < 3. ? step(.58, r) : step(abs(vO.x), .20) + step(abs(vO.z), .20); vec3 paint = mix(uTint * uTint * .22, vec3(.115, .030, .020), step(.5, vT.x)); base = mix(base * .85, paint * (.5 + .9 * vnoise(vO * vec3(5., 5., 40.))), .85 * clamp(s, 0., 1.) * smoothstep(.72, .40, fbm3(vO * 5. + vT.x * 4.))); base *= smoothstep(.5, .47, abs(fract(vO.z / .27) - .5)); } ${heart}`, { extra }), spots.length)
  // k: on the left or the right wall. turn: any other way, seen from the front.
  spots.forEach(([x, y, z, k, turn, size = 0.92], i) => { m.userData.tone(i, rnd(i, 2), rnd(i, 5), 0, 0); m.userData.put(i, (o) => { o.position.set(x, y, z); if (turn === undefined) o.rotation.set(0, 0, (k * Math.PI) / 2); else o.rotation.set(Math.PI / 2, turn, 0, 'YXZ'); o.scale.setScalar(size) }) })
  return m
}
// Woven cloth. spots: [x, y, z, turn, scale]
export function cloth(kit, u, spots, w = 2.5, h = 4.9) {
  const { extra, heart, fade, inside, low } = kit
  return new Mesh(flat(spots.map(([x, y, z, turn, s = 1]) => new PlaneGeometry(w, h, low ? 8 : 16, low ? 14 : 30).scale(s, s, s).rotateY(turn).translate(x, y, z))), piece(u, /* glsl */ `bool inner_ = ${u === inside}; if (dot(N, V) < 0.) N = -N; vec2 p = vec2((vUv.x - .5) * ${w.toFixed(1)}, vUv.y * ${h.toFixed(1)}); vec2 g = floor(p * 26.) / 26.; float th = vnoise(vec3(p * 60., 3.)), e = min(${(w / 2).toFixed(2)} - abs(g.x), min(g.y, ${h.toFixed(1)} - g.y)); vec3 wool = vec3(.36, .29, .20), dark = vec3(.020, .018, .020), red = vec3(.130, .024, .016), own = uTint * uTint * .26; base = dark;
    float m = 9.; for (int i = 0; i < 3; i++) m = min(m, rune((g - vec2(0., 1.15 + float(i) * 1.28)) / 1.18, uWhich * 7. + float(i) * 3. + step(0., vO.x) * 5.)); float dia = abs(g.x) * 1.25 + abs(fract((g.y - .51) / 1.28) - .5) * 1.28; base = dia < .74 ? red : dia < .80 ? wool : dark; if (m < .055) base = wool * 1.1; else if (m < .085) base = own; if (e < .30) base = e < .05 ? wool : e < .11 ? own : e < .15 ? dark : abs(fract((abs(g.x) > ${(w / 2 - 0.33).toFixed(2)} ? g.y : g.x) * 3.) - .5) < .22 ? wool : red;
    base *= .55 + .8 * th; float fold = sin(vUv.x * 19. + vUv.y * 1.5) * .5; N = normalize(N + normalize(mat3(modelMatrix) * vec3(1., 0., 0.)) * fold * .35); base *= .85 + .3 * fold; rough = .95; ${heart} ${fade}`, { extra, vary: 'p.z -= (1. - uv.y) * .10 * sin(uTime * .8 + p.x * 1.6 + uv.y * 3.) + .06 * sin(uv.x * 19. + uv.y * 1.5) + .08;', more: { side: DoubleSide } }))
}
// Iron lanterns that hang on a rope. spots: [x, y, z, how long the rope is]
export function lanterns(kit, u, spots, candles) {
  const { extra, heart, fade, inside } = kit, g = []
  for (let k = 0; k < 6; k++) g.push(new CylinderGeometry(0.018, 0.018, 0.56, 5).translate(0.20, 0, 0).rotateY((k * TAU) / 6))
  g.push(new CylinderGeometry(0.24, 0.24, 0.05, 12).translate(0, -0.29, 0), new CylinderGeometry(0.03, 0.26, 0.20, 12).translate(0, 0.38, 0), new TorusGeometry(0.06, 0.014, 5, 12).translate(0, 0.54, 0), new CylinderGeometry(0.012, 0.012, 1, 4).translate(0, 1.10, 0))
  const m = many(flat(g), piece(u, `bool inner_ = ${u === inside}; iron(vO * 4., N, base, rough, metal); base *= 1.25; ${heart} ${fade}`, { extra, vary: 'if (position.y > .59) p.y += 0.;' }), spots.length)
  spots.forEach(([x, y, z], i) => { m.userData.put(i, (o) => { o.position.set(x, y, z); o.scale.setScalar(1.5) }); candles.push([x, y - 0.26, z, 0.42]) })
  return m
}

// ------------------------------------------------ 1. The council hall: a team lead
const MAIN = [[9.3, 10.1], [8.3, 11.0], [7.0, 12.4], [4.6, 15.2], [2.2, 18.0], [0, 20.6]], AISLE = [[13.3, 4.7], [12.2, 5.4], [10.6, 6.7], [9.0, 8.1], [7.5, 9.5]], HOOD = [[5.3, 6.1], [4.5, 6.7], [3.2, 7.9], [1.6, 9.5], [0, 11.1]]
const hood = (e, from, to) => gabled(HOOD, Math.min(e * from, e * to), Math.max(e * from, e * to))
function porch(out, e, by, far = 3.7, braid = 1) {
  for (const k of ENDS) {
    by.rock.block([k * 4.45 - 0.62, k * 4.45 + 0.62], [-0.5, 0.62], [e * (R + far) - 0.62, e * (R + far) + 0.62], { bevel: 0.06 }) // what the post stands on
    edge(out, HOOD, e * (R + far + 0.4), 0.46, k, 0.2, braid); out.push([k * 4.45, 3.1, e * (R + far), 0.52, 6.6, 0.52, 1, braid, 1], [k * 4.45, 6.35, e * (R + far - 1.6), 0.34, 0.40, 4.0, 2, 0, 0]) }
  out.push([0, 6.5, e * (R + far), 9.7, 0.46, 0.46, 0, braid, 0])
}
const ARCADE = [-6.2, -4.9, -3.6, 3.6, 4.9, 6.2] // the high windows over the gate
// Everything carved on the council hall, and what stands around it.
function* dress(kit, group, by, candles) {
  const { outside, low, extra, heart, fade, snowy } = kit, carved = [], gate = (e, x, y, d) => (u, h, q) => front(e)(x + u, y + h, d + q)
  for (const e of ENDS) {
    // Serpents on both posts of the gate, on the beam over it, and up all the gables
    for (const k of ENDS) carved.push(...serpents(gate(e, k * (DOOR + 0.62), 0.05, 0.49), 1.12, 5.7, { loops: 4, body: 0.150, thick: 0.13, low }))
    for (const k of ENDS) carved.push(...serpents((u, h, q) => front(e)(k * (4.3 - h), HIGH + 0.42 + u * k, 0.51 + q), 0.74, 4.1, { loops: 5, body: 0.098, thick: 0.09, low }))
    for (const k of ENDS) for (const [line, z, w, body] of [[MAIN, R + 2.1, 0.68, 0.092], [HOOD, R + 4.1, 0.42, 0.058]]) {
      const l = walk(line), up_ = (u, h, q) => { const [x, y, nx, ny] = l.at(0.2 + h); return front(e, z + 0.10)(k * (x + nx * u * k), y + 0.02 + ny * u * k, q) }
      carved.push(...serpents(up_, w, l.long - 0.5, { loops: Math.round(l.long / (w * 2.1)), body, thick: body * 0.7, low, heads: false }))
    }
    yield
    for (const k of ENDS) carved.push(...serpents(gate(e, k * 4.45, 0.72, 3.7 - 0.35 + 0.27), 0.46, 5.2, { loops: 7, body: 0.062, thick: 0.05, low }))
  }
  const wood = carvedWood(kit, outside, { dye: 0.6 })
  group.add(new Mesh(flat(carved), wood))
  yield
  // Dragons where the boards of the gables cross
  const big = dragon(Math.atan2(2.6, 2.2), low), small = dragon(Math.PI / 4, low).scale(0.50, 0.50, 0.50), heads = []
  for (const [g, y, z] of [[big, 20.7, R + 2.1], [small, 10.75, R + 4.1]]) for (const e of ENDS) for (const k of ENDS) heads.push((k > 0 ? g.clone() : mirror(g)).translate(0, y, e * z + k * e * 0.12))
  group.add(new Mesh(flat(heads), wood))
  yield
  // A pierced comb along the ridges
  const links = []; for (let z = -14.7; z < 14.8; z += 0.62) if (Math.abs(z) > 3.4) links.push([20.98, z, 1]); for (const e of ENDS) for (let i = 0; i < 6; i++) links.push([11.30, e * (R + 0.9 + i * 0.5), 0.8])
  const crest = many(comb(low).rotateY(Math.PI / 2), piece(outside, `bool inner_ = false; iron(vO * 2.4 + vT.x, N, base, rough, metal); base *= .9; if (vO.y > .5) bronze(vO * 3., .6, N, base, rough, metal); if (N.y > .5) { ${snowy} } ${fade}`, { extra }), links.length)
  links.forEach(([y, z, s], i) => { crest.userData.tone(i, i, 0, 0, 0); crest.userData.put(i, (o) => { o.position.set(0, y, z); o.scale.setScalar(s) }) })
  // Thin columns of the arcade
  const posts = ENDS.flatMap((e) => ENDS.flatMap((k) => [2.95, 4.25, 5.55, 6.85].map((x) => [e * k * x, e * (Z + 0.36)])))
  const post = many(lathe([[0, 3.12], [0.24, 3.12], [0.24, 3.00], [0.17, 2.90], [0.12, 2.72], [0.15, 2.68], [0.12, 2.62], [0.13, 1.62], [0.18, 1.56], [0.18, 1.44], [0.13, 1.38], [0.12, 0.34], [0.17, 0.28], [0.15, 0.20], [0.23, 0.10], [0.23, 0], [0, 0]], low ? 10 : 18), piece(outside, `bool inner_ = false; oak(vO * 1.4 + vT.x * 9., vec3(0., 1., 0.), close, N, base, rough); base *= .85 + .5 * vT.x; float tw_ = sin(atan(vO.x, vO.z) * 4. + vO.y * 11.); if (vO.y > .36 && vO.y < 2.6 && abs(vO.y - 1.5) > .14) { base *= .62 + .5 * smoothstep(-.6, .5, tw_); ao = .6 + .4 * smoothstep(-.8, .2, tw_); } if (abs(vO.y - 1.5) < .075) bronze(vO * 3., .6, N, base, rough, metal); ${fade}`, { extra }), posts.length)
  posts.forEach(([x, z], i) => { post.userData.tone(i, rnd(i, 3), 0, 0, 0); post.userData.put(i, (o) => o.position.set(x, 7.18, z)) })
  group.add(crest, post)
  yield
  // Rune stones at the gate, firewood along the wall, barrels, and boulders in the snow
  const { slab, snake } = runeStone(low), stones = ENDS.map((k) => [k * 9.9, -(R + 3.0), k * 0.34])
  const at = (g, m) => { const q = many(g, m, 2); stones.forEach(([x, z, a], i) => { q.userData.tone(i, i, 0, 0, 0); q.userData.put(i, (o) => { o.position.set(x, -0.42, z); o.rotation.set(0.03 * (i ? 1 : -1), a, 0.04, 'YXZ') }) }); return q }
  group.add(at(flat([slab]), piece(outside, `bool inner_ = false; hewn(vO * 1.3 + vT.x * 5., close, N, base, rough); base *= 1.15; float moss = smoothstep(.50, .70, fbm3(vO * 1.8 + 3.) + .22 * smoothstep(1.6, .0, vO.y)); base = mix(base, vec3(.044, .058, .020), moss * .6); ${snowy.replace('.26', '.55')} ${fade}`, { extra })),
    at(snake, piece(outside, `bool inner_ = false; hewn(vO * 1.9 + 8., close, N, base, rough); base = mix(base * 1.5, vec3(.150, .032, .018), .55 * smoothstep(.65, .4, fbm3(vO * 3.))); float s = vUv.x / .30, cut = smoothstep(.10, .05, rune(vec2(fract(s) - .5, (vUv.y - .5) * 1.7), floor(s) + vT.x * 40.)); base *= 1. - .75 * cut; glow = uTint * cut * (.30 + .5 * pow(.5 + .5 * sin(uTime * .8 - floor(s) * .4), 4.) + uLive); ${fade}`, { extra })))
  const piles = [[5.1, 2.1, 1.5, -1], [-7.2, 2.0, 1.2, -1], [8.6, 2.8, 1.4, 1]], logs = piles.flatMap(([x, long, high, e], n) => woodpile(long, high, n * 300).map(([a, y, z, r, q]) => [x + a, y - 0.28, e * (Z + 1.12) + z, r, q]))
  const pile = many(log(low), piece(outside, `bool inner_ = false; float end_ = step(.45, abs(vO.z)), r = length(vO.xy); if (end_ > .5) { vec2 off_ = vO.xy + (vec2(vT.x, fract(vT.x * 7.)) - .5) * .5; float ring = abs(fract(length(off_) * 5. + fbm3(vec3(vO.xy * 2.4, vT.x * 30.)) * 2.6) - .5); base = mix(vec3(.205, .135, .080), vec3(.120, .074, .042), smoothstep(.2, .45, ring)) * (.6 + .6 * vT.x); base *= 1. - .6 * smoothstep(.030, .0, abs(vnoise(vec3(vO.xy * 3.2, vT.x * 40.)) - .5)); base = mix(base, vec3(.030, .022, .016), smoothstep(.90, .97, r)); rough = .9; } else { oak(vO * vec3(1.6, 1.6, .8) + vT.x * 30., vec3(0., 0., 1.), close, N, base, rough); base *= .5; float snow = smoothstep(.5, .9, N.y) * vT.y; base = mix(base, vec3(.34, .37, .41), snow * .8); } ${heart} ${fade}`, { extra }), logs.length)
  logs.forEach(([x, y, z, r, q], i) => { pile.userData.tone(i, q, logs.some(([a, b, c]) => c * z > 0 && Math.abs(a - x) < 0.22 && b - y > 0.12 && b - y < 0.4) ? 0 : 1, 0, 0); pile.userData.put(i, (o) => { o.position.set(x, y, z); o.rotation.z = q * TAU; o.scale.set(r, r, 1.15) }) })
  group.add(pile, ...goods(kit, [['barrel', -8.7, -0.45, -(Z + 1.2), 1.35], ['barrel', -8.0, -0.45, -(Z + 2.1), 1.2], ['bucket', 7.7, -0.45, -(Z + 1.3), 0.7], ['barrel', 12.4, -0.45, -(Z + 1.0), 1.3], ['basket', -12.1, -0.45, -(Z + 1.9), 0.8], ['barrel', 8.1, -0.45, Z + 1.2, 1.3]], outside))
  for (let i = 0; i < 16; i++) { const a = 0.5 + (i / 16) * TAU + 0.2 * rnd(i, 1), r = 17.2 + 2.0 * rnd(i, 2); if (Math.abs(Math.sin(a) * r) > 7) by.rock.rock(Math.sin(a) * r, -0.45, Math.cos(a) * r, 0.35 + 0.75 * rnd(i, 3) ** 2) }
  group.add(shields(kit, ENDS.flatMap((e) => ENDS.flatMap((k) => [[8.55, 2.35], [10.55, 2.35], [6.55, 4.75]].map(([x, y]) => [k * x, y, e * (Z + 0.30), 0, e > 0 ? 0 : Math.PI, 0.82]))), outside))
  group.add(lanterns(kit, outside, ENDS.flatMap((e) => ENDS.map((k) => [k * 3.55, 4.75, e * (R + 3.65)])), candles))
}
function* council(kit, group, candles) {
  const { inside, extra, heart, low, lit } = kit, out = [], within = [], NAVE = 6.6, SIDE = 11.6, by = builders(kit)
  const tiles = kit.tiles(), top = [[3.7, 20.0], [3.0, 20.9], [2.1, 22.4], [1.35, 24.2], [0.92, 26.0], [0.58, 28.6], [0.05, 33.4]]
  by.roofs([['gabled', MAIN, -R - 2.1, R + 2.1], ['gabled', AISLE, -R - 1.4, R + 1.4], ...ENDS.map((e) => ['gabled', HOOD, Math.min(e * (R + 0.3), e * (R + 4.1)), Math.max(e * (R + 0.3), e * (R + 4.1))])])
  yield
  by.roofs([['hipped', top, 0]], { row: low ? 0.8 : 0.46, col: low ? 0.7 : 0.40, fat: 1 })
  for (const e of ENDS) {
    by.wall(front(e), -7.6, 7.6, (u) => 20.3 - Math.abs(u) * 1.145, { door: true, windows: ARCADE.map((u) => [u, 9.1, 0.33, 0.80]), holes: [[0, 14.6, 1.98, 1.98, true]] })
    for (const k of ENDS) by.wall(front(e), k > 0 ? 7.6 : -SIDE, k > 0 ? SIDE : -7.6, (u) => 9.2 - (Math.abs(u) - 7.6) * 0.875, { windows: [[k * 9.6, 4.15, 0.26, 0.42, 1]] })
    // A row of arches on thin columns in front of the high windows
    for (const u of ARCADE) { const arch = (q, w, d) => { const a = q / 0.65; return [e * (u + Math.sin(a) * w), 10.24 + Math.cos(a) * w, e * (Z + d)] }, n = low ? 5 : 9, step = (Math.PI * 0.65) / n; for (let i = 0; i < n; i++) by.wood.stone(arch, (i - n / 2) * step, (i - n / 2 + 1) * step, 0.50, 0.76 + (i === n >> 1 ? 0.10 : 0), { push: 0.46, deep: 0.02, bevel: 0.035, gap: 0.006, worn: 0.4 }) }
    // A ring of cut stone round the great window
    const hoop = (u, w, d) => { const a = u / 2.1; return [e * Math.sin(a) * w, 14.6 + Math.cos(a) * w, e * (Z + d)] }, N = low ? 14 : 20, step = (TAU * 2.1) / N
    for (let i = 0; i < N; i++) by.rock.stone(hoop, i * step, (i + 1) * step, 1.84, 2.36 + (i % 5 ? 0 : 0.14), { push: i % 5 ? 0.30 : 0.38, deep: 0.02, bevel: 0.05 })
  }
  yield
  for (const k of ENDS) { by.wall(flank(k, SIDE), -13.7, 13.7, 5.75, { windows: [-7.8, -3.9, 0, 3.9, 7.8].map((u) => [u, 3.55, 0.24, 0.46, 1]) }); by.wall(flank(k, 7.55), -13.7, 13.7, 11.8, { v0: 8.8, foot: 0, windows: every(3.7, 12).map((u) => [u, 10.35, 0.30, 0.36]) }) }
  group.add(new Mesh(gabled(MAIN, -R - 2.1, R + 2.1), tiles), new Mesh(gabled(AISLE, -R - 1.4, R + 1.4), tiles), new Mesh(flat(ENDS.map((e) => hood(e, R + 0.3, R + 4.1))), tiles), new Mesh(hipped(top), tiles), ...by.done())
  yield
  const rose = /* glsl */ `{ vec2 q = vec2(vUv.x, vUv.y - 14.6); float r = length(q), an = atan(q.x, q.y); if (r < 1.95) { float petal = cos(an * 3.) * .5 + .5, hole = max(r - 1.42 + .12 * (1. - petal), .16 - r + .22 * (1. - petal)), bar = abs(fract(an / 6.28318 * 6. + .5) - .5) * r * 1.05; hole = max(hole, .10 - bar); N = F; if (hole < 0.) { glow = ${lit} * (inner_ ? .12 : 1.35) * smoothstep(.0, -.10, hole) * (.8 + .5 * fbm3(vec3(q * 1.6, uTime * .25))); base *= .1; metal = 0.; } else { bronze(vec3(vUv, 0.), .75, N, base, rough, metal); ao = 1.; if (r > 1.51) { vec4 b = relief(uBraid, vec2((r - 1.50) / .42, an * 2.2), normalize(H * q.x + vec3(0., q.y, 0.)), normalize(H * q.y - vec3(0., q.x, 0.)), 1.8, N); base *= .3 + b.b; ao = .4 + .6 * b.b; } } } }`
  group.add(new Mesh(flat(bothEnds(shape([[-SIDE, -0.4], [-SIDE, 5.7], [-7.6, 9.2], [-7.6, 11.6], [0, 20.3], [7.6, 11.6], [7.6, 9.2], [SIDE, 5.7], [SIDE, -0.4]]))), kit.staves(`${kit.band(6.75, 0.62)} ${kit.band(11.9, 0.60)} ${rose} ${kit.window_('vec2(abs(vUv.x) - 4.9 - 1.3 * clamp(floor((abs(vUv.x) - 4.9) / 1.3 + .5), -1., 1.), vUv.y - 9.1)', 0.33, 0.80, 1.05)} ${kit.window_('vec2(abs(vUv.x) - 9.6, vUv.y - 4.15)', 0.26, 0.42, 0.95)}`)))
  group.add(new Mesh(flat(ENDS.flatMap((k) => [wallOf(2 * R + 0.7, -0.4, 5.9).rotateY((k * Math.PI) / 2).translate(k * SIDE, 0, 0), wallOf(2 * R + 0.7, 8.8, 11.8).rotateY((k * Math.PI) / 2).translate(k * 7.55, 0, 0)]).concat([0, 1, 2, 3].map((k) => wallOf(5, 16, 21).translate(0, 0, 2.5).rotateY((k * TAU) / 4)))), kit.staves(`if (vUv.y < 6.5) { ${kit.band(1.5, 0.62)} ${kit.window_('vec2(mod(vUv.x + 1.95, 3.9) - 1.95, vUv.y - 3.55)', 0.24, 0.46, 0.95)} } else if (vUv.y < 14.) ${kit.window_('vec2(mod(vUv.x + 1.85, 3.7) - 1.85, vUv.y - 10.35)', 0.30, 0.36)} else ${kit.window_('vec2(mod(vUv.x + .75, 1.5) - .75, vUv.y - 19.1)', 0.26, 0.42, 1.1)}`)))
  for (const e of ENDS) {
    for (const k of ENDS) { edge(out, MAIN, e * (R + 2.1), 0.74, k, 0.2, 0); edge(out, AISLE, e * (R + 1.4), 0.50, k, 0.2, 0); out.push([k * (SIDE + 0.05), 2.7, e * Z, 0.80, 6.3, 0.80, 1, 0, 1], [k * 7.6, 5.6, e * (Z + 0.16), 0.56, 12, 0.36, 1, 0, 1], [k * 13.15, 4.66, 0, 0.26, 0.34, 2 * R + 2.9, 2, 0, 0]) }
    porch(out, e, by, 3.7, 0)
    for (const k of ENDS) { out.push([k * 9.6, 3.32, e * (Z + 0.17), 3.7, 0.26, 0.24, 0, 0, 0], [k * 9.6, 5.42, e * (Z + 0.17), 3.7, 0.26, 0.24, 0, 0, 0]); for (const s of ENDS) { const [x, y, l, a] = rake([k * 9.6 - s * 1.75, 1.2], [k * 9.6 + s * 1.75, 3.2]); out.push([x, y, e * (Z + 0.14 + 0.03 * s), l, 0.22, 0.20, 0, 0, 0, e * a * e]) } }
    out.push([0, 6.98, e * (Z + 0.22), 2 * SIDE, 0.40, 0.36, 0, 0, 0], [0, 11.9, e * (Z + 0.22), 15.0, 0.60, 0.38, 0, 2, 0])
  }
  for (const k of ENDS) for (let i = 0; i < 6; i++) out.push([k * (SIDE + 0.22), 3.32, -9.75 + i * 3.9, 0.42, 4.56, 0.40, 1, 0, 0])
  out.push([0, 20.72, 0, 0.42, 0.52, 2 * R + 4.3, 2, 0, 0])
  yield* dress(kit, group, by, candles)
  yield
  // Inside: two rows of columns, plates, cross beams, rafters, long benches
  const zs = [-11, -7.4, -3.7, 0, 3.7, 7.4, 11]
  for (const k of ENDS) {
    within.push([k * NAVE, 10.45, 0, 0.60, 0.62, 2 * R, 2, 0, 0], [k * 9.9, 0.62, 0, 1.7, 0.16, 2 * R - 1, 2, 0, 0], [k * 9.1, 0.32, 0, 0.14, 0.60, 2 * R - 1, 2, 1, 0], [k * 11.2, 6.0, 0, 0.36, 0.36, 2 * R, 2, 0, 0])
    for (const z of zs) { const [x, y, l, a] = rake([k * 8.6, 10.4], [0, 20.1]); within.push([x, y, z, l, 0.42, 0.34, 0, 0, 0, a]); const [p, q, m, b] = rake([k * 11.4, 5.7], [k * 7.0, 9.4]); within.push([p, q, z, m, 0.34, 0.30, 0, 0, 0, b]) }
  }
  for (const z of zs) { if (z) within.push([0, 10.5, z, 2 * NAVE, 0.62, 0.50, 0, 0, 0]); within.push([0, 15.6, z, 8.2, 0.38, 0.32, 0, 0, 0]) }
  const n = low ? 14 : 28, columns = many(lathe([[0, 10.2], [0.74, 10.2], [0.78, 9.95], [0.60, 9.75], [0.52, 9.35], [0.40, 9.10], [0.44, 9.0], [0.44, 8.86], [0.38, 8.78], [0.42, 1.25], [0.52, 1.15], [0.52, 0.98], [0.46, 0.90], [0.66, 0.42], [0.72, 0.36], [0.72, 0]], n), kit.turned(/* glsl */ `if (h > 1.2 && h < 4.95) { base *= .42; ao = .6; } else if (h < 8.7) { float g_ = fract(turn_ * 11. + .2 * vnoise(vec3(h * .8, vT.x * 9., 1.))) - .5; N = normalize(N - Tt * g_ * .62); base *= 1. - .35 * smoothstep(.40, .5, abs(g_)); }
    if (h < .90) { hewn(vO * 1.4 + vT.x * 7., close, N, base, rough); base *= .95; } if ((h > .90 && h < 1.16) || (h > 4.95 && h < 5.12) || (h > 8.80 && h < 9.05)) { iron(vO * 1.6, N, base, rough, metal); base *= 1.3; ao = 1.; } if (h > 9.1 && h < 9.95) { float q = turn_ * 8., cut = smoothstep(.09, .05, rune(vec2((fract(q) - .5) * .9, (h - 9.5) / .8), floor(q) + uWhich * 9. + vT.x * 40.)); base *= 1. - .6 * cut; glow = uTint * cut * (.08 + 1.2 * uLive); }`), zs.length * 2)
  // Two serpents wind up both sides of every column
  const wound = many(flat([0, 1].flatMap((h) => serpents(bent(0.425), 1.28, 3.66, { loops: 3, body: 0.155, thick: 0.11, low }).map((g) => g.translate(0, 1.22, 0).rotateY(h * Math.PI)))), carvedWood(kit, inside, { outside: false }), zs.length * 2)
  const knees = many(new TorusGeometry(1.5, 0.17, 5, low ? 10 : 20, Math.PI / 2), piece(inside, `bool inner_ = true; oak(vO + vT.x * 9., vec3(.7, .7, 0.), close, N, base, rough); base *= .7 + .4 * vT.x; ${heart}`, { extra }), zs.length * 4)
  zs.forEach((z, i) => ENDS.forEach((k, j) => {
    const c = i * 2 + j
    columns.userData.tone(c, rnd(c, 1), 0, 0, 0)
    columns.userData.put(c, (o) => o.position.set(k * NAVE, 0, z))
    wound.userData.tone(c, (i + j) % 2, 0, 0, 0)
    wound.userData.put(c, (o) => { o.position.set(k * NAVE, 0, z); o.rotation.y = k * -Math.PI / 2 + 0.62 * k })
    for (let e = 0; e < 2; e++) { const q = c * 2 + e; knees.userData.tone(q, rnd(q, 3), 0, 0, 0); knees.userData.put(q, (o) => { o.position.set(k * NAVE, 8.6, z + (e ? 1.82 : -1.82)); o.rotation.y = e ? Math.PI / 2 : -Math.PI / 2; o.scale.set(1, 1, 1.2); if (Math.abs(z + (e ? 1.8 : -1.8)) > R) o.scale.setScalar(0.0001) }) }
  }))
  // The ring of candles over the middle
  const ring = new Mesh(flat([new TorusGeometry(2.15, 0.055, 6, low ? 40 : 80).rotateX(Math.PI / 2), new TorusGeometry(2.15, 0.030, 6, low ? 40 : 80).rotateX(Math.PI / 2).translate(0, 0.30, 0), ...Array.from({ length: 4 }, (_, k) => new CylinderGeometry(0.018, 0.018, 4.6, 5).rotateZ(Math.atan2(2.1, 4.1)).translate(1.05, 2.3, 0).rotateY((k * TAU) / 4)), ...Array.from({ length: 12 }, (_, k) => new CylinderGeometry(0.115, 0.05, 0.09, 10).translate(2.15, 0.35, 0).rotateY((k * TAU) / 12)), ...Array.from({ length: 12 }, (_, k) => new CylinderGeometry(0.048, 0.052, 0.34, 8).translate(2.15, 0.54, 0).rotateY((k * TAU) / 12))]), piece(inside, `bool inner_ = true; iron(vO * 2., N, base, rough, metal); base *= 1.2; float r = length(vO.xz); if (vO.y > .37 && vO.y < .73 && abs(r - 2.15) < .06) { base = vec3(.50, .40, .24); metal = 0.; rough = .6; glow = vec3(1., .5, .16) * smoothstep(.52, .72, vO.y) * (.7 + .6 * uLive); } ${heart}`, { extra }))
  ring.position.y = 6.15
  for (let k = 0; k < 12; k++) { const a = (k * TAU) / 12; candles.push([Math.cos(a) * 2.15, 6.85, -Math.sin(a) * 2.15, 0.17]) }
  const disc = []
  for (let i = 0; i < 12; i++) { const k = i % 2 ? 1 : -1; disc.push([k * 11.45, 3.5 + 0.12 * rnd(i, 8), -9.2 + Math.floor(i / 2) * 3.7, k]) }
  for (const k of ENDS) { table(within, k * 4.7, 9.7, 3.4); for (const z of [-9.4, 8.9]) within.push([k * 9.9, 0.98, z, 1.1, 0.62, 1.5, 2, 1, 1]) } // chests on the benches
  const kept = ENDS.flatMap((k) => [['barrel', k * 8.0, 0, -11.6, 1.25], ['barrel', k * 7.9, 0, 12.2, 1.2], ['barrel', k * 8.0, 0, 10.9, 1.0], ['sack', k * 9.9, 0.7, 5.4, 0.8], ['basket', k * 9.8, 0.7, 1.9, 0.7], ['jar', k * 4.2, 1.07, 9.6, 0.42], ['jar', k * 5.5, 1.07, 9.9, 0.34], ['bucket', k * 9.9, 0.7, -5.6, 0.55]])
  return { out, within: [kit.wood(inside, within), ...goods(kit, kept), columns, wound, knees, ring, shields(kit, disc), cloth(kit, inside, [...ENDS.map((k) => [k * 5.0, 4.35, R - 0.1, Math.PI]), ...ENDS.flatMap((k) => [-7.4, -3.7, 3.7, 7.4].map((z) => [k * 4.3, 8.58, z - 0.27, Math.PI, 0.66]))])], fires: [[-NAVE, -1.85], [NAVE, -1.85], [-NAVE, 5.55], [NAVE, 5.55]] }
}

// ---------------------------------------- 2. The counting house: business systems
function* counting(kit, group, candles) {
  const { inside, outside, low } = kit, out = [], within = [], X = 11.0, by = builders(kit)
  const one = [[15.0, 12.2], [13.4, 13.0], [11.4, 14.8], [9.3, 17.3]], two = [[11.6, 20.6], [10.0, 21.4], [8.0, 23.2], [6.0, 25.8]], top = [[8.0, 28.0], [6.6, 28.8], [4.6, 31.0], [2.8, 34.2], [1.3, 38.0], [0.1, 42.6]]
  group.add(new Mesh(flat([hipped(one, 2.0), hipped(two, 1.4), hipped(top, 0.3)]), kit.tiles({ row: 0.62, col: 0.52, more: 1.5 })))
  by.roofs([['hipped', one, 2.0], ['hipped', two, 1.4]]);
  yield
  by.roofs([['hipped', top, 0.3]], { row: low ? 1 : 0.58, col: low ? 0.9 : 0.50 })
  yield
  // The strong room below is laid in stone, the storeys above it are timber.
  const rows = courses(-0.5, 7.5, 0.80, 4), H_ = rows.map(([a, b], i) => [a, b, i < 2 ? 0.10 : 0]), slits = [[-7.6, 4.2, 0.30, 0.80], [7.6, 4.2, 0.30, 0.80]], at_ = (v0, v1) => slits.filter(([, v_, w, h]) => v1 > v_ - h - w && v0 < v_ + h + w).map(([u, , w]) => [u - w - 0.17, u + w + 0.17])
  for (const e of ENDS) {
    by.rock.wall(off(front(e), 0.16), -X, X, H_, { cut: (v0, v1) => [...at_(v0, v1), ...(v0 < HIGH ? [[-DOOR - 1.1, DOOR + 1.1]] : [])].sort((a, b) => a[0] - b[0]) })
    by.rock.wall(off(flank(e, X), 0.16), -Z, Z, H_, { cut: at_ })
    for (const f of [front(e), flank(e, X)]) for (const s of slits) by.window(f, s, true)
    const level = (x, z, y0, y1, gap, v_, w, h, skip = 0) => { by.wall(front(e, z), -x, x, y1, { v0: y0, foot: 0, windows: every(gap, x - 0.7, skip).map((u) => [u, v_, w, h]) }); by.wall(flank(e, x), -z, z, y1, { v0: y0, foot: 0, windows: every(gap, z - 0.7, skip).map((u) => [u, v_, w, h]) }) }
    level(12.2, 14.5, 7.6, 13.6, 2.4, 10.6, 0.42, 0.80, 1.5); level(8.6, 10.3, 16.4, 21.8, 2.2, 19.6, 0.34, 0.60); level(5.5, 6.7, 24.8, 29.0, 2.0, 27.0, 0.32, 0.55)
    // Rails and studs that hold the boards
    for (const [x, z, a, b] of [[12.2, 14.5, 9.05, 12.35], [8.6, 10.3, 18.25, 20.95], [5.5, 6.7, 25.7, 28.25]]) for (const y of [a, b]) out.push([0, y, e * (z + 0.20), 2 * x, 0.24, 0.26, 0, y === a && x > 12 ? 2 : 0, 0], [e * (x + 0.20), y, 0, 0.26, 0.24, 2 * z, 2, 0, 0])
  }
  yield
  group.add(...by.done(1.4))
  yield
  // Two metres of stone walls below, timber that leans out over them above
  group.add(new Mesh(flat([...bothEnds(shape([[-X, -0.5], [-X, 7.6], [X, 7.6], [X, -0.5]])), ...ENDS.map((k) => wallOf(2 * Z, -0.5, 7.6).rotateY((k * Math.PI) / 2).translate(k * X, 0, 0))]), kit.blocks(`${kit.window_('vec2(abs(vUv.x) - 7.6, vUv.y - 4.2)', 0.30, 0.80, 0.95)}`)))
  const box = (x, z, y0, y1) => [...bothEnds(wallOf(2 * x, y0, y1), z), ...ENDS.map((k) => wallOf(2 * z, y0, y1).rotateY((k * Math.PI) / 2).translate(k * x, 0, 0))]
  group.add(new Mesh(flat([...box(12.2, 14.5, 7.6, 13.6), ...box(8.6, 10.3, 16.4, 21.8), ...box(5.5, 6.7, 24.8, 29.0)]), kit.staves(`if (vUv.y < 14.) { ${kit.band(8.15, 0.60)} if (abs(vUv.x) > 1.5) ${kit.window_('vec2(mod(vUv.x + 1.2, 2.4) - 1.2, vUv.y - 10.6)', 0.42, 0.80, 1.1)} } else if (vUv.y < 23.) { ${kit.band(17.6, 0.5)} ${kit.window_('vec2(mod(vUv.x + 1.1, 2.2) - 1.1, vUv.y - 19.6)', 0.34, 0.60, 1.2)} } else ${kit.window_('vec2(mod(vUv.x + 1., 2.) - 1., vUv.y - 27.)', 0.32, 0.55, 1.25)}`, 7.6)))
  for (const [x, z, y, h, w] of [[X, Z, 3.55, 8.1, 1.3], [12.2, 14.5, 10.6, 6.2, 0.7], [8.6, 10.3, 19.1, 5.6, 0.55], [5.5, 6.7, 26.9, 4.4, 0.45]]) for (const k of ENDS) for (const e of ENDS) out.push([k * x, y, e * z, w, h, w, 1, 1, h > 6 ? 1 : 0])
  // The floor of the upper storey, on the ends of its joists
  for (const e of ENDS) { out.push([0, 7.62, e * 14.0, 25.4, 0.42, 1.6, 0, 1, 0], [e * 11.7, 7.62, 0, 1.6, 0.42, 29.4, 2, 1, 0]); for (let i = -5; i <= 5; i++) if (i) out.push([i * 2.2, 7.18, e * 14.1, 0.40, 0.46, 2.0, 2, 0, 0]); for (let i = -6; i <= 6; i++) out.push([e * 11.8, 7.18, i * 2.1, 2.0, 0.46, 0.40, 0, 0, 0]) }
  for (const [x, y, z] of [[15.0, 12.1, 17.0], [11.6, 20.5, 13.0], [8.0, 27.9, 8.3]]) for (const e of ENDS) out.push([0, y, e * z, 2 * x, 0.30, 0.24, 0, 0, 0], [e * x, y, 0, 0.24, 0.30, 2 * z, 2, 0, 0])
  // Corners of the roofs roll up
  const corners = []
  for (const [x, y, z, s] of [[15.0, 12.3, 17.0, 1], [11.6, 20.7, 13.0, 0.85], [8.0, 28.1, 8.3, 0.7]]) for (const k of ENDS) for (const e of ENDS) corners.push(curl(0.55, 0.9 * s, 0.62 * s, 0.26 * s, low, 1.6).rotateY(-Math.atan2(e, k)).translate(k * x, y, e * z))
  yield
  group.add(kit.curls(flat(corners)))
  // A golden balance on the top
  const scale = new Group(), gold = kit.metal(outside, 1), arm = new Mesh(flat([new CylinderGeometry(0.10, 0.10, 5.2, 8).rotateZ(Math.PI / 2), new SphereGeometry(0.26, 14, 10), ...ENDS.flatMap((k) => [lathe([[0, -2.05], [0.62, -1.92], [0.92, -1.60], [0.98, -1.62], [0.66, -2.02], [0, -2.18]], 24).translate(k * 2.5, 0, 0), ...[0, 1, 2].map((i) => { const a = (i * TAU) / 3; return new CylinderGeometry(0.022, 0.022, 1.82, 4).rotateZ(-0.52).translate(0.46, -0.80, 0).rotateY(a).translate(k * 2.5, 0, 0) })])]), gold)
  scale.position.y = 45.2
  scale.add(arm)
  group.add(scale, new Mesh(lathe([[0, 46.0], [0.14, 45.9], [0.12, 43.4], [0.42, 42.9], [0.42, 42.5], [0.16, 42.2], [0.30, 41.0]], 16), gold))
  // Inside: four great posts, a gallery all round, lanterns, a ceiling of beams
  for (const k of ENDS) for (const e of ENDS) within.push([k * 7.6, 6.6, e * 7.8, 1.05, 13.4, 1.05, 1, 1, 1])
  for (const k of ENDS) {
    within.push([k * 7.6, 6.9, 0, 0.55, 0.62, 2 * R, 2, 1, 0], [k * 9.4, 7.28, 0, 3.4, 0.16, 2 * R, 2, 0, 0], [k * 7.55, 8.55, 0, 0.20, 0.20, 2 * R, 2, 0, 0], [k * 7.6, 13.0, 0, 0.60, 0.70, 2 * R, 2, 1, 0], [0, 13.0, k * 7.8, 22, 0.70, 0.60, 0, 1, 0], [0, 6.9, k * 12.4, 15.2, 0.62, 0.55, 0, 1, 0], [0, 8.55, k * 12.4, 15.2, 0.20, 0.20, 0, 0, 0])
    for (let i = -8; i <= 8; i++) within.push([k * 7.55, 7.9, i * 1.5, 0.13, 1.2, 0.13, 1, 0, 0])
    for (let i = -4; i <= 4; i++) within.push([i * 1.6, 7.9, k * 12.4, 0.13, 1.2, 0.13, 1, 0, 0])
  }
  for (let i = -5; i <= 5; i++) if (Math.abs(i) > 1) within.push([i * 2.1, 13.5, 0, 0.36, 0.40, 2 * R, 2, 0, 0])
  for (const k of ENDS) for (const e of ENDS) { const [x, y, l, a] = rake([k * 7.6, 4.6], [k * 4.9, 6.9]); void x; void y; void l; void a; within.push([k * 6.4, 11.7, e * 7.8, 3.2, 0.36, 0.36, 0, 0, 0, -k * 0.78], [k * 7.6, 5.7, e * 6.5, 0.34, 0.34, 3.1, 2, 0, 0, 0, e * 0.78]) }
  const books = shelves(kit, within, ENDS.flatMap((k) => [-6.2, -2.2, 2.0, 6.2].map((z) => [k * 10.5, z, k, 3.4])))
  for (const k of ENDS) table(within, k * 8.6, 11.0, 2.6, 0, false)
  const kept = ENDS.flatMap((k) => [['sack', k * 9.6, 0, -11.6, 1.2], ['sack', k * 8.7, 0, -12.0, 1.0], ['sack', k * 9.3, 0, -10.7, 0.95], ['barrel', k * 6.4, 0, 12.3, 1.25], ['barrel', k * 5.6, 0, 11.6, 1.05], ['jar', k * 8.0, 1.07, 11.0, 0.45], ['sack', k * 9.2, 1.07, 11.0, 0.5], ['basket', k * 10.1, 0, 9.3, 0.8]])
  const hung = []
  for (const k of ENDS) for (const z of [-4.2, 2.2, 8.6]) hung.push([k * 5.6, 5.9, z])
  return {
    out, within: [kit.wood(inside, within), ...books, ...goods(kit, kept), lanterns(kit, inside, hung, candles), cloth(kit, inside, ENDS.map((k) => [k * 5.25, 3.55, R - 0.1, Math.PI, 0.78]))], fires: [[-6.0, -2.4], [6.0, -2.4], [-6.0, 9.4], [6.0, 9.4]], gate: [8.2, R + 4.6], board: { boardY: 10.7, boardZ: 14.92 },
    tick(time) { arm.rotation.z = 0.10 * Math.sin(time * 0.55); scale.rotation.y = 0.35 * Math.sin(time * 0.13) },
  }
}

// ------------------------------------------------------ 3. The well house: backend
function* wellhouse(kit, group, candles) {
  const { inside, outside, low } = kit, out = [], within = [], n = (x) => Math.round(x * (low ? 0.6 : 1)), gap = 0.325, by = builders(kit)
  const low_ = [[18.6, 4.5], [17.0, 5.2], [14.8, 6.7], [12.2, 8.9], [9.2, 11.6]], high = [[11.4, 13.3], [10.0, 14.1], [7.6, 16.2], [4.9, 19.4], [2.8, 22.6]], cap = [[4.3, 25.6], [3.3, 26.2], [1.9, 28.0], [0.75, 30.6], [0.05, 33.6]]
  const tiles = kit.tiles({ row: 0.56, col: 0.50 })
  group.add(new Mesh(flat([round(low_, n(112)), round(high, n(84)), round(cap, n(48)), ...ENDS.map((e) => hood(e, R - 2.6, R + 4.1))]), tiles))
  group.add(new Mesh(flat([0, 1].map((k) => round([[Z, -0.5], [Z, 7.6]], n(60), k * Math.PI + gap, Math.PI - 2 * gap)).concat([round([[9.3, 11.0], [9.3, 14.2]], n(84))])), kit.staves(`if (abs(vUv.y - 3.1) < 1.) { ${kit.band(3.6, 0.62)} } ${kit.window_('vec2(mod(vUv.x + 1.3, 2.6) - 1.3, vUv.y - 5.9)', 0.24, 0.40, 0.9)}`)))
  group.add(new Mesh(flat([...bothEnds(shape([[-4.5, -0.5], [-4.5, 6.4], [0, 10.9], [4.5, 6.4], [4.5, -0.5]])), ...ENDS.flatMap((k) => ENDS.map((e) => wallOf(1.6, -0.5, 6.8).rotateY((k * Math.PI) / 2).translate(k * 4.45, 0, e * 12.75)))]), kit.staves(kit.band(6.75, 0.5))))
  for (const e of ENDS) porch(out, e, by)
  by.roofs([['round', low_], ['round', high]], { row: low ? 1.2 : 0.78, col: low ? 1.1 : 0.66 });
  yield
  by.roofs([['round', cap]], { row: low ? 0.8 : 0.5, col: low ? 0.7 : 0.42, fat: 1 })
  by.roofs(ENDS.map((e) => ['gabled', HOOD, Math.min(e * (R - 2.6), e * (R + 4.1)), Math.max(e * (R - 2.6), e * (R + 4.1))]))
  for (const k of [0, 1]) { const u0 = (k * Math.PI + gap) * Z, u1 = ((k + 1) * Math.PI - gap) * Z, at_ = []; for (let i = Math.ceil((u0 + 0.8) / 2.6); i * 2.6 < u1 - 0.8; i++) at_.push([i * 2.6, 5.9, 0.24, 0.40]); by.wall(bent(Z), u0, u1, 7.6, { windows: at_ }) }
  yield
  by.wall(bent(9.3), 0, TAU * 9.3, 14.2, { v0: 11.0, foot: 0 })
  for (const e of ENDS) { by.wall(front(e), -4.5, 4.5, (u) => 10.9 - Math.abs(u), { door: true }); out.push([0, 6.98, e * (Z + 0.22), 8.9, 0.40, 0.36, 0, 2, 0]) }
  group.add(...by.done())
  yield
  // Posts all the way round, that carry the lower roof, each on a stone
  for (let i = 0; i < 20; i++) { const a = ((i + 0.5) / 20) * TAU, s = Math.sin(a), c = Math.cos(a); if (Math.abs(s) * 17 >= 6) group.userData.stones = [...(group.userData.stones ?? []), [s * 17, c * 17]] }
  for (let i = 0; i < 20; i++) { const a = ((i + 0.5) / 20) * TAU, s = Math.sin(a), c = Math.cos(a); if (Math.abs(s) * 17 < 6) continue; out.push([s * 17, 2.2, c * 17, 0.46, 5.4, 0.46, 1, 1, 1, 0, 0, a]) }
  for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU, s = Math.sin(a), c = Math.cos(a); if (Math.abs(s) * 17 < 5) continue; out.push([s * 17, 5.0, c * 17, 3.9, 0.42, 0.42, 0, 0, 0, 0, 0, a]) }
  // An open lantern on the top, with a light in it
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU; out.push([Math.sin(a) * 2.9, 24.1, Math.cos(a) * 2.9, 0.34, 3.6, 0.34, 1, 1, 0, 0, 0, a]) }
  const lamp = new Mesh(new SphereGeometry(1.25, 24, 16).translate(0, 24.1, 0), beam({ ...outside, uShow: outside.uShow }, 'c = uTint * uShow * (pow(face, 1.6) * 1.5 + pow(face, 6.) * 3.) * (.85 + .15 * sin(uTime * 1.7));', {})), rail = new Mesh(flat([new TorusGeometry(2.9, 0.16, 6, 40).rotateX(Math.PI / 2).translate(0, 22.9, 0), new TorusGeometry(9.5, 0.20, 6, n(90)).rotateX(Math.PI / 2).translate(0, 11.5, 0)]), kit.metal(outside, 0.6))
  lamp.material.fragmentShader = lamp.material.fragmentShader.replace('uniform float uOn,', 'uniform float uShow, uOn,')
  group.add(lamp, rail, kit.curls(flat(ENDS.flatMap((e) => ENDS.map((k) => curl(Math.atan2(1.6, 1.6), 1.1, 0.50, 0.20, low).scale(k, 1, 1).translate(0, 11.2, e * (R + 4.0)))))))
  // Inside: a ring of columns, rafters like the spokes of a wheel
  const posts = []
  for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * TAU; if (Math.abs(Math.sin(a)) > 0.3) posts.push(a) }
  posts.forEach((a) => within.push([Math.sin(a) * 9.6, 5.3, Math.cos(a) * 9.6, 0.72, 10.8, 0.72, 1, 1, 1, 0, 0, a]))
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, [x, y, l, t] = rake([13.0, 7.7], [9.0, 11.3]), [p, q, m, w] = rake([9.4, 13.6], [2.6, 21.9]); within.push([Math.sin(a) * x, y, Math.cos(a) * x, l, 0.32, 0.26, 0, 0, 0, t, 0, a - Math.PI / 2], [Math.sin(a) * p, q, Math.cos(a) * p, m, 0.32, 0.26, 0, 0, 0, w, 0, a - Math.PI / 2]) }
  for (let i = 0; i < 24; i++) { const a = ((i + 0.5) / 24) * TAU; within.push([Math.sin(a) * 9.6, 10.9, Math.cos(a) * 9.6, 2.56, 0.56, 0.52, 0, 1, 0, 0, 0, a]) }
  const hung = posts.filter((_, i) => i % 2 === 0).map((a) => [Math.sin(a) * 7.6, 6.4, Math.cos(a) * 7.6])
  const kept = []
  for (let i = 0; i < 40; i++) { const a = ((i + 0.5) / 40) * TAU, s = Math.sin(a); if (Math.abs(s) < 0.36) continue; const r = 11.7 - 0.9 * rnd(i, 4), kind = ['jar', 'bucket', 'jar', 'barrel', 'jar', 'bucket'][i % 6]; kept.push([kind, s * r, 0, Math.cos(a) * r, kind === 'jar' ? 0.9 + 0.8 * rnd(i, 5) : kind === 'barrel' ? 1.3 : 0.6]) }
  return { out, within: [kit.wood(inside, within), ...goods(kit, kept), lanterns(kit, inside, hung, candles)], fires: [[-7.2, -2.0], [7.2, -2.0], [-6.4, 7.6], [6.4, 7.6]], gate: [7.4, R + 5.2] }
}

// ------------------------------------------------ 4. The weaving house: mobile apps
function* weaving(kit, group, candles) {
  const { inside, outside, extra, fade, low, heart } = kit, out = [], L = 16.0, by = builders(kit)
  const hull = (z, b, k = 1) => { const t = Math.abs(z) / L, H = 14.2 + 7.6 * t ** 2.3, W = 13.0 - 1.4 * t * t, y0 = 0.3 + 1.0 * t * t, f = (b * Math.PI) / 2; return [W * k * Math.cos(f) ** 0.86 * (1 - 0.10 * Math.sin(2 * f)), y0 + (H * k - y0) * Math.sin(f) ** 1.08] }
  // The roof is a hull: long planks that lap over each other, with rivets
  const planks = kit.planks()
  group.add(new Mesh(flat(ENDS.map((s) => sheet((a, b) => { const z = (a * 2 - 1) * L * s, [x, y] = hull(z, b); return v(s * x, y, z) }, low ? 20 : 44, low ? 14 : 30, (a, b) => [(a * 2 - 1) * L + s * 3.3, b * 21]))), planks))
  const ROWS = low ? 18 : 29, LONG = low ? 5.4 : 3.6, COLS = Math.round((2 * L) / LONG)
  for (const s of ENDS) for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS + (r % 2); c++) {
    const skin = (u, q, d) => { const z = -s * u, b = clamp(q / 21), [x, y] = hull(z, b), [p, t] = hull(z, Math.min(1, b + 0.004)), [o, w] = hull(z, Math.max(0, b - 0.004)), dx = p - o, dy = t - w, l = Math.hypot(dx, dy); return [s * (x + (dy / l) * d), y - (dx / l) * d, z] }
    const shift = (r % 2) * 0.5, a = -L + (Math.max(0, c - shift) * 2 * L) / COLS, b = -L + (Math.min(COLS, c + 1 - shift) * 2 * L) / COLS
    by.plank.stone(skin, a, b, (r / ROWS) * 21 - 0.04, ((r + 1) / ROWS) * 21, { push: 0.09, lap: 0.055, gap: 0.006, bevel: 0.03, deep: 0.10, worn: 0.5 })
  }
  yield
  // The front: a gable of staves under the hull, warp threads strung over it
  const roofAt = (u) => { let y = 0; for (let b = 0; b <= 1; b += 0.01) { const [x, h] = hull(Z, b, 0.985); if (x >= Math.abs(u)) y = h } return y }, side_ = hull(Z, 0, 0.985)[0] - 0.05
  for (const e of ENDS) { by.wall(front(e), -side_, side_, (u) => Math.max(1.2, roofAt(u) - 0.1), { door: true, windows: [[-8.9, 3.6, 0.28, 0.55, 1], [8.9, 3.6, 0.28, 0.55, 1]] }); out.push([0, 6.98, e * (Z + 0.22), 21.6, 0.40, 0.36, 0, 2, 0]) }
  yield
  group.add(...by.done())
  const outline = (z, k) => { const pts = []; for (let i = 0; i <= 14; i++) { const [x, y] = hull(z, i / 14, k); pts.push([x, y]) } return [[pts[0][0], -0.5], ...pts, ...pts.slice(0, -1).reverse().map(([x, y]) => [-x, y]), [-pts[0][0], -0.5]].reverse() }
  group.add(new Mesh(flat(bothEnds(shape(outline(Z, 0.985)))), kit.staves(`${kit.band(6.75, 0.62)} ${kit.window_('vec2(abs(vUv.x) - 8.9, vUv.y - 3.6)', 0.28, 0.55, 0.9)}`)))
  yield
  const threads = [], N = low ? 26 : 44
  for (const e of ENDS) for (let i = 0; i <= N; i++) { const x = (i / N) * 15.2 - 7.6, top = (() => { let y = 9.6; for (let b = 0; b < 1; b += 0.01) { const [hx, hy] = hull(L - 0.7, b, 0.97); if (hx >= Math.abs(x)) y = hy } return y })(); if (top > 10.2) threads.push(new CylinderGeometry(0.028, 0.028, top - 9.4, 4).translate(x, (top + 9.4) / 2, e * (L - 0.7))) }
  group.add(new Mesh(flat(threads), piece(outside, `bool inner_ = false; float id = floor(vO.x / ${(15.2 / N).toFixed(4)} + .5); base = vec3(.30, .26, .20) * (.6 + .5 * hash(vec3(id, 1., 1.))); rough = .9; float run_ = pow(.5 + .5 * sin(vO.y * .9 - uTime * 1.5 + abs(vO.x) * .55), 18.), woven = step(vO.y, 10.7 + .9 * sin(vO.x * .7)); glow = uTint * (.22 + 1.7 * run_ + uLive); if (woven > .5) { base = uTint * uTint * .2; } ${fade}`, { extra })))
  for (const e of ENDS) {
    out.push([0, 9.35, e * (L - 0.7), 16.6, 0.50, 0.50, 0, 2, 0])
    for (const k of ENDS) out.push([k * 8.2, 4.5, e * (L - 0.7), 0.50, 9.8, 0.50, 1, 1, 1], [k * 11.4, 0.5, 0, 0.5, 0.5, 2 * R + 3, 2, 0, 0])
  }
  // Stems at both ends of the keel, and the edge of the hull
  const stems = []
  for (const e of ENDS) {
    const pts = [v(0, 17.2, e * 9), v(0, 19.6, e * 13), v(0, 22.4, e * 16.4), v(0, 25.4, e * 18.4)]
    for (let i = 0; i <= 13; i++) { const a = i * 0.52, r = 1.75 * Math.exp(-a * 0.15); pts.push(v(0, 27.4 + Math.sin(a - 0.55) * r + 0.1, e * (17.6 - 0.6 + Math.cos(a - 0.55) * r * 1.0))) }
    stems.push(tapered(new CatmullRomCurve3(pts), low ? 60 : 120, 10, (t) => 0.52 * (1 - 0.60 * t) + (t > 0.97 ? 0.16 : 0)))
    for (const k of ENDS) { const rim = []; for (let i = 0; i <= 16; i++) { const [x, y] = hull(L, i / 16, 1.005); rim.push(v(k * x, i ? y : -0.4, e * (L + 0.05))) } stems.push(tapered(new CatmullRomCurve3(rim), low ? 40 : 80, 8, () => 0.36)) }
  }
  yield
  const keel = []
  for (let i = 0; i <= 12; i++) { const z = -10 + (i / 12) * 20; keel.push(v(0, hull(z, 1)[1] + 0.10, z)) }
  group.add(kit.curls(flat([...stems, tapered(new CatmullRomCurve3(keel), 40, 8, () => 0.34)])))
  // Banners beside the door
  group.add(cloth(kit, outside, ENDS.flatMap((e) => ENDS.map((k) => [k * 6.2, 5.9, e * (L - 0.25), e > 0 ? 0 : Math.PI, 1.18]))))
  // Inside: the ribs of the ship, skeins of dyed wool, lengths of cloth
  const ribs = []
  for (let i = 0; i <= 8; i++) { const z = -12 + i * 3, pts = []; for (let j = 0; j <= 24; j++) { const b = j / 12, k = b <= 1 ? 1 : -1, [x, y] = hull(z, b <= 1 ? b : 2 - b, 0.965); pts.push(v(k * x, y, z)) } ribs.push(tapered(new CatmullRomCurve3(pts), low ? 40 : 80, 6, () => 0.26)) }
  const rib = new Mesh(flat(ribs), piece(inside, `bool inner_ = true; oak(vO * .9, vec3(.3, .9, 0.), close, N, base, rough); base *= .9; ${heart}`, { extra }))
  yield
  const poles = [], skeins = []
  for (const k of ENDS) for (const z of [-7.5, -1.5, 4.5, 10.5]) { poles.push([k * 7.6, 7.2, z, 5.2, 0.14, 0.14, 0, 0, 0]); for (let i = 0; i < 6; i++) skeins.push([k * (5.5 + i * 0.84), 7.1, z, rnd(i + z, k + 3)]) }
  for (const z of [-9, -3, 3, 9]) poles.push([0, 11.2, z, 13.4, 0.42, 0.42, 0, 1, 0])
  const wool = many(flat([new TorusGeometry(0.17, 0.12, 8, 16).scale(1, 3.4, 0.8).translate(0, -0.62, 0), new TorusGeometry(0.16, 0.07, 6, 14).scale(0.9, 3.6, 0.8).translate(0.03, -0.66, 0.08)]), piece(inside, `bool inner_ = true; vec3 dye = vT.x < .25 ? uTint * uTint * .30 : vT.x < .5 ? vec3(.165, .034, .022) : vT.x < .75 ? vec3(.36, .28, .17) : vec3(.040, .070, .110); float th = abs(sin((vUv.y * 30. + vUv.x * 6.) * 3.)); base = dye * (.45 + .7 * th); N = normalize(N + vec3(th - .5, 0., .5 - th) * .35); rough = .95; ao = .5 + .5 * th; ${heart}`, { extra }), skeins.length)
  skeins.forEach(([x, y, z, r], i) => { wool.userData.tone(i, r, 0, 0, 0); wool.userData.put(i, (o) => { o.position.set(x, y, z); o.rotation.y = r * 3; o.scale.setScalar(0.85 + 0.4 * r) }) })
  const kept = ENDS.flatMap((k) => [-9.6, -5.6, -4.4, 0.4, 1.7, 5.2, 9.0, 10.2].map((z, i) => ['basket', k * (8.6 + 0.8 * rnd(i, k + 4)), 0, z, 0.8 + 0.5 * rnd(i, 6)]).concat([['barrel', k * 9.0, 0, 11.7, 1.2], ['jar', k * 9.4, 0, 3.4, 0.9]]))
  // Looms along both sides, a cloth half done on each
  const looms = []
  for (const k of ENDS) for (const z of [-7.6, -1.5, 7.1]) { for (const e of ENDS) poles.push([k * 9.7, 1.5, z + e * 1.15, 0.18, 3.0, 0.18, 1, 0, 0, 0]); poles.push([k * 9.7, 2.9, z, 0.22, 0.22, 2.7, 2, 1, 0], [k * 9.7, 0.55, z, 0.16, 0.16, 2.4, 2, 0, 0]); looms.push([k * 9.7, 0.62, z, k > 0 ? -Math.PI / 2 : Math.PI / 2, 0.45]) }
  const hung = ENDS.flatMap((k) => [-4.5, 1.5, 7.5].map((z) => [k * 4.0, 6.7, z]))
  return { out, within: [rib, kit.wood(inside, poles), ...goods(kit, kept), cloth(kit, inside, looms, 4.6, 4.9), wool, lanterns(kit, inside, hung, candles), cloth(kit, inside, ENDS.map((k) => [k * 5.6, 4.35, R - 0.1, Math.PI]))], fires: [[-7.4, -2.2], [7.4, -2.2], [-7.0, 6.6], [7.0, 6.6]], gate: [10.6, L + 2.2], board: { boardY: 8.35, boardZ: L - 0.24 } }
}

// shared, carved: light and carvings. tint: the colour of the job. index: which house.
export function* createHouse(shared, carved, tint, index, low) {
  const group = new Group(), kit = workshop(shared, carved, tint, index, low), candles = []
  const made = yield* [council, counting, wellhouse, weaving][index % 4](kit, group, candles)
  const spots = ground(kit, group, { tint, wide: [1, 1.05, 1.08, 1.06][index % 4] })
  yield
  const { doors, bowls } = doorways(kit, group, made.out, made.board)
  group.add(kit.wood(kit.outside, made.out))
  const [gx, gz] = made.gate ?? [7.4, R + 3.4], fires = made.fires.map(([x, z]) => v(x, 2.4, z)), gate = [v(-gx, 2.0, -gz), v(gx, 2.0, -gz)]
  const halls = [...spots, ...made.within, bowls(kit.inside, fires, 0.03)]
  for (const m of halls) m.name = 'hall'
  group.add(...halls, bowls(kit.outside, gate, -0.45))
  group.traverse((o) => { o.frustumCulled = false })
  const { base, inside, outside } = kit
  if (!index) outside.uBurn.value = 11

  return {
    group, fires, gate, candles, halls, base, inside,
    settle() { // once the house stands where it belongs
      group.updateMatrixWorld()
      fires.slice(0, 2).forEach((p, i) => group.localToWorld(inside.uFire.value[i].copy(p)))
      gate.forEach((p, i) => group.localToWorld(outside.uFire.value[i].copy(p)))
      group.localToWorld(base.uHeart.value.set(0, 3.8, 0))
    },
    // u: how far the visitor is from the middle, along the road. live: something was touched.
    // air: somebody flies, so both doors open for them.
    tick(dt, u, live, still, time, air) {
      base.uLive.value += (live - base.uLive.value) * Math.min(1, dt * 3)
      if (!still) made.tick?.(time)
      const open = air ? [-1, 1].map((e) => 0.08 + 1.64 * ease((58 - Math.abs(u - e * R)) / 26)) : [0.10 + 1.62 * ease((u + 60) / 34), 0.05 + 1.65 * ease((u + 4) / 10)]
      doors.forEach((pair, d) => pair.forEach(({ hinge, k }) => { hinge.rotation.y = k * open[d] * (d ? -1 : 1) * -1 }))
      const near = Math.abs(u) < 62
      for (const m of halls) m.visible = near
    },
  }
}
