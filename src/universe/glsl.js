import { Data3DTexture, HalfFloatType, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RedFormat, RepeatWrapping, RGBAFormat, Scene, ShaderMaterial, UnsignedByteType, WebGL3DRenderTarget } from 'three'

// Shader building blocks shared by everything in the universe.
export const noise = /* glsl */ `
uniform highp sampler3D uNoise, uGrain;
float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
vec3 hash3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vnoise(vec3 p) { vec3 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return textureLod(uNoise, (i + f + .5) / 64., 0.).r; }
// Three sizes of noise in one look (see grain), and how it rises along each axis over a quarter of a unit.
float fbm3(vec3 p) { return textureLod(uGrain, p / 16., 0.).r; }
vec3 rise(vec3 p) { return textureLod(uGrain, p / 16., 0.).gba; }
float fbm(vec3 p) { return fbm3(p) * .875 + vnoise(p * 8.37 + 50.7) * .0625 + vnoise(p * 16.98 + 110.) * .03125; }
float ridged(vec3 p) { vec4 n = 1. - abs(vec4(vnoise(p), vnoise(p * 2.07 + 4.3), vnoise(p * 4.28 + 13.2), vnoise(p * 8.87 + 31.6)) * 2. - 1.); return dot(n, vec4(.5, .25, .125, .0625)); }`

// Random numbers on a grid. The graphics card blends between them, which is far
// quicker than working noise out in every shader.
const grid = new Uint8Array(64 ** 3)
for (let i = 0, n = 7; i < grid.length; i++) { n = (n * 16807) % 2147483647; grid[i] = n >> 11 }
const map = new Data3DTexture(grid, 64, 64, 64)
Object.assign(map, { format: RedFormat, type: UnsignedByteType, minFilter: LinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, wrapR: RepeatWrapping, unpackAlignment: 1, needsUpdate: true })
export const uNoise = { value: map }

// The grain of stone, wood and iron is three sizes of noise on top of each other, and
// its slope takes four times that. It is worked out once here, for a block of 16 units
// that repeats, so a surface needs one look instead of twelve.
export const uGrain = { value: null }
export async function grain(renderer, low, built) {
  const size = low ? 96 : 128
  const target = new WebGL3DRenderTarget(size, size, size, { depthBuffer: false, format: RGBAFormat, type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: false })
  target.texture.wrapR = RepeatWrapping
  const material = new ShaderMaterial({
    uniforms: { uNoise, uLayer: { value: 0 } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy * 2., 0., 1.); }',
    fragmentShader: `uniform highp sampler3D uNoise; uniform float uLayer; varying vec2 vUv;
      float one(vec3 p, float n) { vec3 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); vec3 a = mod(i, n), b = mod(i + 1., n); // the corners of the last cell are those of the first
        #define at(x, y, z) texelFetch(uNoise, ivec3(x, y, z), 0).r
        return mix(mix(mix(at(a.x, a.y, a.z), at(b.x, a.y, a.z), f.x), mix(at(a.x, b.y, a.z), at(b.x, b.y, a.z), f.x), f.y), mix(mix(at(a.x, a.y, b.z), at(b.x, a.y, b.z), f.x), mix(at(a.x, b.y, b.z), at(b.x, b.y, b.z), f.x), f.y), f.z); }
      float whole(vec3 p) { return (one(p, 16.) * .5 + one(p * 2. + 7., 32.) * .25 + one(p * 4. + 21., 64.) * .125) / .875; }
      void main() { vec3 p = vec3(vUv, uLayer) * 16.; float s = whole(p); gl_FragColor = vec4(s, vec3(whole(p + vec3(.25, 0., 0.)), whole(p + vec3(0., .25, 0.)), whole(p + vec3(0., 0., .25))) - s); }`,
  })
  const quad = new Mesh(new PlaneGeometry(1, 1), material), scene = new Scene().add(quad), camera = new OrthographicCamera()
  quad.frustumCulled = false
  renderer.setRenderTarget(target, 0)
  const made = renderer.compile(scene, camera)
  renderer.setRenderTarget(null)
  await built(made)
  for (let i = 0; i < size; i++) { material.uniforms.uLayer.value = (i + 0.5) / size; renderer.setRenderTarget(target, i); renderer.render(scene, camera) }
  renderer.setRenderTarget(null)
  quad.geometry.dispose()
  material.dispose()
  uGrain.value = target.texture
  return target
}

