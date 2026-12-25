import { InstancedBufferAttribute, InstancedBufferGeometry, DynamicDrawUsage, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector4, WebGLRenderTarget } from 'three'
import { noise } from './glsl'

const rnd = (i, k = 1) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }

// The strokes of a painting, broad ones first. Each: x, y, size, a random number.
// Every layer sweeps over the canvas the way a hand would.
function plan(layers) {
  const list = []
  layers.forEach(([count, size, wander], layer) => {
    const part = []
    const across = Math.ceil(Math.sqrt(count * 1.5)), down = Math.ceil(count / across)
    for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
      const n = layer * 9973 + j * across + i, x = (i + 0.5 + (rnd(n, 1) - 0.5) * 1.1) / across, y = (j + 0.5 + (rnd(n, 2) - 0.5) * 1.1) / down
      const turn = layer % 2 ? 1 - x : x
      part.push({ at: turn * 0.75 + (1 - y) * 0.55 + (rnd(n, 3) - 0.5) * wander + 0.10 * Math.sin(y * 9 + layer), v: [x, y, size * (0.7 + 0.6 * rnd(n, 4)) + layer * 10, rnd(n, 5)] })
    }
    part.sort((a, b) => a.at - b.at)
    for (const p of part) list.push(...p.v)
  })
  return new Float32Array(list)
}

const BATCH = 1400
let slow = null
let fast = null

// Paints a picture stroke by stroke, and keeps what is on the canvas.
export class Easel {
  constructor(renderer, shared, low, quick = false) {
    this.renderer = renderer
    this.size = low ? 768 : 1024
    this.target = new WebGLRenderTarget(this.size, this.size, { depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter })
    slow ??= plan([[110, 0.15, 0.5], [620, 0.066, 0.35], [2600, 0.031, 0.3], [low ? 6000 : 11000, 0.0150, 0.25]])
    fast ??= plan([[120, 0.15, 0.4], [700, 0.062, 0.3], [low ? 2200 : 3600, 0.028, 0.3]])
    this.strokes = quick ? fast : slow
    this.total = this.strokes.length / 4
    const quad = new PlaneGeometry(1, 1), g = new InstancedBufferGeometry()
    g.index = quad.index
    g.setAttribute('position', quad.attributes.position)
    g.setAttribute('uv', quad.attributes.uv)
    this.at = new InstancedBufferAttribute(new Float32Array(BATCH * 4), 4)
    this.at.setUsage(DynamicDrawUsage)
    g.setAttribute('at', this.at)
    this.geometry = g
    this.uniforms = { uNoise: shared.uNoise, uGrain: shared.uGrain, map: { value: null }, uPart: { value: new Vector4(0, 0, 1, 1) }, uAspect: { value: 1.6 }, uWide: { value: 1000 } }
    const mesh = new Mesh(g, new ShaderMaterial({
      uniforms: this.uniforms, depthTest: false, depthWrite: false,
      vertexShader: /* glsl */ `attribute vec4 at; varying vec2 vQ; varying vec3 vC; varying float vR; uniform sampler2D map; uniform vec4 uPart; uniform float uAspect, uWide;
        vec3 see(vec2 u, float l) { return textureLod(map, uPart.xy + clamp(u, .002, .998) * uPart.zw, l).rgb; } float lum(vec3 c) { return dot(sqrt(c), vec3(.35, .5, .15)); }
        void main() {
          float layer = floor(at.z / 10.), s = at.z - layer * 10.; vec2 c = at.xy; float l = max(log2(s * uWide) - 1.2, 0.); vC = see(c, l); vR = at.w; vQ = uv;
          vec2 e = vec2(s * .7, s * .7 * uAspect); vec2 g = vec2(lum(see(c + vec2(e.x, 0.), l)) - lum(see(c - vec2(e.x, 0.), l)), lum(see(c + vec2(0., e.y), l)) - lum(see(c - vec2(0., e.y), l)));
          // Along the edges of the picture, else with the sweep of the arm.
          float f = c.x * 3.1 + sin(c.y * 5.) * .8 + at.w * 1.1 - .5; vec2 d = normalize(vec2(-g.y, g.x) * 7. + vec2(cos(f), sin(f)) * .16);
          float busy = length(see(c, max(l - 1., 0.)) - see(c, l + 1.6)) + length(g) * .6; float k = layer < 1.5 ? 1. : smoothstep(.012, .05, busy + (at.w < .10 ? .05 : 0.));
          vec2 p = position.xy * vec2(s * (2.1 + at.w * 1.1), s * .62) * k; p = vec2(p.x * d.x - p.y * d.y, p.x * d.y + p.y * d.x); p.y *= uAspect;
          gl_Position = vec4((c + p) * 2. - 1., 0., 1.);
        }`,
      fragmentShader: `varying vec2 vQ; varying vec3 vC; varying float vR; ${noise}
        void main() {
          float v = vQ.y * 2. - 1., n = vnoise(vec3(vQ.y * 13. + vR * 57., vQ.x * 1.6, vR * 23.)), m = vnoise(vec3(vQ.x * 5. + vR * 31., vQ.y * 3., vR * 11.));
          if (abs(v) > .98 - .42 * m || vQ.x < .12 * n || vQ.x > 1. - .42 * n * n - .04) discard; // the hairs of the brush
          vec3 c = vC * (.86 + .26 * n) * (.94 + .12 * vR); gl_FragColor = vec4(sqrt(c), .22 + .60 * n * smoothstep(1., .5, abs(v)) + .15 * vR);
        }`,
    }))
    mesh.frustumCulled = false
    this.scene = new Scene()
    this.scene.add(mesh)
    this.camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
    this.owner = null
    this.done = 0
  }

