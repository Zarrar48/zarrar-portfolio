import { AdditiveBlending, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, PlaneGeometry, RepeatWrapping, ShaderMaterial, WebGLRenderTarget } from 'three'
import { light, noise, uGrain } from './glsl'
import { pass } from './post'

// One workshop for the whole world: the oak, stone, iron and fire that the gates,
// the bridge, the frames and the hall are made of.

// Three strands that pass over and under each other. x runs from -1 to 1 across.
const knots = /* glsl */ `
float strands(vec2 p, float wide) {
  float top = -9., h = 0.;
  for (int k = 0; k < 3; k++) {
    float a = p.y + float(k) * 2.0944, x = .66 * sin(a), slope = .66 * cos(a), d = abs(p.x - x) / sqrt(1. + slope * slope * .55), z = cos(2. * a + 1.5708);
    if (d < wide * 1.34 && z > top) { top = z; float q = d / wide; h = q < 1. ? (.62 + .30 * sqrt(max(1. - q * q, 0.)) + .10 * z) * (1. - .34 * smoothstep(.20, .06, abs(q - .42))) : 0.; }
  }
  return h;
}
float box(vec2 p, vec2 b) { vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
float line(vec2 p, vec2 a, vec2 b) { vec2 d = b - a, q = p - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
float rune(vec2 p, float id) {
  float d = line(p, vec2(0., -.42), vec2(0., .42)); float s = floor(hash(vec3(id, 2., 5.)) * 3.) + 1., t = floor(hash(vec3(id, 7., 1.)) * 3.) + 1.; if (s + t < 2.5) s = 2.;
  for (int i = 0; i < 3; i++) { float y = .40 - float(i) * .24; if (float(i) < s) d = min(d, line(p, vec2(0., y - .18), vec2(.26, y))); if (float(i) < t) d = min(d, line(p, vec2(0., y - .18), vec2(-.26, y))); }
  return d;
}`

// Draws a carving once: the slope in rg, how high it stands in b, what it is in a.
async function carving(renderer, screen, w, h, wrap, body, ready) {
  const target = new WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter })
  target.texture.wrapS = target.texture.wrapT = wrap ? RepeatWrapping : target.texture.wrapS
  target.texture.anisotropy = 8
  const m = pass({ uNoise: noise3, uGrain }, `varying vec2 vUv; ${noise} ${knots} ${body}
    void main() { vec2 e = vec2(1. / ${w.toFixed(1)}, 1. / ${h.toFixed(1)}); vec2 c = carved(vUv); float x = carved(vUv + vec2(e.x, 0.)).x - carved(vUv - vec2(e.x, 0.)).x, y = carved(vUv + vec2(0., e.y)).x - carved(vUv - vec2(0., e.y)).x; gl_FragColor = vec4(clamp(vec2(x, y) * 1.3 + .5, 0., 1.), c.x, c.y); }`)
  await ready(m)
  screen.draw(m, target)
  renderer.setRenderTarget(null)
  m.dispose()
  return target.texture
}
let noise3 = null

