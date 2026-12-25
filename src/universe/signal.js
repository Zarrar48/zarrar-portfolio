import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial } from 'three'

const N = 256
// Points spread evenly over whatever draw() paints. Each: x, y, z, how bright.
function sample(draw, count) {
  const c = document.createElement('canvas')
  c.width = c.height = N
  const g = c.getContext('2d', { willReadFrequently: true })
  g.fillStyle = g.strokeStyle = '#fff'
  draw(g)
  const d = g.getImageData(0, 0, N, N).data
  const spots = []
  for (let y = 0; y < N; y += 2) for (let x = 0; x < N; x += 2) if (d[(y * N + x) * 4 + 3] > 120) spots.push([x / N - 0.5, 0.5 - y / N])
  const out = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) {
    const [x, y] = spots[Math.floor(((i * 0.61803398875) % 1) * spots.length)]
    out.set([(x + (Math.random() - 0.5) * 0.008) * 0.84, (y + (Math.random() - 0.5) * 0.008) * 0.84, (Math.random() - 0.5) * 0.06, 0.34 + Math.random() * 0.3], i * 4)
  }
  return out
}

// Zarrar's own photo, read into points: one for every spot, as bright as the
// photo is there, and the head a little round.
function portrait(image, count) {
  const share = 0.70 // of the picture that is not background
  const top = 48, tall = 600, wide = 540, left = 90 // the part of the photo, in its own pixels
  const w = Math.round(Math.sqrt((count / share) * (wide / tall))), h = Math.round((w * tall) / wide)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d', { willReadFrequently: true })
  g.imageSmoothingQuality = 'high'
  g.drawImage(image, left, top, wide, tall, 0, 0, w, h)
  const d = g.getImageData(0, 0, w, h).data
  const found = []
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4
    if (d[i + 3] < 150) continue
    const luma = (d[i] * 0.35 + d[i + 1] * 0.5 + d[i + 2] * 0.15) / 255
    // Bottom and sides fade out, and an edge catches the light.
    const u = x / w - 0.5, k = y / h, open = (a, b) => d[(Math.min(h - 1, Math.max(0, y + b)) * w + Math.min(w - 1, Math.max(0, x + a))) * 4 + 3] < 150
    const edge = open(-2, 0) || open(2, 0) || open(0, -2) ? 0.35 : 0
    const fade = Math.min(1, (1 - k) / 0.22) * Math.min(1, (0.5 - Math.abs(u)) / 0.10)
    const head = 1 - ((u - 0.004) / 0.29) ** 2 - ((k - 0.43) / 0.44) ** 2
    found.push([u * (wide / tall), 0.5 - k, head > 0 ? 0.17 * Math.sqrt(head) - 0.03 : -0.03, (0.05 + 1.02 * Math.max(0, luma - 0.04) ** 1.25 + edge) * fade])
  }
  const out = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) {
    const p = found[Math.floor((i / count) * found.length)] ?? [0, 0, 0, 0]
    out.set([p[0] + (Math.random() - 0.5) * 0.0016, p[1], p[2], p[3]], i * 4)
  }
  return out
}

export const hues = { '': '#86cbff', linkedin: '#5aa9ff', github: '#d9e2f2', upwork: '#5fe6a0', contra: '#ffd27a', resume: '#ffc27a', email: '#ff9d5c' }

// A cloud of light over the fire that takes the shape of what you point at. On
// its own it is a portrait.
export function createSignal(icons, low) {
  const count = low ? 7000 : 19000
  const icon = (name) => (g) => { g.translate(24, 24); g.scale(208 / 24, 208 / 24); g.fill(new Path2D(icons[name])) }
  const shapes = {
    linkedin: icon('linkedin'), github: icon('github'), upwork: icon('upwork'),
    contra: (g) => { g.lineWidth = 34; g.beginPath(); g.arc(128, 128, 80, 0.75, Math.PI * 2 - 0.75); g.stroke() },
    // A rolled-out scroll with runes on it
    resume: (g) => { g.lineWidth = 11; g.lineJoin = 'round'; g.strokeRect(66, 52, 124, 152); g.beginPath(); g.roundRect(44, 24, 168, 30, 14); g.roundRect(44, 202, 168, 30, 14); for (const y of [86, 116, 146, 176]) g.rect(88, y - 6, y === 176 ? 48 : 80, 10); g.fill() },
    email: (g) => { g.lineWidth = 17; g.lineJoin = 'round'; g.strokeRect(34, 66, 188, 130); g.beginPath(); g.moveTo(34, 70); g.lineTo(128, 146); g.lineTo(222, 70); g.stroke() },
  }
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