  get texture() { return this.target.texture }

  // part: which piece of the picture. aspect: width over height of the canvas.
  start(owner, map, part, aspect) {
    this.owner = owner
    this.done = 0
    this.uniforms.map.value = map
    this.uniforms.uPart.value.fromArray(part)
    this.uniforms.uAspect.value = aspect
    this.uniforms.uWide.value = (map.userData.wide ?? map.image?.width ?? 1000) * part[2]
    const { renderer } = this, was = renderer.getClearAlpha()
    renderer.setRenderTarget(this.target)
    renderer.setClearColor(0, 0)
    renderer.clear()
    renderer.setRenderTarget(null)
    renderer.setClearColor(0, was)
  }

  // Paints on. k: how much of the picture should be there, 0 to 1.
  paint(k) {
    // The broad strokes take their time, the thousands of small ones fly.
    const goal = Math.floor(this.total * Math.min(1, k) ** 2.1), { renderer } = this
    if (goal <= this.done) return
    const auto = renderer.autoClear
    renderer.autoClear = false
    renderer.setRenderTarget(this.target)
    while (this.done < goal) {
      const n = Math.min(BATCH, goal - this.done)
      this.at.array.set(this.strokes.subarray(this.done * 4, (this.done + n) * 4))
      this.at.clearUpdateRanges()
      this.at.addUpdateRange(0, n * 4)
      this.at.needsUpdate = true
      this.geometry.instanceCount = n
      renderer.render(this.scene, this.camera)
      this.done += n
    }
    renderer.setRenderTarget(null)
    renderer.autoClear = auto
  }

  free(owner) { if (this.owner === owner) { this.owner = null; this.uniforms.map.value = null } }

  dispose() { this.target.dispose(); this.geometry.dispose() }
}

// Looks at a painting: the paint stands up from the canvas and catches the light.
export const canvas = /* glsl */ `
vec4 painted(sampler2D paint, vec2 u, vec2 size) {
  vec2 e = vec2(1. / 1024.); vec4 p = texture2D(paint, u); float x = texture2D(paint, u + vec2(e.x, 0.)).a - texture2D(paint, u - vec2(e.x, 0.)).a, y = texture2D(paint, u + vec2(0., e.y)).a - texture2D(paint, u - vec2(0., e.y)).a;
  vec2 w = u * size * 34.; float weave = .5 + .25 * (sin(w.x * 6.283) * sin(w.y * 3.1416) + sin(w.y * 6.283) * sin(w.x * 3.1416)); float light = 1. + clamp((x - y) * .55, -.22, .34) + (weave - .5) * .10 * (1. - p.a);
  return vec4(p.rgb * p.rgb * light + max(x - y - .25, 0.) * .05, p.a);
}
// Bare linen with the drawing on it, before the paint.
vec3 sketched(sampler2D map, vec2 at, vec2 u, vec2 size, float k) {
  vec2 w = u * size * 34.; float weave = .5 + .25 * (sin(w.x * 6.283) * sin(w.y * 3.1416) + sin(w.y * 6.283) * sin(w.x * 3.1416)); vec3 c = vec3(.33, .275, .20) * (.80 + .26 * weave) * (.9 + .2 * vnoise(vec3(u * 6., 2.)));
  vec2 t = vec2(textureSize(map, 0)), o = 1.8 / t; vec2 j = (vec2(vnoise(vec3(u * 24., 4.)), vnoise(vec3(u * 24., 9.))) - .5) * .004; vec3 l = vec3(.35, .5, .15); float a = dot(textureLod(map, at + j - o, 1.).rgb, l), b = dot(textureLod(map, at + j + o, 1.).rgb, l), d = dot(textureLod(map, at + j + vec2(o.x, -o.y), 1.).rgb, l), f = dot(textureLod(map, at + j + vec2(-o.x, o.y), 1.).rgb, l);
  float ink = smoothstep(.03, .22, abs(sqrt(a) - sqrt(b)) + abs(sqrt(d) - sqrt(f))) * (.55 + .45 * vnoise(vec3(u * 160., 1.))); float hand = smoothstep(0., .12, k * 1.5 - (u.x * .6 + (1. - u.y) * .5) - .1 * vnoise(vec3(u * 9., 3.)));
  return mix(c, vec3(.055, .038, .026), ink * hand * .85);
}`
