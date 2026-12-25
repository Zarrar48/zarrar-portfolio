import { CatmullRomCurve3, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, Mesh, Shape, TorusGeometry, Vector2 } from 'three'
import { createFire } from './carve'
import { ribbon } from './carver'
import { flat, lathe, sheet, tapered } from './housekit'
import { goods } from './houses'
import { clamp, ease, many, piece, rnd, v } from './kit'
import { mason } from './mason'
import { arcStep, ENDS, runeBand, surround, throwAt, wisps, yard } from './yard'

/* 4. InkRush, a drawing game: a standing stone as high as a house, with a serpent along its
   edge, a quill as long as a ship, and a ring of players who watch it draw. */
const CY = 12.0, W = 13.2, H = 7.7, TIP = -0.10
// The outline of the stone, from the middle of the screen
const EDGE = [[-7.7, -13.2], [-8.5, -8.0], [-8.6, -2.0], [-8.3, 2.6], [-7.2, 6.1], [-4.6, 7.9], [-0.6, 8.9], [3.4, 8.3], [6.7, 6.4], [8.2, 3.2], [8.7, -1.6], [8.5, -8.0], [7.9, -13.2]]
// The way of the serpent along it, from the tail to the head
const SNAKE = [[-1.4, -9.5], [-3.4, -9.95], [-5.5, -9.8], [-7.15, -8.5], [-7.70, -5.4], [-7.72, -1.0], [-7.35, 2.6], [-6.3, 5.3], [-4.0, 6.75], [-0.6, 7.55], [3.0, 7.05], [5.9, 5.4], [7.25, 2.8], [7.72, -1.0], [7.68, -5.4], [7.15, -8.5], [5.7, -9.75], [3.8, -10.05], [2.0, -9.85], [0.5, -9.25], [-0.9, -8.65], [-2.3, -8.75]]