// The sky is one function, so the black holes can bend the very same sky.
export const skyColour = /* glsl */ `
uniform samplerCube uSkyMap; uniform vec3 uTop, uLow, uGlow, uSun; uniform float uVeins, uDance;
vec3 skyColour(vec3 d) {
  vec4 m = texture(uSkyMap, d);
  vec3 c = mix(uLow, uTop, smoothstep(.15, .85, d.y * .5 + .5)) * .16;
  c += mix(uLow, uGlow * .34 + .05, m.r * .6) * m.r * m.r * .95;
  float near = max(dot(d, uSun), 0.);
  c += uGlow * (pow(near, 5.) * .018 + pow(near, 40.) * .04) * (.3 + 1.3 * m.r);
  // Northern lights: folded curtains that hang over the horizon. They follow a soft picture
  // of the clouds: every small wisp would draw a hard line up the sky.
  if (uVeins > .001) { float az = atan(d.x, d.z), w = textureLod(uSkyMap, normalize(vec3(d.x, .22, d.z)), log2(float(textureSize(uSkyMap, 0).x)) - 4.6).r, h = d.y - .05 - .34 * w - .05 * sin(az * 5. + w * 9.); float ray = .62 + .38 * sin(az * 46. + w * 30. + uDance) * sin(az * 17. - w * 12.);
    float lit = smoothstep(-.015, .03, h) * exp(-max(h, 0.) * 5.2) * ray * smoothstep(.12, .55, w); c += mix(vec3(.10, .62, .46), vec3(.20, .22, .62), smoothstep(.02, .42, h)) * lit * uVeins * .30; }
  #ifndef PLAIN
    vec3 q = d * 130., i = floor(q), s = hash3(i); c += vec3(1., .96, .9) * step(.982, s.x) * smoothstep(.40, .0, length(fract(q) - .3 - s * .4)) * s.y * s.y * .8;
  #endif
  return c;
}`

// Light: a key, a rim, the surroundings, and haze with distance.
export const light = /* glsl */ `
uniform samplerCube uEnv; uniform vec3 uKeyDir, uKeyCol, uRimDir, uRimCol, uAmb, uHaze; uniform float uDense;
uniform highp sampler2DShadow uShade; uniform mat4 uShadeAt; uniform vec4 uShadeK;
// How much of the key light reaches this point. Needs vP, the place in the world.
float shadow(vec3 N) {
  if (uShadeK.y <= 0.) return 1.;
  float nl = dot(N, uKeyDir); vec3 c = (uShadeAt * vec4(vP + N * uShadeK.z * (1.6 - nl), 1.)).xyz * .5 + .5;
  vec2 rim = abs(c.xy - .5); float in_ = smoothstep(.5, .34, max(rim.x, rim.y)) * smoothstep(1., .86, c.z); if (in_ <= 0.) return 1.;
  float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.28318, s = 0.; c.z -= .0012;
  for (int i = 0; i < 7; i++) { float r = sqrt((float(i) + .5) / 7.) * 2.7 * uShadeK.x, t = a + float(i) * 2.39996; s += textureLod(uShade, vec3(c.xy + vec2(cos(t), sin(t)) * r, c.z), 0.); }
  return mix(1., s / 7., in_ * uShadeK.y);
}
vec3 lamp(vec3 N, vec3 V, vec3 L, vec3 col, vec3 dif, vec3 F0, float a) {
  float nl = max(dot(N, L), 0.); if (nl <= 0.) return vec3(0.);
  vec3 H = normalize(V + L); float nh = max(dot(N, H), 0.), nv = max(dot(N, V), .001), vh = max(dot(V, H), 0.);
  float a2 = a * a, q = nh * nh * (a2 - 1.) + 1., D = a2 / (3.1416 * q * q + 1e-5);
  float G = .5 / (nl * sqrt(nv * nv * (1. - a2) + a2) + nv * sqrt(nl * nl * (1. - a2) + a2) + 1e-5);
  vec3 F = F0 + (1. - F0) * pow(1. - vh, 5.);
  return (dif / 3.1416 + min(D * G, 7.) * F) * col * nl;
}
vec3 shade(vec3 N, vec3 V, vec3 base, float rough, float metal, float ao) {
  // Fine bumps far away would sparkle: spread their shine out instead.
  vec3 nx = dFdx(N), ny = dFdy(N); rough = pow(min(rough * rough * rough * rough + min(.6 * (dot(nx, nx) + dot(ny, ny)), .30), 1.), .25);
  vec3 F0 = mix(vec3(.04), base, metal), dif = base * (1. - metal); float a = max(rough * rough, .02), nv = max(dot(N, V), .001);
  float lit = shadow(N);
  vec3 c = lamp(N, V, uKeyDir, uKeyCol, dif, F0, a) * mix(.35, 1., ao) * lit + lamp(N, V, uRimDir, uRimCol, dif, F0, a) * mix(.25, 1., ao);
  vec4 r = rough * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04);
  float k = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y; vec2 ab = vec2(-1.04, 1.04) * k + r.zw;
  vec3 sky = textureLod(uEnv, reflect(-V, N), rough * 6.).rgb, all = textureLod(uEnv, N, 6.).rgb;
  // What blocks the key also blocks the brightest part of the sky, and stone and wood around give a little warm light back.
  return c + (all * dif * (mix(.74, 1., lit) + vec3(.10, .055, .02) * (.5 - .5 * N.y)) + sky * (F0 * ab.x + ab.y) * mix(.82, 1., lit)) * ao * uAmb;
}
vec3 haze(vec3 c, float dist, vec3 dir) { c = min(c, vec3(7.)); float k = 1. - exp(-dist * uDense); return mix(c, uHaze * (.7 + .5 * max(dot(dir, uRimDir), 0.)), k); }`

export const turn = /* glsl */ `
mat3 spin(vec3 a, float t) { float s = sin(t), c = cos(t), k = 1. - c; return mat3(k*a.x*a.x+c, k*a.x*a.y+a.z*s, k*a.z*a.x-a.y*s, k*a.x*a.y-a.z*s, k*a.y*a.y+c, k*a.y*a.z+a.x*s, k*a.z*a.x+a.y*s, k*a.y*a.z-a.x*s, k*a.z*a.z+c); }`
