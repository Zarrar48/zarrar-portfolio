import { BufferAttribute, CatmullRomCurve3, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicMaterial, Raycaster, ShaderMaterial } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { light, noise, skyColour } from './glsl'
import { ease, rnd, TAU, v } from './kit'
import { LOW, veil } from './ocean'
import { barkMaterial, bough, GIRTH, layOf, limb } from './tree'

/* The whole World Tree, for those who fly: nine strands grow out of the low sea, wind
   round each other into one trunk, and part again into the crown over the clouds. One of
   its roots runs all the way to the king. The realms stand on that one (see tree.js), and
   the greatest bough reaches back over them. */
export const FOOT = v(-12, LOW, 535)
export const TRUNK = 20 // how thick it is, half way across
export const PERCH = v(-2, 112, 468) // the bare bough in front of the crown, where a bird can sit
const HEART = v(-12, 62, 528) // the middle of the crown

export function* createWorldTree(shared, sky, worldAt, low) {
  const group = new Group(), uniforms = { ...shared, ...sky.uniforms }, wood = [], stems = [], n = (x) => Math.max(4, Math.round(low ? x * 0.55 : x))
  const heart = (y) => v(FOOT.x + 3 * Math.sin(y * 0.021), y, FOOT.z - 7 * ease((y + 106) / 200))
  const round = (y, a, r) => { const turn = a + (y + 100) * 0.0135; return heart(y).add(v(Math.sin(turn) * r, 0, Math.cos(turn) * r)) }
  // What the raven cannot fly through: the trunk, its roots and the greatest boughs, as round
  // pieces from point to point.
  const holds = [], hard = (pts, r0, r1, n) => { const c = new CatmullRomCurve3(pts, false, 'centripetal'); let a = c.getPoint(0); for (let i = 1; i <= n; i++) { const b = c.getPoint(i / n); holds.push([a.x, a.y, a.z, b.x - a.x, b.y - a.y, b.z - a.z, r0 + (r1 - r0) * ((i - 1) / n), r0 + (r1 - r0) * (i / n)]); a = b } }
  hard([heart(-112), heart(-70), heart(-20), heart(30), heart(78)], 17.5, 6, 10)
  // The heart of it
  wood.push(limb([heart(-112), heart(-70), heart(-20), heart(30), heart(78), heart(100)], 15.5, 2.2, { along: n(80), around: n(30), seed: 3, ribs: 9 }))
  const N = 9, clear = (p, r = 0) => p.distanceTo(PERCH) > 34 + r && !(p.z < PERCH.z + 12 && p.y > 78) // the perch has the whole world before it
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU + 0.3 * (rnd(i, 2) - 0.5), thick = 7.2 + 2.6 * rnd(i, 3), fork = -30 + 62 * (((i * 4) % N) / N) + 8 * rnd(i, 4)
    // Down into the sea
    const root = (r, y) => { const t = a - 0.35 + 0.0022 * r * (rnd(i, 5) - 0.5) * 6; return v(FOOT.x + Math.sin(t) * r, y, FOOT.z + Math.cos(t) * r) }
    hard([round(-64, a, 12), root(24, -88), root(44, -100), root(68, -103)], thick * 0.95, thick * 0.5, 6)
    wood.push(limb([round(-38, a, 11), round(-64, a, 13.5), root(24, -88), root(40 + 8 * rnd(i, 6), -100), root(62 + 12 * rnd(i, 7), -105 + 5 * rnd(i, 8)), root(88 + 16 * rnd(i, 9), -113)], thick, 2.6, { along: n(56), around: n(15), seed: i * 1.7 + 2, ribs: 4 }))
    yield
    // Up along the trunk, and out into the crown
    const way = i === 0 ? Math.PI : Math.PI + (i / N) * TAU + 0.35 * (rnd(i, 11) - 0.5), far = i === 0 ? 178 : 88 + 40 * rnd(i, 12), rise = i === 0 ? 34 : 24 + 44 * rnd(i, 13)
    const out = (k, y) => heart(fork).add(v(Math.sin(way) * far * k, y, Math.cos(way) * far * k * (i === 0 ? 1 : 0.86)))
    const pts = [round(-72, a, 10.5), round(-40, a, 10.8), round(fork - 14, a, 10), out(0.15, rise * 0.24), out(0.42, rise * 0.66 + 4), out(0.72, rise * 0.95), out(1, rise * (i === 0 ? 0.86 : 1.06))]
    hard(pts.slice(1), thick * 0.98, thick * 0.35, 9)
    bough(wood, stems, pts, thick * 1.04, { r1: 0.7, low, seed: i * 2.3 + 1, from: 0.40, along: 76, around: 16, ribs: 4, leaf: 11.5, free: clear, levels: [{ count: i === 0 ? 17 : 12, reach: 47, along: 15, around: 7, rise: 0.26 }, { count: 7, reach: 23, along: 7, around: 4, rise: 0.30, stems: low ? 8 : 9 }] })
    yield
  }
  yield
  // The top
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4 + 0.5, p = heart(56 + i * 7), d = v(Math.sin(a), 0, Math.cos(a)), r = 58 - i * 5
    bough(wood, stems, [p, p.clone().addScaledVector(d, r * 0.3).add(v(0, 14, 0)), p.clone().addScaledVector(d, r * 0.7).add(v(0, 30, 0)), p.clone().addScaledVector(d, r).add(v(0, 38, 0))], 3.4, { r1: 0.4, low, seed: i * 3.1 + 40, from: 0.20, along: 26, around: 8, leaf: 10.5, free: clear, levels: [{ count: 9, reach: 34, along: 10, around: 5, rise: 0.34 }, { count: 6, reach: 17, along: 6, around: 4, rise: 0.36, stems: low ? 7 : 9 }] })
    yield
  }
  yield
  // The perch: an old bough without leaves
  const from = heart(82), bare = [from, from.clone().lerp(PERCH, 0.4).add(v(4, 7, 0)), PERCH.clone().add(v(-3, -1.6, 17)), PERCH.clone().add(v(0, -0.34, 2.6)), PERCH.clone().add(v(0, -0.34, -1.4)), PERCH.clone().add(v(1.4, -1.5, -6)), PERCH.clone().add(v(2.2, -4.2, -11))]
  const near = []
  bough(near, [], bare, 2.7, { r1: 0.08, low: false, seed: 77, from: 0.42, along: 120, around: 14, ribs: 5, free: (p, r) => p.z > PERCH.z + 3.5 + r || p.y < PERCH.y - 1 - r, levels: [{ count: 9, reach: 9, along: 14, around: 6, rise: 0.5, thick: 0.30 }, { count: 3, reach: 3.4, along: 8, around: 4, rise: 0.4, thick: 0.10 }] })
  // Where its upper side is, for the claws
  const top = new Raycaster(PERCH.clone().add(v(0, 4, 0)), v(0, -1, 0)).intersectObject(new Mesh(near[0], new MeshBasicMaterial({ side: DoubleSide })))[0], seat = top?.point ?? PERCH.clone()
  // The root the realms stand on, seen from afar, with both of its ends: one in the rock
  // behind the falls, the other in the trunk.
  const { trunk } = layOf(worldAt), along = Array.from({ length: 27 }, (_, i) => trunk.getPoint(0.055 + (0.905 * i) / 26)), start = along[0].clone().add(v(2, -5, -26)), end = v(FOOT.x, LOW + 9, FOOT.z - 6)
  wood.push(limb([start, ...along], GIRTH * 0.93, GIRTH * 0.93, { along: n(230), around: n(18), seed: 5, ribs: 7 }), limb([along.at(-4), along.at(-2), along.at(-1).clone().lerp(end, 0.4).add(v(0, 1, 0)), end], GIRTH * 0.9, 13, { along: n(40), around: n(20), seed: 9, ribs: 7 }))
  yield
  const bark = barkMaterial(uniforms, low, v(0.36, 0.95, 1.55), { grain: 0.80, moss: 0.50, frost: 0.22, relief: 3.6 })
  const clear_ = (code) => code.replace('void main() {', `\n#define PLAIN\n${skyColour} ${veil}\nvoid main() {`).replace('gl_FragColor = vec4(haze(c + glow, dist, -V), 1.);', `float sea = vP.y - (${LOW.toFixed(1)}); c *= mix(.42, 1., smoothstep(.5, 6., sea)); c += base * vec3(.10, .14, .19) * (.6 + .4 * N.y); gl_FragColor = vec4(veil(c + glow, dist, V), 1.);`)
  bark.fragmentShader = clear_(bark.fragmentShader)
  const trunkMesh = new Mesh(mergeGeometries(wood), bark)
  // The perch is seen from close by, so its bark is finer.
  const fine = barkMaterial(uniforms, low, v(0.36, 0.95, 1.55), { grain: 2.6, moss: 0.34, frost: 0.10, relief: 2.2 }), perch = new Mesh(mergeGeometries(near), fine)
  fine.fragmentShader = clear_(fine.fragmentShader)
  near.forEach((g) => g.dispose())
  wood.forEach((g) => g.dispose())

  /* The leaves: twigs that were painted once (tools/nature), thousands of them */
  const g = new InstancedBufferGeometry(), count = stems.length, at = new Float32Array(count * 4), way = new Float32Array(count * 4), up = new Float32Array(count * 4)
  g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3])
  stems.forEach((s, i) => {
    const o = s.at.clone().sub(HEART).divide(v(118, 74, 112)), deep = Math.min(1, o.length()), d = s.way.clone().normalize().multiplyScalar(0.55).add(o.clone().normalize()).add(v(0, 0.25, 0)).normalize()
    const f = d.clone().multiplyScalar(0.65).add(v(rnd(i, 1) - 0.5, rnd(i, 2) - 0.5, rnd(i, 3) - 0.5).multiplyScalar(1.7)).normalize()
    at.set([s.at.x, s.at.y, s.at.z, s.size], i * 4); way.set([f.x, f.y, f.z, rnd(i, 7)], i * 4); up.set([d.x, d.y, d.z, deep], i * 4)
  })
  yield
  g.setAttribute('at', new InstancedBufferAttribute(at, 4)); g.setAttribute('way', new InstancedBufferAttribute(way, 4)); g.setAttribute('up', new InstancedBufferAttribute(up, 4))
  g.instanceCount = count
  const leaves = new Mesh(g, new ShaderMaterial({
    uniforms: { ...uniforms, map: { value: null } }, side: DoubleSide,
    vertexShader: `attribute vec4 at, way, up; uniform float uTime; varying vec2 vUv, vQ; varying vec3 vP, vN; varying vec4 vI;
      void main() { vec3 Z = way.xyz, X = normalize(cross(Z, vec3(sin(way.w * 50.), .4, cos(way.w * 50.)))), Y = cross(Z, X); float t = uTime * (.5 + .4 * way.w) + way.w * 40. + at.x * .03; vec2 p = position.xy; vQ = p;
        vec3 q = at.xyz + (X * p.x + Y * p.y) * at.w * .5 + Z * (sin(t) * .05 * (p.x + p.y) - dot(p, p) * .14) * at.w * .5 + vec3(sin(t * .6), .4 * sin(t * .8), cos(t * .5)) * .22; vP = q; vN = up.xyz; vI = vec4(way.w, up.w, fract(way.w * 7.), 0.);
        vUv = (vec2(floor(way.w * 3.99) - 2. * floor(way.w * 1.995), floor(way.w * 1.995)) + p * .492 + .5) * .5; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }`,
    fragmentShader: `varying vec2 vUv, vQ; varying vec3 vP, vN; varying vec4 vI; uniform sampler2D map; uniform float uTime;
      #define PLAIN
      ${noise} ${light} ${skyColour} ${veil}
      void main() {
        vec4 m = texture2D(map, vUv); float px = length(fwidth(vUv)) * 1024.; if (m.a < mix(.42, .34 + .30 * vnoise(vP * 1.7), smoothstep(2., 14., px))) discard;
        vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; vec3 N = normalize(vN + (vec3(m.g, m.r, m.b) - .5) * .5);
        // Green, with the gold of autumn in some of the boughs
        float turn = clamp(vnoise(vP * .035) * 1.25 - .30 + (m.g - .5) * .34 + (vI.x - .5) * .30, 0., 1.); vec3 base = mix(vec3(.016, .050, .022), vec3(.070, .110, .026), smoothstep(.1, .5, turn)); base = mix(base, vec3(.330, .190, .034), smoothstep(.46, .80, turn)); base = mix(base, vec3(.270, .080, .022), smoothstep(.84, 1., turn)); base *= .45 + 1.35 * m.r;
        float ao = mix(.16, 1., smoothstep(.35, .95, vI.y)) * (.55 + .45 * clamp(vN.y + .45, 0., 1.)) * mix(.55, 1., m.b);
        float key = max(dot(N, uKeyDir) * .75 + .25, 0.), rim = max(dot(N, uRimDir) * .6 + .4, 0.), through = pow(max(dot(-V, uRimDir) * .5 + .5, 0.), 3.);
        vec3 c = base * (uKeyCol * .34 * key * ao + uRimCol * (.12 * rim + .34 * through) * ao + vec3(.10, .15, .20) * (.35 + .65 * ao) + vec3(.03, .12, .10) * uVeins * max(N.y, 0.) * ao);
        gl_FragColor = vec4(veil(c, dist, V), 1.);
      }`,
  }))
  for (const m of [trunkMesh, perch, leaves]) { m.frustumCulled = false; m.userData.bare = true }
  trunkMesh.userData.whole = perch.userData.whole = leaves.userData.whole = true
  leaves.visible = false
  group.add(trunkMesh, perch, leaves)
  // Pushes something round out of the wood. Says whether it was in there.
  const hold = (p, r, out) => {
    if (Math.abs(p.x - FOOT.x) > 220 || p.z < FOOT.z - 215 || p.z > FOOT.z + 150) return false
    let most = 0, x = 0, y = 0, z = 0
    for (const [ax, ay, az, dx, dy, dz, r0, r1] of holds) {
      const qx = p.x - ax, qy = p.y - ay, qz = p.z - az, t = Math.min(1, Math.max(0, (qx * dx + qy * dy + qz * dz) / (dx * dx + dy * dy + dz * dz))), ex = qx - dx * t, ey = qy - dy * t, ez = qz - dz * t, d = Math.hypot(ex, ey, ez), deep = r + r0 + (r1 - r0) * t - d
      if (deep > most) { most = deep; const k = deep / (d || 1); x = ex * k; y = ey * k; z = ez * k }
    }
    if (!most) return false
    out.x += x; out.y += y; out.z += z
    return true
  }
  return { group, hold, seat, trunk: trunkMesh, leaves, wear(map) { leaves.material.uniforms.map.value = map; leaves.visible = true } }
}
