// The light over the fire, as points. Used by the world (signal.js) and by the painted page
// (Hologram.jsx), so nothing of three.js may be needed here.
const N = 256
// Points spread evenly over whatever draw() paints. Each: x, y, z, how bright.
export function sample(draw, count) {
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
// crisp: how much the features stand out from what is around them.
export function portrait(image, count, crisp = 0) {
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
  const lumas = new Float32Array(w * h), reach = Math.max(2, Math.round(w / 34))
  for (let i = 0; i < w * h; i++) lumas[i] = d[i * 4 + 3] < 150 ? -1 : (d[i * 4] * 0.35 + d[i * 4 + 1] * 0.5 + d[i * 4 + 2] * 0.15) / 255
  const around = (x, y) => { let sum = 0, n = 0; for (let b = Math.max(0, y - reach); b <= Math.min(h - 1, y + reach); b++) for (let a = Math.max(0, x - reach); a <= Math.min(w - 1, x + reach); a++) { const l = lumas[b * w + a]; if (l >= 0) { sum += l; n++ } } return sum / n }
  const found = []
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4
    if (d[i + 3] < 150) continue
    const own = lumas[y * w + x], luma = crisp ? Math.min(1.1, Math.max(0, own + crisp * (own - around(x, y)))) : own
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

// What the light can turn into, besides the portrait. icons: the signs of the profiles.
export const signs = (icons) => {
  const icon = (name) => (g) => { g.translate(24, 24); g.scale(208 / 24, 208 / 24); g.fill(new Path2D(icons[name])) }
  return {
    linkedin: icon('linkedin'), github: icon('github'), upwork: icon('upwork'),
    contra: (g) => { g.lineWidth = 34; g.beginPath(); g.arc(128, 128, 80, 0.75, Math.PI * 2 - 0.75); g.stroke() },
    // A rolled-out scroll with runes on it
    resume: (g) => { g.lineWidth = 11; g.lineJoin = 'round'; g.strokeRect(66, 52, 124, 152); g.beginPath(); g.roundRect(44, 24, 168, 30, 14); g.roundRect(44, 202, 168, 30, 14); for (const y of [86, 116, 146, 176]) g.rect(88, y - 6, y === 176 ? 48 : 80, 10); g.fill() },
    email: (g) => { g.lineWidth = 17; g.lineJoin = 'round'; g.strokeRect(34, 66, 188, 130); g.beginPath(); g.moveTo(34, 70); g.lineTo(128, 146); g.lineTo(222, 70); g.stroke() },
  }
}
