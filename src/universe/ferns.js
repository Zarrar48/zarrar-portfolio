import { BufferAttribute, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial } from 'three'
import { light, noise } from './glsl'
import { rnd, v } from './kit'

// Ferns that grow out of the moss, on the great boughs and round the foot of the trunk. The
// plants come from fern.bin, see tools/nature/fern.cjs.
const FAR = 78

function unpack(buffer) {
  const out = []
  let at = 0
  const take = (Kind, n) => { const a = new Kind(buffer, at, n); at += Math.ceil(a.byteLength / 4) * 4; return a }
  while (at < buffer.byteLength) { const [n, m] = take(Uint16Array, 2), pos = Float32Array.from(take(Int16Array, n * 3), (x) => x / 40000), nor = take(Int8Array, n * 3), uv = take(Uint16Array, n * 2), idx = take(Uint16Array, m); out.push({ pos, nor, uv, idx }) }
  return out
}

// Where they grow: on wood that looks up, not under a house or in the way of anybody.
function spotsOn(g, homes, much, seed) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, k = g.attributes.knit.array, out = [], good = []
  for (let i = 0; i < p.length / 3; i++) if (n[i * 3 + 1] > 0.72 && k[i * 4 + 3] > 0.45 && homes.every((h) => Math.abs(h.at.y - p[i * 3 + 1]) > 4 || Math.hypot(h.at.x - p[i * 3], h.at.z - p[i * 3 + 2]) > h.r + 0.3)) good.push(i)
  // In groups, as they do: a large one with smaller ones about it
  for (let q = 0; q < much && good.length; q++) {
    const i = good[Math.floor(rnd(q, seed) * good.length)], c = v(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]), up = v(n[i * 3], n[i * 3 + 1], n[i * 3 + 2])
    for (let e = 0; e < 1 + Math.floor(rnd(q, seed + 1) * 3.4); e++) {
      const side = v(rnd(e, q + seed) - 0.5, 0, rnd(e, q + seed + 2) - 0.5).multiplyScalar(e ? 3.8 : 0), size = (e ? 1.5 : 2.7) + 1.5 * rnd(e, q + seed + 4)
      side.addScaledVector(up, -side.dot(up))
      out.push([c.x + side.x - up.x * 0.10, c.y + side.y - up.y * 0.10, c.z + side.z - up.z * 0.10, size, up.x, up.y, up.z, rnd(q * 9 + e, seed + 6)])
    }
  }
  return out
}

