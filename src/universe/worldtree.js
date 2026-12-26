import { BufferAttribute, CatmullRomCurve3, DoubleSide, EqualDepth, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicMaterial, Raycaster, ShaderMaterial } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { light, noise, skyColour } from './glsl'
import { rnd, v } from './kit'
import { LOW, veil } from './ocean'
import { barkMaterial, bough, FOOT, heart, limb, PERCH } from './tree'

/* The whole World Tree, as it is on the map: nine strands grow out of the low sea, wind
   round each other into one trunk, and part again into the crown. Nine great boughs reach
   out from it and hold the realms (see tree.js), and one long root climbs up the great
   falls to the rock of the king. */
const HEART = v(-14, 66, 122) // the middle of the crown

// The bark of all of it. Its far parts fade into the sky, and what stands in the sea is dark.
export function worldBark(shared, sky, low) {
  const bark = barkMaterial({ ...shared, ...sky.uniforms }, low, v(0.36, 0.95, 1.55), { moss: 0.70, frost: 0.33, tone: 1.15, relief: 1.5 })
  bark.fragmentShader = bark.fragmentShader.replace('void main() {', `\n#define PLAIN\n${skyColour} ${veil}\nvoid main() {`).replace('gl_FragColor = vec4(haze(c + glow, dist, -V), 1.);', `float sea = vP.y - (${LOW.toFixed(1)}); c *= mix(.42, 1., smoothstep(.5, 6., sea)); c += base * vec3(.10, .14, .19) * (.6 + .4 * N.y) * ao; gl_FragColor = vec4(veil(c + glow, dist, V), 1.);`)
  return bark
}

