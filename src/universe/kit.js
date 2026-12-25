import { AdditiveBlending, DynamicDrawUsage, ExtrudeGeometry, InstancedBufferAttribute, InstancedMesh, Object3D, ShaderMaterial, Shape, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { craft } from './carve'
import { light, noise } from './glsl'

export const TAU = Math.PI * 2
export const v = (x, y, z) => new Vector3(x, y, z)
export const up = v(0, 1, 0)
export const clamp = (x) => Math.min(1, Math.max(0, x))
export const ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t) }
export const rnd = (i, k = 1) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }

// Solid things. tone: colour, and how much of it is light. Extra lines of shader
// can change base, rough, metal and glow.
export function solid(u, { base = [0.3, 0.3, 0.3], rough = 0.5, metal = 0, glow = 0, tinted = false, more = '', extra = '', vary = '', varyIn = '' } = {}) {
  return new ShaderMaterial({
    uniforms: { ...u, uOn: { value: 0 } },
    vertexShader: `attribute vec4 tone; attribute vec3 size; varying vec3 vP, vN, vO, vS; varying vec2 vUv; varying vec4 vT; flat varying float vId; uniform float uTime; ${varyIn}
      void main() { vec3 p = position, n = normal; vO = position; vUv = uv; vT = vec4(1.); vS = vec3(1.); vId = 0.; ${vary}
        #ifdef USE_INSTANCING
          vT = tone; vS = size; vId = float(gl_InstanceID); mat3 m = mat3(instanceMatrix); p = (instanceMatrix * vec4(p, 1.)).xyz; n = m * (n / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2])));
        #endif
        vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; vN = mat3(modelMatrix) * n; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vP, vN, vO, vS; varying vec2 vUv; varying vec4 vT; flat varying float vId; uniform float uOn, uTime; uniform vec3 uTint; uniform mat4 modelMatrix; ${noise} ${light} ${extra}
      void main() {
        vec3 N = normalize(vN), V = cameraPosition - vP; float dist = length(V); V /= dist; vec3 q = vO * vS; float grime = fbm3(q * 5. + vId);
        vec3 base = vec3(${base.map((x) => x.toFixed(3)).join(',')}) * vT.rgb, glow = ${tinted ? 'uTint' : 'vT.rgb'} * ${glow.toFixed(3)} * vT.a; float rough = ${rough.toFixed(3)}, metal = ${metal.toFixed(3)}, ao = 1.;
        ${more}
        vec3 heart = modelMatrix[3].xyz - vP; float far = length(heart) / uScale; heart = normalize(heart);
        vec3 sum = shade(N, V, base * (.7 + .6 * grime), rough * (.8 + .4 * grime), metal, ao) + base * uTint * max(dot(N, heart), 0.) * .8 / (1. + far * far * .06);
        gl_FragColor = vec4(haze(sum * (.9 + .25 * uOn) + glow * (.75 + .75 * uOn), dist, -V), 1.);
      }`.replace('uniform mat4 modelMatrix;', 'uniform mat4 modelMatrix; uniform float uScale;'),
  })
}
// Light without a surface: plasma, trails, beams.
export const beam = (u, fragment, more = {}) => new ShaderMaterial({
  uniforms: { ...u, uOn: { value: 0 }, ...more }, transparent: true, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
  vertexShader: 'attribute vec4 tone; varying vec3 vP, vN, vO; varying vec2 vUv; varying vec4 vT; void main() { vec3 p = position; vT = vec4(1.); vO = position; vUv = uv; vN = mat3(modelMatrix) * normal;\n#ifdef USE_INSTANCING\n vT = tone; p = (instanceMatrix * vec4(p, 1.)).xyz;\n#endif\n vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `varying vec3 vP, vN, vO; varying vec2 vUv; varying vec4 vT; uniform float uOn, uTime, uGrow; uniform vec3 uTint; ${noise} void main() { vec3 c = vec3(0.); float face = abs(dot(normalize(vN), normalize(cameraPosition - vP))); ${fragment} gl_FragColor = vec4(c * uGrow, 0.); }`,
})
export const many = (geometry, material, count) => {
  const m = new InstancedMesh(geometry, material, count)
  m.instanceMatrix.setUsage(DynamicDrawUsage)
  m.frustumCulled = false
  geometry.setAttribute('tone', new InstancedBufferAttribute(new Float32Array(count * 4).fill(1), 4))
  geometry.setAttribute('size', new InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3))
  const o = new Object3D()
  m.userData.put = (i, set) => { o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.setScalar(1); set(o); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.instanceMatrix.needsUpdate = true }
  m.userData.tone = (i, r, g, b, a = 1) => { geometry.attributes.tone.setXYZW(i, r, g, b, a); geometry.attributes.tone.needsUpdate = true }
  m.userData.size = (i, x, y, z) => { geometry.attributes.size.setXYZ(i, x, y, z) }
  return m
}
export const panel = (w, h, d, r) => {
  const s = new Shape(), x = w / 2, y = h / 2
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y)
  const b = Math.min(d * 0.3, r * 0.5)
  const g = new ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 6 })
  g.translate(0, 0, -d / 2 + b)
  return g
}