// ready(material): waits until the graphics card can draw with it.
export async function paintCarvings(carved, renderer, screen, shared, low, ready) {
  noise3 = shared.uNoise
  const k = low ? 0.5 : 1
  // A braided band. One turn of the braid fills it from top to bottom.
  carved.uBraid.value = await carving(renderer, screen, 256 * k, 512 * k, true, `vec2 carved(vec2 u) { vec2 p = vec2(u.x * 2. - 1., u.y * 6.28318 * 2.); float side = smoothstep(.93, .96, abs(p.x)), h = strands(p * vec2(1.16, 1.), .20); return vec2(max(h * step(abs(p.x), .92), side * .9), 1.); }`, ready)
  // One leaf of a door, hung on its left side. Oak boards, iron straps with studs,
  // and half of a round knot that both leaves share. a: 0 oak, .5 iron, 1 gold.
  carved.uDoor.value = await carving(renderer, screen, 512 * k, 1024 * k, false, /* glsl */ `
    vec2 carved(vec2 u) {
      vec2 p = vec2(u.x, u.y * 2.); float what = 0.;
      float n = u.x * 5., gap = abs(fract(n) - .5), id = floor(n); float grain = vnoise(vec3(p.x * 70., p.y * 3.5 + id * 9., id)), burl = vnoise(vec3(p.x * 9., p.y * 1.4 + id * 5., id + 3.));
      float h = .30 + .05 * hash(vec3(id, 1., 1.)) + .05 * grain + .05 * burl; h -= .30 * smoothstep(.46, .495, gap);
      // The frame of braid round the edge
      vec2 f = min(vec2(1. - p.x, 9.), min(p.y, 2. - p.y)); float rim = min(min(p.y, 2. - p.y), 1. - p.x);
      if (rim < .13) { float q = rim / .13, across = q * 2. - 1.; float along = (1. - p.x) < min(p.y, 2. - p.y) ? p.y : p.x; float b = strands(vec2(across * 1.25, along * 26.), .21) * step(abs(across), .78); h = .42 + .42 * b; h = mix(h, .86, smoothstep(.86, .92, abs(across))); }
      // Straps
      for (int i = 0; i < 3; i++) { float y = .36 + float(i) * .64, w = .052 * (1. - .45 * p.x / .60) + .030 * exp(-pow((p.x - .60) / .045, 2.)); float d = max(abs(p.y - y) - w, p.x - .655); d = min(d, abs(length(p - vec2(.585, y + .075)) - .045) - .012); d = min(d, abs(length(p - vec2(.585, y - .075)) - .045) - .012);
        if (d < 0.) { what = .5; h = .74 + .10 * smoothstep(0., -.014, d) + .03 * vnoise(vec3(p * 60., 2.)); vec2 s = vec2(mod(p.x, .13) - .065, p.y - y); float r = length(s); if (r < .021 && p.x < .56) h = .86 + .14 * sqrt(max(1. - r * r / .00044, 0.)); } else if (d < .012) h *= .55; }
      // The round knot in the middle of both leaves
      vec2 c = p - vec2(1., 1.); float r = length(c), a = atan(c.y, c.x);
      if (r < .52) { what = .5; h = .70 + .03 * vnoise(vec3(p * 50., 5.)); if (r > .27 && r < .47) { float b = strands(vec2((r - .37) / .10 * 1.12, a * 9.), .21); h = .56 + .42 * b; what = b > .01 ? 1. : .5; } else if (r > .47) h = .92 - .12 * smoothstep(.505, .52, r); else if (r > .225) { h = .92; what = 1.; } else { float d = 9.; for (int i = 0; i < 8; i++) { float t = float(i) * .7854; vec2 q = mat2(cos(t), -sin(t), sin(t), cos(t)) * c; d = min(d, line(q, vec2(0.), vec2(0., .19))); d = min(d, line(q, vec2(-.032, .15), vec2(.032, .15))); d = min(d, line(q, vec2(-.030, .105), vec2(.030, .105))); } h = .66 + .28 * smoothstep(.012, .006, d); what = d < .010 ? 1. : .5; } }
      else if (r < .535) h *= .5;
      return vec2(h, what);
    }`, ready)
}

