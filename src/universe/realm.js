import { CatmullRomCurve3, Color, CylinderGeometry, Group, LatheGeometry, Mesh, TorusGeometry, TubeGeometry, Vector2, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createFire } from './carve'
import { createHeart } from './hearts'
import { piece } from './kit'
import { mason } from './mason'
import { barkMaterial, limb } from './tree'
import { sized } from './wood'

const v = (x, y, z) => new Vector3(x, y, z)
const rnd = (i, k = 1) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }

export const FLOOR = -3 // where every stone lies, below the middle of its place
// The front of each station, and where the ways come in and go out, as directions round it.
export const gate = (i) => { const front = Math.PI - (i % 2 ? -1 : 1) * 0.26; return { front, come: front + (i ? -0.20 : 0.06), go: front + (i ? 1.02 : 1.12) } }
let bark = null

// The floor of a stone: slabs in rings, a ring of blocks for the runes, and a rim that
// frost has broken. Every slab lies a little different. Measures in units of the world.
function pave(w, low, seed) {
  const m = mason(low, seed + 40), face = (a, q) => [Math.sin(a) * -q, 0, Math.cos(a) * -q], TAU = Math.PI * 2
  const lay = (r0, r1, n, shift, { rise = 0, rough = 1, ragged = 0 } = {}) => {
    for (let i = 0; i < n; i++) {
      const a0 = ((i + shift) / n) * TAU, a1 = ((i + 1 + shift) / n) * TAU, mid = (r0 + r1) / 2, far = r1 + ragged * (rnd(i, seed + 3) - 0.6), up = rise + (rnd(i, seed + r1 * 9) - 0.6) * 0.030 * rough
      // The joints stay as wide as they are near the middle.
      m.stone((u, q, d) => { const a = (a0 + a1) / 2 + u / mid, p = face(a, q); return [p[0], up + d, p[2]] }, -((a1 - a0) / 2) * mid, ((a1 - a0) / 2) * mid, -far, -r0, { push: 0, gap: 0.009, bevel: 0.034, deep: 0.075, worn: 0.42 * rough })
    }
  }
  ;[0.02, 0.17, 0.34, 0.51].forEach((r, i) => lay(r * w, [0.17, 0.34, 0.51, 0.68][i] * w, Math.round((6 + i * 7) * (w / 4.9)), i * 0.37))
  lay(0.685 * w, 0.875 * w, 18, 0, { rough: 0.5 })
  lay(0.88 * w, 0.985 * w, Math.round((low ? 30 : 44) * (w / 4.9)), 0.3, { rise: -0.012, rough: 1.6, ragged: 0.10 })
  return m.done()
}