export function* slate({ kit, low, hang, shared }) {
  const group = new Group(), stone = new Group(), y = yard(kit), frame = yard(kit)
  const line = new CatmullRomCurve3(EDGE.map(([a, b]) => v(a, b, 0))).getPoints(low ? 44 : 110).map((p, i) => new Vector2(p.x * (1 + 0.012 * (rnd(i, 4) - 0.5)), p.y + 0.10 * (rnd(i, 5) - 0.5)))
  const block = new ExtrudeGeometry(new Shape(line), { depth: 1.5, bevelEnabled: true, bevelThickness: 0.34, bevelSize: 0.30, bevelOffset: -0.18, bevelSegments: low ? 2 : 5, curveSegments: 1 }).translate(0, 0, -1.98)
  // Dark slate that splits in layers. Below the screen, what was drawn last still glows in it.
  const body = piece(kit.outside, /* glsl */ `bool inner_ = false; vec3 Rn = N, q = vO; hewn(q * .55 + 3., close, N, base, rough); float bed = vnoise(vec3(q.x * .35, q.y * 2.6, q.z * 1.5)), crack = smoothstep(.022, .0, abs(vnoise(vec3(q.x * .30, q.y * 2.1, q.z * .9 + 4.)) - .5)) * smoothstep(.50, .66, vnoise(vec3(q.x * .5, q.y * .5, 9.))), chip = vnoise(q * 2.4);
    base = mix(vec3(.060, .070, .084), vec3(.128, .134, .140), bed) * (.62 + .7 * chip); base *= 1. - .75 * crack; N = normalize(mix(Rn, N, .75) + vec3((chip - .5) * .35, (bed - .5) * .75, 0.)); rough = .62 + .2 * chip;
    float rain = fbm3(vec3(q.x * 1.1, q.y * .10, 4.)); base *= mix(1., .48, smoothstep(.50, .70, rain)); base = mix(base, vec3(.20, .205, .20) * (.7 + .5 * chip), .5 * smoothstep(.60, .74, vnoise(q * 1.9 + 7.) * .7 + vnoise(q * 9.) * .3));
    if (q.z > -.2 && q.y < -4.5 && q.y > -8.2) { vec2 p = q.xy - vec2(0., -6.35); float d = 9., n = 4., all = uTime * .16, now = floor(mod(all, 4.)), f = fract(all), x = 0.;
      for (int i = 0; i < 4; i++) { vec2 k = (p - vec2(-5.1 + float(i) * 3.4, 0.)) / 1.55; float e = 9.;
        if (i == 0) { e = min(line(k, vec2(-.8, -.35), vec2(.8, -.35)), min(line(k, vec2(-.8, -.35), vec2(-.55, -.75)), min(line(k, vec2(.8, -.35), vec2(.55, -.75)), line(k, vec2(-.55, -.75), vec2(.55, -.75))))); e = min(e, min(line(k, vec2(0., -.35), vec2(0., .8)), min(line(k, vec2(0., .8), vec2(.6, -.12)), line(k, vec2(.6, -.12), vec2(0., -.12))))); }
        else if (i == 1) { vec2 s = vec2(abs(k.x), k.y); e = min(min(line(s, vec2(.55, -.75), vec2(.55, .1)), line(s, vec2(0., -.75), vec2(.55, -.75))), min(line(s, vec2(.75, 0.), vec2(0., .75)), min(line(s, vec2(.16, -.75), vec2(.16, -.2)), line(s, vec2(0., -.2), vec2(.16, -.2))))); }
        else if (i == 2) { float a = atan(k.y, k.x), r = length(k), m = (fract(a / 6.28318 * 10. + .5) - .5) * .628; e = min(abs(r - .36), max(abs(m) * r, max(.50 - r, r - .82))); }
        else { vec2 s = vec2(abs(k.x), k.y); e = min(line(k, vec2(0., -.8), vec2(0., .8)), min(line(s, vec2(0., .8), vec2(.38, .28)), min(line(s, vec2(0., .38), vec2(.52, -.12)), line(s, vec2(0., -.05), vec2(.66, -.52))))); }
        float on = float(i) == now ? smoothstep(-1.1, -.9, f * 3.4 - 1. - k.x) : 0., was = float(i) == mod(now + 3., 4.) ? 1. - f : 0.; if (e < d) { d = e; x = max(on * (.35 + .65 * smoothstep(1., .75, f)), was * .35); } }
      float cut = smoothstep(.055, .028, d + .02 * (chip - .5)); base *= 1. - .55 * cut; ao = 1. - .4 * cut; glow = mix(uTint, vec3(.7, .9, 1.), .4) * cut * (.05 + 1.5 * x); more += base * uTint * 1.5 * x * smoothstep(.5, .0, d); }
    float moss = smoothstep(.52, .74, fbm3(vP * .8 + 2.) + .30 * smoothstep(-6., -12.5, q.y) + .10 * Rn.y); base = mix(base, vec3(.030, .042, .014) * (.6 + chip), moss * .75); float snow = smoothstep(.40, .75, Rn.y + (fbm3(vP * 1.8) - .5) * .6); base = mix(base, vec3(.35, .38, .43), snow * .85); rough = mix(rough, .8, max(moss, snow)); ao *= mix(.4, 1., smoothstep(-12.4, -10.6, q.y));
    ${kit.heart} ${kit.fade}`, { extra: kit.extra })
  const way = new CatmullRomCurve3(SNAKE.map(([a, b]) => v(a, b, 0))), swell = (t) => 0.50 * (0.30 + 0.70 * ease(t / 0.06)) * (1 + 0.42 * Math.sin(Math.PI * clamp((t - 0.93) / 0.07)) - 0.62 * ease((t - 0.965) / 0.035))
  const snake = new Mesh(ribbon((a, b, d) => [a, b, -0.16 + d], (t) => { const p = way.getPointAt(t); return [p.x, p.y, 0.02 + 0.03 * Math.sin(t * 40)] }, swell, low ? 110 : 280, { thick: 0.13 }), runeBand(kit))
  yield
  const brow = way.getPointAt(0.972), eyes = many(new CylinderGeometry(0.085, 0.10, 0.08, 12).rotateX(Math.PI / 2), kit.metal(kit.outside, 0.9), 2)
  ENDS.forEach((k, i) => eyes.userData.put(i, (o) => o.position.set(brow.x + 0.05, brow.y + k * 0.20, 0.0)))
  frame.at(0, 0, 0, 0, () => surround(frame, W, H, 0, 0.06, 0.42))
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) frame.geo('iron', new TorusGeometry(0.30, 0.07, 6, 18).translate(a * (W / 2 + 0.20), b * (H / 2 + 0.20), 0.42))
  const edges = frame.done(), screen = hang({ w: W, h: H })
  stone.add(new Mesh(block, body), snake, eyes, ...edges.list, screen.group)
  stone.position.set(0, CY, -0.80); stone.rotation.x = TIP
  screen.group.position.set(0, 0, 0.02)

  // What it stands on, and what keeps it upright
  y.lay('cut', (m) => m.block([-9.4, 9.4], [-0.5, 0.62], [-2.9, 1.0], { bevel: 0.09, ledge: 1.0 }))
  const loose = mason(low, 25)
  for (let i = 0; i < (low ? 26 : 64); i++) { const s = 0.22 + 0.62 * rnd(i, 31) ** 2, x = (rnd(i, 32) - 0.5) * 18.4; loose.rock(x, 0.55 + s * 0.25, 0.45 + 0.45 * rnd(i, 33) - 0.3 * s, s) }
  yield
  y.geo('cut', loose.done())
  for (const k of ENDS) {
    y.from([k * 9.9, 0.1, -5.2], [k * 8.2, 13.2, -2.7], 0.46, 0.46, 0, 1).from([k * 5.6, 0.0, -8.0], [k * 5.2, 15.6, -3.0], 0.5, 0.5, 0, 1).beam(k * 5.4, 6.0, -5.5, 0.30, 0.30, 5.2, 2)
    y.rope([[k * 8.75, 8.6, -0.5], [k * 9.0, 8.4, -1.8], [k * 8.7, 8.5, -3.2]], 0.10, 8).rope([[k * 8.75, 8.85, -0.5], [k * 9.02, 8.65, -1.8], [k * 8.7, 8.75, -3.2]], 0.10, 8)
  }
  // A ladder for whoever cleans the stone
  const foot = [8.7, 0.6, 2.7], top = [7.5, 9.6, 0.1]
  for (const k of ENDS) y.from([foot[0] + k * 0.38, foot[1], foot[2] + k * 0.1], [top[0] + k * 0.32, top[1], top[2] + k * 0.1], 0.12, 0.14)
  for (let i = 1; i < 15; i++) { const f = i / 15, p = foot.map((n, j) => n + (top[j] - n) * f); y.from([p[0] - 0.42, p[1], p[2] - 0.1], [p[0] + 0.42, p[1], p[2] + 0.1], 0.07) }

  // Steps of stone where the players sit
  y.lay('cut', (m) => { for (const [a0, a1] of [[0.42, 1.80], [-1.80, -0.42]]) { arcStep(m, 6.9, 8.25, -0.1, 0.75, a0, a1, { low }); arcStep(m, 8.25, 9.6, -0.1, 1.5, a0, a1, { low }) } })
  yield
  const furs = [], players = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const k = i % 2 ? 1 : -1, a = k * (0.56 + Math.floor(i / 2) * 0.38), r = i > 3 ? 8.95 : 7.6; furs.push([a - k * 0.17, r - 0.05, r > 8 ? 1.5 : 0.75]); return v(Math.sin(a) * r, r > 8 ? 1.5 : 0.75, Math.cos(a) * r) })
  const fur = many(new CylinderGeometry(0.62, 0.70, 0.12, 18, 2), piece(kit.outside, `bool inner_ = false; float h = vnoise(vec3(vO.xz * 34., vT.x * 9.)), h2 = vnoise(vec3(vO.x * 9., vO.z * 60., 2.)); base = mix(vec3(.16, .11, .065), vec3(.30, .27, .22), vT.x) * (.4 + .9 * h * h2 + .3 * h); N = normalize(N + (vec3(h, h2, vnoise(vO * 30.)) - .5) * 1.1); rough = 1.; ${kit.heart} ${kit.fade}`, { extra: kit.extra, vary: 'float a_ = atan(position.x, position.z); p.xz *= 1. + .16 * sin(a_ * 5. + tone.x * 20.) * step(.3, length(position.xz)); p.y -= .05 * length(position.xz);' }), furs.length)
  furs.forEach(([a, r, h], i) => { fur.userData.tone(i, rnd(i, 8), 0, 0, 0); fur.userData.put(i, (o) => { o.position.set(Math.sin(a) * r, h + 0.07, Math.cos(a) * r); o.rotation.y = a }) })
  const hues = [[1, 0.45, 0.35], [1, 0.72, 0.25], [0.45, 0.95, 0.5], [0.35, 0.8, 1], [0.75, 0.5, 1], [1, 0.5, 0.8], [0.6, 1, 0.85], [0.95, 0.9, 0.6]]
  // Their lights: a bowl of bronze on three feet of iron, on a post
  const legs = [0, 1, 2].map((k) => new CylinderGeometry(0.030, 0.040, 0.55, 6).rotateX(0.62).translate(0, 0.20, 0.17).rotateY((k * Math.PI * 2) / 3))
  const post = many(flat([lathe([[0, 1.90], [0.22, 1.90], [0.36, 2.10], [0.42, 2.16], [0.45, 2.13], [0.40, 1.98], [0.27, 1.78], [0.12, 1.70], [0.10, 1.55], [0.15, 1.45], [0.085, 1.30], [0.075, 0.85], [0.13, 0.76], [0.075, 0.66], [0.07, 0.40], [0.12, 0.30], [0, 0.28]], low ? 12 : 24), ...legs]), piece(kit.outside, `bool inner_ = false; if (vO.y > 1.68 || abs(vO.y - .76) < .1 || abs(vO.y - 1.45) < .09) { bronze(vO * 2.6, .6, N, base, rough, metal); float a = atan(vO.x, vO.z) * 3.8197; if (vO.y > 1.95 && vO.y < 2.1) { float c_ = smoothstep(.10, .05, rune(vec2((fract(a) - .5) * 1.2, (vO.y - 2.03) / .15), floor(a) + vT.a)); base *= 1. - .7 * c_; } } else { iron(vO * 3., N, base, rough, metal); base *= 1.25; } glow = vT.rgb * smoothstep(1.94, 2.10, vO.y) * step(length(vO.xz), .38) * 1.2; ${kit.heart} ${kit.fade}`, { extra: kit.extra }), players.length)
  players.forEach((p, i) => { post.userData.tone(i, ...hues[i], i); post.userData.put(i, (o) => { o.position.copy(p); o.rotation.y = i * 1.7 }) })
  const flames = createFire(shared, players.map((p, i) => [p.x, p.y + 2.06, p.z, 0.8, ...hues[i]]))

  // The ink on its plinth, and the quill
  y.lay('cut', (m) => { const C = Math.PI, ring = (r, y0, y1) => { const f = (u, q, d) => [Math.sin(u / r) * (r + d), q, 4.4 + Math.cos(u / r) * (r + d)], lid = (u, q, d) => [Math.sin(-u / r) * q, y1 + d - 0.02, 4.4 + Math.cos(-u / r) * q]; m.sheet(f, -C * r, C * r, y0, y1, 26, 1).wall(f, -C * r, C * r, [[y0, y1]], { loop: true, size: 0.75, bevel: 0.05 }).wall(lid, -C * r, C * r, [[r - 0.75, r, 0, 0.8]], { loop: true, bevel: 0.05 }) }; ring(2.15, -0.1, 0.20); ring(1.70, 0.10, 0.44) })
  const pot = new Mesh(lathe([[0, 1.05], [1.05, 1.05], [1.20, 1.42], [1.42, 1.46], [1.44, 1.38], [1.40, 1.26], [1.50, 0.80], [1.30, 0.40], [0.92, 0.26], [1.12, 0.10], [1.15, 0], [0, 0]], low ? 30 : 72).scale(0.92, 0.92, 0.92).translate(0, 0.42, 4.4), piece(kit.outside, `bool inner_ = false; vec3 q = (vO - vec3(0., .42, 4.4)) / .92; float r = length(q.xz), a = atan(q.x, q.z); bronze(vO * 1.6, .6, N, base, rough, metal); if (q.y > .5 && q.y < 1.0 && r > 1.2) { vec4 b = relief(uBraid, vec2((q.y - .5) / .5, a * 1.6), vec3(0., 1., 0.), normalize(vec3(q.z, 0., -q.x)), 1.8, N); base *= .3 + b.b; ao = .4 + .6 * b.b; } if (r < 1.06 && q.y > 1.) { float n_ = fbm3(vec3(q.xz * 1.8 + vec2(sin(a + uTime * .4), cos(a - uTime * .3)) * r, uTime * .2)); base = vec3(.004, .01, .02); rough = .05; metal = 0.; glow = uTint * smoothstep(.36, .72, n_) * 1.3; } ${kit.heart} ${kit.fade}`, { extra: kit.extra }))
  const quill = new Group(), S = 9.4, bend = (t) => v(0.9 * t * t, S * t, 0.5 * t * t)
  // The vane splits into barbs here and there, like a feather that has been used.
  const rags = (a, s) => 1 - 0.20 * Math.max(0, Math.sin(a * 23 + s * 2)) ** 14 - 0.12 * Math.max(0, Math.sin(a * 41 + s)) ** 20
  const vane = flat(ENDS.map((s) => sheet((a, b) => { const t = 0.16 + 0.84 * a, wide = (s > 0 ? 0.95 : 0.62) * Math.sin(Math.PI * Math.min(1, a * 1.02) ** 0.62) ** 0.75 * rags(a, s); return bend(t).add(v(s * wide * b, -0.95 * b * b * (1 - 0.4 * a), 0.24 * b * b + 0.03 * Math.sin(a * 60) * b)) }, low ? 40 : 110, low ? 5 : 8, (a, b) => [a * 9, s * b])))
  yield
  const feather = new Mesh(vane, piece(kit.outside, 'if (dot(N, V) < 0.) N = -N; float b = abs(vUv.y), s = vUv.x * 13. + b * 5.5, barb = fract(s) - .5, split = vnoise(vec3(vUv.x * 2.4, sign(vUv.y) * 3., 1.)), fine = fract(s * 5.) - .5; if (b > .5 && split > .60 && b > 1.35 - split * .75 + .25 * abs(barb)) discard; if (b > .93 + .05 * vnoise(vec3(s * 2., 1., 1.))) discard; base = vec3(.010, .012, .018) + vec3(.012, .020, .040) * smoothstep(.2, .9, b); base *= .75 + .6 * abs(fine); N = normalize(N + vec3(0., barb * .5 + fine * .4, 0.)); rough = .34; more += vec3(.02, .07, .16) * pow(1. - max(dot(N, V), 0.), 2.) * 1.4; ao = .55 + .45 * abs(barb) * 2.;', { more: { side: DoubleSide } }))
  const shaft = new Mesh(tapered(new CatmullRomCurve3([v(0, 0, 0), bend(0.25), bend(0.5), bend(0.75), bend(1)]), low ? 24 : 60, 10, (t) => 0.13 * (1 - 0.8 * t) * Math.min(1, 0.15 + t * 9)), piece(kit.outside, 'base = mix(vec3(.50, .44, .34), vec3(.05), smoothstep(.12, .35, vUv.x)); base *= .8 + .3 * vnoise(vec3(vUv.x * 40., vUv.y * 9., 1.)); rough = .35; if (vUv.x < .05) { base = vec3(.01); glow = uTint * 1.6; }'))
  quill.add(feather, shaft)
  const drops = wisps(kit, 26), a = y.done(), kept = goods(kit, [['jar', -3.0, 0, 4.0, 0.8], ['jar', -3.5, 0, 3.4, 0.65], ['bucket', 2.6, 0, 3.5, 0.62], ['basket', 3.3, 0, 3.9, 0.7]], kit.outside)
  group.add(stone, ...a.list, fur, post, flames.mesh, pot, quill, drops, ...kept)
  const nib = v(0, 0, 0), aim = v(0, 0, 0), board = (x, z, out) => out.set((x - 0.5) * W * 0.86, CY + (z - 0.5) * H * 0.80, -0.55 - (z - 0.5) * H * 0.8 * Math.sin(-TIP)), glad = new Float32Array(8), inkAt = v(0, 1.62, 4.4)
  let wait = 2, dip = 0
  return {
    group, screen, hearth: v(0, 3.5, 5.5), parts: [[screen.back, edges.wood], [post], [feather, pot, snake], [a.cut]],
    at: [v(0, 17.0, -0.2), v(-6.6, 4.8, 5.2), v(5.6, 17.8, 1.4), v(6.9, 2.9, 5.2)],
    tick(t, o, chosen, eye, dt) {
      // Loops and strokes, and now and then back to the pot for ink
      dip += dt * 0.09
      const k = dip % 1, at_pot = ease((0.12 - Math.abs(k - 0.5)) * 14), s = t * 0.8
      board(0.5 + 0.42 * Math.sin(s * 0.37) + 0.05 * Math.sin(s * 2.9), 0.5 + 0.36 * Math.sin(s * 0.53 + 1) + 0.07 * Math.cos(s * 2.9), aim).lerp(inkAt, at_pot)
      nib.lerp(aim, Math.min(1, dt * 5))
      quill.position.copy(nib)
      quill.rotation.set(0.42 - 0.35 * at_pot + 0.03 * Math.sin(s * 2.9), 0.25, -0.62 + 0.06 * Math.sin(s * 1.7))
      quill.scale.setScalar(0.6 + 0.4 * ease(o * 1.6))
      wait -= dt
      if (wait < 0 && o > 0.6) { wait = 1.6 + Math.random() * 2; glad[Math.floor(Math.random() * 8)] = 1 }
      players.forEach((p, i) => { glad[i] *= Math.exp(-dt * 0.9); flames.at.setW(i, (0.75 + 1.1 * glad[i]) * ease(o * 2.4 - i * 0.14)) })
      flames.at.needsUpdate = true
      for (let i = 0; i < 26; i++) { const j = i % 8, p = players[j], q = ((t * 0.22 + rnd(i, 2)) % 1), show = i < 16 ? Math.max(chosen === 1 ? 0.7 : 0.25, glad[j]) : 1; if (i < 16) throwAt(drops, i, nib, aim.set(p.x, p.y + 2.2, p.z), q, 1.2, 0.10 * show, hues[j]); else throwAt(drops, i, inkAt, nib, (t * 0.5 + rnd(i, 4)) % 1, 1.5, 0.08 * at_pot, [0.4, 0.8, 1]) }
    },
  }
}
