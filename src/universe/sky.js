import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, ClampToEdgeWrapping, Color, IcosahedronGeometry, LinearFilter, Mesh, Points, RGBAFormat, ShaderMaterial, Texture, Vector3 } from 'three'
import { fresh } from '../again'
import { bake } from './cube'
import { skyColour, uGrain, uNoise } from './glsl'

// map: r gas, g branching lines, b fine structure.
export function createSky(map, low) {
  const uniforms = { uNoise, uGrain, uSkyMap: { value: map }, uTop: { value: new Color() }, uLow: { value: new Color() }, uGlow: { value: new Color() }, uSun: { value: new Vector3(0, 0, 1) }, uVeins: { value: 0.5 }, uDance: { value: 0 } }
  const dome = new Mesh(new IcosahedronGeometry(1, 3), new ShaderMaterial({
    side: BackSide, uniforms, depthWrite: false, // it lies at the very back, and is painted last of all that is solid
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vDir;\n#define PLAIN\n${skyColour} void main() { gl_FragColor = vec4(skyColour(normalize(vDir)), 1.); }`,
  }))
  dome.frustumCulled = false
  dome.renderOrder = 30
  dome.add(createStars(low ? 1500 : 3600))
  return { dome, uniforms }
}

// Stars as single points of light, a few bright and most of them faint.
function createStars(count) {
  const p = new Float32Array(count * 3), c = new Float32Array(count * 4), tint = new Color()
  const band = new Vector3(0.35, 0.82, -0.25).normalize(), v = new Vector3()
  for (let i = 0; i < count; i++) {
    do v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); while (Math.random() > 0.3 + 0.7 * Math.exp(-((v.dot(band) * 2.6) ** 2)))
    v.toArray(p, i * 3)
    const k = Math.random()
    tint.setRGB(1, 0.82 + 0.16 * k, 0.62 + 0.5 * k)
    c.set([tint.r, tint.g, tint.b, Math.random() ** 7], i * 4)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(p, 3))
  g.setAttribute('hue', new BufferAttribute(c, 4))
  const stars = new Points(g, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
    vertexShader: 'attribute vec4 hue; varying vec3 vC; void main() { vC = hue.rgb * (.16 + 1.9 * hue.a); vec4 q = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = q.xyww; gl_PointSize = 1.5 + 2.2 * hue.a; }',
    fragmentShader: 'varying vec3 vC; void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vC * smoothstep(.5, .1, d), 0.); }',
  }))
  stars.frustumCulled = false
  stars.renderOrder = -9
  return stars
}

// Dust and embers that surround the visitor and stretch when they fly fast.
export function createDust(count) {
  const p = new Float32Array(count * 6)
  const e = new Float32Array(count * 2)
  for (let i = 0; i < count; i++) {
    const v = [Math.random(), Math.random(), Math.random()]
    p.set([...v, ...v], i * 6)
    e.set([0, 1], i * 2)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(p, 3))
  g.setAttribute('end', new BufferAttribute(e, 1))
  const uniforms = { uEye: { value: new Vector3() }, uFlight: { value: new Vector3() }, uTime: { value: 0 }, uPx: { value: 2 }, uTint: { value: new Color() }, uShow: { value: 1 } }
  const points = new Points(g, new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
    vertexShader: /* glsl */ `attribute float end; uniform vec3 uEye, uFlight; uniform float uTime, uPx; varying float vK;
      void main() {
        vec3 s = vec3(26.), q = position * s + vec3(sin(uTime * .21 + position.y * 40.), uTime * .16, cos(uTime * .17 + position.x * 40.)) * .5;
        vec3 p = mod(q - uEye, s) - s * .5; float far = length(p);
        p += uEye;
        vec4 m = viewMatrix * vec4(p, 1.);
        vK = smoothstep(13., 7., far) * smoothstep(.6, 2.2, far) * (.35 + .65 * fract(position.x * 91.));
        gl_PointSize = clamp(uPx * (.5 + 1.1 * fract(position.y * 57.)) * 5. / max(-m.z, .8), 1., 7.);
        gl_Position = projectionMatrix * m;
      }`,
    fragmentShader: 'uniform vec3 uTint; uniform float uShow; varying float vK; void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(uTint * vK * .6 * uShow * smoothstep(.5, .05, d), 0.); }',
  }))
  points.frustumCulled = false
  return { points, uniforms }
}

// The sky is worked out ahead of time (tools/planets) and arrives as a sheet of
// six faces, which is laid onto a cube map here, once.
const read = /* glsl */ `
vec3 side(vec3 d) {
  vec3 a = abs(d); if (a.x >= a.y && a.x >= a.z) return vec3(d.x > 0. ? -d.z : d.z, d.y, 0.) / a.x + vec3(0., 0., d.x > 0. ? 0. : 1.);
  if (a.y >= a.z) return vec3(d.x, d.y > 0. ? -d.z : d.z, 0.) / a.y + vec3(0., 0., d.y > 0. ? 2. : 3.);
  return vec3(d.z > 0. ? d.x : -d.x, d.y, 0.) / a.z + vec3(0., 0., d.z > 0. ? 4. : 5.);
}
vec2 at(vec3 s, vec2 from, float tile, vec2 whole, float px) {
  vec2 v = clamp(s.xy, -1. + px / tile, 1. - px / tile);
  vec2 p = from + tile * (vec2(mod(s.z, 3.), floor(s.z / 3.)) + vec2(v.x, -v.y) * .5 + .5); return vec2(p.x / whole.x, 1. - p.y / whole.y);
}`

export async function loadSky(renderer, small, built) {
  const answer = await fetch(fresh(`/sky${small ? '-s' : ''}.webp`))
  if (!answer.ok) throw new Error('No sky')
  const image = await createImageBitmap(await answer.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
  const map = new Texture(image)
  Object.assign(map, { format: RGBAFormat, flipY: false, generateMipmaps: false, minFilter: LinearFilter, magFilter: LinearFilter, wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping, needsUpdate: true })
  const size = image.width / 3
  const done = await bake(renderer, size, `uniform sampler2D map; uniform float px; ${read} void main() { gl_FragColor = vec4(texture2D(map, at(side(normalize(vDir)), vec2(0.), 1., vec2(3., 2.), px)).rgb, 1.); }`, { map: { value: map }, px: { value: 1 / size } }, false, built)
  map.dispose()
  image.close()
  return done.texture
}
