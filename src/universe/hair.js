import { BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector2, Vector3 } from 'three'
import { light, noise } from './glsl'

const v = (x, y, z) => new Vector3(x, y, z)
const lidU = (u) => 0.0036 * (1 - (Math.abs(u) / 0.0142) ** 2.3), lidD = (u) => -0.0044 * (1 - (Math.abs(u + 0.001) / 0.0142) ** 2.2)
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const mix = (a, b, t) => a + (b - a) * t

// Real strands on the sculpted head: beard, hair and lashes. Every strand is a thin
// ribbon that grows out of a point on the skin and turns to the visitor. The baked
// map of the face says where: extra.z is how deep in the hair, extra.w is beard.
export function createHair(geometry, uniforms, low) {
  const P = geometry.attributes.position.array, N = geometry.attributes.normal.array, E = geometry.attributes.extra.array, I = geometry.index.array
  let seed = 11
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const roots = [], dirs = [], ups = []
  const p = v(0, 0, 0), n = v(0, 0, 0), g = v(0, 0, 0), a = v(0, 0, 0)
  const push = (kind, long) => { roots.push(p.x, p.y, p.z, rand()); dirs.push(g.x, g.y, g.z, long); ups.push(n.x, n.y, n.z, kind) }

  for (const [beard, count] of [[1, low ? 5200 : 21000], [0, low ? 3000 : 10000]]) {
    // How much of it grows on each triangle
    const sum = new Float32Array(I.length / 3)
    let all = 0
    for (let t = 0; t < sum.length; t++) {
      const [i, j, k] = [I[t * 3] * 3, I[t * 3 + 1] * 3, I[t * 3 + 2] * 3], grow = ((E[(i / 3) * 4 + 2] + E[(j / 3) * 4 + 2] + E[(k / 3) * 4 + 2]) / 765 - 0.5) * 20, kind = E[(i / 3) * 4 + 3] > 127 ? 1 : 0
      const x = Math.abs(P[i]), y = P[i + 1], z = P[i + 2]
      let w = kind === beard && grow > (beard ? -4 : -1.6) ? (beard ? 0.04 + 0.96 * step(-2.4, 1.6, grow) : 0.12 + 0.88 * step(-1.4, 1.2, grow)) : 0
      // The lips stay free, the moustache only gets short strands on top of the photo.
      const lipTop = -0.0622 - 0.0055 * Math.min(1, x / 0.0215) ** 2, tash = beard && x < 0.034 && y < -0.049 && y > lipTop - 0.006 * step(0.020, 0.030, x) && z > 0.055
      if (x < 0.036 && y > -0.084 && y < 0 && z > 0.055 && !(tash && grow > 0.4)) w = 0
      if (!beard && (z > 0.02 || y < 0.05)) w *= 2.2
      if (w > 0) { const ax = P[j] - P[i], ay = P[j + 1] - P[i + 1], az = P[j + 2] - P[i + 2], bx = P[k] - P[i], by = P[k + 1] - P[i + 1], bz = P[k + 2] - P[i + 2]; w *= Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) }
      sum[t] = all += w
    }
    for (let c = 0; c < count; c++) {
      const want = rand() * all
      let lo = 0, hi = sum.length - 1
      while (lo < hi) { const m = (lo + hi) >> 1; if (sum[m] < want) lo = m + 1; else hi = m }
      const ids = [I[lo * 3], I[lo * 3 + 1], I[lo * 3 + 2]]
      let r = rand(), s = rand()
      if (r + s > 1) { r = 1 - r; s = 1 - s }
      const w = [1 - r - s, r, s]
      p.set(0, 0, 0); n.set(0, 0, 0)
      let grow = 0
      ids.forEach((i, q) => { p.x += P[i * 3] * w[q]; p.y += P[i * 3 + 1] * w[q]; p.z += P[i * 3 + 2] * w[q]; n.x += N[i * 3] * w[q]; n.y += N[i * 3 + 1] * w[q]; n.z += N[i * 3 + 2] * w[q]; grow += (E[i * 4 + 2] / 255 - 0.5) * 20 * w[q] })
      n.normalize()
      const sx = Math.sign(p.x)
      let long, stand
      if (beard) {
        const chin = step(-0.075, -0.105, p.y)
        g.set(sx * 0.10 - p.x * 4 * chin, -1, mix(0.30, 0.05, chin))
        long = mix(mix(0.0050, 0.0072, step(-0.010, -0.060, p.y)), 0.0082, chin)
        stand = 0.27
        if (Math.abs(p.x) < 0.036 && p.y > -0.080 && p.z > 0.055) { const out = step(0.004, 0.026, Math.abs(p.x)); g.set(sx * mix(0.35, 0.80, out), mix(-0.90, -0.62, out), 0.05); long = 0.0036; stand = 0.22 }
      } else {
        const top = step(0.045, 0.075, p.y), front = step(0.0, 0.045, p.z)
        g.set(sx * 0.12, mix(-0.75, 0.35 * front, Math.max(top, front * 0.8)), -0.85)
        long = mix(0.0075, 0.0200, top)
        if (p.y < -0.035) { g.set(sx * -0.1, -1, -0.12); long = 0.0055 }
        stand = 0.22
      }
      long *= (0.65 + 0.7 * rand()) * mix(beard ? 0.28 : 0.45, 1, step(beard ? -3.5 : -1.6, beard ? 2.4 : 4.0, grow))
      a.set(rand() - 0.5, rand() - 0.5, rand() - 0.5)
      g.addScaledVector(n, -g.dot(n)).normalize().addScaledVector(n, stand * (0.6 + 0.8 * rand())).addScaledVector(a, beard ? 0.26 : 0.36).normalize()
      push(beard, long)
    }
  }
  // Lashes, along the lids. They close with the eyes.
  for (const s of [-1, 1]) for (const [lower, count] of [[0, low ? 26 : 58], [1, low ? 0 : 26]]) for (let i = 0; i < count; i++) {
    const u = -0.0128 + 0.0262 * ((i + 0.3 + 0.4 * rand()) / count), y = lower ? lidD(u) : lidU(u), out = step(-0.012, 0.010, u)
    p.set(s * (0.0315 + u), y, 0.0635 + Math.sqrt(Math.max(0, 0.0140 ** 2 - u * u - y * y)))
    n.set(0, lower ? -1 : 1, 0)
    g.set(s * (u * 34 + (rand() - 0.5) * 0.25), lower ? -0.55 : -0.02, 1).normalize()
    push(2 + lower, (lower ? 0.0024 : mix(0.0036, 0.0062, out)) * (0.70 + 0.5 * rand()))
  }

  const SEG = low ? 3 : 5, pos = [], idx = []
  for (let i = 0; i < SEG; i++) pos.push(-1, i / SEG, 0, 1, i / SEG, 0)
  pos.push(0, 1, 0)
  for (let i = 0; i < SEG - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3)
  idx.push(SEG * 2 - 2, SEG * 2 - 1, SEG * 2)
  // Any part of them, taken from the front, has to look like all of them.
  const total = roots.length / 4, order = Array.from({ length: total }, (_, i) => i), keep = total - (low ? 52 : 168)
  for (let i = keep - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]] }
  order.unshift(...order.splice(keep))
  const sorted = (list) => new InstancedBufferAttribute(Float32Array.from(order.flatMap((i) => list.slice(i * 4, i * 4 + 4))), 4)
  const shape = new InstancedBufferGeometry()
  shape.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  shape.setIndex(idx)
  shape.setAttribute('root', sorted(roots))
  shape.setAttribute('way', sorted(dirs))
  shape.setAttribute('up', sorted(ups))
  shape.instanceCount = total

  const own = { ...uniforms, uDot: { value: 0.001 } }
  const mesh = new Mesh(shape, new ShaderMaterial({
    uniforms: own, side: DoubleSide,
    vertexShader: /* glsl */ `attribute vec4 root, way, up; uniform float uTime, uBlink, uDot; varying vec3 vP, vN, vT, vS; varying vec4 vK;
      void main() {
        float t = position.y, L = way.w, kind = up.w; vec3 p = root.xyz, d = way.xyz, n = up.xyz; float lash = step(1.5, kind);
        if (kind > 1.5 && kind < 2.5) { float u = abs(p.x) - .0315, shut = -.0044 * (1. - pow(abs(u + .001) / .0142, 2.2)) + .0002; p.y = mix(p.y, shut, uBlink); d = normalize(vec3(d.x, mix(d.y, -.75, uBlink), d.z)); }
        vec3 bow = lash > .5 ? n * .50 : -n * .34 + vec3(0., -.22, 0.), over = normalize(cross(d, n) + 1e-5); float curl = (root.w - .5) * 2.;
        vec3 q = p + d * L * t + bow * L * t * t + over * L * ((kind > .5 ? .26 : .16) * curl * t * t + .05 * sin(t * 7. + root.w * 40.) * (1. - lash));
        vec3 T = d + bow * 2. * t + over * .32 * curl * t;
        vec4 w = modelMatrix * vec4(q, 1.); mat3 M = mat3(modelMatrix); vT = normalize(M * T); vec3 V = cameraPosition - w.xyz; float dist = length(V); vS = normalize(cross(vT, V));
        float wide = mix(mix(.00017, .00012, step(.5, kind)), .00009, lash) * (.75 + .5 * root.w) * (1. - .80 * t * t), broad = smoothstep(.7, 2.4, wide / (uDot * dist)); wide = max(wide, uDot * dist * .42); // a strand thinner than a dot has no two sides
        w.xyz += vS * position.x * wide; vP = w.xyz; vN = normalize(M * n); vK = vec4(position.x * broad, t, root.w, kind); gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `varying vec3 vP, vN, vT, vS; varying vec4 vK; uniform float uGone; ${noise} ${light}
      void main() {
        if (fbm3(vP * 9.) < uGone * 1.02 - .02) discard;
        vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; vec3 T = normalize(vT), N = normalize(vN + normalize(vS) * (vK.x * .75 + (fract(vK.z * 13.7) - .5) * .9) + vec3(0., .12, 0.));
        float r = fract(vK.z * 7.3), lash = step(1.5, vK.w); vec3 base = mix(vec3(.0050, .0044, .0044), vec3(.0300, .0232, .0195), r * r) * mix(.70, 1.08, vK.y); base = mix(base, vec3(.004), lash);
        float ao = mix(.46, .96, smoothstep(0., .8, vK.y));
        vec3 c = shade(N, V, base, .82, 0., ao * (1. - lash * .5));
        // Light runs along a strand, not across it.
        vec3 hk = normalize(uKeyDir + V), hr = normalize(uRimDir + V); float sk = sqrt(max(0., 1. - pow(dot(T, hk) + (r - .5) * .16, 2.))), sr = sqrt(max(0., 1. - pow(dot(T, hr) + (r - .5) * .16, 2.)));
        c += (uKeyCol * pow(sk, 46.) * max(dot(vN, uKeyDir) + .25, 0.) * .019 + uRimCol * pow(sr, 38.) * max(dot(vN, uRimDir) + .35, 0.) * .005) * ao * (1. - lash) * (1. - .75 * vK.y * vK.y * vK.y) * vec3(.86, .92, 1.);
        c *= 1. / (1. + max(0., dot(c, vec3(.34)) - .045) * 10.);
        gl_FragColor = vec4(haze(c, dist, -V), 1.);
      }`,
  }))
  mesh.frustumCulled = false
  mesh.userData.bare = true
  const size = new Vector2(), far = v(0, 0, 0)
  // The further away, the fewer strands.
  mesh.onBeforeRender = (renderer, scene, camera) => {
    renderer.getDrawingBufferSize(size)
    own.uDot.value = 2 / (camera.projectionMatrix.elements[5] * size.y)
    const dist = far.setFromMatrixPosition(mesh.matrixWorld).distanceTo(camera.position)
    shape.instanceCount = Math.max(1, Math.round(total * Math.min(1, 2.6 / dist)))
  }
  return mesh
}