export function createFerns(shared, wood, homes, low) {
  const group = new Group(), beds = [...wood.ways.map((w, i) => [w.made, low ? 18 : 40, i * 5 + 1]), ...wood.strands.map((s, i) => [s.made, low ? 5 : 12, i * 5 + 60])]
  const material = new ShaderMaterial({
    uniforms: { ...shared, map: { value: null } }, side: DoubleSide,
    vertexShader: `attribute vec4 at, way; uniform float uTime; varying vec3 vP, vN; varying vec2 vUv; varying vec3 vR;
      void main() {
        vec3 Y = normalize(mix(vec3(0., 1., 0.), way.xyz, .6)), X = normalize(cross(Y, vec3(sin(way.w * 63.), 0., cos(way.w * 63.)))), Z = cross(X, Y); vec3 p = position; float t = uTime * (.8 + .5 * way.w) + way.w * 40., out_ = length(p.xz);
        p.y += sin(t + p.x * 5.) * .05 * out_; p.xz += vec2(sin(t * .8), cos(t * .6)) * .035 * out_; vUv = uv; vR = vec3(way.w, out_, p.y);
        vec4 q = modelMatrix * vec4(at.xyz + (X * p.x + Y * p.y + Z * p.z) * at.w * 1.7, 1.); vP = q.xyz; vN = X * normal.x + Y * normal.y + Z * normal.z; gl_Position = projectionMatrix * viewMatrix * q;
      }`,
    fragmentShader: `varying vec3 vP, vN; varying vec2 vUv; varying vec3 vR; uniform sampler2D map; ${noise} ${light}
      void main() {
        vec4 m = texture2D(map, vUv); vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; if (m.a < mix(.5, .28, smoothstep(12., 60., dist))) discard;
        vec3 N = normalize(vN); if (dot(N, V) < 0.) N = -N;
        vec3 base = m.rgb * (.55 + .6 * m.rgb) * vec3(.62, .74, .50) * (.85 + .5 * vR.x); base = mix(base, base * vec3(1.9, 1.15, .45), smoothstep(.62, .95, vR.x) * .8); float ao = smoothstep(-.02, .22, vR.y * .55 + vR.z); base *= .35 + .65 * ao;
        float back = pow(max(dot(-V, uRimDir) * .5 + .5, 0.), 2.); vec3 c = shade(N, V, base, .62, 0., .35 + .65 * ao) + base * vec3(1.1, 1.1, .6) * (uKeyCol * max(dot(-N, uKeyDir), 0.) * .40 + uRimCol * back * .5) * ao;
        gl_FragColor = vec4(haze(c, dist, -V), 1.);
      }`,
  })
  let parts = [], left = 2
  const ready = () => { if (!--left) group.add(...parts.map((p) => p.mesh)) }
  return {
    group,
    wear(map) { material.uniforms.map.value = map; ready() },
    grow(buffer) {
      const plants = unpack(buffer).map((p) => ({ position: new BufferAttribute(p.pos, 3), normal: new BufferAttribute(p.nor, 3, true), uv: new BufferAttribute(p.uv, 2, true), index: new BufferAttribute(p.idx, 1) }))
      for (const [g, much, seed] of beds) {
        const spots = spotsOn(g, homes, much, seed)
        plants.forEach((plant, k) => {
          const own = spots.filter((_, i) => i % plants.length === k), n = own.length
          if (!n) return
          const q = new InstancedBufferGeometry(), at = new InstancedBufferAttribute(new Float32Array(n * 4), 4), way = new InstancedBufferAttribute(new Float32Array(n * 4), 4)
          for (const a of ['position', 'normal', 'uv']) q.setAttribute(a, plant[a])
          q.setIndex(plant.index)
          at.setUsage(DynamicDrawUsage); way.setUsage(DynamicDrawUsage); q.setAttribute('at', at); q.setAttribute('way', way); q.instanceCount = 0
          const mesh = new Mesh(q, material)
          mesh.frustumCulled = false; mesh.userData.bare = mesh.userData.whole = true
          parts.push({ mesh, own, at, way, eye: v(1e9, 0, 0) })
        })
      }
      ready()
    },
    // Only those near the eye are drawn. They get smaller towards the end of what is seen.
    show(eye, forward) {
      if (left > 0) return
      for (const p of parts) {
        if (p.eye.distanceToSquared(eye) < 4 && p.look?.dot(forward) > 0.985) continue
        p.eye.copy(eye); (p.look ??= v(0, 0, 0)).copy(forward)
        let n = 0
        for (const s of p.own) {
          const x = s[0] - eye.x, y = s[1] - eye.y, z = s[2] - eye.z, d = Math.hypot(x, y, z)
          if (d > FAR || (d > 8 && (x * forward.x + y * forward.y + z * forward.z) / d < 0.25)) continue
          const k = Math.min(1, (FAR - d) / 22), o = n++ * 4
          p.at.array[o] = s[0]; p.at.array[o + 1] = s[1]; p.at.array[o + 2] = s[2]; p.at.array[o + 3] = s[3] * k
          for (let e = 0; e < 4; e++) p.way.array[o + e] = s[4 + e]
        }
        p.mesh.visible = n > 0
        p.mesh.geometry.instanceCount = n
        if (n) p.at.needsUpdate = p.way.needsUpdate = true
      }
    },
  }
}