// A project on the tree: a carved stone in the grip of its roots, and the place that
// stands on it.
export class Realm {
  // Step by step, see pace.js
  *make(shared, project, { low, wide: w, loadMap, carved, side, index, shot, step }) {
    this.radius = w * 1.02
    this.group = new Group()
    this.ground = new Group()
    this.group.add(this.ground)
    this.uniforms = { ...shared, ...carved, uTint: { value: new Color(project.color) }, uWake: { value: 0 }, uFire: { value: [v(0, 0, 0), v(0, 0, 0)] }, uBurn: { value: 0 }, uScale: { value: 1 } }
    this.angle = Math.PI - side * 0.26 // it looks at whoever arrives
    const profile = [[0, -0.075], [w * 0.60, -0.075], [w * 0.95, -0.085], [w * 0.985, -0.11], [w, -0.17], [w * 1.0, -0.62], [w * 0.975, -0.70], [w * 0.92, -0.74], [w * 0.90, -0.92], [w * 0.80, -1.25], [w * 0.62, -1.75], [w * 0.42, -2.45], [w * 0.20, -3.05], [0, -3.4]]
    const g = new LatheGeometry(profile.map(([x, y]) => new Vector2(Math.max(0.0001, x), y)).reverse(), low ? 72 : 144)
    this.stone = new Mesh(g, piece({ ...this.uniforms, uWide: { value: w } }, /* glsl */ `
      float r = length(vO.xz) / uWide, top = step(-.2, vO.y) * max(step(.7, vNo.y), step(r, .955)), a = atan(vO.x, vO.z); vec3 Rr = normalize(mat3(modelMatrix) * vec3(vO.x, 0., vO.z)), Tt = normalize(mat3(modelMatrix) * vec3(vO.z, 0., -vO.x)); rock(vO * .85, close * .6, N, base, rough); base *= .92;
      // Paving in rings, and the marks that wake up when somebody arrives
      if (top > .5) { float deep_ = smoothstep(-.030, -.066, vO.y), id = vOwn.x > 1.5 ? .4 : vOwn.x, lv = vOwn.y; base *= (.62 + .72 * id) * (id < .4 ? vec3(1.10, 1.02, .92) : vec3(.96, .99, 1.02)); ao = mix(.22, 1., smoothstep(.0, .6, lv)) * mix(1., .55, deep_); float edge = smoothstep(.45, .62, lv) * smoothstep(1., .72, lv); base = mix(base, base * 1.6 + .01, edge * .55); base = mix(base, vec3(.034, .027, .019) * (.6 + .8 * vnoise(vO * 30.)), deep_);
        float worn = smoothstep(.40, .62, vnoise(vO * .75 + 3.)) * max(deep_, 1. - smoothstep(.2, .95, lv + .5 * vnoise(vO * 9.) - .2)); base = mix(base, mix(vec3(.020, .031, .010), vec3(.066, .084, .024), vnoise(vO * 24.)), worn * .85); rough = mix(rough, .97, worn);
        float sl = a / 6.28318 * 36. + 18., band = (r - .70) / .17, m = rune(vec2((fract(sl) - .5) * 1.05, band), floor(sl)), cut = smoothstep(.075, .035, m) * step(abs(band), .5) * step(.9, lv); base *= 1. - .75 * cut; float wake = smoothstep(0., .12, uWake * 1.15 - fract(floor(sl) / 36.)); float core = smoothstep(.066, .0, m); base *= 1. - .45 * smoothstep(.11, .07, m) * (1. - cut) * step(abs(band), .5) * step(.9, lv); glow = uTint * uTint * cut * (.18 + 1.7 * core * core) * wake * (.07 + .22 * pow(.5 + .5 * sin(uTime * .8 - floor(sl) * .52), 4.) + 1.5 * exp(-pow((uWake * 1.15 - fract(floor(sl) / 36.) - .06) * 14., 2.)));
        float snow = smoothstep(.40, .74, fbm3(vO * .9) * .7 + vnoise(vO * 7.) * .14 + (r - .80) * 1.0) * smoothstep(.80, .90, r); base = mix(base, vec3(.36, .39, .43), snow * .8); N = normalize(mix(N, vec3(0., 1., 0.), snow * .5)); rough = mix(rough, .75, snow); }
      else if (vO.y > -.66) { vec4 b = relief(uBraid, vec2((-vO.y - .17) / .45, a * ${(Math.round((Math.PI * 2 * w) / 2.364) / Math.PI / 2).toFixed(5)}), vec3(0., -1., 0.), Tt, 1.8, N); base *= .35 + .95 * b.b; ao = .4 + .6 * b.b; }
      else { ao = .75; base *= .8; float damp = smoothstep(.42, .70, fbm3(vO * .8 + 6.)) * smoothstep(-2.8, -.8, vO.y); base = mix(base, mix(vec3(.026, .040, .012), vec3(.075, .095, .026), vnoise(vO * 9.)), damp * .8); }
      // Bright, broken stone where the rim has chipped
      base *= 1. + 1.1 * smoothstep(.10, .55, chip_);
      more += base * uTint * .35 * uWake * top * smoothstep(.75, .1, r);`, {
      extra: 'uniform float uWide, uWake;', attrs: 'attribute vec2 own;', declare: 'varying vec3 vNo; varying float chip_; varying vec2 vOwn;',
      vary: 'vNo = normal; vOwn = own; float lump = smoothstep(-.80, -1.6, p.y); float a0 = atan(p.x, p.z); p.xz *= 1. + lump * (.10 * sin(a0 * 5. + p.y * 2.) + .07 * sin(a0 * 11. - p.y * 3.)); p.y -= lump * .22 * sin(a0 * 7.); float rim_ = smoothstep(.93, .99, length(position.xz) / WIDE_) * smoothstep(-.9, -.6, p.y); chip_ = rim_ * smoothstep(.35, .9, sin(a0 * 13. + 1.) * .5 + sin(a0 * 31. + 2.) * .35 + sin(a0 * 57.) * .25); p.xz *= 1. - chip_ * .045; p.y -= chip_ * .10 * step(-.2, position.y); vO = p;'.replace('WIDE_', w.toFixed(3)),
    }))
    this.paving = new Mesh(pave(w, low, index), this.stone.material)
    yield
    // Two iron fire bowls, left and right of the way in
    const { front } = gate(index), sides = project.id === 'request-stop' ? [-0.66, 0.16] : [-0.60, 0.60], bowls = sides.map((a) => v(Math.sin(front + a) * 0.80 * w, 0, Math.cos(front + a) * 0.80 * w)) // not before the wagon
    const iron = new Mesh(mergeGeometries(bowls.flatMap((b) => [
      new LatheGeometry([[0, 1.02], [0.16, 1.05], [0.32, 1.18], [0.40, 1.36], [0.42, 1.36], [0.36, 1.14], [0.18, 0.98], [0, 0.95]].map(([x, y]) => new Vector2(Math.max(0.0001, x), y)).reverse(), low ? 16 : 30),
      new TorusGeometry(0.27, 0.022, 6, 24).rotateX(Math.PI / 2).translate(0, 0.45, 0),
      ...[0, 1, 2].map((k) => { const a = k * 2.094 + 0.4, p = (r, y) => v(Math.sin(a) * r, y, Math.cos(a) * r); return new TubeGeometry(new CatmullRomCurve3([p(0.34, 1.22), p(0.24, 0.80), p(0.27, 0.40), p(0.44, 0.02)]), 12, 0.030, 6) }),
    ].map((q) => q.scale(0.8, 0.8, 0.8).translate(b.x, 0, b.z)))), piece(this.uniforms, 'iron(vO * 2.2, N, base, rough, metal); glow = vec3(2.0, .52, .08) * smoothstep(.93, 1.07, vO.y) * smoothstep(.1, .0, abs(fbm3(vO * 6. + uTime * .2) - .55));'))
    this.fires = bowls.map((b) => b.clone().setY(1.5))
    this.fire = createFire(shared, bowls.map((b) => [b.x, 0.98, b.z, 0.70]))
    this.bowls = new Group()
    this.bowls.add(iron, this.fire.mesh)
    yield
    // The hand of the tree. Out of the wrist of the great bough (see growTree) grow fingers of root. They
    // spread under the stone, lie close along its belly, and close over the rim.
    const holds = low ? 5 : 7, list = [], shut = [gate(index).come, gate(index).go], keep = project.id === 'fusion-trail' ? [-1, 1].map((k) => this.angle + Math.atan2(k * 9.2, -3)) : []
    for (let i = 0; i < holds; i++) {
      let a = (i / holds) * Math.PI * 2 + (rnd(i, side + index) - 0.5) * 0.34 + index
      for (const [b, wide] of [...shut.map((x) => [x, 0.36]), ...keep.map((x) => [x, 0.40])]) { const d = Math.atan2(Math.sin(a - b), Math.cos(a - b)); if (Math.abs(d) < wide) a += (Math.sign(d) || 1) * wide - d } // not in a way, and not through a tower
      const turn = (rnd(i, 3) - 0.5) * 0.5, long = rnd(i, 5), R = (low ? 0.80 : 0.72) + rnd(i, 7) * 0.22, at = (r, y, da = 0) => v(Math.sin(a + da) * r, y, Math.cos(a + da) * r)
      const pts = [at(0.35, -9.4, -turn), at(0.95, -7.7, -turn * 0.9), at(w * 0.36, -5.35, -turn * 0.7), at(w * 0.70, -3.30, -turn * 0.45), at(w * 0.985, -1.72, -turn * 0.2), at(w * 1.075, -0.62), at(w * 1.045, 0.10, turn * 0.10), at(w * 0.955, 0.17, turn * 0.24), at(w * (0.885 - long * 0.05), 0.07, turn * 0.38), at(w * (0.83 - long * 0.09), -0.05, turn * 0.52)]
      const size = sized(pts, [R * 1.25, R * 1.10, R * 0.92, R * 0.94, R * 0.72, R * 0.66, R * 0.46, R * 0.40, R * 0.24, R * 0.09]) // thicker at its joints, like a finger
      list.push(limb(pts, R, 0.05, { size, along: low ? 30 : 58, around: low ? 8 : 13, seed: i * 3 + side, ribs: 3, rough: 1.2, tile: 2.4 }))
      // A thinner one leaves it below the rim and holds on beside it
      if (!low && i % 2 === 0) { const e = i % 4 ? -1 : 1, da = e * 0.30; list.push(limb([at(w * 0.62, -3.75, -turn * 0.5), at(w * 0.84, -2.50, da * 0.35), at(w * 1.00, -1.45, da * 0.75), at(w * 1.055, -0.70, da), at(w * 1.045, -0.18, da * 1.2), at(w * 0.985, 0.08, da * 1.38), at(w * 0.92, 0.04, da * 1.5)], R * 0.52, 0.05, { along: 34, around: 9, seed: i * 5 + side, ribs: 3, onto: [list.at(-1).userData.limb], tile: 2.4 })) }
      yield
    }
    bark ??= barkMaterial(shared, low, v(0.36, 0.95, 1.55))
    this.roots = new Mesh(mergeGeometries(list), bark)
    list.forEach((x) => x.dispose())
    yield
    for (const o of [this.stone, this.paving, this.roots, this.bowls]) o.position.y = FLOOR
    this.heart = yield* createHeart(project.id, this.uniforms, { low, loadMap, project, shot, step, index, shared })
    this.portal = this.heart.screen
    this.screens = this.heart.screens ?? [this.portal]
    this.core = new Group()
    this.core.position.y = FLOOR + 0.02
    this.core.rotation.y = this.angle
    this.core.add(this.heart.group)
    this.ground.add(this.stone, this.paving, this.roots, this.bowls, this.core)
    this.chosen = 0
    this.open = 0
    this.turn = 0
    this.push = 0
    this.jolt = 9
    this.facing = null // on the map: which way its front looks
    this.up = 1 // 0 once the picture can be touched
  }