// Something from the workshop that belongs to a project. It catches the light of
// the two fires on the rim, and glows at its edges while its part is chosen.
export const piece = (u, body, { extra = '', ...rest } = {}) => craft({ ...u, uOn: { value: 0 } }, `${body}
  for (int i = 0; i < 2; i++) more += flame(N, V, (uFire[i] - vP) / uScale, base, rough, metal, uBurn * (.9 + .1 * sin(uTime * 9. + float(i) * 4.) * sin(uTime * 5.3 + float(i)))) * ao;
  glow += uTint * uOn * (.03 + .50 * pow(1. - max(dot(N, V), 0.), 2.5));`, { extra: `uniform sampler2D uBraid; uniform vec3 uTint, uFire[2]; uniform float uOn, uScale, uBurn; ${extra}`, ...rest })

// Oak beams. Each: x, y, z, width, height, depth, which way it runs (0 x, 1 y,
// 2 z), carved with braid or not, iron bands or not, lean.
const beamShape = new RoundedBoxGeometry(1, 1, 1, 2, 0.05)
export const timber = /* glsl */ `
  vec3 A = vT.x < .5 ? vec3(1., 0., 0.) : vT.x < 1.5 ? vec3(0., 1., 0.) : vec3(0., 0., 1.), e_ = vS * .5 - abs(vO); float wide_ = vT.x < .5 ? vS.y : vS.x, end_ = dot(A, vS) * .5 - abs(dot(A, vO)); bool face_ = e_.z < e_.x && e_.z < e_.y;
  vec3 X = normalize(mat3(modelMatrix) * vec3(1., 0., 0.)), Y = normalize(mat3(modelMatrix) * vec3(0., 1., 0.)); oak(vO * .9 / max(wide_, .3) + vT.z * 20., A, 1., N, base, rough); base *= 1.1;
  if (vT.y > .5 && face_) { float c = (vT.x < .5 ? vO.y : vO.x) / (wide_ * .33), a = dot(A, vO); if (abs(c) < 1. && end_ > wide_ * .55) { vec4 b = vT.x < .5 ? relief(uBraid, vec2(c * .5 + .5, a / wide_ / 1.32), Y, X, 1.7, N) : relief(uBraid, vec2(c * .5 + .5, a / wide_ / 1.32), X, Y, 1.7, N); base *= .35 + .95 * b.b; ao = .45 + .55 * b.b; } }
  if (vT.w > .5 && abs(end_ - wide_ * .42) < wide_ * .15) { iron(vO * 1.5, N, base, rough, metal); base *= 1.3; ao = 1.; }`
export const timbers = (u, list) => {
  const m = many(beamShape.clone(), piece(u, timber), list.length)
  list.forEach(([x, y, z, a, b, c, axis = 1, braid = 0, bands = 0, lean = 0], i) => { m.userData.size(i, a, b, c); m.userData.tone(i, axis, braid, rnd(i, 7), bands); m.userData.put(i, (o) => { o.position.set(x, y, z); o.rotation.z = lean; o.scale.set(a, b, c) }) })
  return m
}
