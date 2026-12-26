import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial } from 'three'
import { hues, portrait, sample, signs } from './points'

// A cloud of light over the fire that takes the shape of what you point at. On
// its own it is a portrait.
export function createSignal(icons, low) {
  const count = low ? 7000 : 19000
  const shapes = signs(icons)
  const made = {}
  let idle = new Float32Array(count * 4)
  const seeds = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * i + 1) / count, r = Math.sqrt(1 - y * y), a = i * 2.39996, k = 0.25 + 0.09 * Math.sin(a * 3) * r
    idle.set([Math.cos(a) * r * k, y * k, Math.sin(a) * r * k, 0.4], i * 4)
    seeds[i] = Math.random()
  }
  const g = new BufferGeometry()
  const from = new BufferAttribute(idle.slice(), 4), to = new BufferAttribute(idle.slice(), 4)
  g.setAttribute('position', from) // only counted, was is what is read
  g.setAttribute('was', from)
  g.setAttribute('to', to)
  g.setAttribute('seed', new BufferAttribute(seeds, 1))
  const uniforms = { uTime: { value: 0 }, uK: { value: 1 }, uIdle: { value: 1 }, uPx: { value: 1 }, uShow: { value: 0 }, uHue: { value: new Color(hues['']) }, uCell: { value: low ? 0.0098 : 0.0060 } }
  const points = new Points(g, new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
    vertexShader: /* glsl */ `attribute vec4 was, to; attribute float seed; uniform float uTime, uK, uIdle, uPx, uShow, uCell; varying float vK;
      void main() {
        float k = smoothstep(0., 1., clamp(uK * 1.6 - seed * .6, 0., 1.)), fly = sin(k * 3.14159), bright = mix(was.w, to.w, k);
        vec3 p = mix(was.xyz, to.xyz, k); float a = fly * 2.2 * (seed - .5) + uIdle * .30 * sin(uTime * .42); p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz;
        p *= 1. + fly * (.3 + seed) * .5; p += .0016 * vec3(sin(uTime * 2. + seed * 60.), cos(uTime * 1.7 + seed * 40.), sin(uTime * 1.3 + seed * 90.));
        // It rises out of the fire, and falls back into it.
        float up_ = smoothstep(0., 1., clamp(uShow * 1.7 - seed * .7, 0., 1.)); p.xz *= mix(.22, 1., up_); p.y = mix(-.72 + seed * .2, p.y, up_);
        float scan = .90 + .22 * smoothstep(.06, .0, abs(fract(p.y * .5 - uTime * .07) - .5));
        vec4 m = modelViewMatrix * vec4(p, 1.); vK = bright * scan * up_; gl_PointSize = max(1., uPx * uCell * length(modelViewMatrix[0].xyz) * (.80 + .55 * min(bright, 1.) + .5 * fly) / max(-m.z, .2)); gl_Position = projectionMatrix * m;
      }`,
    fragmentShader: 'uniform vec3 uHue; varying float vK; void main() { float d = length(gl_PointCoord - .5); vec3 c = mix(uHue, vec3(1.), smoothstep(.55, 1.25, vK) * .55); gl_FragColor = vec4(c * vK * smoothstep(.5, .22, d) * .92, 0.); }',
  }))
  points.frustumCulled = false
  let now = ''
  const hue = new Color(hues[''])
  const change = (target) => {
    // Start from where the cloud was heading.
    from.array.set(to.array)
    to.array.set(target)
    from.needsUpdate = to.needsUpdate = true
    uniforms.uK.value = 0
  }
  return {
    points, uniforms,
    face(image) { idle = portrait(image, count); if (!shapes[now]) { change(idle); from.array.set(idle); uniforms.uK.value = 1 } },
    show(name = '') {
      if (name === now) return
      now = name
      hue.set(hues[shapes[name] ? name : ''])
      change(shapes[name] ? (made[name] ??= sample(shapes[name], count)) : idle)
    },
    tick(time, dt, shown) {
      uniforms.uTime.value = time
      uniforms.uK.value = Math.min(1, uniforms.uK.value + dt * 1.05)
      uniforms.uIdle.value += ((shapes[now] ? 0.35 : 1) - uniforms.uIdle.value) * Math.min(1, dt * 4)
      uniforms.uHue.value.lerp(hue, Math.min(1, dt * 3))
      uniforms.uShow.value = shown
      points.visible = shown > 0.01
    },
  }
}
