import { Data3DTexture, LinearFilter, RedFormat, RepeatWrapping, UnsignedByteType } from 'three'

// Shader building blocks shared by everything in the universe.
export const noise = /* glsl */ `
uniform highp sampler3D uNoise;
float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
vec3 hash3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vnoise(vec3 p) { vec3 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return textureLod(uNoise, (i + f + .5) / 64., 0.).r; }
float fbm3(vec3 p) { return (vnoise(p) * .5 + vnoise(p * 2.03 + 7.1) * .25 + vnoise(p * 4.12 + 21.5) * .125) / .875; }
float fbm(vec3 p) { return fbm3(p) * .875 + vnoise(p * 8.37 + 50.7) * .0625 + vnoise(p * 16.98 + 110.) * .03125; }
float ridged(vec3 p) { vec4 n = 1. - abs(vec4(vnoise(p), vnoise(p * 2.07 + 4.3), vnoise(p * 4.28 + 13.2), vnoise(p * 8.87 + 31.6)) * 2. - 1.); return dot(n, vec4(.5, .25, .125, .0625)); }`

// Random numbers on a grid. The graphics card blends between them, which is far
// quicker than working noise out in every shader.
const grid = new Uint8Array(64 ** 3)
for (let i = 0, n = 7; i < grid.length; i++) { n = (n * 16807) % 2147483647; grid[i] = n >> 11 }
const map = new Data3DTexture(grid, 64, 64, 64)
Object.assign(map, { format: RedFormat, type: UnsignedByteType, minFilter: LinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, wrapR: RepeatWrapping, unpackAlignment: 1, needsUpdate: true })
export const uNoise = { value: map }

// The sky is one function, so the black holes can bend the very same sky.
export const skyColour = /* glsl */ `
uniform samplerCube uSkyMap; uniform vec3 uTop, uLow, uGlow, uSun; uniform float uVeins, uDance;
vec3 skyColour(vec3 d) {
  vec4 m = texture(uSkyMap, d);
  vec3 c = mix(uLow, uTop, smoothstep(.15, .85, d.y * .5 + .5)) * .16;
  c += mix(uLow, uGlow * .34 + .05, m.r * .6) * m.r * m.r * .95;
  float near = max(dot(d, uSun), 0.);
  c += uGlow * (pow(near, 5.) * .018 + pow(near, 40.) * .04) * (.3 + 1.3 * m.r);
  // Northern lights: folded curtains that hang over the horizon.
  if (uVeins > .001) { float az = atan(d.x, d.z), w = texture(uSkyMap, normalize(vec3(d.x, .22, d.z))).r, h = d.y - .05 - .34 * w - .05 * sin(az * 5. + w * 9.); float ray = .62 + .38 * sin(az * 46. + w * 30. + uDance) * sin(az * 17. - w * 12.);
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
  vec2 rim = abs(c.xy - .5); float in_ = smoothstep(.5, .45, max(rim.x, rim.y)); if (in_ <= 0. || c.z > 1.) return 1.;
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
  vec3 c = lamp(N, V, uKeyDir, uKeyCol, dif, F0, a) * mix(.35, 1., ao) * shadow(N) + lamp(N, V, uRimDir, uRimCol, dif, F0, a) * mix(.25, 1., ao);
  vec4 r = rough * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04);
  float k = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y; vec2 ab = vec2(-1.04, 1.04) * k + r.zw;
  vec3 sky = textureLod(uEnv, reflect(-V, N), rough * 6.).rgb, all = textureLod(uEnv, N, 6.).rgb;
  return c + (all * dif + sky * (F0 * ab.x + ab.y)) * ao * uAmb;
}
vec3 haze(vec3 c, float dist, vec3 dir) { c = min(c, vec3(7.)); float k = 1. - exp(-dist * uDense); return mix(c, uHaze * (.7 + .5 * max(dot(dir, uRimDir), 0.)), k); }`

export const turn = /* glsl */ `
mat3 spin(vec3 a, float t) { float s = sin(t), c = cos(t), k = 1. - c; return mat3(k*a.x*a.x+c, k*a.x*a.y+a.z*s, k*a.z*a.x-a.y*s, k*a.x*a.y-a.z*s, k*a.y*a.y+c, k*a.y*a.z+a.x*s, k*a.z*a.x+a.y*s, k*a.y*a.z-a.x*s, k*a.z*a.z+c); }`
