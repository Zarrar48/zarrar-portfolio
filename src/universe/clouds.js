import { BufferAttribute, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial } from 'three'
import { light, noise, skyColour } from './glsl'
import { clamp, rnd, TAU, v } from './kit'
import { ABOVE, veil } from './ocean'
import { PERCH } from './tree'

/* Clouds, high over the sea and the halls, in front of the peaks. Eight shapes were worked
   out once (tools/nature): how much light each part gets from above, from the right and
   from the left, and how thick it is. Here they turn to the eye and take the light of the
   moon, of the hole and of the dusk. */
const MIDDLE = v(150, 0, 175), WIDE = 340 // the mountains begin beyond that

export function createClouds(shared, sky, low) {
  const all = []
  for (let i = 0; all.length < (low ? 20 : 34) && i < 900; i++) {
    const a = rnd(i, 1) * TAU, r = Math.sqrt(rnd(i, 2)) * WIDE, x = Math.sin(a) * r, z = Math.cos(a) * r, flat = rnd(i, 3) < 0.30, y = (flat ? 118 : 70) + 52 * rnd(i, 4) ** 1.3 + 14 * (r / WIDE), wide = (flat ? 170 : 112) * (0.72 + 0.72 * rnd(i, 5))
    if (z + MIDDLE.z < -40 && Math.abs(x + MIDDLE.x) < 150) continue // the hole stays in sight from the throne
    if (!flat && z + MIDDLE.z > -20 && z + MIDDLE.z < 250 + wide * 0.4 && Math.abs(x + MIDDLE.x + 14) < 150 + wide * 0.4) continue // and so does the crown of the World Tree
    if (Math.abs(x + MIDDLE.x - PERCH.x) < 70 + wide * 0.5 && z + MIDDLE.z > -80 && z + MIDDLE.z < 130 + wide * 0.4) continue // nor before the bough where the raven sits
    if (all.some((c) => Math.hypot(c.x - x, c.z - z) < (c.wide + wide) * 0.36)) continue
    all.push({ x, z, y, wide, kind: flat ? 6 + Math.floor(rnd(i, 6) * 2) : Math.floor(rnd(i, 6) * 6), turn: rnd(i, 7) < 0.5 ? 1 : -1, way: 0.6 + 0.5 * rnd(i, 8), far: 0, show: 0 })
  }
  const g = new InstancedBufferGeometry(), at = new InstancedBufferAttribute(new Float32Array(all.length * 4), 4), own = new InstancedBufferAttribute(new Float32Array(all.length * 4), 4)
  g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3))
  g.setIndex([0, 1, 2, 0, 2, 3])
  at.setUsage(DynamicDrawUsage); own.setUsage(DynamicDrawUsage)
  g.setAttribute('at', at); g.setAttribute('own', own)
  g.instanceCount = all.length
  const mesh = new Mesh(g, new ShaderMaterial({
    uniforms: { ...shared, ...sky.uniforms, map: { value: null }, uHole: { value: ABOVE } }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 at, own; varying vec2 vUv, vQ; varying vec3 vP, vX; varying float vK, vS;
      void main() { vec3 X = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), Y = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vX = X * own.y; vQ = position.xy; vK = own.z; vS = own.y;
        vP = at.xyz + (X * position.x + Y * position.y * .5) * at.w; vUv = (vec2(mod(own.x, 4.), floor(own.x / 4.)) + vec2(position.x * own.y, position.y) * .496 + .5) * vec2(.25, .5); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
    fragmentShader: `varying vec2 vUv, vQ; varying vec3 vP, vX; varying float vK, vS; uniform sampler2D map; uniform vec3 uHole; uniform float uTime;
      #define PLAIN
      ${noise} ${light} ${skyColour} ${veil}
      void main() {
        vec3 V = cameraPosition - vP; float dist = length(V); V /= dist;
        // Its edges curl a little, slowly
        vec2 curl = (vec2(fbm3(vec3(vQ * 1.6, uTime * .012 + vK)), fbm3(vec3(vQ * 1.6 + 5., uTime * .012 + vK))) - .5) * vec2(.012, .03); vec4 m = texture2D(map, vUv + curl); float a = m.a * vK; if (a < .004) discard;
        // Light from a side, from the front, or from behind, where only the thin rim shines
        #define FROM(L) (m.g * max(dot(L, vX), 0.) + m.b * max(-dot(L, vX), 0.) + max(dot(L, V), 0.) * (m.r + m.g + m.b) * .30 + max(-dot(L, V), 0.) * (1. - m.a) * m.a * 2.4)
        vec3 c = vec3(.105, .145, .205) * m.r * m.r * 1.25 + vec3(.017, .025, .037) + vec3(.008, .040, .036) * m.r * uVeins * .5 + vec3(1., .46, .17) * .125 * FROM(uHole) + vec3(1., .42, .20) * .060 * FROM(uSun);
        gl_FragColor = vec4(veil(c, dist * .8, V), a);
      }`,
  }))
  mesh.frustumCulled = false
  mesh.renderOrder = 3
  mesh.visible = false
  mesh.userData.bare = mesh.userData.whole = true
  return {
    mesh,
    wear(map) { mesh.material.uniforms.map.value = map; mesh.visible = true },
    tick(time, eye, still) {
      if (!mesh.visible) return
      for (const c of all) {
        const x = c.x + (still ? 0 : 24 * Math.sin(time * 0.011 * c.way + c.wide)), px = x + MIDDLE.x, pz = c.z + MIDDLE.z
        c.far = Math.hypot(px - eye.x, c.y - eye.y, pz - eye.z)
        // It lets the raven through.
        c.show = clamp((c.far - c.wide * 0.20) / (c.wide * 0.55))
        c.px = px; c.pz = pz
      }
      all.sort((a, b) => b.far - a.far)
      all.forEach((c, i) => { at.setXYZW(i, c.px, c.y, c.pz, c.wide); own.setXYZW(i, c.kind, c.turn, c.show, 0) })
      at.needsUpdate = own.needsUpdate = true
    },
  }
}