// The leaves: twigs that were painted once (tools/nature), thousands of them. They are drawn
// twice: first only which of them is in front, and then the light on that one alone. middle, reach: of
// the crown, so that its inside is darker. fine: see wood.js.
export function canopy(uniforms, stems, middle, reach, fine = 1, tone = 1) {
  const g = new InstancedBufferGeometry(), count = stems.length, at = new Float32Array(count * 4), way = new Float32Array(count * 4), up = new Float32Array(count * 4)
  g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3])
  stems.forEach((s, i) => {
    // What hangs on the boughs below the crown stands in the open: it has light of its own
    const o = s.at.clone().sub(middle).divide(reach), open = Math.min(1, Math.max(0, -0.10 - o.y) * 3), deep = Math.min(1, Math.max(o.length(), open * (0.72 + 0.28 * rnd(i, 5)))), d = s.way.clone().normalize().multiplyScalar(0.55).add(o.clone().normalize().lerp(v(0, 0.75, -0.25), open)).add(v(0, 0.25, 0)).normalize()
    const f = d.clone().multiplyScalar(0.65).add(v(rnd(i, 1) - 0.5, rnd(i, 2) - 0.5, rnd(i, 3) - 0.5).multiplyScalar(1.7)).normalize()
    at.set([s.at.x, s.at.y, s.at.z, s.size], i * 4); way.set([f.x, f.y, f.z, rnd(i, 7)], i * 4); up.set([d.x, d.y, d.z, deep], i * 4)
  })
  g.setAttribute('at', new InstancedBufferAttribute(at, 4)); g.setAttribute('way', new InstancedBufferAttribute(way, 4)); g.setAttribute('up', new InstancedBufferAttribute(up, 4))
  g.instanceCount = count
  const own = { ...uniforms, map: { value: null }, uFine: { value: fine }, uTone: { value: tone }, uGust: { value: 0 } }
  const vertexShader = `invariant gl_Position; attribute vec4 at, way, up; uniform float uTime, uGust; varying vec2 vUv, vQ; varying vec3 vP, vN; varying vec4 vI;
      void main() { vec3 Z = way.xyz, X = normalize(cross(Z, vec3(sin(way.w * 50.), .4, cos(way.w * 50.)))), Y = cross(Z, X); float t = uTime * (.5 + .4 * way.w) + way.w * 40. + at.x * .03; vec2 p = position.xy; vQ = p;
        float size = at.w * .5 * smoothstep(.40, 1.05, distance(cameraPosition, (modelMatrix * vec4(at.xyz, 1.)).xyz) / (at.w * length(modelMatrix[0].xyz))); // those right before the eye draw back
        vec3 q = at.xyz + (X * p.x + Y * p.y) * size + Z * (sin(t) * (.05 + .10 * uGust) * (p.x + p.y) - dot(p, p) * .14) * size + vec3(sin(t * .6), .4 * sin(t * .8), cos(t * .5)) * .22 * (1. + 3. * uGust); q = (modelMatrix * vec4(q, 1.)).xyz; vP = q; vN = normalize(mat3(modelMatrix) * up.xyz); vI = vec4(way.w, up.w, fract(way.w * 7.), 0.);
        vUv = (vec2(floor(way.w * 3.99) - 2. * floor(way.w * 1.995), floor(way.w * 1.995)) + p * .492 + .5) * .5; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }`
  // From afar each leaf is smaller than a dot: the edge frays, and shade stands between them.
  const seen = `vec4 m = texture2D(map, vUv); float far = smoothstep(2.5, 11., length(fwidth(vUv)) * 1024.), tuft = far > 0. ? vnoise(vP * uFine * 1.15) * .55 + vnoise(vP * uFine * 2.9) * .45 : .5;`
  const first = new Mesh(g, new ShaderMaterial({ uniforms: own, side: DoubleSide, colorWrite: false, vertexShader, fragmentShader: `varying vec2 vUv, vQ; varying vec3 vP, vN; varying vec4 vI; uniform sampler2D map; uniform float uFine; ${noise} void main() { ${seen} if (m.a < mix(.42, .16 + .88 * tuft, far)) discard; gl_FragColor = vec4(1.); }` }))
  const mesh = new Mesh(g, new ShaderMaterial({ uniforms: own, side: DoubleSide, depthFunc: EqualDepth, depthWrite: false, vertexShader,
    fragmentShader: `varying vec2 vUv, vQ; varying vec3 vP, vN; varying vec4 vI; uniform sampler2D map; uniform float uTime, uFine, uTone;
      #define PLAIN
      ${noise} ${light} ${skyColour} ${veil}
      void main() {
        ${seen}
        vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; vec3 N = normalize(vN + (vec3(m.g, m.r, m.b) - .5) * .5);
        // Green, with the gold of autumn in some of the boughs
        float turn = clamp(vnoise(vP * uFine * .035) * 1.25 - .30 + (m.g - .5) * .34 + (vI.x - .5) * .30, 0., 1.); vec3 base = mix(vec3(.022, .046, .020), vec3(.082, .108, .030), smoothstep(.1, .5, turn)); base = mix(base, vec3(.330, .190, .034), smoothstep(.46, .80, turn)); base = mix(base, vec3(.270, .080, .022), smoothstep(.84, 1., turn)); base *= mix(.30 + 1.55 * m.r, .16 + 2.05 * tuft * smoothstep(.10, .75, m.r + .25 * tuft), far * .8) * (.72 + .56 * vI.z) * uTone;
        // The boughs stand in clumps: light on top of each, dark between them and under them.
        float clump = vnoise(vP * uFine * .21 + 3.) * .65 + vnoise(vP * uFine * .62) * .35, lie = smoothstep(.30, .66, clump + .16 * N.y);
        float ao = mix(.34, 1., lie) * mix(.36, 1., smoothstep(.35, .95, vI.y)) * (.55 + .45 * clamp(vN.y + .45, 0., 1.)) * mix(.55, 1., m.b);
        float key = max(dot(N, uKeyDir) * .75 + .25, 0.), rim = max(dot(N, uRimDir) * .6 + .4, 0.), through = pow(max(dot(-V, uRimDir) * .5 + .5, 0.), 3.);
        float gloss = pow(max(dot(reflect(-V, N), uKeyDir), 0.), 9.) * smoothstep(.35, .8, m.r);
        vec3 c = base * (uKeyCol * (.62 * key * ao + .9 * gloss * lie) + uRimCol * (.16 * rim + .46 * through) * ao + vec3(.19, .25, .25) * (.20 + .80 * ao) + vec3(.03, .12, .10) * uVeins * max(N.y, 0.) * ao);
        gl_FragColor = vec4(veil(c, dist, V), 1.);
      }`,
  }))
  first.frustumCulled = false; first.renderOrder = 1; mesh.renderOrder = 2; first.userData.bare = first.userData.whole = true
  return mesh.add(first)
}

