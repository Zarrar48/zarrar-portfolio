import { CatmullRomCurve3, Color, CylinderGeometry, Group, LatheGeometry, Mesh, TorusGeometry, TubeGeometry, Vector2, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createFire } from './carve'
import { createHeart } from './hearts'
import { piece } from './kit'
import { barkMaterial, limb } from './tree'

const R = 5
const v = (x, y, z) => new Vector3(x, y, z)
const rnd = (i, k = 1) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }

export const FLOOR = -3 // where every stone lies, below the middle of its place
let bark = null

// A project on the tree: a carved stone in the grip of its roots, and the place that
// stands on it.
export class Realm {
  constructor(shared, project, { low, loadMap, carved, side, index, shot, step }) {
    this.radius = R
    this.group = new Group()
    this.ground = new Group()
    this.group.add(this.ground)
    this.uniforms = { ...shared, ...carved, uTint: { value: new Color(project.color) }, uWake: { value: 0 }, uFire: { value: [v(0, 0, 0), v(0, 0, 0)] }, uBurn: { value: 0 }, uScale: { value: 1 } }
    const w = 0.98 * R
    this.angle = Math.PI - side * 0.26 // it looks at whoever arrives
    const profile = [[0, 0], [w * 0.55, 0], [w * 0.58, -0.05], [w * 0.60, 0], [w * 0.80, 0], [w * 0.82, -0.05], [w * 0.84, 0], [w * 0.955, 0], [w * 0.985, -0.05], [w, -0.13], [w * 1.0, -0.62], [w * 0.975, -0.70], [w * 0.92, -0.74], [w * 0.90, -0.92], [w * 0.80, -1.25], [w * 0.62, -1.75], [w * 0.42, -2.45], [w * 0.20, -3.05], [0, -3.4]]
    const g = new LatheGeometry(profile.map(([x, y]) => new Vector2(Math.max(0.0001, x), y)).reverse(), low ? 72 : 144)
    this.stone = new Mesh(g, piece({ ...this.uniforms, uWide: { value: w } }, /* glsl */ `
      float r = length(vO.xz) / uWide, top = step(.7, vNo.y) * step(-.2, vO.y), a = atan(vO.x, vO.z); vec3 Rr = normalize(mat3(modelMatrix) * vec3(vO.x, 0., vO.z)), Tt = normalize(mat3(modelMatrix) * vec3(vO.z, 0., -vO.x)); rock(vO * .85, close * .6, N, base, rough); base *= .92;
      // Paving in rings, and the marks that wake up when somebody arrives
      if (top > .5) { float ring = floor(r / .1833), n = 6. + ring * 7., s = a / 6.28318 * n + ring * .37, id = hash(vec3(floor(s), ring, 2.)); float e = min(min(fract(s), 1. - fract(s)) * 6.28318 * r * uWide / n, min(fract(r / .1833), 1. - fract(r / .1833)) * .1833 * uWide); if (r < .66) { base *= .70 + .65 * id; base *= mix(.25, 1., smoothstep(.015, .07, e)); ao = mix(.5, 1., smoothstep(0., .12, e)); float worn = smoothstep(.40, .62, vnoise(vO * .75 + 3.)) * smoothstep(.17, .02, e + .05 * vnoise(vO * 9.)); base = mix(base, mix(vec3(.030, .045, .014), vec3(.085, .105, .028), vnoise(vO * 14.)), worn * .85); rough = mix(rough, .97, worn); N = normalize(N + (Rr * (id - .5) + Tt * (fract(id * 9.) - .5)) * .12); }
        float sl = a / 6.28318 * 36., band = (r - .70) / .17, m = rune(vec2((fract(sl) - .5) * 1.05, band), floor(sl)), cut = smoothstep(.075, .035, m) * step(abs(band), .5); base *= 1. - .75 * cut; float wake = smoothstep(0., .12, uWake * 1.15 - fract(floor(sl) / 36. + .5)); glow = uTint * uTint * cut * wake * (.07 + .22 * pow(.5 + .5 * sin(uTime * .8 - floor(sl) * .52), 4.) + 1.5 * exp(-pow((uWake * 1.15 - fract(floor(sl) / 36. + .5) - .06) * 14., 2.)));
        float snow = smoothstep(.40, .74, fbm3(vO * .9) * .7 + vnoise(vO * 7.) * .14 + (r - .80) * 1.0) * smoothstep(.80, .90, r); base = mix(base, vec3(.36, .39, .43), snow * .8); N = normalize(mix(N, vec3(0., 1., 0.), snow * .5)); rough = mix(rough, .75, snow); }
      else if (vO.y > -.66) { vec4 b = relief(uBraid, vec2((-vO.y - .13) / .47, a * uWide / 1.0 / 2.35 * .994), vec3(0., -1., 0.), Tt, 1.8, N); base *= .35 + .95 * b.b; ao = .4 + .6 * b.b; }
      else { ao = .75; base *= .8; float damp = smoothstep(.42, .70, fbm3(vO * .8 + 6.)) * smoothstep(-2.8, -.8, vO.y); base = mix(base, mix(vec3(.026, .040, .012), vec3(.075, .095, .026), vnoise(vO * 9.)), damp * .8); }
      // Bright, broken stone where the rim has chipped
      base *= 1. + 1.1 * smoothstep(.10, .55, chip_);
      more += base * uTint * .35 * uWake * top * smoothstep(.75, .1, r);`, {
      extra: 'uniform float uWide, uWake;', declare: 'varying vec3 vNo; varying float chip_;',
      vary: 'vNo = normal; float lump = smoothstep(-.80, -1.6, p.y); float a0 = atan(p.x, p.z); p.xz *= 1. + lump * (.10 * sin(a0 * 5. + p.y * 2.) + .07 * sin(a0 * 11. - p.y * 3.)); p.y -= lump * .22 * sin(a0 * 7.); float rim_ = smoothstep(.93, .99, length(position.xz) / WIDE_) * smoothstep(-.9, -.6, p.y); chip_ = rim_ * smoothstep(.35, .9, sin(a0 * 13. + 1.) * .5 + sin(a0 * 31. + 2.) * .35 + sin(a0 * 57.) * .25); p.xz *= 1. - chip_ * .045; p.y -= chip_ * .10 * step(-.2, position.y); vO = p;'.replace('WIDE_', w.toFixed(3)),
    }))
    // Two iron fire bowls, left and right of the way in
    const entry = Math.PI - side * 0.42, bowls = [-1, 1].map((s) => v(Math.sin(entry + s * 0.40) * w * 0.925, 0, Math.cos(entry + s * 0.40) * w * 0.925))
    const iron = new Mesh(mergeGeometries(bowls.flatMap((b) => [
      new LatheGeometry([[0, 1.02], [0.16, 1.05], [0.32, 1.18], [0.40, 1.36], [0.42, 1.36], [0.36, 1.14], [0.18, 0.98], [0, 0.95]].map(([x, y]) => new Vector2(Math.max(0.0001, x), y)).reverse(), low ? 16 : 30),
      new TorusGeometry(0.27, 0.022, 6, 24).rotateX(Math.PI / 2).translate(0, 0.45, 0),
      ...[0, 1, 2].map((k) => { const a = k * 2.094 + 0.4, p = (r, y) => v(Math.sin(a) * r, y, Math.cos(a) * r); return new TubeGeometry(new CatmullRomCurve3([p(0.34, 1.22), p(0.24, 0.80), p(0.27, 0.40), p(0.44, 0.02)]), 12, 0.030, 6) }),
    ].map((q) => q.scale(0.8, 0.8, 0.8).translate(b.x, 0, b.z)))), piece(this.uniforms, 'iron(vO * 2.2, N, base, rough, metal); glow = vec3(2.0, .52, .08) * smoothstep(.93, 1.07, vO.y) * smoothstep(.1, .0, abs(fbm3(vO * 6. + uTime * .2) - .55));'))
    this.fires = bowls.map((b) => b.clone().setY(1.5))
    this.fire = createFire(shared, bowls.map((b) => [b.x, 0.98, b.z, 0.70]))
    this.bowls = new Group()
    this.bowls.add(iron, this.fire.mesh)
    // Roots that hold it
    const holds = low ? 5 : 8, list = []
    for (let i = 0; i < holds; i++) {
      const a = (i / holds) * Math.PI * 2 + rnd(i, side) * 0.5, at = (r, y, da = 0) => v(Math.sin(a + da) * r * w, y, Math.cos(a + da) * r * w), turn = (rnd(i, 3) - 0.5) * 0.7
      list.push(limb([at(0.05, -5.6, -turn), at(0.16, -4.5, -turn * 0.8), at(0.60, -3.1, -turn * 0.6), at(0.98, -1.5, -turn * 0.2), at(1.045, -0.45), at(0.985, 0.10, turn * 0.25), at(0.84 - rnd(i, 5) * 0.12, 0.09, turn * 0.6), at(0.72 - rnd(i, 6) * 0.18, 0.0, turn)], 0.34 + rnd(i, 7) * 0.16, 0.03, { along: low ? 26 : 46, around: low ? 7 : 11, seed: i * 3 + side, ribs: 3 }))
    }
    bark ??= barkMaterial(shared, low, v(0.36, 0.95, 1.55))
    this.roots = new Mesh(mergeGeometries(list), bark)
    list.forEach((x) => x.dispose())
    // The arm of the tree that carries it. It stays still while the stone turns.
    this.arm = new Mesh(limb([v(0, -4.0, 0), v(side * 0.5, -6.2, 0.8), v(side * 3.2, -9.0, 4.6), v(side * 9, -12.2, 12), v(side * 16, -15.5, 21)], 0.85, 2.5, { along: low ? 40 : 80, around: low ? 12 : 22, seed: 4 + side, ribs: 5 }), bark)
    this.group.add(this.arm)
    for (const o of [this.stone, this.roots, this.bowls, this.arm]) o.position.y = FLOOR
    this.heart = createHeart(project.id, this.uniforms, { low, loadMap, project, shot, step, index, shared })
    this.portal = this.heart.screen
    this.screens = this.heart.screens ?? [this.portal]
    this.core = new Group()
    this.core.position.y = FLOOR + 0.02
    this.core.rotation.y = this.angle
    this.core.add(this.heart.group)
    this.ground.add(this.stone, this.roots, this.bowls, this.core)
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
