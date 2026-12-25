import { noise, uGrain, uNoise } from './glsl'
import { HalfFloatType, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RGBAFormat, RGBFormat, Scene, ShaderMaterial, UnsignedInt101111Type, Vector2, Vector3, WebGLRenderTarget } from 'three'

const vert = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }'
export const pass = (uniforms, fragmentShader, more = {}) => new ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader, depthTest: false, depthWrite: false, ...more })

// Draws one shader over a whole target.
export class Screen {
  constructor(renderer) {
    this.renderer = renderer
    this.camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
    this.mesh = new Mesh(new PlaneGeometry(2, 2))
    this.mesh.frustumCulled = false
    this.scene = new Scene()
    this.scene.add(this.mesh)
  }

  draw(material, target) {
    this.mesh.material = material
    this.renderer.setRenderTarget(target)
    this.renderer.render(this.scene, this.camera)
  }
}

const LEVELS = 5

// Bloom, lens fringe, vignette, grain and tone. Alpha 0 in the picture means
// "show as it is": screenshots keep their true colours.
export class Post {
  constructor(renderer, screen) {
    this.renderer = renderer
    this.screen = screen
    // Two samples and the edge filter below look like four, for half the memory.
    // Bloom has no alpha, so it fits in half the space as well.
    const make = (whole) => new WebGLRenderTarget(4, 4, { ...(whole ? { format: RGBAFormat, type: HalfFloatType } : { format: RGBFormat, type: UnsignedInt101111Type }), samples: whole ? 2 : 0, depthBuffer: Boolean(whole), minFilter: LinearFilter, magFilter: LinearFilter })
    this.picture = make(true)
    this.down = Array.from({ length: LEVELS }, () => make())
    this.up = Array.from({ length: LEVELS - 1 }, () => make())
    this.bright = pass({ map: { value: null }, px: { value: new Vector2() } }, `
      varying vec2 vUv; uniform sampler2D map; uniform vec2 px;
      vec3 get(vec2 o) { vec4 c = texture2D(map, vUv + o * px); float l = max(c.r, max(c.g, c.b)); return min(c.rgb * max(l - .82, 0.) / max(l, .001) * c.a, vec3(14.)); }
      void main() { gl_FragColor = vec4((get(vec2(-1.)) + get(vec2(1., -1.)) + get(vec2(-1., 1.)) + get(vec2(1.))) * .25, 1.); }`)
    this.shrink = pass({ map: { value: null }, px: { value: new Vector2() } }, `
      varying vec2 vUv; uniform sampler2D map; uniform vec2 px;
      void main() { vec3 c = texture2D(map, vUv).rgb * 4.; for (int i = 0; i < 4; i++) c += texture2D(map, vUv + vec2(i < 2 ? -1. : 1., i % 2 == 0 ? -1. : 1.) * px).rgb; gl_FragColor = vec4(c / 8., 1.); }`)
    this.grow = pass({ map: { value: null }, base: { value: null }, px: { value: new Vector2() } }, `
      varying vec2 vUv; uniform sampler2D map, base; uniform vec2 px;
      void main() {
        vec3 c = vec3(0.);
        c += texture2D(map, vUv + px * vec2(-1., 0.)).rgb + texture2D(map, vUv + px * vec2(1., 0.)).rgb + texture2D(map, vUv + px * vec2(0., 1.)).rgb + texture2D(map, vUv + px * vec2(0., -1.)).rgb;
        c += 2. * (texture2D(map, vUv + px * vec2(-.5, .5)).rgb + texture2D(map, vUv + px * vec2(.5)).rgb + texture2D(map, vUv + px * vec2(.5, -.5)).rgb + texture2D(map, vUv + px * vec2(-.5)).rgb);
        gl_FragColor = vec4(texture2D(base, vUv).rgb + c / 12. * .92, 1.);
      }`)
    this.last = pass({ map: { value: null }, bloom: { value: null }, time: { value: 0 }, rush: { value: 0 }, dark: { value: 0 }, ride: { value: 0 }, wing: { value: 0 }, out_: { value: 0 }, uNoise, uGrain, tint: { value: new Vector3() }, glow: { value: 0.2 }, shine: { value: 1 }, aspect: { value: 1 }, px: { value: new Vector2() } }, `
      varying vec2 vUv; uniform sampler2D map, bloom; uniform float time, rush, dark, glow, shine, aspect, ride, out_, wing; uniform vec2 px; uniform vec3 tint;
      ${noise}
      // Mist that rolls towards the visitor. Two layers grow and take turns, so it
      // never stops moving. x: how thick it is, y: the light in it.
      vec2 mist(vec2 p) {
        vec2 m = vec2(0.);
        for (int i = 0; i < 2; i++) {
          float s = fract(time * .16 + float(i) * .5), w = 1. - abs(s * 2. - 1.); vec2 q = p * (2.5 - 1.5 * s) + float(i) * 7.3 + floor(time * .16 + float(i) * .5) * 3.1; q += (vec2(fbm3(vec3(q * 1.1, time * .10)), fbm3(vec3(q * 1.1 + 4., time * .10))) - .5) * .8;
          float n = fbm(vec3(q * vec2(.9, 1.35), time * .07 + float(i) * 5.)); m += vec2(n, smoothstep(.42, .72, n)) * w;
        }
        return m;
      }
      // One row of long feathers, seen from the shoulder of the wing. p: the angle and the
      // way out from there. rgb is the light on it, a how much it covers.
      vec4 plume(float a, float r, float n, float seed, float lead, float wide) {
        float u = r * n + seed, id = floor(u), x = fract(u) - .5, h = hash(vec3(id, seed, 3.)), own = (h - .5) * .16;
        float front = lead + own - x * x * .30, back = lead - wide + own * .6 + x * x * .22, k = smoothstep(.0, .016, front - a) * smoothstep(.0, .05, a - back);
        float vane = abs(x), barb = .5 + .5 * sin((a * 60. + vane * 26. + h * 40.) * 2.6), shaft = smoothstep(.045, .012, vane), round_ = cos(x * 3.0);
        float gloss = pow(max(0., round_ * .62 + .38 * sin(a * 3.2 + h * 6. + 1.)), 5.), near = smoothstep(.0, .10, front - a);
        vec3 c = vec3(.0040, .0050, .0075) * (.5 + barb) + mix(vec3(.020, .040, .085), vec3(.052, .030, .080), h) * gloss * (.55 + .75 * barb) + vec3(.030, .034, .042) * shaft;
        c *= (.35 + .65 * near) * (.55 + .45 * smoothstep(.5, .34, vane)); c += vec3(.20, .11, .040) * smoothstep(.030, .0, front - a) * k * .35;
        return vec4(c, k);
      }
      float lum(vec3 c) { c = min(c, vec3(1.)); return sqrt(dot(c, vec3(.3, .59, .11))); }
      vec3 tone(vec3 c) { // keeps mid colours, rolls off the lights
        float p = max(c.r, max(c.g, c.b)); if (p < .62) return c;
        float d = .38, q = 1. - d * d / (p + d - .62); c *= q / p;
        return mix(c, vec3(q), 1. - 1. / (.12 * (p - q) + 1.));
      }
      void main() {
        vec2 v = vUv - .5; float r = dot(v, v);
        vec2 off = v * (r * .0045 + rush * (.02 + r * .13));
        vec4 mid = texture2D(map, vUv); mid.a = clamp(mid.a, 0., 1.);
        off *= mid.a;
        vec3 c = vec3(texture2D(map, vUv - off).r, mid.g, texture2D(map, vUv + off).b);
        // Smooths the edges that two samples leave rough.
        if (mid.a > .5) {
          float nw = lum(texture2D(map, vUv + px * vec2(-.5, .5)).rgb), ne = lum(texture2D(map, vUv + px * .5).rgb), sw = lum(texture2D(map, vUv - px * .5).rgb), se = lum(texture2D(map, vUv + px * vec2(.5, -.5)).rgb), m = lum(mid.rgb);
          float lo = min(m, min(min(nw, ne), min(sw, se))), hi = max(m, max(max(nw, ne), max(sw, se)));
          if (hi - lo > max(.05, hi * .14)) {
            vec2 d = vec2(sw + se - nw - ne, nw + sw - ne - se); d = clamp(d / (min(abs(d.x), abs(d.y)) + (nw + ne + sw + se) * .03 + .008), -6., 6.) * px;
            vec3 a = .5 * (texture2D(map, vUv + d * -.1667).rgb + texture2D(map, vUv + d * .1667).rgb), b = a * .5 + .25 * (texture2D(map, vUv - d * .5).rgb + texture2D(map, vUv + d * .5).rgb);
            float l = lum(b); c = l < lo || l > hi ? a : b;
          }
        }
        if (rush > .02) { float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); vec2 s = v * rush * (.05 + r * .35); c = vec3(0.); for (int i = 0; i < 10; i++) c += texture2D(map, vUv - s * (float(i) + j) * .1).rgb; c *= .1; }
        if (shine > 0.) c += texture2D(bloom, vUv).rgb * glow;
        // Between two worlds the mist closes in from the sides, and parts again in the
        // middle, where the next place already waits.
        if (ride > .001) {
          vec2 q = v * vec2(aspect, 1.) / max(1., aspect * .75); float d = length(q * vec2(.85, 1.15)); vec2 m = mist(q);
          float edge = mix(1.25, -.35, ride), in_ = smoothstep(edge - .30, edge + .30, d * .95 + (m.x - .5) * 1.1 + .12);
          float warm = exp(-dot(q - vec2(0., .04), q - vec2(0., .04)) * 5.) * smoothstep(.35, 1., ride); vec3 fog = mix(vec3(.004, .007, .012), vec3(.034, .046, .062), m.y * .75 + m.x * .25);
          fog += tint * (.022 + .085 * m.y) * warm;
          // Northern lights stand in the mist: two curtains with a bright hem.
          for (int i = 0; i < 2; i++) {
            float f = float(i), x = q.x * (1.5 + f) + f * 3.7 + time * (.05 - .09 * f), hem = -.02 + .15 * f + .30 * (vnoise(vec3(x * 1.7, time * .14, f * 5.)) - .5) + .05 * sin(x * 6. + time * .3) - q.x * .14 * (1. - 2. * f), y = q.y - hem;
            float s = x + hem * .8, ray = vnoise(vec3(s * 13., time * .35, f * 9.)) * .6 + vnoise(vec3(s * 41., time * .6, f * 9. + 3.)) * .4, high = 3.2 + 3.6 * (1. - ray); ray = .10 + 1.5 * ray * ray; float veil = smoothstep(-.010, .022, y) * exp(-max(y, 0.) * high) * ray * smoothstep(.95, .25, abs(q.x));
            fog += mix(vec3(.05, .42, .27), tint * .55, clamp(y * 2.6 + .22 + .2 * f, 0., 1.)) * veil * (.62 - .22 * f) * smoothstep(.45, 1., ride) * (.5 + .6 * m.x);
          }
          c = mix(c, fog, in_); mid.a = max(mid.a, in_);
        }
        // Into the air and down again: the wing of the raven sweeps over the view.
        if (wing > .001) {
          vec2 q = (vUv - vec2(-.10, -.34)) * vec2(aspect, 1.) / max(1., aspect * .62); float r = length(q), a = atan(q.x, q.y), go = wing * 5.6 - 2.05;
          a -= r * .30; // the hand bends forward
          for (int i = 0; i < 4; i++) { float f = float(i); vec4 w = plume(-a, r, 5.2 + f * 1.7, f * 7.3, go - f * .24 - .10 * sin(r * 3. + f), 2.35 - f * .30); c = mix(c, w.rgb * (1. - f * .10), w.a); mid.a = max(mid.a, w.a); }
        }
        c = tone(max(c, 0.));
        c *= 1. - smoothstep(.10, .60, r) * .55;
        c = mix(mid.rgb, c, mid.a);
        c = mix(c * 12.92, 1.055 * pow(max(c, vec3(.0031308)), vec3(1. / 2.4)) - .055, step(.0031308, c));
        float g = fract(52.9829189 * fract(dot(gl_FragCoord.xy + fract(time) * 61., vec2(.06711056, .00583715))));
        c += (g - .5) * .026 * mid.a;
        gl_FragColor = vec4(c * (1. - dark), 1.);
      }`)
  }

