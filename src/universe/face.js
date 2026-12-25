import { AdditiveBlending, CatmullRomCurve3, CircleGeometry, Group, Mesh, Quaternion, ShaderMaterial, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { light, noise } from './glsl'
import { createHair } from './hair'

const turnY = new Quaternion()
const up = new Vector3(0, 1, 0)

const PIVOT = new Vector3(0, 1.55, 0)
const LEAN = 0.13

// Same shapes as in the sculpt: where brows, lips and lids are on the face.
const regions = /* glsl */ `
float seg(vec2 p, vec2 a, vec2 b, float r1, float r2) { vec2 d = b - a, q = p - a; float t = clamp(dot(q, d) / dot(d, d), 0., 1.); return length(q - d * t) - mix(r1, r2, t); }
float brow(vec2 p) { return min(seg(p, vec2(.0105, .0148), vec2(.030, .0198), .0046, .0056), min(seg(p, vec2(.030, .0198), vec2(.047, .0178), .0056, .0038), seg(p, vec2(.047, .0178), vec2(.057, .0122), .0038, .0020))); }
float lips(vec2 p) { float k = p.x / .0215; return max(max(p.x - .0215, p.y - (-.0640 - .0012 * exp(-pow(p.x / .003, 2.)) + .0008 * exp(-pow((p.x - .006) / .004, 2.)) - .0055 * k * k)), -.0808 + .0100 * k * k - p.y); }
float lidU(float u) { return .0036 * (1. - pow(abs(u) / .0142, 2.3)); }
float lidD(float u) { return -.0044 * (1. - pow(abs(u + .001) / .0142, 2.2)); }`

const vertex = /* glsl */ `varying vec3 vP, vN, vO, vF; varying float vA; varying vec2 vH; attribute vec4 extra;
  void main() { vO = position; vF = normal; vA = extra.x; vH = extra.zw; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`

// Zarrar as the rune king: the sculpted face, his glasses, and a crown forged in
// seven points, one for each project.
export function createFace(models, shared, gold, low) {
  const neck = new Group()
  neck.position.copy(PIVOT)
  neck.scale.setScalar(1.1)
  const uniforms = { ...shared, uGaze: { value: new Vector2() }, uBlink: { value: 0 }, uGlow: { value: 0 }, uRune: { value: 0 }, uFace: { value: null }, uPhoto: { value: 0 } }
  const skin = new ShaderMaterial({
    uniforms, vertexShader: vertex,
    fragmentShader: /* glsl */ `varying vec3 vP, vN, vO, vF; varying float vA; varying vec2 vH; uniform sampler2D uFace; uniform float uPhoto; uniform vec2 uGaze; uniform float uBlink, uGlow, uTime, uRune; uniform mat4 modelMatrix; ${noise} ${light} ${regions} uniform float uGone;
      // The real face, seen from the front. 2730 pixels of the photo are one unit.
      float jaw(float y) { float e = mix(.0655, .0860, smoothstep(.030, .040, y)); e = mix(e, .0620, clamp((-.040 - y) / .018, 0., 1.)); e = mix(e, .0490, clamp((-.058 - y) / .030, 0., 1.)); e = mix(e, .0270, clamp((-.088 - y) / .021, 0., 1.)); return mix(e, .0040, clamp((-.109 - y) / .013, 0., 1.)); }
      float inner(float y) { float e = mix(.0705, .0668, clamp((-.015 - y) / .010, 0., 1.)); e = mix(e, .0622, clamp((-.025 - y) / .010, 0., 1.)); e = mix(e, .0560, clamp((-.035 - y) / .010, 0., 1.)); e = mix(e, .0487, clamp((-.045 - y) / .010, 0., 1.)); return mix(e, .0415, clamp((-.055 - y) / .010, 0., 1.)); }
      vec3 soft(vec2 q, float lod) { return textureLod(uFace, vec2((q.x * 2730. + 259.) / 519., 1. - (232. - q.y * 2730.) / 614.), lod).rgb; }
      vec3 photo(vec2 q) { return texture2D(uFace, vec2((q.x * 2730. + 259.) / 519., 1. - (232. - q.y * 2730.) / 614.)).rgb; }
      void main() {
        float gone = fbm3(vP * 9.) - uGone * 1.02 + .02; if (gone < 0.) discard;
        vec3 N = normalize(vN), G = N, V = cameraPosition - vP; float dist = length(V); V /= dist; mat3 M = mat3(modelMatrix);
        vec2 p = vec2(abs(vO.x), vO.y); float s = sign(vO.x), ao = vA; vec3 o = vO;
        // Skin
        float pore = vnoise(o * 2600.), blotch = fbm3(o * 95.), warm = exp(-dot(p - vec2(.044, -.030), p - vec2(.044, -.030)) * 2600.) + exp(-dot(p - vec2(0., -.036), p - vec2(0., -.036)) * 5200.);
        vec3 own = mix(soft(vec2(s * .046, clamp(o.y, -.034, -.018)), 4.5), soft(vec2(s * .020, .040), 4.5), smoothstep(-.012, .026, o.y)); vec3 base = mix(vec3(.55, .33, .23), own, uPhoto) * mix(.86, 1.10, blotch) * (.93 + .14 * pore); base = mix(base, base * vec3(1.10, .86, .82), warm * .22);
        // Fine lines on the neck, and red blood close under thin skin: ears, knuckle of the nose
        float fold = smoothstep(.42, .60, vnoise(vec3(atan(o.x, o.z + .012) * 5., o.y * 300. + 5. * vnoise(o * 45.), 1.))) * smoothstep(-.112, -.135, o.y); base *= 1. - .10 * fold; base *= mix(vec3(1.), vec3(1.10, .84, .78), smoothstep(.070, .080, p.x) * smoothstep(.006, -.004, o.z)); base *= mix(vec3(1.), vec3(.74, .66, .70), exp(-pow(length((p - vec2(.0315, -.0085)) * vec2(1., 1.9)) / .0125, 2.)) * .55);
        float rough = .50 + .12 * blotch; float metal = 0., hair = 0.; vec3 glow = vec3(0.);
        vec3 g = vec3(vnoise(o * 2600. + vec3(.6, 0., 0.)) - pore, vnoise(o * 2600. + vec3(0., .6, 0.)) - pore, 0.); vec3 mid = vec3(vnoise(o * 700. + vec3(.7, 0., 0.)) - vnoise(o * 700.), vnoise(o * 700. + vec3(0., .7, 0.)) - vnoise(o * 700.), 0.); N = normalize(N - M * (g * .20 + mid * .10 + vec3(0., fold * .10, 0.)) * smoothstep(3.6, .8, dist));
        float lip = smoothstep(.0011, -.0011, lips(p)) * step(.05, o.z); base = mix(base, vec3(.36, .135, .115) * (.85 + .3 * vnoise(o * vec3(1300., 200., 900.))), lip * .85); rough = mix(rough, .36, lip);
        // Hair: strands that break up every edge
        float fine = smoothstep(4.5, 1.2, dist), front = step(-.03, o.z);
        vec3 qb = vec3(o.x * 1500. + sin(o.y * 130.) * 5. * s, o.y * 210., o.z * 1200.), qw = vec3((o.x * s * .45 + o.y) * 1500., o.x * 230., 3.), qh = vec3((o.x + o.y * .6) * 900., o.y * 90., o.z * 110.);
        float sb = vnoise(qb), sw = vnoise(qw), sh = vnoise(qh), sd = vnoise(qb * .5 + 9.);
        // How deep in the hair, in millimetres; the strands start on top of this.
        float grow = (vH.x - .5) * 20., on = smoothstep(-1.4, 1.8, grow + (sb - .5) * 3.6 + (sd - .5) * 2.6), b = on * vH.y, h = smoothstep(-1.4, 2.0, grow + (sh - .5) * 5.) * (1. - vH.y), w = smoothstep(.0012, -.0010, brow(p) + (sw - .5) * .0042) * front * (1. - uPhoto);
        hair = max(b, max(w, h)); float strand = mix(mix(sb, sw, step(.5, w)), sh, step(.5, h));
        vec3 across = normalize(M * (h > .5 ? vec3(.86, .5, 0.) : w > .5 ? vec3(.3 * s, .95, 0.) : vec3(1., 0., .2)));
        N = normalize(mix(N, G + across * (strand - .5) * 1.7 * fine, hair)); float stub = smoothstep(-5.5, 1.5, grow) * step(.5, vH.y) * (1. - hair) * smoothstep(-.6, .3, vH.x * 20. - 10. + 6.); base = mix(base, base * vec3(.52, .52, .56), stub * (.30 + .55 * smoothstep(.55, .85, vnoise(o * vec3(2300., 1500., 2300.))))); base = mix(base, mix(vec3(.0040, .0036, .0036), vec3(.0165, .0135, .0120), strand * strand), hair * .97); rough = mix(rough, .74, hair); ao *= mix(1., .45 + .75 * strand, hair);
        // Eyes
        vec3 e = vec3(p.x - .0315, o.y, o.z - .0635); float r = length(e), u = e.x, open = mix(lidU(u), lidD(u), uBlink), gap = max(o.y - open, lidD(u) - o.y);
        if (r < .01255 && o.z > .064) {
          if (o.y < open) {
            vec3 look = normalize(vec3(uGaze.x * s, uGaze.y, 1.)), d = e / r; float a = acos(clamp(dot(d, look), -1., 1.)); vec3 f = d - look; float ray = vnoise(vec3(atan(f.y, f.x * s) * 9., a * 7., 2.));
            vec3 iris = mix(vec3(.145, .125, .062), vec3(.075, .060, .030), smoothstep(.20, .46, a)) * (.55 + .95 * ray); iris = mix(iris, vec3(.17, .095, .035), smoothstep(.30, .19, a) * .7);
            base = mix(iris, mix(vec3(.43, .395, .370), vec3(.36, .20, .165), smoothstep(.55, 1.05, a)), smoothstep(.455, .505, a)); base = mix(base, vec3(.012), smoothstep(.045, .0, abs(a - .475)) * .75); base = mix(base, vec3(.002), smoothstep(.205, .175, a));
            glow = vec3(.25, .85, 1.5) * uGlow * smoothstep(.50, .22, a) * (.4 + ray); rough = .09; N = normalize(mix(G, normalize(M * look), .35)); hair = 0.; lip = 1.;
            ao = mix(.30, 1., smoothstep(.0002, .0036, open - o.y)) * .95;
          } else { base = vec3(.40, .215, .145); rough = .5; }
        }
        float lash = smoothstep(.0011, .0002, abs(o.y - open)) * step(abs(u), .0150) * step(.062, o.z); base = mix(base, vec3(.006), lash * .92); base = mix(base, base * vec3(.80, .58, .55), smoothstep(.0014, .0, abs(o.y - lidD(u))) * step(abs(u), .0145) * step(.062, o.z) * (1. - uBlink));
        // The photo covers everything that looks forward; the sculpted skin, hair and beard take over at the sides.
        float ph = uPhoto * smoothstep(.30, .62, normalize(vF).z) * smoothstep(-.126, -.113, o.y) * smoothstep(.083, .076, o.y) * smoothstep(0., -.0075, p.x - jaw(o.y)) * smoothstep(.014, .022, o.z);
        ph *= 1. - smoothstep(-.0110, -.0030, p.x - inner(o.y)) * smoothstep(-.070, -.060, o.y) * smoothstep(.014, .004, o.y);
        if (ph > .001) {
          bool ball = abs(u) < .0140 && o.y < lidU(u) && o.y > lidD(u) && o.z > .06; vec3 pic;
          if (ball && o.y > open) pic = photo(vec2(o.x, lidU(u) + .0030 + (lidU(u) - o.y) * .25)) * .92;
          else if (ball) pic = photo(o.xy - uGaze * .010 * smoothstep(0., .0026, min(lidU(u) - o.y, o.y - lidD(u))) * smoothstep(.0135, .0085, abs(u)));
          else pic = photo(o.xy);
          if (ball) { vec2 iq = o.xy - uGaze * .010 - vec2(s * .0312, -.0005); float ir = length(iq); pic *= mix(1., 1.22, smoothstep(.0052, .0062, ir)); pic = mix(pic, pic * (.45 + 2.6 * dot(pic, vec3(.34))) * (.80 + .45 * vnoise(vec3(atan(iq.y, iq.x) * 7., ir * 500., 3.))), smoothstep(.0058, .0048, ir)); pic *= 1. - .55 * exp(-pow((ir - .0052) / .0007, 2.)); pic *= mix(.07, 1., smoothstep(.0016, .0023, ir)); }
          float dark = ball ? 0. : smoothstep(.10, .035, dot(pic, vec3(.34))); bool wet = ball && o.y < open;
          float bump = dot(photo(o.xy + vec2(0., .0007)) - photo(o.xy - vec2(0., .0007)), vec3(.34)), side = dot(photo(o.xy + vec2(.0007, 0.)) - photo(o.xy - vec2(.0007, 0.)), vec3(.34));
          vec3 real = normalize(G - M * (g * .10 * smoothstep(3.2, .8, dist) + (ball ? vec3(0.) : vec3(side, bump, 0.) * mix(.9, 2.6, dark))));
          base = mix(base, pic, ph); hair = mix(hair, dark, ph); lip = wet ? 1. : mix(lip, 0., ph); rough = mix(rough, wet ? .10 : mix(.50, .58, dark), ph); N = normalize(mix(N, real, ph)); ao = mix(ao, ball ? mix(.80, 1., vA) : vA, ph); glow *= 1. - ph * .75;
        }
        // Runes that light up on the brow
        float rl = max(p.x, max(.031 - o.y, o.y - .0555)); for (int i = 0; i < 3; i++) { float cy = .036 + float(i) * .0065; rl = min(rl, max(abs(o.y - cy - p.x * .9), max(p.x - .0072, -(i == 1 ? -s : s) * step(0., p.x) * 1e-3))); }
        float cut = smoothstep(.0011, .0004, rl) * step(.045, o.z) * (1. - hair); base = mix(base, vec3(.05, .07, .08), cut * .8); glow += vec3(.30, .85, 1.5) * cut * uRune * 1.1 + vec3(.10, .32, .60) * uRune * exp(-max(rl, 0.) * 340.) * step(.045, o.z) * .30 * (1. - hair);
        base *= mix(vec3(1.), vec3(1.05, 1.19, 1.33), 1. - hair);
        vec3 c = shade(N, V, base, rough, metal, ao * ao);
        // Light that travels a little under the skin, and turns red at the edge of a shadow.
        float under = (1. - hair) * (1. - lip * .5) * step(.0126, r), kd = dot(G, uKeyDir), rd = dot(G, uRimDir);
        c += base * under * ao * (uKeyCol * vec3(.024, .015, .011) * smoothstep(-.42, .20, kd) * smoothstep(.75, .0, kd) + uRimCol * vec3(.020, .011, .008) * smoothstep(-.42, .25, rd) * smoothstep(.75, .0, rd));
        c += pow(1. - max(dot(G, V), 0.), 4.) * (uRimCol * max(rd + .4, 0.) * .035 + uKeyCol * max(kd + .2, 0.) * .015) * mix(1., .5, hair) * ao;
        c *= mix(1., 1. / (1. + max(0., dot(c, vec3(.34)) - .07) * 7.), hair); // hair never shines like metal
        gl_FragColor = vec4(haze(c + glow + vec3(.72, 1.9, 3.1) * smoothstep(.06, .0, gone) * step(.001, uGone), dist, -V), 1.);
      }`,
  })
  const bust = new Group()
  bust.position.set(0, 1.70 - PIVOT.y, 0.03)
  bust.rotation.x = LEAN
  const face = new Mesh(models.face, skin)
  face.add(createHair(models.face, uniforms, low))
  bust.add(face)

  // Round wire glasses
  const wire = []
  const tube = (pts, r, n = 20) => new TubeGeometry(new CatmullRomCurve3(pts.map((p) => new Vector3(...p))), n, r, 7)
  for (const s of [-1, 1]) {
    const rim = new TorusGeometry(1, 0.036, 8, 64)
    rim.scale(0.0243, 0.0223, 0.0243)
    rim.rotateY(s * 0.16)
    rim.translate(s * 0.0336, -0.006, 0.0885)
    wire.push(rim, tube([[s * 0.0572, 0.0012, 0.0845], [s * 0.0640, 0.0016, 0.0790], [s * 0.0735, 0.0022, 0.0450], [s * 0.0750, 0.0034, 0.0120], [s * 0.0740, 0.0020, -0.0060]], 0.0010), tube([[s * 0.0103, -0.0100, 0.0918], [s * 0.0136, -0.0108, 0.0906], [s * 0.0150, -0.0135, 0.0876]], 0.00050, 10), new SphereGeometry(1, 14, 10).scale(0.0010, 0.0042, 0.0024).rotateY(s * -0.70).rotateZ(s * 0.20).translate(s * 0.0150, -0.0150, 0.0866))
  }
  wire.push(tube([[-0.0104, 0.0010, 0.0925], [-0.0050, 0.0052, 0.0940], [0, 0.0062, 0.0944], [0.0050, 0.0052, 0.0940], [0.0104, 0.0010, 0.0925]], 0.0011))
  const metal = new ShaderMaterial({
    uniforms, vertexShader: vertex.replace('attribute vec4 extra;', '').replace('vA = extra.x; vH = extra.zw;', 'vA = 1.;'),
    fragmentShader: `varying vec3 vP, vN, vO; varying float vA; ${noise} ${light} void main() { vec3 V = cameraPosition - vP; float d = length(V); V /= d; gl_FragColor = vec4(haze(shade(normalize(vN), V, vec3(.74, .66, .58), .20, 1., 1.) * 1.35, d, -V), 1.); }`,
  })
  const glasses = new Group()
  const wear = [face, glasses]
  glasses.add(new Mesh(mergeGeometries(wire.map((g) => { g.deleteAttribute('uv'); return g })), metal))
  const pane = mergeGeometries([-1, 1].map((s) => { const g = new CircleGeometry(1, 40); g.scale(0.0238, 0.0218, 1); g.rotateY(s * 0.16); g.translate(s * 0.0336, -0.006, 0.0885); return g }))
  glasses.add(new Mesh(pane, new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true, vertexShader: vertex.replace('attribute vec4 extra;', '').replace('vA = extra.x; vH = extra.zw;', 'vA = 1.;'),
    fragmentShader: `varying vec3 vP, vN, vO; uniform samplerCube uEnv; uniform vec3 uRimCol; void main() { vec3 V = normalize(cameraPosition - vP), N = normalize(vN); float f = .025 + .4 * pow(1. - abs(dot(N, V)), 4.); vec3 c = textureLod(uEnv, reflect(-V, N), 1.).rgb * f * .30; float q = vO.x * .8 + vO.y; c += vec3(.5, .62, .58) * .010 * (smoothstep(.004, .0, abs(fract(q * 22.) - .5) * .02)); gl_FragColor = vec4(c, 0.); }`,
  })))
  bust.add(glasses)

  // The crown
  const crown = new Group()
  crown.position.set(0, 0.074, -0.016)
  crown.rotation.x = -0.17
  bust.add(crown)
  const points = Array.from({ length: 7 }, (_, i) => {
    const g = models['crown' + i]
    if (!g.userData.c) { g.computeBoundingBox(); const c = g.boundingBox.getCenter(new Vector3()); g.translate(-c.x, -c.y, -c.z); g.userData.c = c }
    const m = new Mesh(g, gold)
    const a = (i / 7) * Math.PI * 2
    m.userData = { i, a, home: g.userData.c, spin: new Vector3(Math.sin(i * 7.1), Math.cos(i * 3.7), Math.sin(i * 1.9)).normalize(), k: 1 }
    m.frustumCulled = false
    crown.add(m)
    return m
  })
  neck.add(bust)

  let blink = 3
  return {
    neck, bust, crown, points, uniforms, PIVOT, wear,
    // away: how far each point of the crown still is from its place, 0 to 1.
    pose({ time, dt, away, still, gaze, rune = 0, asleep = 0 }) {
      for (const p of points) {
        const u = p.userData, f = away?.[u.i] ?? 0, e = f * f * (3 - 2 * f), bob = still ? 0 : Math.sin(time * 0.8 + u.i * 1.7) * 0.02 * e
        const a = u.a + e * 1.5 + e * (still ? 0 : time * 0.12), r = 1 + e * 3.4
        p.position.set(Math.sin(a) * Math.hypot(u.home.x, u.home.z) * r, u.home.y + e * (0.11 + 0.10 * Math.sin(u.i * 2.6)) + bob, Math.cos(a) * Math.hypot(u.home.x, u.home.z) * r)
        if (e < 0.0005) p.position.copy(u.home)
        p.quaternion.setFromAxisAngle(u.spin, e * (1.2 + (still ? 0 : time * 0.5) + u.i))
        p.quaternion.premultiply(turnY.setFromAxisAngle(up, a - u.a))
      }
      face.position.y = glasses.position.y = 0.008
      if (!still) { blink -= dt; if (blink < 0) blink = 2.4 + Math.random() * 3.6 }
      uniforms.uBlink.value = Math.max(asleep, blink < 0.17 ? Math.sin((blink / 0.17) * Math.PI) : 0)
      if (gaze) uniforms.uGaze.value.lerp(gaze, Math.min(1, dt * 7))
      uniforms.uRune.value += (rune - uniforms.uRune.value) * Math.min(1, dt * 2.4)
    },
  }
}