// What things are made of. Every one gives base, rough, metal and a bent normal.
export const stuffs = /* glsl */ `
vec3 slope(vec3 q, float e) { return rise(q) * (e * 4.); }
vec3 bend(vec3 N, vec3 g, float k) { return normalize(N - (g - N * dot(g, N)) * k); }
// Old stone: broad stains, pores and hairline cracks.
void rock(vec3 p, float close, inout vec3 N, out vec3 base, out float rough) {
  float a = fbm3(p * .9), b = fbm3(p * 5.5 + 3.), c = vnoise(p * 34.); N = bend(N, slope(p * 2.6, .24) * 1.1 + slope(p * 11., .24) * .75 * close, 1.35);
  float crack = smoothstep(.022, .0, abs(fbm3(p * 1.35 + 8.) - .5)) * step(.42, a); base = mix(vec3(.050, .050, .051), vec3(.170, .163, .152), a * .55 + b * .45) * (.82 + .30 * c); base = mix(base, vec3(.085, .088, .058), smoothstep(.56, .74, vnoise(p * 1.7 + 20.)) * .55); base *= 1. - .6 * crack; rough = .82 + .12 * b;
}
// Weathered oak. along: the way the grain runs.
void oak(vec3 p, vec3 along, float close, inout vec3 N, out vec3 base, out float rough) {
  vec3 q = p - along * dot(p, along) * .955; float ring = fbm3(q * 7.), fibre = vnoise(q * 58.), split = smoothstep(.030, .0, abs(vnoise(q * 11. + 4.) - .5)) * step(.45, ring);
  vec3 g = vec3(vnoise(q * 58. + vec3(.45, 0., 0.)), vnoise(q * 58. + vec3(0., .45, 0.)), vnoise(q * 58. + vec3(0., 0., .45))) - fibre; N = bend(N, g * close + slope(q * 9., .3) * .8, .95);
  base = mix(vec3(.050, .032, .021), vec3(.205, .137, .088), ring * .7 + fibre * .3); base = mix(base, vec3(dot(base, vec3(.33))) * vec3(1.25, 1.2, 1.12), .42); base *= 1. - .75 * split; rough = .80 - .10 * fibre;
}
// Stone from a chisel: grain, small pits, and the marks of the tool.
void hewn(vec3 p, float near_, inout vec3 N, out vec3 base, out float rough) { float a = fbm3(p * 1.1), b = fbm3(p * 6.5 + 3.), c = vnoise(p * 38.), m = vnoise(vec3((p.x + p.y * .6) * 13., (p.y - p.x * .6) * 2.2, p.z)); N = bend(N, slope(p * 2.2, .24) * 1.0 + slope(p * 9.5, .24) * .95 * near_, 1.5); N = normalize(N + (vec3(c, vnoise(p * 38. + 9.), m) - .5) * vec3(.34, .34, .22) * near_); base = mix(vec3(.052, .051, .050), vec3(.172, .164, .152), a * .45 + b * .55) * (.74 + .34 * c + .16 * m); rough = .84 + .12 * b; }
// Hammered iron, brown where it rusts.
void iron(vec3 p, inout vec3 N, out vec3 base, out float rough, out float metal) {
  float a = fbm3(p * 6.), b = vnoise(p * 60.); N = bend(N, slope(p * 9., .28), .55); float rust = smoothstep(.50, .72, a); base = mix(vec3(.16, .16, .165), vec3(.105, .052, .028), rust); rough = mix(.42, .85, rust) + .1 * b; metal = 1. - rust * .85;
}
// Old gold: hammered plates, dark in the corners, green where rain sits.
void bronze(vec3 p, float gold, inout vec3 N, out vec3 base, out float rough, out float metal) {
  float a = fbm3(p * .8), b = fbm3(p * 4.6 + 5.), c = vnoise(p * 26.); N = bend(N, slope(p * 3.4, .26), .34); base = mix(vec3(.105, .060, .026), mix(vec3(.46, .285, .115), vec3(.76, .52, .22), gold), a * .45 + b * .55) * (.86 + .22 * c); rough = .50 - .16 * b + .08 * c; metal = 1.;
  float rain = smoothstep(.58, .80, fbm3(p * vec3(1.1, .5, 1.1) + 9.)) * (1. - gold * .5); base = mix(base, vec3(.050, .098, .084) * (.6 + b), rain * .65); metal -= rain * .5; rough += rain * .28;
}
// Lays a carving on a surface that runs along T and B.
vec4 relief(sampler2D map, vec2 at, vec3 T, vec3 B, float k, inout vec3 N) { vec4 c = texture2D(map, at); N = normalize(N - (T * (c.r - .5) + B * (c.g - .5)) * k); return c; }
// The light of a fire nearby.
vec3 flame(vec3 N, vec3 V, vec3 L, vec3 base, float rough, float metal, float k) { float d2 = dot(L, L); vec3 l = L / sqrt(d2); vec3 F0 = mix(vec3(.04), base, metal); return lamp(N, V, l, vec3(9., 3.9, 1.25) * k / (d2 + .5), base * (1. - metal), F0, max(rough * rough, .03)); }`