  size(w, h) {
    this.picture.setSize(w, h)
    let [a, b] = [w, h]
    this.down.forEach((t, i) => { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); t.setSize(a, b); this.up[i]?.setSize(a, b) })
    this.last.uniforms.aspect.value = w / h
    this.last.uniforms.px.value.set(1 / w, 1 / h)
  }

  // leaving: the second half of a trip, when the next world comes into view.
  finish(time, rush, dark, ride = 0, tint = null, leaving = false, wing = 0) {
    const { screen, down, up } = this
    const run = (m, from, to, k = 1) => { m.uniforms.map.value = from.texture; m.uniforms.px.value.set(k / from.width, k / from.height); screen.draw(m, to) }
    let from = down[LEVELS - 1]
    const u = this.last.uniforms
    u.shine.value = this.plain ? 0 : 1
    if (!this.plain) {
      run(this.bright, this.picture, down[0])
      for (let i = 1; i < LEVELS; i++) run(this.shrink, down[i - 1], down[i])
      for (let i = LEVELS - 2; i >= 0; i--) { this.grow.uniforms.base.value = down[i].texture; run(this.grow, from, up[i]); from = up[i] }
    }
    u.map.value = this.picture.texture; u.bloom.value = from.texture
    u.time.value = time; u.rush.value = rush; u.dark.value = dark; u.ride.value = ride; u.wing.value = wing; u.out_.value = leaving ? 1 : 0
    if (tint) u.tint.value.set(tint.r, tint.g, tint.b)
    screen.draw(this.last, null)
  }

  dispose() {
    for (const t of [this.picture, ...this.down, ...this.up]) t.dispose()
  }
}
