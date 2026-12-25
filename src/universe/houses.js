import { AdditiveBlending, CatmullRomCurve3, CylinderGeometry, DoubleSide, Group, Mesh, PlaneGeometry, ShaderMaterial, Shape, Path, SphereGeometry, TorusGeometry, Vector2 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { noise } from './glsl'
import { curl, flat, gabled, hipped, lathe, rake, round, sheet, tapered, wallOf, wallShape, workshop } from './housekit'
import { beam, ease, many, piece, rnd, TAU, v } from './kit'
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
const edge = (list, line, at, w, k, thick = 0.2) => { for (let i = 0; i < line.length - 1; i++) { const [x, y, l, a] = rake([k * line[i][0], line[i][1]], [k * line[i + 1][0], line[i + 1][1]]); list.push([x, y + 0.02, at, l + 0.16, w, thick, 0, 1, 0, a]) } }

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
  const roots = [[0.5, 1], [1.45, 0.85], [2.5, 1.1], [3.7, 0.95], [4.6, 1], [5.65, 1.05]].map(([a0, k], i) => { const a = a0 + index * 0.4, p = (r, y, t = 0) => v(Math.sin(a + t) * r * wide, y, Math.cos(a + t) * r * wide); return limb([p(20.6, 0.3, 0.16), p(19.9, -1.6, 0.10), p(17.4, -5.6, 0.02), p(12.6, -10.6, -0.10), p(8.2, -16.5, -0.32), p(5.2, -24, -0.6), p(3.2, -33 * k, -1.0)], 0.35, 1.6, { along: n(70), around: n(12), seed: i * 3.1 + 2 + index, ribs: 4 }) })
  group.add(island, new Mesh(mergeGeometries(roots), barkMaterial(outside, low, v(0.36, 0.95, 1.55))))

  // The floor, in four kinds
  const boards = /* glsl */ `float b = vO.x / .56, id = floor(b), cut_ = vO.z / 4.2 + hash(vec3(id, 1., 1.)) * 3.; vec3 seed = vec3(id, floor(cut_), uWhich); oak(vec3(vO.x, hash(seed) * 9., vO.z) * .85, vec3(0., 0., 1.), close, N, base, rough); base *= .55 + .6 * hash(seed); float gap = max(smoothstep(.465, .495, abs(fract(b) - .5)), smoothstep(.494, .499, abs(fract(cut_) - .5))); base *= 1. - .8 * gap; ao = 1. - .5 * gap; rough = mix(rough, .42, .45 * smoothstep(.4, .7, fbm3(vO * .9)));
    vec2 nail = vec2(fract(b) - .5, (abs(fract(cut_) - .5) - .47) * 4.2); if (length(vec2((abs(nail.x) - .30) * .56, nail.y)) < .028) iron(vO * 3., N, base, rough, metal);`
  const wool = (inX, inZ, half, when) => /* glsl */ `if (${when}) { float w_ = abs(${inX}), th = vnoise(vec3(vO.x * 70., 1., vO.z * 34.)), e = ${half} - w_; vec2 k = vec2(${inX}, ${inZ}) / 1.12; float dia = abs(fract(k.x + .5) - .5) + abs(fract(k.y) - .5), z_ = abs(fract(${inZ} * 1.6) - .5) * .32; vec3 red = vec3(.115, .020, .014), dark = vec3(.018, .015, .014), wool_ = vec3(.33, .27, .19), own = uTint * uTint * .20; base = dia < .20 ? own : dia < .27 ? wool_ : dia < .42 ? red : dark; if (e < .52) base = e < .06 ? wool_ : e < .12 ? dark : e < .20 + z_ ? own : e < .28 + z_ ? wool_ : e > .47 ? wool_ : red; base *= .62 + .7 * th; N = normalize(F + (X * (th - .5) + Z * (vnoise(vec3(vO.x * 70., 4., vO.z * 34.)) - .5)) * .5); rough = .95; metal = 0.; ao = 1.; }`
  const circle = /* glsl */ `if (r < 5.3) { N = F; float ring = r < 4.42 ? 0. : 1., n = ring < .5 ? 22. : 26., s = a / 6.28318 * n; float q = hash(vec3(floor(s), ring, 4.)); rock(vO * .9 + q * 7., .6, N, base, rough); N = normalize(mix(F, N, .45)); base *= .55 + .65 * q; float j = min(min(fract(s), 1. - fract(s)) * 6.28318 * r / n, abs(r - 4.42)); j = min(j, 5.3 - r); base *= 1. - .75 * smoothstep(.05, .015, j); rough = .55 + .2 * q; metal = 0.; ao = 1.; if (ring > .5) { float cut = smoothstep(.075, .04, rune(vec2((fract(s) - .5) * 1.4, (r - 4.86) / .62), floor(s) + uWhich * 31.)); base *= 1. - .7 * cut; glow = uTint * cut * (.10 + .5 * pow(.5 + .5 * sin(uTime * .7 - floor(s) * .48), 5.) + 1.4 * uLive); } }`
  const flags = /* glsl */ `vec2 g = vO.xz / 1.9 + .5, c = floor(g), f_ = abs(fract(g) - .5); float id = hash(vec3(c, 5.)), dark = mod(c.x + c.y, 2.); rock(vO * .8 + id * 7., .4, N, base, rough); N = normalize(mix(F, N, .20)); base *= mix(vec3(.62, .72, .68), vec3(.20, .24, .23), dark) * (.8 + .5 * id); rough = .26 + .30 * smoothstep(.35, .7, fbm3(vO * 1.1)); float j = max(f_.x, f_.y); base *= 1. - .7 * smoothstep(.484, .496, j); float inlay = max(smoothstep(.06, .04, abs(abs(vO.x) - 2.85)), smoothstep(.06, .04, abs(abs(abs(vO.x) - 2.85) - .22) + .03)) * step(5.3, r); if (inlay > .02) { vec3 b2; float r2, m2; vec3 N2 = F; bronze(vO * 1.2, .9, N2, b2, r2, m2); base = mix(base, b2, inlay); rough = mix(rough, r2, inlay); metal = m2 * inlay; }`
  const radial = /* glsl */ `float ring = floor(r / 1.7), n = 6. + ring * 6., s = a / 6.28318 * n + ring * .5, id = hash(vec3(floor(s), ring, 4.)); rock(vO * .8 + id * 7., .5, N, base, rough); N = normalize(mix(F, N, .16)); base *= vec3(.42, .50, .58) * (.6 + .7 * id); rough = .16 + .34 * smoothstep(.35, .7, fbm3(vO * .8)); float j = min(min(fract(s), 1. - fract(s)) * 6.28318 * r / n, min(fract(r / 1.7), 1. - fract(r / 1.7)) * 1.7); base *= 1. - .7 * smoothstep(.05, .015, j);
    float ch = abs(fract(a / 6.28318 * 8. + .5) - .5) / 8. * 6.28318 * r; if (ch < .30 && r > 3.3 && r < 12.4) { float wave = vnoise(vec3(vO.xz * 5., uTime * .6 + r)) , run_ = pow(.5 + .5 * sin(r * 1.5 + uTime * 2.4), 6.); N = normalize(F + (X * (wave - .5) + Z * (vnoise(vec3(vO.zx * 5., uTime * .6)) - .5)) * .35); base = vec3(.004, .010, .014); rough = .05; glow = uTint * smoothstep(.30, .10, ch) * (.05 + .45 * run_ * wave + .5 * uLive * run_); ao = 1.; } else if (ch < .42 && r > 3.3 && r < 12.5) { bronze(vO * 1.2, .5, N, base, rough, metal); }`
  const kinds = [`${boards} ${wool('vO.x', 'vO.z', '1.9', 'abs(vO.x) < 1.9 && r > 5.5')} ${circle}`, `${flags} ${circle}`, `if (r > 13.25 && abs(vO.x) > 3.2) discard; ${radial}`, `${boards} ${wool('(abs(vO.x) - 5.4)', 'vO.z', '1.5', 'abs(abs(vO.x) - 5.4) < 1.5')} ${wool('(r - 4.6)', '(a * 5.35)', '1.1', 'abs(r - 4.6) < 1.1')}`]
  const floor = new Mesh(new PlaneGeometry(26.4, 2 * R + 0.7).rotateX(-Math.PI / 2), piece(inside, `bool inner_ = true; float r = length(vO.xz), a = atan(vO.x, vO.z); vec3 X = normalize(mat3(modelMatrix) * vec3(1., 0., 0.)), Z = normalize(mat3(modelMatrix) * vec3(0., 0., 1.)), F = N; if (abs(vO.x) > ${[11.6, 11.0, 13.3, 12.4][index].toFixed(1)}) discard; ${kinds[index]} ao *= mix(.55, 1., smoothstep(12.2, 9., abs(vO.x))); ${heart}`, { extra }))
  floor.position.y = 0.03
  const dais = new Mesh(lathe([[0, 0.62], [2.30, 0.62], [2.38, 0.55], [2.38, 0.42], [2.84, 0.40], [2.90, 0.34], [2.90, 0.22], [3.36, 0.20], [3.42, 0.13], [3.42, 0]], n(110)), piece(inside, `float r = length(vO.xz), a = atan(vO.x, vO.z); bool inner_ = true; vec3 Tt = normalize(mat3(modelMatrix) * vec3(vO.z, 0., -vO.x)); rock(vO * 1.1, .7, N, base, rough); base *= .85; float up_ = step(.7, normalize(vN).y); float s = a / 6.28318 * 30. + r * 3.; base *= mix(1., .82 + .3 * hash(vec3(floor(s), floor(r * 2.), 1.)), up_); if (up_ > .5 && r > 1.72 && r < 2.14) { float q = a / 6.28318 * 24., cut = smoothstep(.075, .04, rune(vec2((fract(q) - .5) * 1.15, (r - 1.93) / .40), floor(q) + uWhich * 40.)); base *= 1. - .7 * cut; glow = uTint * cut * (.16 + .5 * pow(.5 + .5 * sin(uTime * .9 - floor(q) * .5), 4.) + 1.2 * uLive); } ${heart}`, { extra }))
  // Light from the roof that falls onto the middle
  const shaft = new Mesh(new CylinderGeometry(1.3, 3.4, 18, 40, 1, true).translate(0, 9.2, 0), new ShaderMaterial({
    uniforms: { ...kit.base, uTint: { value: tint } }, side: DoubleSide, transparent: true, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
    vertexShader: 'varying vec3 vO, vP, vN; void main() { vO = position; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vO, vP, vN; uniform float uTime, uLive; uniform vec3 uTint; ${noise} void main() { float f = abs(dot(normalize(vN), normalize(cameraPosition - vP))), h = vO.y / 18.; float dust = fbm3(vec3(vO.x * .7 + uTime * .08, vO.y * .35 - uTime * .12, vO.z * .7)); gl_FragColor = vec4(mix(uTint, vec3(1., .88, .70), .6) * pow(f, 2.2) * dust * dust * (.10 + .8 * uLive) * smoothstep(.0, .12, h), 0.); }`,
  }))
  return [floor, dais, shaft]
}