  // A tap makes every light in it flare up.
  poke() { this.jolt = 0 }

  // built: how far the place has woken up. inside: 0 on arrival, 1 when it is looked at closely.
  tick(time, dt, built, inside, eye, still, easel = null) {
    this.jolt += dt
    this.open = built
    if (!this.held) { this.turn += this.push * dt; this.push *= Math.exp(-dt * 2.2); this.turn *= Math.exp(-dt * 0.12) }
    this.ground.rotation.set(0, this.turn + (this.facing === null ? 0 : this.facing - this.angle), 0)
    this.uniforms.uWake.value = still ? 1 : Math.min(1, built * 1.05)
    this.up = built > 0.4 ? 0 : 1
    this.group.updateMatrixWorld()
    this.fires.forEach((p, i) => this.bowls.localToWorld(this.uniforms.uFire.value[i].copy(p)))
    this.uniforms.uScale.value = this.group.scale.x || 1
    this.uniforms.uBurn.value = 0.7 + 0.9 * Math.min(1, built * 1.4)
    this.fire.uniforms.uShow.value = 0.6 + 0.4 * built
    this.heart.tick(still ? 6.4 : time, dt, Math.max(0, Math.min(1, built)), this.chosen, eye, inside, still ? 0 : Math.exp(-this.jolt * 1.3))
    for (const s of this.screens) s.paint(easel, dt, built > 0.35, still)
  }

  spot(i, out) { return this.heart.group.localToWorld(out.copy(this.heart.at[i])) }
}
