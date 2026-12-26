import { useEffect, useRef } from 'react'
import icons from '../data/icons.json'
import { isStill } from '../hooks'
import { hues, portrait, sample, signs } from '../universe/points'

// Sine from a table: every point asks for it twice in every picture.
const wave = Float32Array.from({ length: 1024 }, (_, i) => Math.sin((i / 1024) * 2 * Math.PI)), sway = (a) => wave[(a * 162.9747) & 1023]
const smooth = (k) => { const x = Math.min(1, Math.max(0, k)); return x * x * (3 - 2 * x) }
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const WIDE = 1.16, HIGH = 1.36, UP = 0.60 // the part of the light's own space that the canvas shows

// Zarrar's portrait in points of light, over the fire of the painted beacon. It moves as the
// one in the world does (signal.js), but it is drawn without the graphics card, so it is there
// on every device. sign: the link that is pointed at; the light turns into it.
export default function Hologram({ sign = '', style }) {
  const canvas = useRef(null)
  const show = useRef(null)

  useEffect(() => {
    const c = canvas.current, g = c.getContext('2d'), figure = c.closest('.painting'), page = c.closest('.saga'), still = isStill()
    const count = innerWidth > 820 ? 32000 : 9000, shapes = signs(icons), made = {}
    const seeds = Float32Array.from({ length: count }, () => Math.random())
    let was = null, to = null, face = null, now = '', turn = 1, up = still ? 1 : 0, calm = 1, hue = rgb(hues['']), aim = hue
    let raf = 0, last = 0, seen = false, gone = false, W = 0, H = 0, sheet = null, dots = null, light = null
    const ink = new Uint32Array(256)
    let inked = '', cost = 0 // how long one picture takes here, in milliseconds
    let gain = 200 // so that it is as bright with many points as with few, on every screen

    const size = () => {
      const box = c.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 1.5)
      W = c.width = Math.max(2, Math.round(box.width * k)); H = c.height = Math.max(2, Math.round(box.height * k))
      sheet = g.createImageData(W, H); dots = new Uint32Array(sheet.data.buffer); light = new Float32Array(W * H); gain = Math.max(110, (W * H * 26) / count)
    }
    const draw = (time) => {
      const S = H / HIGH, cx = W / 2, cy = UP * S, swing = calm * 0.30 * Math.sin(time * 0.42), cs = Math.cos(swing), sn = Math.sin(swing), steady = turn >= 1 && up >= 1
      for (let i = 0; i < count; i++) {
        const s = seeds[i], n = i * 4
        let x = to[n], y = to[n + 1], z = to[n + 2], b = to[n + 3]
        if (steady) { const q = x * cs + z * sn; z = z * cs - x * sn; x = q } else {
          const k = smooth(turn * 1.6 - s * 0.6), fly = Math.sin(k * Math.PI), a = fly * 2.2 * (s - 0.5) + swing, u = smooth(up * 1.7 - s * 0.7), far = 1 + fly * (0.3 + s) * 0.5
          x = was[n] + (x - was[n]) * k; y = was[n + 1] + (y - was[n + 1]) * k; z = was[n + 2] + (z - was[n + 2]) * k; b = was[n + 3] + (b - was[n + 3]) * k
          const co = Math.cos(a), si = Math.sin(a), q = x * co + z * si
          z = (z * co - x * si) * far * (0.22 + 0.78 * u); x = q * far * (0.22 + 0.78 * u); y = -0.72 + s * 0.2 + (y * far + 0.72 - s * 0.2) * u; b *= u
        }
        // A bright line wanders through it, and every point trembles a little.
        const line = Math.abs((((y * 0.5 - time * 0.07) % 1) + 1) % 1 - 0.5), near = 1 / (1 - z * 0.28)
        b *= 0.90 + 0.22 * Math.max(0, 1 - line / 0.06)
        const px = cx + (x + 0.0016 * sway(time * 2 + s * 60)) * S * near, py = cy - (y + 0.0016 * sway(time * 1.7 + s * 40 + 1.5708)) * S * near, ix = Math.floor(px), iy = Math.floor(py)
        if (ix < 0 || iy < 0 || ix >= W - 1 || iy >= H - 1) continue
        const fx = px - ix, fy = py - iy, o = iy * W + ix
        light[o] += b * (1 - fx) * (1 - fy); light[o + 1] += b * fx * (1 - fy); light[o + W] += b * (1 - fx) * fy; light[o + W + 1] += b * fx * fy
      }
      const tone = hue.map(Math.round).join()
      if (tone !== inked) for (let i = 0; i < 256; i++) { const v = i / 128, w = smooth((v - 0.55) / 0.70) * 0.55, m = hue.map((h) => Math.round(h + (255 - h) * w)); ink[i] = (Math.min(255, Math.round(v * 300)) << 24) | (m[2] << 16) | (m[1] << 8) | m[0] }
      inked = tone
      for (let i = 0; i < light.length; i++) dots[i] = light[i] ? ink[Math.min(255, (light[i] * gain) | 0)] : 0
      light.fill(0)
      g.putImageData(sheet, 0, 0)
    }
    const step = (stamp) => {
      raf = seen && !document.hidden ? requestAnimationFrame(step) : 0
      const dt = Math.min(0.05, (stamp - last) / 1000)
      if (dt < (cost > 3 ? 0.040 : innerWidth > 820 ? 0.012 : 0.030)) return // 30 to 80 pictures a second, fewer where it is hard work
      last = stamp
      const open = !page.classList.contains('live') || figure.classList.contains('dry')
      up = Math.min(1, Math.max(0, up + (open ? dt / 1.5 : -dt / 0.5)))
      turn = Math.min(1, turn + dt * 1.05)
      calm += ((now ? 0.35 : 1) - calm) * Math.min(1, dt * 4)
      hue = hue.map((h, i) => h + (aim[i] - h) * Math.min(1, dt * 3))
      if (up > 0) { const from = performance.now(); draw(stamp / 1000); cost += (performance.now() - from - cost) * 0.1 }
      else if (c.dataset.on) g.clearRect(0, 0, W, H)
      if (up > 0) c.dataset.on = '1'; else delete c.dataset.on
    }
    const wake = () => { if (!to) return; if (still) { hue = aim; turn = 1; draw(0); c.dataset.on = '1' } else if (seen && !raf) { last = performance.now(); raf = requestAnimationFrame(step) } }
    show.current = (name) => {
      const next = shapes[name] ? name : ''
      if (next === now) return
      now = next; aim = rgb(hues[now])
      if (!to) return
      was = to; to = now ? (made[now] ??= sample(shapes[now], count)) : face; turn = 0
      wake()
    }
    const image = new Image()
    const near = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting
      if (!seen) return
      if (!image.src) { image.src = '/me.webp'; image.decode().then(() => { if (gone) return; face = portrait(image, count, 1.5); was = to = now ? (made[now] ??= sample(shapes[now], count)) : face; size(); wake() }).catch(() => {}) } else wake()
    }, { rootMargin: '200px' })
    near.observe(c)
    const fit = new ResizeObserver(() => { if (!to) return; size(); if (still) wake() })
    fit.observe(c)
    document.addEventListener('visibilitychange', wake)
    return () => { gone = true; cancelAnimationFrame(raf); near.disconnect(); fit.disconnect(); document.removeEventListener('visibilitychange', wake) }
  }, [])
  useEffect(() => { show.current(sign) }, [sign])

  return <canvas ref={canvas} className="hologram" style={style} aria-hidden="true" />
}
