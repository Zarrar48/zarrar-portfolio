import { BufferAttribute, BufferGeometry, CatmullRomCurve3, DoubleSide, LatheGeometry, Mesh, PlaneGeometry, ShapeGeometry, TubeGeometry, Vector2 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { many, piece, rnd, TAU, v } from './kit'
import { slope } from './mason'

// What the houses on the road are built of: shingles, staves, stone blocks, carved
// beams. Every measure is in metres, and uv carries metres too.
export const lathe = (points, around) => new LatheGeometry(points.map(([x, y]) => new Vector2(Math.max(0.0001, x), y)).reverse(), around)
export const flat = (list) => mergeGeometries(list.map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q }))
export function build(pos, nor, uv, idx) {
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  g.setIndex(idx)
  return g
}
const along = (profile) => { const run = [0]; for (let i = 1; i < profile.length; i++) run.push(run[i - 1] + Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1])); return run }
const lean = (profile, i) => { const a = profile[Math.max(0, i - 1)], b = profile[Math.min(profile.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [dy / l, -dx / l] }

// A roof with two sides. profile: from the eaves up to the ridge, [x, y].
export function gabled(profile, z0, z1) {
  const pos = [], nor = [], uv = [], idx = [], run = along(profile)
  for (const s of [-1, 1]) for (let k = 0; k <= 1; k++) profile.forEach(([x, y], i) => {
    const [nx, ny] = lean(profile, i), z = k ? z1 : z0
    pos.push(s * x, y, z); nor.push(s * nx, ny, 0); uv.push(z + s * 3.1, run[i])
    if (!k && i < profile.length - 1) { const j = pos.length / 3 - 1, u = j + profile.length; idx.push(j, u, j + 1, j + 1, u, u + 1) }
  })
  return build(pos, nor, uv, idx)
}
// Four sides that lean towards the middle. deep: how much longer it is along z.
export function hipped(profile, deep = 0) {
  const pos = [], nor = [], uv = [], idx = [], run = along(profile)
  for (let f = 0; f < 4; f++) {
    const c = Math.round(Math.cos((f * TAU) / 4)), s = Math.round(Math.sin((f * TAU) / 4)), side = f % 2
    profile.forEach(([x, y], i) => {
      const [nx, ny] = lean(profile, i), out = x + (side ? deep : 0), w = x + (side ? 0 : deep)
      for (const k of [-1, 1]) { pos.push(out * c - k * w * s, y, out * s + k * w * c); nor.push(nx * c, ny, nx * s); uv.push(k * w + f * 7.3, run[i]) }
      if (i < profile.length - 1) { const j = pos.length / 3 - 2; idx.push(j, j + 2, j + 1, j + 1, j + 2, j + 3) }
    })
  }
  return build(pos, nor, uv, idx)
}
// A round roof, or a round wall. The columns of shingles get narrower to the top.
export function round(profile, around, from = 0, long = TAU) {
  const pos = [], nor = [], uv = [], idx = [], run = along(profile), wide = Math.max(...profile.map((p) => p[0])), P = profile.length
  for (let k = 0; k <= around; k++) profile.forEach(([x, y], i) => {
    const a = from + (long * k) / around, [nx, ny] = lean(profile, i)
    pos.push(Math.sin(a) * x, y, Math.cos(a) * x); nor.push(Math.sin(a) * nx, ny, Math.cos(a) * nx); uv.push(a * wide, run[i])
    if (k < around && i < P - 1) { const j = pos.length / 3 - 1; idx.push(j, j + P, j + 1, j + 1, j + P, j + P + 1) }
  })
  return build(pos, nor, uv, idx)
}
// Which shingles of a roof are dyed: one pattern for each house.
export const patterns = [(r, c) => r % 7 < 1 || (r % 7 < 3 && (c + r) % 4 === 0), (r, c) => rnd(r * 91 + c, 17) < 0.82, (r) => r % 6 < 2, (r, c) => Math.abs(((c + (r % 2) * 0.5) % 8) - 4) + Math.abs((r % 8) - 4) < 1.6 || r % 8 < 1]
// The same three roofs, laid shingle by shingle on a mason (m).
export const thatch = {
  gabled: (m, profile, z0, z1, look) => { const line = slope(profile), long = z1 - z0; for (const s of [-1, 1]) m.shakes((a, d, out) => { const [x, y, nx, ny] = line.at(d); return [s * (x + nx * out), y + ny * out, s > 0 ? z1 - a * long : z0 + a * long] }, line.long, () => long, { open: true, ...look }) },
  hipped: (m, profile, deep, look) => { const line = slope(profile); for (let f = 0; f < 4; f++) { const c = Math.round(Math.cos((f * TAU) / 4)), s = Math.round(Math.sin((f * TAU) / 4)), side = f % 2; m.shakes((a, d, out) => { const [x, y, nx, ny] = line.at(d), q = x + (side ? deep : 0) + nx * out, w = (x + (side ? 0 : deep) + 0.03) * (1 - 2 * a); return [q * c - w * s, y + ny * out, q * s + w * c] }, line.long, (d) => 2 * (line.at(d)[0] + (side ? 0 : deep)), { open: true, ...look }) } },
  round: (m, profile, look) => { const line = slope(profile); m.shakes((a, d, out) => { const [r, y, nx, ny] = line.at(d), t = a * TAU, q = r + nx * out; return [Math.sin(t) * q, y + ny * out, Math.cos(t) * q] }, line.long, (d) => TAU * line.at(d)[0], look) },
}
// Any other bent sheet: at(a, b) gives a point for a and b from 0 to 1.
export function sheet(at, na, nb, uvs) {
  const pos = [], nor = [], uv = [], idx = [], p = v(0, 0, 0), q = v(0, 0, 0), r = v(0, 0, 0), e = 0.002
  for (let i = 0; i <= na; i++) for (let j = 0; j <= nb; j++) {
    const a = i / na, b = j / nb
    p.copy(at(a, b)); q.copy(at(Math.min(1, a + e), b)).sub(at(Math.max(0, a - e), b)); r.copy(at(a, Math.min(1, b + e))).sub(at(a, Math.max(0, b - e))); q.cross(r).normalize()
    pos.push(p.x, p.y, p.z); nor.push(q.x, q.y, q.z); uv.push(...uvs(a, b))
    if (i < na && j < nb) { const k = i * (nb + 1) + j, u = k + nb + 1; idx.push(k, u, k + 1, k + 1, u, u + 1) }
  }
  return build(pos, nor, uv, idx)
}
// A flat wall with uv in metres, that looks along +z before it is turned.
export const wallOf = (w, y0, y1) => { const g = new PlaneGeometry(w, y1 - y0).translate(0, (y0 + y1) / 2, 0), p = g.attributes.position, t = g.attributes.uv; for (let i = 0; i < p.count; i++) t.setXY(i, p.getX(i), p.getY(i)); return g }
export const wallShape = (shape) => new ShapeGeometry(shape, 24)
// The end of a beam that runs on and rolls up, like the stem of a ship.
export function curl(slope, long, size, thick, low, back = 1.4) {
  const d = v(Math.cos(slope), Math.sin(slope), 0), n = v(Math.sin(slope), -Math.cos(slope), 0), pts = [d.clone().multiplyScalar(-back), v(0, 0, 0), d.clone().multiplyScalar(long * 0.6), d.clone().multiplyScalar(long)]
  const c = d.clone().multiplyScalar(long).addScaledVector(n, size)
  for (let i = 1; i <= 15; i++) { const a = i * 0.56, r = size * Math.exp(-a * 0.165); pts.push(c.clone().addScaledVector(n, -Math.cos(a) * r).addScaledVector(d, Math.sin(a) * r)) }
  return tapered(new CatmullRomCurve3(pts), low ? 50 : 96, low ? 7 : 10, (t) => thick * (1 - 0.68 * t) + (t > 0.965 ? thick * 0.34 : 0), 0.72)
}
export function tapered(curve, T, S, radius, thin = 1) {
  const g = new TubeGeometry(curve, T, 1, S), q = g.attributes.position, o = v(0, 0, 0)
  for (let i = 0; i <= T; i++) { curve.getPointAt(i / T, o); const r = radius(i / T); for (let j = 0; j <= S; j++) { const k = i * (S + 1) + j; q.setXYZ(k, o.x + (q.getX(k) - o.x) * r, o.y + (q.getY(k) - o.y) * r, o.z + (q.getZ(k) - o.z) * r * thin) } }
  g.computeVertexNormals()
  return g
}

// Boards and beams of any length. tone: which way it runs (0 x, 1 y, 2 z), carved
// (1) or carved and gilt (2), a number of its own, iron bands or not.
const run = {
  declare: 'varying vec3 vCo, vCx, vAx;',
  vary: 'vec3 A_ = tone.x < .5 ? vec3(1., 0., 0.) : tone.x < 1.5 ? vec3(0., 1., 0.) : vec3(0., 0., 1.), a_ = abs(normal), F_ = a_.x > a_.y && a_.x > a_.z ? vec3(sign(normal.x), 0., 0.) : a_.y > a_.z ? vec3(0., sign(normal.y), 0.) : vec3(0., 0., sign(normal.z)); vCo = cross(F_, A_); vCx = mat3(modelMatrix) * (m * vCo); vAx = normalize(mat3(modelMatrix) * (m * A_));',
  body: /* glsl */ `vec3 A = vec3(vT.x < .5 ? 1. : 0., vT.x > .5 && vT.x < 1.5 ? 1. : 0., vT.x > 1.5 ? 1. : 0.); float wide = max(dot(abs(vCo), vS), .02), al = dot(A, vO), ac = dot(vCo, vO), end_ = dot(A, vS) * .5 - abs(al);
    oak(vO * .9 / max(min(wide, .8), .3) + vT.z * 20., A, close, N, base, rough); base *= .62 + .75 * vT.z;
    if (vT.y > .5 && length(vCo) > .5) { float c = ac / (wide * .37), turns = max(1., floor(wide / .9 + .5)); if (abs(c) < 1. && end_ > .12) { vec4 b = relief(uBraid, vec2(fract((c * .5 + .5) * turns), al / wide * turns / 1.32), normalize(vCx), vAx, 1.9, N); if (vT.y > 1.5 && b.b > .5) { vec3 b2; float r2, m2; bronze(vO * 1.4, .7, N, b2, r2, m2); base = mix(base, b2, smoothstep(.50, .60, b.b)); rough = r2; metal = m2; } base *= .34 + .95 * b.b; ao = .42 + .58 * b.b; } }
    if (vT.w > .5 && abs(end_ - .34) < .10) { iron(vO * 1.5, N, base, rough, metal); base *= 1.3; ao = 1.; }`,
}
// From one end to the other: middle, length and lean of a beam in the plane of a wall.
export const rake = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.hypot(p[0] - q[0], p[1] - q[1]), Math.atan2(q[1] - p[1], q[0] - p[0])]

const slab = {}
// The materials of one house. tint: its colour. index: its pattern and runes.
// own: the light of a project on the tree, where one unit is several metres.
export function workshop(shared, carved, tint, index, low, own = null) {
  const base = { ...shared, ...carved, uTint: { value: tint }, uWhich: { value: index }, uGrow: { value: 1 }, uScale: { value: 1 }, uLive: { value: 0 }, uHeart: { value: v(0, 0, 0) }, uMetre: { value: 1 }, uAll: { value: own ? 1 : 0 }, uShow: { value: 1 }, ...own }
  const inside = own ? base : { ...base, uFire: { value: [v(0, 0, 0), v(0, 0, 0)] }, uBurn: { value: 12 } }
  const outside = own ? base : { ...base, uFire: { value: [v(0, 0, 0), v(0, 0, 0)] }, uBurn: { value: 7 } }
  const extra = `uniform float uLive, uWhich, uShow, uMetre, uAll; uniform vec3 uHeart; float slot(vec2 q, float w, float h) { return q.y > h ? length(q - vec2(0., h)) - w : max(abs(q.x) - w, -(q.y + h + w)); }
    // Old glass: small panes in lead, none like the next, and a lamp somewhere behind it.
    float glass(vec2 g, float seed, float near_) { vec2 k = vec2(g.x + g.y * .62, g.x - g.y * .62) / .20, c = abs(fract(k) - .5); float lead = smoothstep(.385, .455, max(c.x, c.y)), one = hash(vec3(floor(k), seed)), wave = vnoise(vec3(g * 9., seed + uTime * .06)), lamp_ = exp(-dot(g - vec2(.05, -.28), g - vec2(.05, -.28)) * 1.9); return (.16 + 1.05 * lamp_) * mix(1., .50 + .85 * one, .4 + .6 * near_) * (.72 + .5 * wave) * (1. - lead * mix(.34, .93, near_)); }`
  // Light from the middle of the house: warm, with some of the colour of the job.
  const heart = 'if (inner_ || uAll > .5) { vec3 L = (uHeart - vP) * uMetre; float d2 = dot(L, L); vec3 l = L / sqrt(d2); more += (base * (1. - metal * .6) * max(dot(N, l) * .8 + .2, 0.) + mix(vec3(.04), base, metal) * pow(max(dot(reflect(-V, N), l), 0.), 14.) * 1.6) * (uTint * .42 + vec3(1., .70, .40) * .68) * (25. + 26. * uLive) * ao / (d2 + 18.); }'
  // From far away a house forms out of the light together with the road.
  const fade = 'if (uShow < .999) { float q_ = hash(floor(vP * 14.)); if (q_ > uShow * 1.05) discard; glow += uTint * smoothstep(.16, .0, uShow * 1.05 - q_); }'
  const lit = 'mix(vec3(1., .50, .16), uTint, .07)' // light that falls out of a window
  const snowy = 'float snow = smoothstep(.55, .78, fbm3(vP * .55) + smoothstep(.45, .95, N.y) * .26 - .10); base = mix(base, vec3(.34, .37, .41), snow * .72); rough = mix(rough, .75, snow);'
  // Which way uv.x runs over a wall
  const across = 'vec3 H; { vec3 d1 = dFdx(vP), d2 = dFdy(vP); vec2 a1 = dFdx(vUv), a2 = dFdy(vUv); H = normalize((d1 * a2.y - d2 * a1.y) * sign(a1.x * a2.y - a1.y * a2.x) + 1e-9); }'
  // Windows (a slot of light with a bronze frame, q: from its middle) and carved
  // bands only say where they are; `open_` starts that and `close_` draws them once.
  const window_ = (q, w, h, k = 1) => `{ vec2 q = ${q}; float d = slot(q, ${w.toFixed(2)}, ${h.toFixed(2)}); if (d < pane_.x) pane_ = vec4(d, q, ${k.toFixed(2)}); }`
  const band = (y, h) => `if (abs(vUv.y - ${y.toFixed(2)}) < ${(h / 2).toFixed(2)}) band_ = vec2(${y.toFixed(2)}, ${h.toFixed(2)});`
  const open_ = 'vec4 pane_ = vec4(9.); vec2 band_ = vec2(0.); vec2 gx_ = dFdx(vUv).yx, gy_ = dFdy(vUv).yx;'
  const close_ = /* glsl */ `if (band_.y > 0. || pane_.x < .13) {
      vec3 b2; float r2, m2; vec3 seed_ = vec3(vUv, 0.) * 1.2; vec4 b = vec4(0.); N = F;
      if (pane_.x >= .13) { vec2 k_ = vec2(1., 1. / 1.36) / band_.y; b = textureGrad(uBraid, vec2(vUv.y - band_.x, vUv.x) * k_ + vec2(.5, 0.), gx_ * k_, gy_ * k_); N = normalize(N - (vec3(0., 1., 0.) * (b.r - .5) + H * (b.g - .5)) * 1.9); }
      bronze(seed_, .55, N, b2, r2, m2);
      if (pane_.x < 0.) { N = F; glow = ${lit} * (inner_ ? .05 : pane_.w) * 1.45 * glass(pane_.yz, floor(vUv.x / 1.7) + 3. * floor(vUv.y / 4.), smoothstep(46., 9., dist * uMetre)) * smoothstep(.0, -.07, pane_.x); base *= .1; metal = 0.; }
      else if (pane_.x < .13) { base = b2; rough = r2; metal = m2; ao = 1.; }
      else { float n_ = smoothstep(.48, .62, b.b); base = mix(base * .55, b2, n_ * .85); rough = mix(rough, r2, n_); metal = m2 * n_ * .85; base *= .35 + .9 * b.b; ao = .4 + .6 * b.b; }
    }`
  const kit = { base, inside, outside, extra, heart, fade, lit, snowy, across, window_, band, low, index }

  /* Shingles with rounded ends, painted in a pattern of their own, with moss and
     snow on them. Boards on the inside. rows, cols: the size of one of them. */
  const pattern = '(uWhich < .5 ? (mod(row, 7.) < 1. || (mod(row, 7.) < 3. && mod(col + row, 4.) < 1.)) : uWhich < 1.5 ? id2 < .82 : uWhich < 2.5 ? mod(row, 6.) < 2. : (dia < 1.6 || mod(row, 8.) < 1.))'
  kit.tiles = ({ row = 0.5, col = 0.44, more = 1 } = {}) => piece({ ...outside, uTile: { value: v(row, col, more) } }, /* glsl */ `bool inner_ = dot(N, V) < 0.; if (inner_) N = -N; vec2 p = vUv; vec3 Rn = normalize(vN), S_ = normalize(vec3(0., 1., 0.) - Rn * Rn.y + vec3(1e-5, 0., 0.)), T_ = normalize(cross(S_, Rn));
    if (inner_) { float b = p.x / .42, id = hash(vec3(floor(b), 3., 1.)); oak(vec3(p.x, p.y, id * 5.) * .9, vec3(0., 1., 0.), close, N, base, rough); base *= (.45 + .5 * id) * smoothstep(.5, .46, abs(fract(b) - .5)); }
    else {
      float row = floor(p.y / uTile.x), fy = fract(p.y / uTile.x), c = p.x / uTile.y + .5 * mod(row, 2.), fx = fract(c) - .5, lip = .42 * pow(abs(fx) * 2., 2.4); bool under = fy < lip; float deep = under ? (lip - fy) * 1.6 : 0.;
      if (under) { row -= 1.; fy += 1.; c = p.x / uTile.y + .5 * mod(row, 2.); fx = fract(c) - .5; }
      float col = floor(c), id = hash(vec3(col, row, uWhich)), id2 = hash(vec3(col, row, uWhich + 9.)), fib = vnoise(vec3(p.x * 46., p.y * 2.6, id * 9.)), wear = fbm3(vec3(p * .35, 2. + uWhich));
      vec3 tar = mix(vec3(.026, .019, .014), vec3(.105, .086, .066), id * .55 + fib * .45), grey = vec3(.155, .150, .138) * (.6 + .6 * fib); base = mix(tar, grey, smoothstep(.42, .72, wear) * (.4 + .6 * id2));
      float dia = abs(mod(col + mod(row, 2.) * .5, 8.) - 4.) + abs(mod(row, 8.) - 4.); if (${pattern}) base = mix(base, uTint * uTint * (.055 + .11 * fib) * uTile.z + base * .35, .85 * smoothstep(.75, .40, wear * .7 + id2 * .3)); base *= .72 + .56 * id2;
      float side_ = smoothstep(.5, .43, abs(fx)); ao = mix(.30, 1., side_) * (1. - .62 * smoothstep(.28, .0, deep) * float(under)) * (under ? .75 : 1.) * mix(1., .55, smoothstep(1., 1.42, fy)); base *= .55 + .45 * ao;
      N = normalize(Rn - S_ * (.20 + .16 * (id - .5)) + T_ * (fx * .42 + (id2 - .5) * .16) + (S_ * (fib - .5)) * .22 * close); rough = .80 - .16 * fib; float end_ = smoothstep(.10, .0, fy - lip) * float(!under); base *= 1. + .55 * end_;
      float moss = smoothstep(.56, .76, fbm3(vP * .42 + 7.)) * smoothstep(9., 2., p.y); base = mix(base, vec3(.050, .068, .018) * (.6 + .8 * fib), moss * .75); float snow = smoothstep(.50, .74, fbm3(vP * .40) + .10 * id + .16 * smoothstep(1.2, .0, fy) - .10); base = mix(base, vec3(.33, .36, .40), snow * .70); rough = mix(rough, .8, snow);
    }
    ${heart} ${fade}`, { extra: `${extra} uniform vec3 uTile;`, more: { side: DoubleSide } })
  // The planks of a ship, that lap over each other, with rivets
  kit.planks = () => piece(outside, /* glsl */ `bool inner_ = dot(N, V) < 0.; if (inner_) N = -N; vec3 Rn = N, S_ = normalize(vec3(0., 1., 0.) - Rn * Rn.y + vec3(1e-5, 0., 0.)), T_ = normalize(cross(S_, Rn)); float w = .72, row = floor(vUv.y / w), fy = fract(vUv.y / w), c = vUv.x / 5.4 + hash(vec3(row, 1., 1.)) * 5., id = hash(vec3(row, floor(c), 2.)); vec3 A = vec3(1., 0., 0.); oak(vec3(vUv.x, vUv.y, id * 9.) * .85, A, close, N, base, rough); vec3 own = uTint * uTint * .10; base *= .52 + .6 * id; if (!inner_ && mod(row, 5.) < 1.) base = mix(base, own * (.6 + .8 * vnoise(vec3(vUv.x * 2., vUv.y * 30., 1.))), .75 * smoothstep(.70, .42, fbm3(vec3(vUv * .6, 4.))));
    float butt = smoothstep(.496, .499, abs(fract(c) - .5)), lap = smoothstep(.0, .10, fy); N = normalize(N - S_ * (.24 - .20 * smoothstep(.0, .25, fy))); ao = mix(.38, 1., lap) * mix(1., .62, smoothstep(.86, 1., fy)); base *= (.55 + .45 * ao) * (1. - .6 * butt); vec2 q = vec2((fract(vUv.x / .62) - .5) * .62, (fy - .13) * w); if (length(q) < .042) { iron(vP * 3., N, base, rough, metal); ao = 1.; }
    if (!inner_) { float moss = smoothstep(.55, .75, fbm3(vP * .42 + 7.)) * smoothstep(8., 1., vUv.y); base = mix(base, vec3(.050, .068, .018), moss * .7); float snow = smoothstep(.52, .76, fbm3(vP * .40) + .30 * smoothstep(.4, .95, Rn.y) - .10); base = mix(base, vec3(.33, .36, .40), snow * .7); rough = mix(rough, .8, snow); } ${heart} ${fade}`, { extra, more: { side: DoubleSide } })
  // Upright staves. more: carved bands and windows, in uv.
  kit.staves = (more = '', low_ = 0) => piece(outside, /* glsl */ `bool inner_ = dot(N, V) < 0.; if (inner_) N = -N; ${across} vec3 F = N; { float w_ = vUv.x / .62, id = hash(vec3(floor(w_), 5., uWhich)), fs = fract(w_) - .5; oak(vec3(vUv.x, vUv.y, id * 7.) * .8, vec3(0., 1., 0.), close, N, base, rough); base *= (.50 + .55 * id) * mix(.35, 1., smoothstep(.5, .40, abs(fs))); N = normalize(N + H * fs * .95); ao = smoothstep(.5, .36, abs(fs)) * .55 + .45; }
    ${open_} ${more} ${close_} ao *= mix(.45, 1., smoothstep(${(low_ - 0.3).toFixed(2)}, ${(low_ + 1.6).toFixed(2)}, vUv.y)); ${heart} ${fade}`, { extra, more: { side: DoubleSide } })
  // Squared stone, in courses of uneven height
  kit.blocks = (more = '') => piece(outside, /* glsl */ `bool inner_ = dot(N, V) < 0.; if (inner_) N = -N; ${across} vec3 F = N; { float r_ = vUv.y / .82, row = floor(r_), c_ = vUv.x / (1.25 + .5 * hash(vec3(row, 2., 7.))) + hash(vec3(row, 1., 3.)) * 7., id = hash(vec3(floor(c_), row, uWhich)); vec2 q = abs(vec2(fract(c_), fract(r_)) - .5); hewn(vec3(vUv, id * 9.) * 1.1, close, N, base, rough); base *= (.62 + .62 * id) * mix(vec3(1.), vec3(.86, .98, 1.02), id); float j = max(smoothstep(.475, .497, q.x), smoothstep(.455, .492, q.y)); base *= 1. - .72 * j; ao = 1. - .6 * j; N = normalize(N + H * (sign(fract(c_) - .5) * smoothstep(.43, .49, q.x)) * .5 + vec3(0., 1., 0.) * (sign(fract(r_) - .5) * smoothstep(.41, .48, q.y)) * .5); float moss = smoothstep(.56, .74, fbm3(vP * .5)) * smoothstep(5., 0., vUv.y); base = mix(base, vec3(.045, .058, .020), moss * .6); }
    ${open_} ${more} ${close_} ao *= mix(.45, 1., smoothstep(-.4, 1.2, vUv.y)); ${heart} ${fade}`, { extra, more: { side: DoubleSide } })
  // Cut stones, laid one by one (mason.js). Worn pale edges, dark joints, rain that ran
  // down from the ledges, moss where it stays wet and snow on everything that faces up.
  const single = { attrs: 'attribute vec2 own;', declare: 'varying vec2 vOwn;', vary: 'vOwn = own;' }
  kit.stones = (u = outside) => piece(u, /* glsl */ `bool inner_ = ${u === inside}; vec3 Rn = N; float id = vOwn.x, lv = vOwn.y, far_ = smoothstep(40., 8., dist * uMetre);
    if (id > 1.5) { hewn(vec3(vUv, 3.) * 1.6, .4, N, base, rough); base *= vec3(.55, .50, .43); ao = .30; }
    else { hewn(vec3(vUv, id * 9.), far_, N, base, rough); float k_ = fract(id * 7.31); base *= (id < .36 ? vec3(1.12, 1.03, .90) : id < .70 ? vec3(.92, .97, 1.02) : vec3(1.16, .98, .80)) * (.66 + .66 * k_);
      float pit = smoothstep(.62, .80, vnoise(vec3(vUv * 7.5, id * 30.))); base *= 1. - .45 * pit * far_; float edge = smoothstep(.45, .62, lv) * smoothstep(1., .72, lv); base = mix(base, base * 1.7 + .012, edge * (.35 + .5 * vnoise(vec3(vUv * 5., id)))); ao = mix(.16, 1., smoothstep(.0, .62, lv)); }
    float rain = fbm3(vec3(vUv.x * 1.5 + vP.z * .4, vUv.y * .11, 4.)); base *= mix(1., .50, smoothstep(.50, .70, rain)); base = mix(base, vec3(.215, .210, .190) * (.7 + .5 * vnoise(vec3(vUv * 9., 1.))), smoothstep(.60, .78, fbm3(vec3(vUv.x * 2.1, vUv.y * .16, 14.))) * .40 * lv);
    float lich = smoothstep(.70, .76, vnoise(vP * 5.5 + 3.) * .72 + vnoise(vP * 17.) * .28) * step(id, 1.5); base = mix(base, vec3(.185, .185, .150), lich * .30 * lv);
    ${u === inside && !own ? 'base *= 1.1;' : `float wet = smoothstep(4.6, -.4, vUv.y), moss = smoothstep(.50, .70, fbm3(vP * 1.05) * .92 + .20 * wet + .16 * (1. - lv) + .16 * max(Rn.y, 0.) - .07); base = mix(base, mix(vec3(.016, .024, .009), vec3(.052, .066, .022), vnoise(vP * 26.)), moss * .66); rough = mix(rough, .97, moss); N = normalize(mix(N, Rn + (vnoise(vP * 30.) - .5) * .5, moss * .5));
    float snow = smoothstep(.42, .78, Rn.y + (fbm3(vP * 2.4) - .5) * .55); base = mix(base, vec3(.36, .39, .44), snow * .85); rough = mix(rough, .75, snow); ao = mix(ao, 1., snow * .7);`}
    ${heart} ${fade}`, { extra, ...single })
  // Split shingles, laid one by one. Tarred, silver where the sun has dried them.
  kit.shakes = ({ more = 1 } = {}) => piece({ ...outside, uDye: { value: more } }, /* glsl */ `bool inner_ = false; vec3 Rn = N; bool dyed = vOwn.x > 1.5; float id = fract(vOwn.x), al = vOwn.y, id2 = fract(id * 17.31), fib = vnoise(vec3(vUv.x * 46., vUv.y * 2.6, id * 90.)), wear = fbm3(vec3(vUv * .35, 2. + uWhich)); vec3 S_ = normalize(vec3(0., 1., 0.) - Rn * Rn.y + vec3(1e-5, 0., 0.)), T_ = normalize(cross(S_, Rn));
    vec3 tar = mix(vec3(.024, .018, .014), vec3(.112, .090, .068), id * .55 + fib * .45), grey = vec3(.170, .164, .150) * (.55 + .7 * fib); base = mix(tar, grey, smoothstep(.40, .72, wear) * (.35 + .65 * id2)); if (dyed) base = mix(base, uTint * uTint * (.06 + .13 * fib) * uDye + base * .35, .85 * smoothstep(.75, .40, wear * .7 + id2 * .3)); base *= .60 + .80 * id2;
    float split = smoothstep(.035, .0, abs(vnoise(vec3(vUv.x * 9., vUv.y * .5, id * 40.)) - .5)); base *= 1. - .55 * split; N = normalize(N + (T_ * (fib - .5) * .55 + S_ * (vnoise(vec3(vUv * 12., id)) - .5) * .25) * close); base *= 1. + .55 * smoothstep(.22, .0, al); ao = mix(1., .28, smoothstep(.50, .80, al)); rough = .82 - .14 * fib;
    float moss = smoothstep(.55, .75, fbm3(vP * .9 + 7.) + .12 * (1. - al)) * smoothstep(9., 2., vUv.y); base = mix(base, vec3(.050, .068, .018) * (.6 + .8 * fib), moss * .75); float snow = smoothstep(.50, .70, fbm3(vP * .85) + .16 * smoothstep(.35, .80, al) + .10 * Rn.y - .10); base = mix(base, vec3(.34, .37, .42), snow * .80); rough = mix(rough, .8, snow);
    ${heart} ${fade}`, { extra: `${extra} uniform float uDye;`, ...single })
  // Boards and planks, laid one by one: silver where the sun gets at them, black where the
  // rain runs down, with cracks along the grain. flat_: they lie along the wall.
  kit.timber = (flat_ = false, u = outside) => piece(u, /* glsl */ `bool inner_ = ${u === inside}; vec3 Rn = N; float id = vOwn.x, lv = vOwn.y, id2 = fract(id * 17.31); vec2 g_ = ${flat_ ? 'vUv.yx' : 'vUv.xy'}; vec3 A = ${flat_ ? 'normalize(cross(vec3(0., 1., 0.), Rn) + 1e-5)' : 'vec3(0., 1., 0.)'}; float fib = vnoise(vec3(g_.x * 52., g_.y * 2.1, id * 90.)), far_ = smoothstep(46., 7., dist * uMetre);
    if (id > 1.5) { base = vec3(.012, .009, .007); rough = 1.; ao = .3; }
    else { oak(vec3(${flat_ ? 'vUv.x, vUv.y' : 'vUv.x, vUv.y'}, id * 9.) * .82, ${flat_ ? 'vec3(1., 0., 0.)' : 'vec3(0., 1., 0.)'}, close, N, base, rough); base *= .50 + .82 * id2;
      float sun = smoothstep(.40, .70, fbm3(vec3(vUv * .22, uWhich + 2.)) + .22 * (id - .5)); base = mix(base, vec3(.165, .158, .144) * (.42 + .85 * fib), sun * .62);
      float crack = smoothstep(.030, .0, abs(vnoise(vec3(g_.x * 8., g_.y * .42, id * 40.)) - .5)); base *= 1. - .70 * crack; N = normalize(N + cross(A, Rn) * (fib - .5) * .50 * far_);
      vec2 knot = vec2(g_.x * 1.9 + id * 7., g_.y * .52 + id2 * 5.), kc = fract(knot) - .5; float kr = length(kc * vec2(.9, 2.6)), has = step(.80, hash(vec3(floor(knot), id * 9.))); base *= 1. - has * smoothstep(.16, .05, kr) * .72; base *= 1. - has * .3 * smoothstep(.10, .0, abs(kr - .22));
      ao = mix(.14, 1., smoothstep(.0, .70, lv)); base = mix(base, base * 1.5 + .006, smoothstep(.40, .60, lv) * smoothstep(1., .75, lv) * .5); }
    float rain = fbm3(vec3(vUv.x * 1.7 + vP.z * .3, vUv.y * .13, 8.)); base *= mix(1., .42, smoothstep(.50, .72, rain)); rough = mix(rough, .92, .5);
    float moss = smoothstep(.54, .74, fbm3(vP * .55 + 7.) + .22 * smoothstep(3.6, .0, vUv.y)) * (1. - .6 * float(${flat_})); base = mix(base, vec3(.044, .058, .018) * (.5 + .9 * fib), moss * .62); float snow = smoothstep(.45, .80, Rn.y + (fbm3(vP * 1.9) - .5) * .5); base = mix(base, vec3(.35, .38, .43), snow * .82); rough = mix(rough, .8, snow);
    ${heart} ${fade}`, { extra, ...single })
  kit.iron = () => piece(outside, `bool inner_ = false; iron(vO * 1.5, N, base, rough, metal); base *= 1.25; ${heart} ${fade}`, { extra })
  // Beams: [x, y, z, width, height, depth, way it runs, carved, bands, lean, tip, turn]
  kit.wood = (u, list) => {
    const open = u === outside
    const n = low || kit.simple ? 1 : 2
    slab[n] ??= new RoundedBoxGeometry(1, 1, 1, n, 0.045)
    const m = many(slab[n].clone(), piece(u, `bool inner_ = ${open ? 'false' : 'true'}; ${run.body} ${open ? `if (N.y > .5) { ${snowy} }` : ''} ${heart} ${fade}`, { extra, declare: run.declare, vary: run.vary }), list.length)
    list.forEach(([x, y, z, a, b, c, axis = 1, braid = 0, bands = 0, tilt = 0, tip = 0, turn = 0], i) => { m.userData.size(i, a, b, c); m.userData.tone(i, axis, braid, 0.2 + 0.8 * rnd(i, 7 + index), bands); m.userData.put(i, (o) => { o.position.set(x, y, z); o.rotation.set(tip, turn, tilt, 'YXZ'); o.scale.set(a, b, c) }) })
    return m
  }
  // Windows of light in a bronze frame. list: [x, y, z, turn, half width, half height, how bright]
  kit.panes = (list) => {
    const m = many(new PlaneGeometry(1, 1), piece(outside, `bool inner_ = false; if (dot(N, V) < 0.) discard; vec2 q = vO.xy * vS.xy; float d = slot(q, vT.x, vT.y); if (d > .12) discard; if (d < 0.) { glow = ${lit} * vT.w * 1.5 * glass(q, vT.z * 31., smoothstep(46., 9., dist * uMetre)) * smoothstep(.0, -.06, d); base = vec3(.02); } else { bronze(vec3(q, vT.z) * 1.3, .5, N, base, rough, metal); } ${heart} ${fade}`, { extra }), list.length)
    list.forEach(([x, y, z, turn, w, h, light = 1], i) => { m.userData.size(i, 2 * w + 0.26, 2 * (w + h) + 0.26, 1); m.userData.tone(i, w, h, rnd(i, 3), light); m.userData.put(i, (o) => { o.position.set(x, y, z); o.rotation.y = turn; o.scale.set(2 * w + 0.26, 2 * (w + h) + 0.26, 1) }) })
    return m
  }
  kit.rope = () => piece(outside, `bool inner_ = false; float s = sin((vUv.x * 160. + vUv.y * 6.28318 * 2.)); base = vec3(.21, .16, .10) * (.6 + .3 * s); rough = .95; N = normalize(N + vec3(0., s * .3, 0.)); ${heart} ${fade}`, { extra })
  kit.curls = (geometry) => new Mesh(geometry, piece(outside, `bool inner_ = false; oak(vO * .9, vec3(0., 1., 0.), close, N, base, rough); base *= .9; float s = abs(fract(vUv.x * 26.) - .5), g_ = smoothstep(.40, .46, s); base *= 1. - .6 * g_; ao = 1. - .4 * g_; if (vUv.x > .86 || abs(vUv.x - .36) < .012) bronze(vO * 2., .8, N, base, rough, metal); if (N.y > .4) { ${snowy} } ${fade}`, { extra }))
  kit.metal = (u, gold = 0.8) => piece({ ...u, uGold: { value: gold } }, `bool inner_ = ${u === outside ? 'false' : 'true'}; bronze(vO * 1.8, uGold, N, base, rough, metal); ${heart} ${fade}`, { extra: `${extra} uniform float uGold;` })
  kit.turned = (more) => piece(inside, /* glsl */ `bool inner_ = true; float a = atan(vO.x, vO.z), h = vO.y; vec3 Tt = normalize(vec3(vO.z, 0., -vO.x)); oak(vO * .8 + vT.x * 9., vec3(0., 1., 0.), close, N, base, rough); base *= .75 + .5 * vT.x; float turn_ = a / 6.28318; ${more} ao *= mix(.5, 1., smoothstep(0., 1.4, h)); ${heart}`, { extra })
  return kit
}