// Two doorways: oak leaves with ironwork, wide carved posts, the sign over them.
function doorways(kit, group, out, { boardZ = Z + 0.23, boardY = 7.95, gilt = 2 } = {}) {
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
export function shields(kit, spots) {
  const { inside, extra, heart, low } = kit
  const m = many(lathe([[0, 0.26], [0.13, 0.25], [0.24, 0.16], [0.26, 0.10], [0.60, 0.075], [0.90, 0.03], [0.97, 0.05], [1.0, 0.0], [0.97, -0.04], [0, -0.04]], low ? 22 : 44), piece(inside, /* glsl */ `bool inner_ = true; float r = length(vO.xz), a = atan(vO.x, vO.z), k = floor(vT.y * 4.); if (r < .27 || r > .93) { iron(vO * 3. + vT.x, N, base, rough, metal); base *= 1.3; } else { oak(vO * 1.4 + vT.x * 9., vec3(1., 0., 0.), close, N, base, rough); float s = k < 1. ? step(.5, fract(a / 6.28318 * 4.)) : k < 2. ? step(.5, fract(a / 6.28318 * 3. + r * .55)) : k < 3. ? step(.58, r) : step(abs(vO.x), .20) + step(abs(vO.z), .20); vec3 paint = mix(uTint * uTint * .22, vec3(.115, .030, .020), step(.5, vT.x)); base = mix(base * .85, paint * (.5 + .9 * vnoise(vO * vec3(5., 5., 40.))), .85 * clamp(s, 0., 1.) * smoothstep(.72, .40, fbm3(vO * 5. + vT.x * 4.))); base *= smoothstep(.5, .47, abs(fract(vO.z / .27) - .5)); } ${heart}`, { extra }), spots.length)
  // k: on the left or the right wall. turn: any other way, seen from the front.
  spots.forEach(([x, y, z, k, turn, size = 0.92], i) => { m.userData.tone(i, rnd(i, 2), rnd(i, 5), 0, 0); m.userData.put(i, (o) => { o.position.set(x, y, z); if (turn === undefined) o.rotation.set(0, 0, (k * Math.PI) / 2); else o.rotation.set(Math.PI / 2, turn, 0, 'YXZ'); o.scale.setScalar(size) }) })
  return m
}
// Woven cloth. spots: [x, y, z, turn, scale]
function cloth(kit, u, spots, w = 2.5, h = 4.9) {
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
function porch(out, e, far = 3.7) {
  for (const k of ENDS) { edge(out, HOOD, e * (R + far + 0.4), 0.46, k); out.push([k * 4.45, 3.1, e * (R + far), 0.52, 6.6, 0.52, 1, 1, 1], [k * 4.45, 6.35, e * (R + far - 1.6), 0.34, 0.40, 4.0, 2, 0, 0]) }
  out.push([0, 6.5, e * (R + far), 9.7, 0.46, 0.46, 0, 1, 0])
}
function council(kit, group, candles) {
  const { inside, extra, heart, low, lit } = kit, out = [], within = [], NAVE = 6.6, SIDE = 11.6
  const tiles = kit.tiles()
  group.add(new Mesh(gabled(MAIN, -R - 2.1, R + 2.1), tiles), new Mesh(gabled(AISLE, -R - 1.4, R + 1.4), tiles), new Mesh(flat(ENDS.map((e) => hood(e, R + 0.3, R + 4.1))), tiles), new Mesh(hipped([[3.7, 20.0], [3.0, 20.9], [2.1, 22.4], [1.35, 24.2], [0.92, 26.0], [0.58, 28.6], [0.05, 33.4]]), tiles))
  const rose = /* glsl */ `{ vec2 q = vec2(vUv.x, vUv.y - 14.6); float r = length(q), an = atan(q.x, q.y); if (r < 1.95) { float petal = cos(an * 3.) * .5 + .5, hole = max(r - 1.42 + .12 * (1. - petal), .16 - r + .22 * (1. - petal)), bar = abs(fract(an / 6.28318 * 6. + .5) - .5) * r * 1.05; hole = max(hole, .10 - bar); N = F; if (hole < 0.) { glow = ${lit} * (inner_ ? .12 : 1.35) * smoothstep(.0, -.10, hole) * (.8 + .5 * fbm3(vec3(q * 1.6, uTime * .25))); base *= .1; metal = 0.; } else { bronze(vec3(vUv, 0.), .75, N, base, rough, metal); ao = 1.; if (r > 1.51) { vec4 b = relief(uBraid, vec2((r - 1.50) / .42, an * 2.2), normalize(H * q.x + vec3(0., q.y, 0.)), normalize(H * q.y - vec3(0., q.x, 0.)), 1.8, N); base *= .3 + b.b; ao = .4 + .6 * b.b; } } } }`
  group.add(new Mesh(flat(bothEnds(shape([[-SIDE, -0.4], [-SIDE, 5.7], [-7.6, 9.2], [-7.6, 11.6], [0, 20.3], [7.6, 11.6], [7.6, 9.2], [SIDE, 5.7], [SIDE, -0.4]]))), kit.staves(`${kit.band(6.75, 0.62)} ${kit.band(11.9, 0.60)} ${rose} ${kit.window_('vec2(abs(vUv.x) - 5.6, vUv.y - 9.)', 0.26, 0.42, 0.95)} ${kit.window_('vec2(abs(vUv.x) - 9.6, vUv.y - 4.15)', 0.26, 0.42, 0.95)}`)))
  group.add(new Mesh(flat(ENDS.flatMap((k) => [wallOf(2 * R + 0.7, -0.4, 5.9).rotateY((k * Math.PI) / 2).translate(k * SIDE, 0, 0), wallOf(2 * R + 0.7, 8.8, 11.8).rotateY((k * Math.PI) / 2).translate(k * 7.55, 0, 0)]).concat([0, 1, 2, 3].map((k) => wallOf(5, 16, 21).translate(0, 0, 2.5).rotateY((k * TAU) / 4)))), kit.staves(`if (vUv.y < 6.5) { ${kit.band(3.1, 0.62)} } else if (vUv.y < 14.) ${kit.window_('vec2(mod(vUv.x + 1.85, 3.7) - 1.85, vUv.y - 10.35)', 0.30, 0.36)} else ${kit.window_('vec2(mod(vUv.x + .75, 1.5) - .75, vUv.y - 19.1)', 0.26, 0.42, 1.1)}`)))
  for (const e of ENDS) {
    for (const k of ENDS) { edge(out, MAIN, e * (R + 2.1), 0.74, k); edge(out, AISLE, e * (R + 1.4), 0.50, k); out.push([k * (SIDE + 0.05), 2.7, e * Z, 0.80, 6.3, 0.80, 1, 1, 1], [k * 7.6, 5.6, e * (Z + 0.16), 0.56, 12, 0.36, 1, 1, 0], [k * 13.15, 4.66, 0, 0.26, 0.34, 2 * R + 2.9, 2, 0, 0]) }
    porch(out, e)
  }
  for (const k of ENDS) for (let i = 0; i < 6; i++) out.push([k * (SIDE + 0.12), 2.6, -9.75 + i * 3.9, 0.42, 6.0, 0.46, 1, 0, 0])
  out.push([0, 20.72, 0, 0.42, 0.52, 2 * R + 4.3, 2, 1, 0])
  const slope = Math.atan2(2.6, 2.2)
  group.add(kit.curls(flat(ENDS.flatMap((e) => ENDS.flatMap((k) => [curl(slope, 2.3, 0.92, 0.34, low).scale(k, 1, 1).translate(0, 20.75, e * (R + 2.05)), curl(Math.atan2(1.6, 1.6), 1.1, 0.50, 0.20, low).scale(k, 1, 1).translate(0, 11.2, e * (R + 4.0))])))))
  // Inside: two rows of columns, plates, cross beams, rafters, long benches
  const zs = [-11, -7.4, -3.7, 0, 3.7, 7.4, 11]
  for (const k of ENDS) {
    within.push([k * NAVE, 10.45, 0, 0.60, 0.62, 2 * R, 2, 1, 0], [k * 9.9, 0.62, 0, 1.7, 0.16, 2 * R - 1, 2, 0, 0], [k * 9.1, 0.32, 0, 0.14, 0.60, 2 * R - 1, 2, 1, 0], [k * 11.2, 6.0, 0, 0.36, 0.36, 2 * R, 2, 0, 0])
    for (const z of zs) { const [x, y, l, a] = rake([k * 8.6, 10.4], [0, 20.1]); within.push([x, y, z, l, 0.42, 0.34, 0, 0, 0, a]); const [p, q, m, b] = rake([k * 11.4, 5.7], [k * 7.0, 9.4]); within.push([p, q, z, m, 0.34, 0.30, 0, 0, 0, b]) }
  }
  for (const z of zs) { if (z) within.push([0, 10.5, z, 2 * NAVE, 0.62, 0.50, 0, 1, 0]); within.push([0, 15.6, z, 8.2, 0.38, 0.32, 0, 0, 0]) }
  const n = low ? 14 : 28, columns = many(lathe([[0, 10.2], [0.74, 10.2], [0.78, 9.95], [0.60, 9.75], [0.52, 9.35], [0.40, 9.10], [0.44, 9.0], [0.44, 8.86], [0.38, 8.78], [0.42, 1.25], [0.52, 1.15], [0.52, 0.98], [0.46, 0.90], [0.66, 0.42], [0.72, 0.36], [0.72, 0]], n), kit.turned(/* glsl */ `if (h > 1.3 && h < 3.9) { vec4 b = relief(uBraid, vec2(fract(turn_ * 3.), h / 1.18), Tt, vec3(0., 1., 0.), 1.9, N); base *= .32 + .95 * b.b; ao = .42 + .58 * b.b; } else if (h > 4.1 && h < 8.6) { float g_ = abs(fract(turn_ * 14.) - .5); base *= 1. - .55 * smoothstep(.36, .48, g_); ao = 1. - .4 * smoothstep(.36, .48, g_); }
    if ((h > 3.9 && h < 4.1) || (h > .88 && h < 1.18) || (h > 8.80 && h < 9.05)) { bronze(vO * 1.4, .7, N, base, rough, metal); ao = 1.; } if (h > 9.1 && h < 9.95) { float q = turn_ * 8., cut = smoothstep(.09, .05, rune(vec2((fract(q) - .5) * .9, (h - 9.5) / .8), floor(q) + uWhich * 9. + vT.x * 40.)); base *= 1. - .6 * cut; glow = uTint * cut * (.08 + 1.2 * uLive); }`), zs.length * 2)
  const knees = many(new TorusGeometry(1.5, 0.17, 5, low ? 10 : 20, Math.PI / 2), piece(inside, `bool inner_ = true; oak(vO + vT.x * 9., vec3(.7, .7, 0.), close, N, base, rough); base *= .7 + .4 * vT.x; ${heart}`, { extra }), zs.length * 4)
  zs.forEach((z, i) => ENDS.forEach((k, j) => {
    const c = i * 2 + j
    columns.userData.tone(c, rnd(c, 1), 0, 0, 0)
    columns.userData.put(c, (o) => o.position.set(k * NAVE, 0, z))
    for (let e = 0; e < 2; e++) { const q = c * 2 + e; knees.userData.tone(q, rnd(q, 3), 0, 0, 0); knees.userData.put(q, (o) => { o.position.set(k * NAVE, 8.6, z + (e ? 1.82 : -1.82)); o.rotation.y = e ? Math.PI / 2 : -Math.PI / 2; o.scale.set(1, 1, 1.2); if (Math.abs(z + (e ? 1.8 : -1.8)) > R) o.scale.setScalar(0.0001) }) }
  }))
  // The ring of candles over the middle
  const ring = new Mesh(flat([new TorusGeometry(2.15, 0.055, 6, low ? 40 : 80).rotateX(Math.PI / 2), new TorusGeometry(2.15, 0.030, 6, low ? 40 : 80).rotateX(Math.PI / 2).translate(0, 0.30, 0), ...Array.from({ length: 4 }, (_, k) => new CylinderGeometry(0.018, 0.018, 4.6, 5).rotateZ(Math.atan2(2.1, 4.1)).translate(1.05, 2.3, 0).rotateY((k * TAU) / 4)), ...Array.from({ length: 12 }, (_, k) => new CylinderGeometry(0.115, 0.05, 0.09, 10).translate(2.15, 0.35, 0).rotateY((k * TAU) / 12)), ...Array.from({ length: 12 }, (_, k) => new CylinderGeometry(0.048, 0.052, 0.34, 8).translate(2.15, 0.54, 0).rotateY((k * TAU) / 12))]), piece(inside, `bool inner_ = true; iron(vO * 2., N, base, rough, metal); base *= 1.2; float r = length(vO.xz); if (vO.y > .37 && vO.y < .73 && abs(r - 2.15) < .06) { base = vec3(.50, .40, .24); metal = 0.; rough = .6; glow = vec3(1., .5, .16) * smoothstep(.52, .72, vO.y) * (.7 + .6 * uLive); } ${heart}`, { extra }))
  ring.position.y = 6.15
  for (let k = 0; k < 12; k++) { const a = (k * TAU) / 12; candles.push([Math.cos(a) * 2.15, 6.85, -Math.sin(a) * 2.15, 0.17]) }
  const disc = []
  for (let i = 0; i < 12; i++) { const k = i % 2 ? 1 : -1; disc.push([k * 11.45, 3.5 + 0.12 * rnd(i, 8), -9.2 + Math.floor(i / 2) * 3.7, k]) }
  return { out, within: [kit.wood(inside, within), columns, knees, ring, shields(kit, disc), cloth(kit, inside, ENDS.map((k) => [k * 5.0, 4.35, R - 0.1, Math.PI]))], fires: [[-NAVE, -1.85], [NAVE, -1.85], [-NAVE, 5.55], [NAVE, 5.55]] }
}

// ---------------------------------------- 2. The counting house: business systems
function counting(kit, group, candles) {
  const { inside, outside, low } = kit, out = [], within = [], X = 11.0
  const one = [[15.0, 12.2], [13.4, 13.0], [11.4, 14.8], [9.3, 17.3]], two = [[11.6, 20.6], [10.0, 21.4], [8.0, 23.2], [6.0, 25.8]], top = [[8.0, 28.0], [6.6, 28.8], [4.6, 31.0], [2.8, 34.2], [1.3, 38.0], [0.1, 42.6]]
  group.add(new Mesh(flat([hipped(one, 2.0), hipped(two, 1.4), hipped(top, 0.3)]), kit.tiles({ row: 0.62, col: 0.52, more: 1.5 })))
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
  const hung = []
  for (const k of ENDS) for (const z of [-4.2, 2.2, 8.6]) hung.push([k * 5.6, 5.9, z])
  return {
    out, within: [kit.wood(inside, within), lanterns(kit, inside, hung, candles), cloth(kit, inside, ENDS.map((k) => [k * 5.25, 3.55, R - 0.1, Math.PI, 0.78]))], fires: [[-6.0, -2.4], [6.0, -2.4], [-6.0, 9.4], [6.0, 9.4]], gate: [8.2, R + 4.6], board: { boardY: 10.45, boardZ: 14.72 },
    tick(time) { arm.rotation.z = 0.10 * Math.sin(time * 0.55); scale.rotation.y = 0.35 * Math.sin(time * 0.13) },
  }
}

// ------------------------------------------------------ 3. The well house: backend
function wellhouse(kit, group, candles) {
  const { inside, outside, low } = kit, out = [], within = [], n = (x) => Math.round(x * (low ? 0.6 : 1)), gap = 0.325
  const low_ = [[18.6, 4.5], [17.0, 5.2], [14.8, 6.7], [12.2, 8.9], [9.2, 11.6]], high = [[11.4, 13.3], [10.0, 14.1], [7.6, 16.2], [4.9, 19.4], [2.8, 22.6]], cap = [[4.3, 25.6], [3.3, 26.2], [1.9, 28.0], [0.75, 30.6], [0.05, 33.6]]
  const tiles = kit.tiles({ row: 0.56, col: 0.50 })
  group.add(new Mesh(flat([round(low_, n(112)), round(high, n(84)), round(cap, n(48)), ...ENDS.map((e) => hood(e, R - 2.6, R + 4.1))]), tiles))
  group.add(new Mesh(flat([0, 1].map((k) => round([[Z, -0.5], [Z, 7.6]], n(60), k * Math.PI + gap, Math.PI - 2 * gap)).concat([round([[9.3, 11.0], [9.3, 14.2]], n(84))])), kit.staves(`if (abs(vUv.y - 3.1) < 1.) { ${kit.band(3.6, 0.62)} } ${kit.window_('vec2(mod(vUv.x + 1.3, 2.6) - 1.3, vUv.y - 5.9)', 0.24, 0.40, 0.9)}`)))
  group.add(new Mesh(flat([...bothEnds(shape([[-4.5, -0.5], [-4.5, 6.4], [0, 10.9], [4.5, 6.4], [4.5, -0.5]])), ...ENDS.flatMap((k) => ENDS.map((e) => wallOf(1.6, -0.5, 6.8).rotateY((k * Math.PI) / 2).translate(k * 4.45, 0, e * 12.75)))]), kit.staves(kit.band(6.75, 0.5))))
  for (const e of ENDS) porch(out, e)
  // Posts all the way round, that carry the lower roof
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
  return { out, within: [kit.wood(inside, within), lanterns(kit, inside, hung, candles)], fires: [[-7.2, -2.0], [7.2, -2.0], [-6.4, 7.6], [6.4, 7.6]], gate: [7.4, R + 5.2] }
}

// ------------------------------------------------ 4. The weaving house: mobile apps
function weaving(kit, group, candles) {
  const { inside, outside, extra, fade, low, heart } = kit, out = [], L = 16.0
  const hull = (z, b, k = 1) => { const t = Math.abs(z) / L, H = 14.2 + 7.6 * t ** 2.3, W = 13.0 - 1.4 * t * t, y0 = 0.3 + 1.0 * t * t, f = (b * Math.PI) / 2; return [W * k * Math.cos(f) ** 0.86 * (1 - 0.10 * Math.sin(2 * f)), y0 + (H * k - y0) * Math.sin(f) ** 1.08] }
  // The roof is a hull: long planks that lap over each other, with rivets
  const planks = kit.planks()
  group.add(new Mesh(flat(ENDS.map((s) => sheet((a, b) => { const z = (a * 2 - 1) * L * s, [x, y] = hull(z, b); return v(s * x, y, z) }, low ? 20 : 44, low ? 14 : 30, (a, b) => [(a * 2 - 1) * L + s * 3.3, b * 21]))), planks))
  // The front: a gable of staves under the hull, warp threads strung over it
  const outline = (z, k) => { const pts = []; for (let i = 0; i <= 14; i++) { const [x, y] = hull(z, i / 14, k); pts.push([x, y]) } return [[pts[0][0], -0.5], ...pts, ...pts.slice(0, -1).reverse().map(([x, y]) => [-x, y]), [-pts[0][0], -0.5]].reverse() }
  group.add(new Mesh(flat(bothEnds(shape(outline(Z, 0.985)))), kit.staves(`${kit.band(6.75, 0.62)} ${kit.window_('vec2(abs(vUv.x) - 8.9, vUv.y - 3.6)', 0.28, 0.55, 0.9)}`)))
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
  const keel = []
  for (let i = 0; i <= 12; i++) { const z = -10 + (i / 12) * 20; keel.push(v(0, hull(z, 1)[1] + 0.10, z)) }
  group.add(kit.curls(flat([...stems, tapered(new CatmullRomCurve3(keel), 40, 8, () => 0.34)])))
  // Banners beside the door
  group.add(cloth(kit, outside, ENDS.flatMap((e) => ENDS.map((k) => [k * 6.2, 5.9, e * (L - 0.25), e > 0 ? 0 : Math.PI, 1.18]))))
  // Inside: the ribs of the ship, skeins of dyed wool, lengths of cloth
  const ribs = []
  for (let i = 0; i <= 8; i++) { const z = -12 + i * 3, pts = []; for (let j = 0; j <= 24; j++) { const b = j / 12, k = b <= 1 ? 1 : -1, [x, y] = hull(z, b <= 1 ? b : 2 - b, 0.965); pts.push(v(k * x, y, z)) } ribs.push(tapered(new CatmullRomCurve3(pts), low ? 40 : 80, 6, () => 0.26)) }
  const rib = new Mesh(flat(ribs), piece(inside, `bool inner_ = true; oak(vO * .9, vec3(.3, .9, 0.), close, N, base, rough); base *= .9; ${heart}`, { extra }))
  const poles = [], skeins = []
  for (const k of ENDS) for (const z of [-7.5, -1.5, 4.5, 10.5]) { poles.push([k * 7.6, 7.2, z, 5.2, 0.14, 0.14, 0, 0, 0]); for (let i = 0; i < 6; i++) skeins.push([k * (5.5 + i * 0.84), 7.1, z, rnd(i + z, k + 3)]) }
  for (const z of [-9, -3, 3, 9]) poles.push([0, 11.2, z, 13.4, 0.42, 0.42, 0, 1, 0])
  const wool = many(flat([new TorusGeometry(0.17, 0.12, 8, 16).scale(1, 3.4, 0.8).translate(0, -0.62, 0), new TorusGeometry(0.16, 0.07, 6, 14).scale(0.9, 3.6, 0.8).translate(0.03, -0.66, 0.08)]), piece(inside, `bool inner_ = true; vec3 dye = vT.x < .25 ? uTint * uTint * .30 : vT.x < .5 ? vec3(.165, .034, .022) : vT.x < .75 ? vec3(.36, .28, .17) : vec3(.040, .070, .110); float th = abs(sin((vUv.y * 30. + vUv.x * 6.) * 3.)); base = dye * (.45 + .7 * th); N = normalize(N + vec3(th - .5, 0., .5 - th) * .35); rough = .95; ao = .5 + .5 * th; ${heart}`, { extra }), skeins.length)
  skeins.forEach(([x, y, z, r], i) => { wool.userData.tone(i, r, 0, 0, 0); wool.userData.put(i, (o) => { o.position.set(x, y, z); o.rotation.y = r * 3; o.scale.setScalar(0.85 + 0.4 * r) }) })
  const hung = ENDS.flatMap((k) => [-4.5, 1.5, 7.5].map((z) => [k * 4.0, 6.7, z]))
  return { out, within: [rib, kit.wood(inside, poles), wool, lanterns(kit, inside, hung, candles), cloth(kit, inside, ENDS.map((k) => [k * 5.6, 4.35, R - 0.1, Math.PI]))], fires: [[-7.4, -2.2], [7.4, -2.2], [-7.0, 6.6], [7.0, 6.6]], gate: [10.6, L + 2.2], board: { boardY: 7.95, boardZ: L - 0.3 } }
}

// shared, carved: light and carvings. tint: the colour of the job. index: which house.
export function createHouse(shared, carved, tint, index, low) {
  const group = new Group(), kit = workshop(shared, carved, tint, index, low), candles = []
  const made = [council, counting, wellhouse, weaving][index % 4](kit, group, candles)
  const spots = ground(kit, group, { tint, wide: [1, 1.05, 1.08, 1.06][index % 4] })
  const { doors, bowls } = doorways(kit, group, made.out, made.board)
  group.add(kit.wood(kit.outside, made.out))
  const [gx, gz] = made.gate ?? [7.4, R + 3.4], fires = made.fires.map(([x, z]) => v(x, 2.4, z)), gate = [v(-gx, 2.0, -gz), v(gx, 2.0, -gz)]
  const halls = [...spots, ...made.within, bowls(kit.inside, fires, 0.03)]
  for (const m of halls) m.name = 'hall'
  group.add(...halls, bowls(kit.outside, gate, -0.45))
  group.traverse((o) => { o.frustumCulled = false })
  const { base, inside, outside } = kit

  return {
    group, fires, gate, candles, halls, base, inside,
    settle() { // once the house stands where it belongs
      group.updateMatrixWorld()
      fires.slice(0, 2).forEach((p, i) => group.localToWorld(inside.uFire.value[i].copy(p)))
      gate.forEach((p, i) => group.localToWorld(outside.uFire.value[i].copy(p)))
      group.localToWorld(base.uHeart.value.set(0, 3.8, 0))
    },
    // u: how far the visitor is from the middle, along the road. live: something was touched.
    tick(dt, u, live, still, time) {
      base.uLive.value += (live - base.uLive.value) * Math.min(1, dt * 3)
      if (!still) made.tick?.(time)
      const open = [0.10 + 1.62 * ease((u + 60) / 34), 0.05 + 1.65 * ease((u + 4) / 10)]
      doors.forEach((pair, d) => pair.forEach(({ hinge, k }) => { hinge.rotation.y = k * open[d] * (d ? -1 : 1) * -1 }))
      const near = Math.abs(u) < 62
      for (const m of halls) m.visible = near
    },
  }
}
