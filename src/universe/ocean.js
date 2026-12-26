import { BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, NearestFilter, OrthographicCamera, PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, Vector4, WebGLRenderTarget } from 'three'
import { wave } from './beacon'
import { light, noise, skyColour } from './glsl'
import { ease, rnd, TAU, v } from './kit'
import { pass } from './post'

/* The sea. It lies round the king and the halls, and ends at a brink where all of it falls
   down to a second sea, far under the realms. Nothing hides in mist: water is dark and
   shines, breaks at every rock, and the clouds hang high above it (see clouds.js). */
export const HIGH = -11, LOW = -106 // how high the two seas stand
export const ABOVE = v(0.10, 0.64, -1).normalize() // where the black hole stands: behind the throne, high in the open sky, so that no peak touches it from anywhere
const MOON = v(-0.62, 0.52, -0.34).normalize()

// The brink: the high sea lies at smaller z than this.
export const brink = (x) => 46 + 104 * ease((x - 40) / 120) + 7 * Math.sin(x * 0.021 + 1) + 4 * Math.sin(x * 0.053 + 2) + 1.6 * Math.sin(x * 0.17)
export const seaAt = (x, z) => (z < brink(x) ? HIGH : LOW)
export const edge = /* glsl */ `float brink(float x) { float t = clamp((x - 40.) / 120., 0., 1.); return 46. + 104. * t * t * (3. - 2. * t) + 7. * sin(x * .021 + 1.) + 4. * sin(x * .053 + 2.) + 1.6 * sin(x * .17); }`
// The air between here and there, the same for sea, mountains, clouds and the great tree. Needs skyColour. V: to the eye.
export const veil = /* glsl */ `vec3 veil(vec3 c, float dist, vec3 V) { vec3 d = normalize(vec3(-V.x, max(-V.y, .015), -V.z)); float m = textureLod(uSkyMap, d, log2(float(textureSize(uSkyMap, 0).x)) - 1.4).r; // a soft sky: its small clouds would draw stripes down the land
  vec3 a = mix(uLow, uTop, smoothstep(.15, .85, d.y * .5 + .5)) * .16 + mix(uLow, uGlow * .34 + .05, m * .6) * m * m * .95 + uGlow * pow(max(dot(d, uSun), 0.), 5.) * .018 * (.3 + 1.3 * m) + vec3(.010, .020, .028); return mix(c, a, 1. - exp(-dist * .00165)); }`

const BOX = new Vector4(-300, -290, 960, 960) // what the picture of the coast covers: x, z, wide, deep

