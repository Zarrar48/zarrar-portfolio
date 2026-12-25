// Noise worked out from scratch: exact, but too slow to prepare in a visitor's browser.
export const noise = /* glsl */ `
float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
vec3 hash3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vnoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
float fbm3(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 3; i++) { s += a * vnoise(p); p = p * 2.03 + 7.1; a *= .5; } return s / .875; }
float ridged(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * (1. - abs(vnoise(p) * 2. - 1.)); p = p * 2.07 + 4.3; a *= .5; } return s; }
// nearest cell: x distance, y distance to the border, z cell id
vec3 cells(vec3 p) {
  vec3 i = floor(p), f = fract(p); float a = 9., b = 9., id = 0.;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(x, y, z), o = hash3(i + g); float d = length(g + o - f);
    if (d < a) { b = a; a = d; id = o.x; } else if (d < b) b = d;
  }
  return vec3(a, b - a, id);
}`