export function* createWorldTree(shared, sky, worldAt, legs, low, tree, bark, homes = [], stairs = []) {
  const group = new Group(), uniforms = { ...shared, ...sky.uniforms }, stems = [], n = (x) => Math.max(5, Math.round(low ? x * 0.55 : x)), wood = [tree.core, ...tree.strands.map((s) => s.made), ...tree.ways.map((s) => s.made)]
  // What the raven cannot fly through: the trunk, its roots and the greatest boughs, as round
  // pieces from point to point.
  const holds = [], hard = (pts, size, n) => { const c = new CatmullRomCurve3(pts, false, 'catmullrom', 0.5); let a = c.getPointAt(0); for (let i = 1; i <= n; i++) { const b = c.getPointAt(i / n); holds.push([a.x, a.y, a.z, b.x - a.x, b.y - a.y, b.z - a.z, size((i - 1) / n), size(i / n)]); a = b } }
  const trunk_ = [heart(-112), heart(-70), heart(-20), heart(30), heart(78)]
  hard(trunk_, (t) => 17.5 - 11.5 * t, 10)
  // Nothing grows where people look and walk: before the realms, over the ways between
  // them, and round the perch, which has the whole world before it.
  const row = [...worldAt].sort((a, b) => a.x - b.x), walk = legs.flatMap((c) => c.getSpacedPoints(Math.ceil(c.getLength() / 2.5)))
  const front = (p, r) => {
    if (p.x < row[0].x - 18 - r || p.x > row.at(-1).x + 18 + r) return false
    let i = 0
    while (i < row.length - 2 && p.x > row[i + 1].x) i++
    const a = row[i], b = row[i + 1], k = Math.min(1, Math.max(0, (p.x - a.x) / (b.x - a.x))), y = a.y + (b.y - a.y) * k, z = a.z + (b.z - a.z) * k
    return p.y > y - 10 - r && p.y < y + 30 + r && p.z < z + 10 + r && p.z > z - 64
  }
  const lived = (p, r) => homes.every((h) => { const d = Math.hypot(p.x - h.at.x, p.z - h.at.z); return d > h.r + 1 + r * 0.7 || p.y < h.at.y - 1.5 - r || p.y > h.at.y + 8 + r * 0.7 })
  const steps = stairs.flatMap((s) => s.pts.filter((_, i) => i % 3 === 0)), open = (p, r) => steps.every(([x, y, z]) => p.y < y - 2 - r || p.y > y + 3 + r || Math.hypot(p.x - x, p.z - z) > 1.6 + r)
  const clear = (p, r = 0) => p.distanceTo(PERCH) > 34 + r && lived(p, r) && open(p, r) && !(p.z < PERCH.z + 12 && p.y > 78) && !front(p, r) && walk.every((q) => p.y < q.y - 2 - r || p.y > q.y + 7 + r || Math.hypot(p.x - q.x, p.z - q.z) > 4 + r)
  // The crown, on the ends of the nine strands: to the back and to both sides
  for (const [i, s] of tree.strands.entries()) {
    hard(s.pts, s.size, 20)
    bough(wood, stems, s.pts, s.thick, { made: s.made, size: s.size, low, seed: i * 2.3 + 1, from: 0.62, leaf: 8.8, free: clear, levels: [{ count: 11, reach: 47, along: 27, around: 8, rise: 0.26 }, { count: 7, reach: 23, along: 11, around: 5, rise: 0.30, stems: low ? 9 : 16 }] })
    yield
  }
  // Leaves of their own on the way of the great boughs
  for (const [i, s] of tree.ways.entries()) {
    hard(s.pts, s.size, 12)
    bough(wood, stems, s.pts, s.R, { made: s.made, size: s.size, low, seed: i * 2.1, from: 0.22, leaf: 7.4, free: clear, levels: [{ count: 9, reach: 36, along: 25, around: 8, rise: 0.34 }, { count: 6, reach: 15, along: 10, around: 5, rise: 0.32, stems: low ? 7 : 13 }] })
    yield
  }
  // The root to the king: out of the trunk, up the falls, over their edge and into his rock
  const climb = [heart(-52), heart(-66).add(v(4, 0, -15)), v(-7, -72, 92), v(-4, -52, 72), v(-3, -27, 62.5), v(-2, -9.5, 54), v(-2.6, -8.6, 42), v(-3.4, -8.8, 29), v(-3.0, -6.2, 17), v(-1.7, -4.7, 7), v(-0.7, -4.6, 0), v(0, -5.8, -5.5), v(0.2, -4.6, -9.5)]
  hard(climb.slice(1), (t) => 5.6 - 3.6 * t, 10)
  const root = limb(climb, 6.4, 1.1, { along: n(150), around: n(24), seed: 5, ribs: 6, onto: tree.trunk })
  wood.push(root)
  // It parts at the end, and grips the rock from below. The tips end inside the stone: whoever
  // changes the shape of the rock (terrace in models.bin) has to look here as well.
  for (const [p, r, seed] of [[[v(-2.9, -8.2, 34), v(-6, -8.6, 25), v(-7.8, -6.6, 15), v(-6.3, -4.2, 7), v(-4.3, -1.9, 1), v(-5.3, -2.2, -4), v(-6.3, -2.5, -8), v(-6.4, -1.9, -11), v(-5.8, -1.4, -13)], 1.9, 8], [[v(-2.6, -8.6, 32), v(1.4, -8.4, 22), v(5.4, -7.0, 13), v(6.8, -4.7, 7), v(6.5, -3.6, 2.5), v(6.4, -3.0, -2), v(6.1, -2.5, -6), v(5.3, -1.8, -9.5)], 1.7, 9], [[v(-3.3, -7.6, 24), v(-5.2, -6.2, 16), v(-4.6, -4.2, 7), v(-2.9, -2.0, 1), v(-3.3, -3.5, -4), v(-4.2, -4.5, -8), v(-4.4, -3.4, -11)], 1.1, 10], [[v(-3.4, -7.4, 25), v(-0.4, -7.0, 17), v(1.6, -4.9, 9), v(1.6, -2.4, 2), v(2.0, -3.3, -3), v(2.2, -5.4, -7.5), v(2.2, -4.2, -10.5)], 1.0, 11]]) wood.push(limb(p, r, r * 0.12, { along: n(64), around: n(14), seed, ribs: 4, onto: [root.userData.limb], tile: 2.6 }))
  yield
  // The top
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4 + 0.5, p = heart(58 + i * 7), d = v(Math.sin(a), 0, Math.cos(a)), r = 58 - i * 5
    bough(wood, stems, [p, p.clone().addScaledVector(d, r * 0.3).add(v(0, 14, 0)), p.clone().addScaledVector(d, r * 0.7).add(v(0, 30, 0)), p.clone().addScaledVector(d, r).add(v(0, 38, 0))], 3.4, { r1: 0.4, low, onto: tree.trunk, seed: i * 3.1 + 40, from: 0.20, along: 26, around: 8, leaf: 8.6, free: clear, levels: [{ count: 9, reach: 34, along: 20, around: 6, rise: 0.34 }, { count: 6, reach: 17, along: 10, around: 4, rise: 0.36, stems: low ? 8 : 15 }] })
    yield
  }
  yield
  // The perch: an old bough without leaves
  const from = heart(82), bare = [from, from.clone().lerp(PERCH, 0.4).add(v(4, 7, 0)), PERCH.clone().add(v(-3, -1.6, 17)), PERCH.clone().add(v(0, -0.34, 2.6)), PERCH.clone().add(v(0, -0.34, -1.4)), PERCH.clone().add(v(1.4, -1.5, -6)), PERCH.clone().add(v(2.2, -4.2, -11))]
  const near = []
  bough(near, [], bare, 2.7, { r1: 0.08, low: false, onto: tree.trunk, tile: 2.2, seed: 77, from: 0.42, along: 120, around: 14, ribs: 5, free: (p, r) => p.z > PERCH.z + 3.5 + r || p.y < PERCH.y - 1 - r, levels: [{ count: 9, reach: 9, along: 14, around: 6, rise: 0.5, thick: 0.30 }, { count: 3, reach: 3.4, along: 8, around: 4, rise: 0.4, thick: 0.10 }] })
  // Where its upper side is, for the claws
  const top = new Raycaster(PERCH.clone().add(v(0, 4, 0)), v(0, -1, 0)).intersectObject(new Mesh(near[0], new MeshBasicMaterial({ side: DoubleSide })))[0], seat = top?.point ?? PERCH.clone()
  yield
  const trunkMesh = new Mesh(mergeGeometries(wood), bark), perch = new Mesh(mergeGeometries(near), bark)
  near.forEach((g) => g.dispose())
  wood.forEach((g) => g.dispose())

  const leaves = canopy(uniforms, stems, HEART, v(122, 74, 108))
  yield
  for (const m of [trunkMesh, perch, leaves]) { m.frustumCulled = false; m.userData.bare = true }
  trunkMesh.userData.whole = perch.userData.whole = leaves.userData.whole = true
  leaves.visible = false
  if (import.meta.env.DEV) window.leaves = leaves
  group.add(trunkMesh, perch, leaves)
  // Pushes something round out of the wood. Says whether it was in there.
  const hold = (p, r, out) => {
    if (Math.abs(p.x - FOOT.x) > 190 || p.z < 0 || p.z > FOOT.z + 160) return false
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