/* ------------------------------------------------------------------- the water */
// Rings round the eye, close together near it and wide apart far away.
function rings(low) {
  const around = low ? 72 : 132, out = low ? 44 : 84, p = new Float32Array((around + 1) * (out + 1) * 3), index = []
  for (let j = 0; j <= out; j++) for (let i = 0; i <= around; i++) {
    const a = (i / around) * TAU, t = j / out, r = 1.2 * t * 60 * (0.25 + t) + 640 * t ** 5
    p.set([Math.sin(a) * r, 0, Math.cos(a) * r], (j * (around + 1) + i) * 3)
    if (j < out && i < around) { const q = j * (around + 1) + i; index.push(q, q + around + 1, q + 1, q + 1, q + around + 1, q + around + 2) }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(p, 3))
  g.setIndex(index)
  return g
}
const waterMaterial = (uniforms, high, low, strip = false) => new ShaderMaterial({
  uniforms, defines: { ...(high ? { UPPER: 1 } : {}), ...(low ? { LIGHT: 1 } : {}), ...(strip ? { STRIP: 1 } : {}) },
  vertexShader: `varying vec3 vP; varying float vH; uniform vec3 uEye; uniform vec4 uShip; uniform float uTime; ${edge}
    #ifdef STRIP
      attribute vec4 own; varying vec4 vF; varying vec3 vN;
    #endif
    void main() {
      #ifdef STRIP
        vF = own; vN = normal; vec3 p = position; float t = uTime, d = length(p.xz - uEye.xz);
      #else
        vec3 p = position; p.xz += uEye.xz; p.y = ${(high ? HIGH : LOW).toFixed(1)}; float t = uTime, d = length(position.xz);
      #endif
      // The swell: four long waves that never meet in the same way twice
      float h = sin(dot(p.xz, vec2(.31, .17)) + t * .9) * .36 + sin(dot(p.xz, vec2(-.13, .42)) + t * 1.05) * .28 + sin(dot(p.xz, vec2(.62, -.35)) + t * 1.4) * .16 + sin(dot(p.xz, vec2(.21, .88)) - t * 1.7) * .11;
      float off = p.z - brink(p.x); h *= smoothstep(150., 30., d)${high ? '' : ' * mix(.10, 1., smoothstep(11., 34., length(p.xz - uShip.xy)))'}; vH = h; p.y += h * ${high ? '.34 * smoothstep(-2., -20., off)' : '.75'}; vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
  fragmentShader: /* glsl */ `varying vec3 vP; varying float vH; varying vec4 vF; varying vec3 vN; uniform float uTime; uniform vec3 uHole, uMoon; uniform sampler2D uCoast; uniform vec4 uBox, uShip;
    #define PLAIN
    ${noise} ${light} ${skyColour} ${edge} ${veil}
    void main() {
      vec2 p = vP.xz; float off = p.y - brink(p.x), t = uTime;
      #ifdef STRIP
        float down = vF.y, flow = vF.x;
      #elif defined(UPPER)
        if (off > -9.2) discard; // a little under the strip that bends over the brink
      #else
        if (off < -16.) discard;
      #endif
      vec3 V = cameraPosition - vP; float dist = length(V); V /= dist;
      // Waves of four sizes. Each one goes as soon as it would be smaller than a pixel.
      float px = length(fwidth(p)), k1 = smoothstep(9., 3., px), k2 = smoothstep(3., .9, px), k3 = smoothstep(.8, .2, px), k4 = smoothstep(.22, .05, px);
      vec2 w = vec2(p.x * .94 + p.y * .34, p.y * .94 - p.x * .34), s = vec2(0.);
      s += rise(vec3(w.x * .030 + t * .022, t * .020, w.y * .052 + t * .012)).xz * vec2(.9, 1.3) * k1;
      vec4 g2 = textureLod(uGrain, vec3(w.x * .105 - t * .045, t * .050 + 5., w.y * .19 + t * .060) / 16., 0.); s += g2.ga * vec2(.8, 1.25) * k2;
      s += rise(vec3(p.x * .37 + t * .11, t * .13 + 2., p.y * .46 - t * .13)).xz * .85 * k3;
      #ifndef LIGHT
        s += rise(vec3(p.y * 1.25 - t * .30, t * .34 + 9., p.x * 1.05 + t * .22)).zx * .60 * k4;
      #endif
      vec2 coast = texture2D(uCoast, (p - uBox.xy) / uBox.zw).rg; float open = 1. - .55 * coast.g;
      #ifndef UPPER
        // The ship: no water stands in it. It throws up a wave at the bow that runs away to both sides, and drags a trail behind it.
        float keel = 0., trail = 0., hull = 0.; vec2 from = p - uShip.xy;
        if (dot(from, from) < 6400.) {
          vec2 b = vec2(from.x * uShip.w - from.y * uShip.z, from.x * uShip.z + from.y * uShip.w); float side = abs(b.x), wide = 2.46 * sqrt(max(0., 1. - pow(abs(b.y) / 7.95, 2.4))); if (side < wide + .03 && abs(b.y) < 7.9) discard;
          float s_ = 8.5 - b.y, line = .30 + s_ * .30 + .25 * (vnoise(vec3(p * .7, 3.)) - .5), thick = .22 + max(s_, 0.) * .045, u = (side - line) / thick, bow = exp(-u * u) * smoothstep(-.3, 1.2, s_) * exp(-max(s_, 0.) * .055), u2 = (side - line * .55 - 1.0) / (thick * 1.5), second = exp(-u2 * u2) * smoothstep(3., 7., s_) * exp(-max(s_, 0.) * .06) * .5;
          s += vec2(uShip.w, -uShip.z) * sign(b.x) * (-2. * u / thick * bow * .17 - 2. * u2 / thick * second * .16);
          float back = -8.1 - b.y; trail = smoothstep(-.6, .8, back) * smoothstep(1.5 + back * .12, .1, side + 1.4 * (fbm3(vec3(p * .45, 5.)) - .4)) * exp(-max(back, 0.) * .050) * smoothstep(.30, .62, fbm3(vec3(p * .8, t * .15)) + .30 * exp(-max(back, 0.) * .16)); hull = smoothstep(1.9, .0, side - wide) * smoothstep(9.4, 8., abs(b.y));
          keel = bow * .95 + second * .5 + smoothstep(.40, .02, side - wide) * smoothstep(9.2, 8.6, abs(b.y)) * .8;
        }
      #endif
      vec3 N = normalize(vec3(-s.x * open, 1., -s.y * open));
      #ifdef STRIP
        N = normalize(vN + vec3(-s.x * open, 0., -s.y * open) * smoothstep(5., .0, down));
      #endif
       float facing = max(dot(N, V), 0.), F = .022 + .978 * pow(1. - facing, 5.) * (1. - .35 * smoothstep(200., 700., dist));
      // What it mirrors: the sky, the dark ring of the mountains, the hole and the moon
      vec3 R = reflect(-V, N); R.y = abs(R.y) + .004; R = normalize(R); vec2 way = normalize(R.xz + 1e-5); float ridge = .115 + .085 * vnoise(vec3(way * 2.6, 3.)) + .05 * vnoise(vec3(way * 7., 9.));
      vec3 mirror = mix(vec3(.018, .027, .040), skyColour(R) * 1.25 + vec3(.004, .009, .013), smoothstep(ridge - .05, ridge + .05, R.y));
      float hd = max(dot(R, uHole), 0.), md = max(dot(R, uMoon), 0.), sd = max(dot(R, uSun), 0.); vec3 glint = vec3(1., .47, .17) * (pow(hd, 70.) * 1.5 + pow(hd, 9.) * .10) + vec3(.62, .80, 1.) * (pow(md, 260.) * 2.6 + pow(md, 22.) * .13) + vec3(1., .60, .33) * (pow(sd, 230.) * 1.7 + pow(sd, 40.) * .10);
      // What is seen in it: nearly black far from land, green over the shallows and in the crests
      float crest = clamp(vH * .9 + (g2.r - .5) * 1.5, 0., 1.); vec3 body = vec3(.0022, .0095, .0135) + vec3(.004, .040, .043) * crest * crest * .55 + vec3(.010, .066, .064) * coast.g * coast.g * .75;
      vec3 c = mix(body, mirror, F) + glint * (F * 2.2 + .05);
      // Foam: on the tops of waves, round everything that stands in the water, and where it falls
      float fine = mix(.5, fbm3(vec3(p * 1.15 + s * 2., t * .22)), mix(.25, 1., smoothstep(1.6, .3, px))), web = 1. - abs(fbm3(vec3(p * .55 - s * 2., t * .10 + 7.)) * 2. - 1.), lace = smoothstep(.78, .98, web) * .8 + smoothstep(.55, .75, fine) * .45;
      float foam = smoothstep(.70, 1., crest) * smoothstep(.52, .74, fine) * smoothstep(.70, .95, web) * .42 * k2;
      float shore = smoothstep(.62, .36, fbm3(vec3(p * .16, 4. + t * .02)) * .6 + fbm3(vec3(p * .6, 9.)) * .4); // it breaks here and there, not everywhere
      float reach = coast.g * 1.9, run = reach * 9. - t * .75 + (fine - .5) * 3.5; foam += smoothstep(.02, .30, coast.g) * (smoothstep(.55, .95, sin(run)) * .55 * lace + .12 * lace) + smoothstep(.10 + .30 * shore, .50, coast.r) * (.10 + 1.0 * lace) * mix(1., .16, shore) * mix(1., smoothstep(.34, .62, fbm3(vec3(p * .032, 12. + t * .02))), smoothstep(40., 150., dist));
      #ifdef UPPER
        float along = p.y;
        #ifdef STRIP
          along += down * 1.5;
        #endif
        float near = smoothstep(-34., -4., off), warp = (fbm3(vec3(p * .16, t * .07)) - .5) * 5., streak = fbm3(vec3((p.x + warp) * .46, along * .085 - t * .20, 3.)), thin = mix(.5, fbm3(vec3((p.x + warp) * 1.7, along * .20 - t * .52, 8.)), smoothstep(1.2, .3, px)); foam += near * near * smoothstep(.44, .74, streak * .52 + thin * .30 + fine * .22) * .62 * mix(1., .35 + 1.2 * smoothstep(.35, .7, fbm3(vec3(p * 3.1 + warp, t * .5))), k4);
      #else
        float churn = smoothstep(78., 4., off), boil = fbm3(vec3(p * .085 - vec2(0., t * .10), t * .15)), soft = fbm3(vec3(p * .30 + boil * 1.6 - vec2(0., t * .16), t * .22 + 5.)); foam += churn * churn * smoothstep(.66 - .42 * churn, .98 - .22 * churn, boil * .52 + soft * .36 + fine * .22) * (.70 + .5 * soft) + smoothstep(18., 2., off) * .55;
        foam += keel * smoothstep(.30, .62, fine * .7 + lace * .5) * 1.1 + trail * smoothstep(.36, .70, fine * .55 + web * .45) * 1.05; c *= 1. - .45 * hull;
      #endif
      #ifdef STRIP
        // It gets thin and clear where it bends over, and white where it runs round the rock
        c = mix(c, vec3(.012, .066, .072) * (.7 + .6 * streak) + mirror * .30, smoothstep(-6., 0., off) * (.35 + .35 * smoothstep(0., 3., down)));
        foam += smoothstep(.03, .30, flow) * smoothstep(.98, .45, flow) * smoothstep(-11., -4., off) * (.25 + .9 * thin) + smoothstep(.6, 4.5, down) * (.20 + .55 * smoothstep(.38, .66, thin));
        if (flow + (thin - .5) * .5 < .62 * smoothstep(-.9, .2, down)) discard;
      #endif
      foam = clamp(foam, 0., 1.) * mix(.45, 1., k3); vec3 white = vec3(.33, .41, .48) * (.55 + .75 * fine) * (.75 + .35 * max(dot(N, uKeyDir), 0.)); c = mix(c, white, foam * .82);
      gl_FragColor = vec4(veil(c, dist, V), 1.);
    }`,
})

/* -------------------------------------------------------------------- the falls */
// Where water runs over the brink: 1, and where rock stands between: 0.
const runs = (x) => ease((wave(x * 0.030 + 3.3, 1.7) * 0.72 + wave(x * 0.11 + 8.1, 5.2) * 0.28 - 0.385) / 0.09)
const FROM = -330, TO = 700, DEEP = HIGH - LOW + 5, BED = 7.4
// The rock lies in beds, a little askew. How far one is down in them, in metres.
const beds = (x, down) => down + 0.10 * x + 22 * (wave(x * 0.021 + 1, 3) - 0.5) + 7 * (wave(x * 0.075, down * 0.05 + 6) - 0.5) + 11 * (wave(down * 0.085 + 2, x * 0.006) - 0.5)
// How far the water is out from the brink when it has fallen so deep: it leaves in a bow.
const bow = (x, down) => -2 + 0.82 * Math.sqrt(Math.max(0, down)) + 0.016 * down * wave(x * 0.13, 7.7)
// And how far the rock stands out there. Every bed is broken into blocks, one more, one less
// far out, with a ledge on top. Behind the water it keeps back, but for a few outcrops.
function rock(x, down, flow) {
  const q = beds(x, down) / BED, b = Math.floor(q), f = q - b, wide = 5 + 6 * rnd(b, 11), u = x / wide + rnd(b, 12) + 0.5 * (wave(x * 0.16, b * 3.1) - 0.5), n = Math.floor(u), side = Math.min(1, Math.min(u - n, 1 + n - u) * 5)
  const block = (rnd(n + b * 57, 13) - 0.5) * (2.6 + 2.6 * (1 - flow)) * side, ledge = 1.1 * ease(f / 0.24) - 0.5 * f, pier = (wave(x * 0.052 + 2, down * 0.010 + 9) - 0.5) * 7 + (1 - flow) * (wave(x * 0.17 + 4, down * 0.03) - 0.5) * 6, chip = (wave(x * 0.55, down * 0.5 + 3) - 0.5) * 1.1
  const free = -3.4 + pier + block + ledge + chip + 0.052 * down, out = smooth(0.57, 0.70, wave(x * 0.066 + 5, down * 0.042 + 2.4) * 0.8 + wave(x * 0.21, down * 0.13 + 7) * 0.2) * smooth(7, 16, down) * smooth(90, 72, down)
  const back = bow(x, down) - 1.0 - 0.9 * wave(x * 0.2, down * 0.1) + Math.min(0, 0.35 * (pier + block)) + 0.3 * ledge
  const wet = Math.min(free, back) + out * (4.6 + 0.8 * (block + ledge) + chip)
  return (free + 2.6) * (1 - flow) + wet * flow
}
const smooth = (a, b, x) => ease((x - a) / (b - a))
// own: how much water runs here, how deep it is, how far the water is in front of the rock, the beds
function* cliff(low) {
  const cols = low ? 320 : 860, rows = low ? 26 : 62, p = new Float32Array((cols + 1) * (rows + 1) * 3), own = new Float32Array((cols + 1) * (rows + 1) * 4), index = []
  for (let i = 0; i <= cols; i++) {
    if (i % 24 === 23) yield
    const x = FROM + ((TO - FROM) * i) / cols, flow = runs(x), E = brink(x), dry = 1 - flow, high = dry * (0.3 + 1.5 * wave(x * 0.21 + 6, 2.4) * (0.5 + 0.9 * wave(x * 0.6, 4.1))) // rock that just stands out of the water
    for (let j = 0; j <= rows; j++) {
      const k = j * (cols + 1) + i, t = (j - 3) / (rows - 3), down = Math.max(0, t) * DEEP
      // The first rows are its back: it comes up out of the sea and leans over.
      const z = j < 3 ? -13 + 3.2 * j : rock(x, down, flow), y = j < 3 ? HIGH - 2.2 + (high + 1.9 * dry) * [0, 0.62, 1][j] : HIGH - down - 0.35 + high * ease(1 - down / 9)
      p.set([x + (wave(x * 0.4, down * 0.2 + 5) - 0.5) * 1.6, y, E + (j < 3 ? z + (flow > 0.5 ? 0 : 1.6 * (wave(x * 0.5, j * 2) - 0.5)) : z)], k * 3)
      own.set([flow, down, bow(x, down) - (j < 3 ? -9 : z), beds(x, down) / BED], k * 4)
      if (j < rows && i < cols) index.push(k, k + cols + 1, k + 1, k + 1, k + cols + 1, k + cols + 2)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('own', new BufferAttribute(own, 4)); g.setIndex(index); g.computeVertexNormals()
  return g
}
// The water in front of it. Where rock stands out it parts, and closes again further down.
function* curtain(low) {
  const cols = low ? 320 : 700, rows = low ? 16 : 34, p = new Float32Array((cols + 1) * (rows + 1) * 3), own = new Float32Array((cols + 1) * (rows + 1) * 4), index = []
  for (let i = 0; i <= cols; i++) {
    if (i % 40 === 39) yield
    const x = FROM + ((TO - FROM) * i) / cols, flow = runs(x), E = brink(x)
    for (let j = 0, there = 1, was = 0; j <= rows; j++) {
      const t = j / rows, k = j * (cols + 1) + i, down = t ** 1.7 * (DEEP - 2), z = bow(x, down), gap = z - rock(x, down, flow)
      there = Math.min(there + (down - was) / 20, smooth(-0.5, 1.5, down < 6 ? 2 : gap)); was = down
      p.set([x, HIGH - down + 0.04, E + z + 0.06], k * 3); own.set([flow, down, gap, there], k * 4)
      if (j < rows && i < cols && (flow > 0.01 || runs(x + (TO - FROM) / cols) > 0.01)) index.push(k, k + cols + 1, k + 1, k + 1, k + cols + 1, k + cols + 2)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('own', new BufferAttribute(own, 4)); g.setIndex(index); g.computeVertexNormals()
  return g
}
// The last metres of the high sea, where it bends over: the same water, in a strip of its own.
function lip(low) {
  const cols = low ? 320 : 860, line = [...[-13, -9, -6, -4, -3, -2].map((z) => [z, 0]), ...[0.12, 0.45, 1.0, 1.9, 3.2, 5.0].map((d) => [null, d])], p = [], own = [], index = []
  for (let j = 0; j < line.length; j++) for (let i = 0; i <= cols; i++) {
    const x = FROM + ((TO - FROM) * i) / cols, [z, down] = line[j], q = j * (cols + 1) + i
    p.push(x, HIGH - down + 0.01, brink(x) + (z ?? bow(x, down))); own.push(runs(x), down, 0, 0)
    if (j < line.length - 1 && i < cols) index.push(q, q + cols + 1, q + 1, q + 1, q + cols + 1, q + cols + 2)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('own', new BufferAttribute(new Float32Array(own), 4)); g.setIndex(index); g.computeVertexNormals()
  return g
}

/* --------------------------------------------------------------------- the coast */
// A picture from straight above of all that stands in the water, and how near it is.
// red: right at the rock, green: some way out.
function createCoast(renderer, low) {
  const size = low ? 512 : 1024, make = (more) => new WebGLRenderTarget(size, size, { depthBuffer: false, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, ...more })
  const target = make({ generateMipmaps: true, minFilter: LinearMipmapLinearFilter })
  return {
    target,
    // A handful of things at a time, see pace.js
    *draw(groups, built) {
      const objects = []
      for (const g of groups) { g.updateWorldMatrix(true, true); g.traverse((o) => { if (o.isMesh && !o.material.transparent && !o.geometry.isInstancedBufferGeometry && o.geometry.attributes.position?.count > 8) objects.push(o) }) }
      const flat = make({ minFilter: NearestFilter, magFilter: NearestFilter }), half = make(), camera = new OrthographicCamera(BOX.x, BOX.x + BOX.z, BOX.y, BOX.y + BOX.w, 0, 1), scene = new Scene(), clones = []
      const mark = new ShaderMaterial({
        uniforms: { uBox: { value: BOX } }, depthTest: false, depthWrite: false, side: DoubleSide,
        vertexShader: 'varying vec3 vP; uniform vec4 uBox; void main() { vec4 w = vec4(position, 1.);\n#ifdef USE_INSTANCING\n w = instanceMatrix * w;\n#endif\n w = modelMatrix * w; vP = w.xyz; gl_Position = vec4((w.xz - uBox.xy) / uBox.zw * 2. - 1., 0., 1.); }',
        fragmentShader: `varying vec3 vP; ${edge} void main() { float l = vP.z < brink(vP.x) ? ${HIGH.toFixed(1)} : ${LOW.toFixed(1)}; if (vP.y < l - 7. || vP.y > l + 1.2) discard; gl_FragColor = vec4(1.); }`,
      })
      for (const o of objects) { const m = o.clone(false); m.material = mark; m.frustumCulled = false; m.visible = true; m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; m.matrixWorld.copy(o.matrixWorld); clones.push(m) }
      const blur = (map, x, y) => pass({ map: { value: map } }, `varying vec2 vUv; uniform sampler2D map; void main() { vec2 s = vec2(0.), n = vec2(0.); for (int i = -14; i <= 14; i++) { float f = float(i); vec2 w = vec2(exp(-f * f * .16), exp(-f * f * .013)); vec4 c = texture2D(map, vUv + vec2(${x}, ${y}) * f * ${(1.25 / 1024).toFixed(6)}); s += w * ${x ? 'c.rr' : 'c.rg'}; n += w; } gl_FragColor = vec4(s / n, 0., 1.); }`)
      const quad = new Mesh(new PlaneGeometry(2, 2)), one = new Scene().add(quad)
      quad.frustumCulled = false
      const onto = (target, what) => { renderer.setRenderTarget(target); renderer.render(what, camera); renderer.setRenderTarget(null) }
      renderer.setRenderTarget(flat); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.setRenderTarget(null)
      // Its shaders are made first, all at once and without holding up a picture
      const make_ = (what, onto_) => { renderer.setRenderTarget(onto_); const made = renderer.compile(what, camera); renderer.setRenderTarget(null); return made }
      scene.add(...clones)
      const made = make_(scene, flat), blurs = [blur(flat.texture, 1, 0), blur(half.texture, 0, 1)]
      for (const b of blurs) { quad.material = b; make_(one, half) }
      yield built([...made, ...blurs])
      while (clones.length) { scene.clear(); scene.add(...clones.splice(0, 14)); renderer.autoClear = false; onto(flat, scene); renderer.autoClear = true; yield }
      quad.material = blurs[0]; onto(half, one); quad.material.dispose(); yield
      quad.material = blurs[1]; onto(target, one); quad.material.dispose()
      flat.dispose(); half.dispose(); mark.dispose(); quad.geometry.dispose()
    },
  }
}

export function* createOcean(renderer, shared, sky, low) {
  const group = new Group(), coast = createCoast(renderer, low), uEye = { value: v(0, 0, 0) }
  const uniforms = { ...shared, ...sky.uniforms, uEye, uHole: { value: ABOVE }, uMoon: { value: MOON }, uCoast: { value: coast.target.texture }, uBox: { value: BOX }, uShip: { value: new Vector4(0, 9999, 0, 1) } }
  const shape = rings(low), upper = new Mesh(shape, waterMaterial(uniforms, true, low)), lower = new Mesh(shape, waterMaterial(uniforms, false, low)), rim = new Mesh(lip(low), waterMaterial(uniforms, true, low, true))
  yield
  const see = 'attribute vec4 own; varying vec3 vP, vN; varying vec4 vF; void main() { vF = own; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }'
  const head = `varying vec3 vP, vN; varying vec4 vF; uniform float uTime; uniform vec3 uMoon, uHole;\n#define PLAIN\n${noise} ${light} ${skyColour} ${veil}`
  // Wet black rock in beds and blocks, with moss where the spray lands, ice where no water runs, and snow on top
  const wall = new Mesh(yield* cliff(low), new ShaderMaterial({
    uniforms, vertexShader: see,
    fragmentShader: `${head} void main() { vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; vec3 N = normalize(vN); if (dot(N, vec3(0., .2, 1.)) < 0. && vF.y > 2.) N = -N; float flow = vF.x, down = vF.y, gap = vF.z, id = floor(vF.w), f = fract(vF.w + 32.), up0 = N.y;
      float k2 = smoothstep(260., 60., dist), k3 = smoothstep(80., 16., dist); vec3 q = vP * vec3(.21, .15, .21), g = rise(q) + rise(vP * vec3(.62, .80, .62) + 3.) * k2; if (k3 > 0.) g += rise(vP * 2.3) * .75 * k3; N = normalize(N - (g - N * dot(g, N)) * 1.9);
      float a = fbm3(q), b = mix(.5, fbm3(vP * .83 + 5.), k2), c_ = mix(.5, fbm3(vP * 3.6), k3), own = hash(vec3(id, 3., 1.)), lam = mix(.5, fbm3(vec3(vP.x * .12, vF.w * 5.2 + a * 1.6, vP.z * .12)), k2);
      vec3 base = mix(vec3(.018, .021, .026), mix(vec3(.128, .130, .136), vec3(.128, .112, .094), own * .7), lam * .52 + b * .30 + c_ * .18) * (.35 + .85 * own + .5 * a);
      // Dark between the beds and in the cracks
      float crack = smoothstep(.060, .0, abs(vnoise(vec3(vP.x * .34 + id * 7.3, vP.y * .12 + b * 1.7, vP.z * .34)) - .5)) * smoothstep(.40, .62, a) * k2, ao = mix(.30, 1., smoothstep(.0, .20, f)) * mix(.55, 1., smoothstep(1., .90, f)) * (1. - .60 * crack) * (.55 + .75 * a);
      float up_ = up0 + (b - .5) * .7 + (c_ - .5) * .3; base = mix(base, vec3(.022, .046, .016) * (.5 + b + .5 * c_), smoothstep(.12, .52, up_) * smoothstep(2., 9., down) * smoothstep(96., 60., down) * .85);
      float snow = smoothstep(.34, .62, up_) * smoothstep(16., 2., down) * (1. - smoothstep(.05, .5, flow)); base = mix(base, vec3(.42, .47, .55), snow); ao = mix(ao, 1., snow * .6);
      // Ice hangs from the ledges where no water runs over them
      float some = vnoise(vec3((vP.x + vP.z) * .22, id * 3., 8.)), row = vnoise(vec3((vP.x + vP.z) * 3.4, id * 5., 2.)), ice = (1. - flow) * smoothstep(.0, .10, row - .36 - 1.15 * max(f - .22, 0.) / (.3 + some)) * smoothstep(.45, .62, some) * smoothstep(.18, .26, f) * smoothstep(2., 8., down) * (1. - snow); base = mix(base, vec3(.17, .235, .29) * (.6 + .8 * row), ice * .75);
      float wet = mix(.45, 1., flow) + ice; vec3 H = normalize(V + uKeyDir), S = normalize(V + normalize(vec3(-.4, .6, .7))); float gloss = pow(max(dot(N, H), 0.), 42.) + .5 * pow(max(dot(N, S), 0.), 26.);
      vec3 c = base * ao * (uKeyCol * .34 * max(dot(N, uKeyDir), 0.) + uRimCol * vec3(.05, .075, .10) * max(dot(N, uRimDir), 0.) + vec3(.17, .21, .26) * (.46 + .55 * N.y + .75 * max(dot(N, vec3(-.55, .25, .79)), 0.))) + vec3(.30, .39, .48) * gloss * wet * ao * .16;
      // Water that runs down the rock itself, and bursts where the fall strikes it
      float s = sqrt(max(down, 0.)), thin = fbm3(vec3(vP.x * .9 + a * 2., s * 2.2 - uTime * .9, 4.)), burst = fbm3(vec3(vP.x * .8, vP.y * .55 + uTime * .8, uTime * .5)) * .45 + mix(.5, fbm3(vec3(vP.x * 3.1 + b * 3., s * 2.4 - uTime * 1.7, 7.)), k2) * .55; c = mix(c, vec3(.20, .26, .31), smoothstep(.52, .78, thin) * flow * .5);
      c = mix(c, vec3(.36, .44, .52), flow * smoothstep(-2.4 + 1.6 * burst, -.2, gap) * smoothstep(1.5, .5, gap) * smoothstep(3., 9., down) * smoothstep(.40, .66, burst * .92 + .26 * max(up_, 0.)) * (.35 + .9 * burst) * .85);
      float spray = smoothstep(62., 100., down); c = mix(c, vec3(.075, .098, .118), spray * (.35 + .45 * flow)); gl_FragColor = vec4(veil(c, dist, V), 1.); }`,
  }))
  yield
  const falls = new Mesh(yield* curtain(low), new ShaderMaterial({
    uniforms, vertexShader: see, transparent: true, depthWrite: false, side: DoubleSide,
    fragmentShader: `${head} void main() { vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; float down = vF.y, s = sqrt(max(down, 0.)), t = uTime, far = smoothstep(420., 90., dist), near = smoothstep(120., 25., dist), there = vF.w, body = vF.x * there;
      // It falls faster and faster, so the threads in it get longer. Bunches tumble in between.
      float big = fbm3(vec3(vP.x * .16, s * .55 - t * .33, 1.)), mid = fbm3(vec3(vP.x * 1.15 + big * 2.4, s * 1.35 - t * .88, 6.)), fine = fbm3(vec3(vP.x * 3.9 + mid * 2.4, s * 2.6 - t * 1.8, 9.)), clot = fbm3(vec3(vP.x * .55 + mid * 1.2, s * 2.3 - t * 1.35, 12.)), dust = mix(.5, fbm3(vec3(vP.x * 9. + fine * 2., s * 7. - t * 4.6, 15.)), near);
      float n = big * .28 + mix(.5, mid, .35 + .65 * far) * .30 + mix(.5, fine, far) * .20 + mix(.5, clot, far) * .16 + dust * .06, whole = smoothstep(17., 5.5, down), torn = smoothstep(4., 90., down), worn = 1. - there;
      float a = mix(smoothstep(.34 + .05 * torn + .16 * worn, .62 + .06 * worn, n), 1., whole) * smoothstep(.06, .80, body + (mid - .5) * .60 + (fine - .5) * .35) * smoothstep(.25, 3.2, down) * (1. - .55 * smoothstep(80., 98., down));
      vec3 N = normalize(vN); if (dot(N, vec3(0., .1, 1.)) < 0.) N = -N; float strike = smoothstep(1.5, .2, vF.z) * vF.x * smoothstep(6., 12., down);
      vec3 white = vec3(.34, .43, .51) * (.10 + 1.45 * n * n * 1.7 + .5 * strike * clot) * (.70 + uKeyCol * .10 * max(dot(N, normalize(uKeyDir + vec3(0., 0., .6))), 0.) + uRimCol * .13 * max(dot(N, uRimDir), 0.)), glass = vec3(.010, .052, .058) + skyColour(normalize(reflect(-V, N) + vec3(0., .3, 0.))) * .4;
      vec3 c = mix(glass, white, clamp(smoothstep(.5, 12., down) * .70 + smoothstep(.42, .68, mid * .6 + fine * .4) * .65, 0., 1.)); gl_FragColor = vec4(veil(c, dist, V), a * mix(.97, .84, torn)); }`,
  }))
  yield
  // Spray that stands over the foot of the falls and drifts away
  const count = low ? 34 : 64, puff = new InstancedBufferGeometry(), at = new Float32Array(count * 4)
  puff.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); puff.setIndex([0, 1, 2, 0, 2, 3])
  let made = 0
  for (let i = 0; made < count && i < 4000; i++) { const x = FROM + 90 + (TO - FROM - 180) * rnd(i, 1), f = runs(x); if (rnd(i, 2) > f) continue; at.set([x, LOW + 5 + 7 * rnd(i, 3), brink(x) + 9 + 13 * rnd(i, 4), rnd(i, 5)], made++ * 4) }
  puff.setAttribute('at', new InstancedBufferAttribute(at, 4)); puff.instanceCount = made
  const spray = new Mesh(puff, new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec4 at; varying vec2 vQ; varying vec3 vP; varying float vR; uniform float uTime; void main() { float k = fract(at.w * 7. + uTime * .035), big = mix(11., 27., k); vR = at.w; vQ = position.xy; vec3 c = at.xyz + vec3(3. * sin(at.w * 40. + uTime * .1), k * 17., k * 22.); vec3 R = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); vP = c + R * position.x * big * 1.35 + vec3(0., position.y * big * .85, 0.); vQ = position.xy; vR = at.w + floor(at.w * 7. + uTime * .035) * .37; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }',
    fragmentShader: `varying vec2 vQ; varying vec3 vP; varying float vR; uniform float uTime;\n#define PLAIN\n${noise} ${light} ${skyColour} ${veil} void main() { vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; float k = fract(uTime * .035 + fract(vR * 7.)), r = length(vQ), n = fbm3(vec3(vP.x * .11 + vR * 9., vP.y * .11 - k * 1.6, vP.z * .11 + vR * 30.)); float a = smoothstep(1., .15, r + (n - .5) * .9) * smoothstep(1., .72, r) * smoothstep(.30, .70, n) * .34 * smoothstep(8., 34., dist) * smoothstep(${LOW.toFixed(1)}, ${(LOW + 7).toFixed(1)}, vP.y); vec3 c = vec3(.17, .215, .255) * (.7 + .6 * n); gl_FragColor = vec4(veil(c, dist, V), a); }`,
  }))
  upper.renderOrder = lower.renderOrder = rim.renderOrder = wall.renderOrder = 20 // after what stands before it
  falls.renderOrder = 1
  spray.renderOrder = 2
  for (const m of [upper, lower, rim, wall, falls, spray]) { m.frustumCulled = false; m.userData.bare = m.userData.whole = true; group.add(m) }
  return {
    group, coast, wall,
    tick(eye, ship) {
      uEye.value.copy(eye)
      uniforms.uShip.value.set(ship.p.x, ship.p.z, Math.sin(ship.turn), Math.cos(ship.turn))
      // Only what can be seen: down there nothing of the high sea is in sight, and the other way round.
      upper.visible = eye.y > HIGH - 0.5
    },
    dispose() { coast.target.dispose() },
  }
}