// Something made in the workshop. body sets base, rough, metal, ao and glow.
export const craft = (uniforms, body, { extra = '', vary = '', declare = '', attrs = '', more = {} } = {}) => new ShaderMaterial({
  uniforms, ...more,
  vertexShader: `attribute vec3 size; attribute vec4 tone; varying vec3 vP, vN, vO, vS; varying vec2 vUv; varying vec4 vT; ${declare} uniform float uTime; ${attrs}
    void main() { vec3 p = position, n = normal; vUv = uv; vS = vec3(1.); vT = vec4(0.);
      #ifdef USE_INSTANCING
        vS = size; vT = tone; mat3 m = mat3(instanceMatrix); vO = p * vS; p = (instanceMatrix * vec4(p, 1.)).xyz; n = m * (n / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2])));
      #else
        vO = p;
      #endif
      ${vary} vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; vN = mat3(modelMatrix) * n; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `varying vec3 vP, vN, vO, vS; varying vec2 vUv; varying vec4 vT; ${declare} uniform float uTime; uniform mat4 modelMatrix; ${noise} ${light} ${stuffs} ${knots} ${extra}
    void main() {
      vec3 N = normalize(vN), V = cameraPosition - vP; float dist = length(V); V /= dist; float close = smoothstep(26., 4., dist);
      vec3 base = vec3(.2), glow = vec3(0.), more = vec3(0.); float rough = .7, metal = 0., ao = 1.;
      ${body}
      gl_FragColor = vec4(haze(shade(N, V, base, rough, metal, ao) + more + glow, dist, -V), 1.);
    }`,
})

// Fire: flat flames that always turn to the visitor. spots: [x, y, z, size], and a
// colour if it is no ordinary fire.
export function createFire(shared, spots) {
  const quad = new PlaneGeometry(1, 1)
  const g = new InstancedBufferGeometry()
  g.index = quad.index
  g.setAttribute('position', quad.attributes.position)
  g.setAttribute('uv', quad.attributes.uv)
  const at = new InstancedBufferAttribute(new Float32Array(spots.flatMap((s) => s.slice(0, 4))), 4)
  g.setAttribute('at', at)
  g.setAttribute('dye', new InstancedBufferAttribute(new Float32Array(spots.flatMap((s) => (s.length > 4 ? s.slice(4) : [0, 0, 0]))), 3))
  g.instanceCount = spots.length
  const uniforms = { ...shared, uShow: { value: 1 } }
  const mesh = new Mesh(g, new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
    vertexShader: `attribute vec4 at; attribute vec3 dye; varying vec2 vUv; varying float vI; varying vec3 vDye; void main() { vUv = uv; vDye = dye; vI = float(gl_InstanceID); vec3 c = (modelMatrix * vec4(at.xyz, 1.)).xyz, side = normalize(cross(vec3(0., 1., 0.), cameraPosition - c)); float s = at.w * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * viewMatrix * vec4(c + side * position.x * s * 1.25 + vec3(0., (position.y + .42) * s * 1.9, 0.), 1.); }`,
    fragmentShader: `varying vec2 vUv; varying float vI; varying vec3 vDye; uniform float uTime, uShow; ${noise}
      void main() {
        vec2 p = vec2((vUv.x - .5) * 2., vUv.y); float t = uTime * 1.25 + vI * 3.7; float n = fbm3(vec3(p.x * 1.5, p.y * 2.1 - t * 1.5, vI)), n2 = vnoise(vec3(p.x * 4.5, p.y * 5. - t * 3.2, vI + 5.));
        p.x += (n - .5) * p.y * 1.35; float wide = .46 * pow(max(1. - p.y, 0.), .75) * smoothstep(-.02, .16, p.y) + .02; float d = 1. - abs(p.x) / wide; float body = smoothstep(0., .75, d + (n - .5) * .8 - p.y * .55 + (n2 - .5) * .5);
        // Smaller tongues on both sides that rise, tear off and go out, and the hollow over the wood.
        for (int i = 0; i < 2; i++) { float f = float(i), s = fract(t * (.42 + .13 * f) + f * .47 + vI * .31), h = .26 + .52 * s; vec2 q = vec2((vUv.x - .5) * 2. - (f * 2. - 1.) * (.20 - .10 * s) - (n - .5) * (.3 + h) * .9, vUv.y - h); q.y *= q.y > 0. ? .62 : 1.5; float lick = smoothstep(1., .25, length(q * vec2(1. + 1.4 * smoothstep(-.1, .25, q.y), 1.)) / (.17 * (1. - .55 * s))) * smoothstep(0., .15, s) * smoothstep(1., .55, s); body = max(body, lick * (.80 - .35 * s)); }
        body *= 1. - .45 * smoothstep(.20, .02, length((vec2((vUv.x - .5) * 2., vUv.y) - vec2(0., .13)) * vec2(.8, 1.3))); body *= .86 + .28 * vnoise(vec3(p.x * 9., p.y * 7. - t * 5., vI + 11.));
        vec3 c = mix(vec3(1.5, .20, .02), vec3(2.9, 1.15, .22), smoothstep(.15, .75, body)); c = mix(c, vec3(3.6, 2.5, 1.2), smoothstep(.70, 1., body) * (1. - p.y)); c *= body * smoothstep(1., .55, p.y); c = mix(c, c * vec3(.70, .85, 1.7), smoothstep(.16, .02, vUv.y) * .7);
        for (int i = 0; i < 3; i++) { float f = float(i), s = fract(uTime * (.34 + .09 * f) + f * .37 + vI * .61), id = floor(uTime * (.34 + .09 * f) + f * .37 + vI * .61); vec2 e = vec2((vUv.x - .5) * 2. - (hash(vec3(id, f, vI)) - .5) * .5 * (.4 + s) - .07 * sin(s * 9. + f * 4.), vUv.y - .22 - s * .74); c += vec3(3.4, 1.3, .30) * smoothstep(.026, .008, length(e * vec2(1.25, 1.9) * .8)) * smoothstep(1., .5, s) * smoothstep(0., .1, s); }
        c += vec3(1., .36, .08) * .10 * exp(-dot((p - vec2(0., .32)) * vec2(1.6, 2.), (p - vec2(0., .32)) * vec2(1.6, 2.)) * 3.) * smoothstep(0., .2, min(min(vUv.x, 1. - vUv.x), min(vUv.y, 1. - vUv.y)) * 4.);
        if (dot(vDye, vec3(1.)) > .01) c = mix(vDye, vec3(1.), .5 * smoothstep(.55, 1., body) * (1. - p.y)) * dot(c, vec3(.36, .36, .28)) * 1.5;
        gl_FragColor = vec4(c * uShow, 0.);
      }`,
  }))
  mesh.frustumCulled = false
  mesh.renderOrder = 3
  return { mesh, uniforms, at }
}
