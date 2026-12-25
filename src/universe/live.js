/* Parts of the real screens that work inside the 3D hall. Each one is drawn on
   top of the picture, in the picture's own colours. Positions are measured on a
   picture 1500 wide. */
const sans = (size, weight = 500) => `${weight} ${size}px "Segoe UI", system-ui, sans-serif`
const mono = (size) => `400 ${size}px Consolas, "SF Mono", Menlo, monospace`
const money = (n) => Math.round(n).toLocaleString('en-US')
const inside = (x, y, [a, b, c, d], pad = 0) => x > a - pad && x < c + pad && y > b - pad && y < d + pad

const kit = (g) => ({
  cover(a, b, c, d, colour) { g.fillStyle = colour; g.fillRect(a, b, c - a, d - b) },
  text(t, x, y, font, colour, align = 'left') { g.font = font; g.fillStyle = colour; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y) },
  dot(x, y, r, colour) { g.fillStyle = colour; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() },
  bar(a, b, c, d, colour) { g.fillStyle = colour; g.beginPath(); g.roundRect(a, b, c - a, d - b, (d - b) / 2); g.fill() },
})

const dark = '#161913'
const light = '#eaede5'

/* LoralaiOps: a phone number is typed, and the returning customer fills in. */
const phone = () => {
  const number = '0300 1234567'
  let t = 0
  let drawn = ''
  return {
    at: [280, 236, 822, 486],
    restart() { t = 0 },
    tick(dt) { t += dt; const now = `${Math.floor(t * 9)}${Math.floor(t * 2)}`; const change = t < 5 && now !== drawn; drawn = now; return change },
    draw(p) {
      const typed = number.slice(0, Math.max(0, Math.floor((t - 1.1) * 7))), done = (t - 1.1) * 7 - number.length, blink = Math.floor(t * 2) % 2 === 0 && done < 6
      p.cover(330, 243, 800, 273, dark)
      p.text(typed || number, 336, 258, mono(16.6), typed ? light : '#6d726a')
      if (blink && typed) p.cover(338 + typed.length * 9.13, 248, 339.6 + typed.length * 9.13, 268, '#abbe73')
      if (done < 3) p.cover(292, 346, 584, 376, dark)
      if (done < 5) p.cover(612, 346, 812, 376, dark)
      if (done < 7) p.cover(290, 425, 800, 474, dark)
    },
    over: (x, y) => inside(x, y, [286, 240, 816, 278]),
    press(x, y, start) { if (!start || !this.over(x, y)) return false; t = 0.6; return true },
  }
}

/* LoralaiOps: the counts change, and the totals follow. */
const bottles = () => {
  const rows = [{ n: 2, price: 4599, y: 381, tile: [1262, 214, 1452, 273], badge: 220 }, { n: 1, price: 4600, y: 442, tile: [1262, 282, 1452, 341], badge: 287 }]
  let dirty = true
  const minus = (r) => [1062, r.y - 13, 1090, r.y + 13], plus = (r) => [1155, r.y - 13, 1182, r.y + 13]
  const find = (x, y) => { for (const r of rows) { if (inside(x, y, minus(r), 4)) return [r, -1]; if (inside(x, y, plus(r), 4) || inside(x, y, r.tile)) return [r, 1] } return null }
  return {
    at: [860, 204, 1464, 826],
    tick() { const d = dirty; dirty = false; return d },
    draw(p) {
      let sum = 0
      for (const r of rows) {
        sum += r.n * r.price
        p.dot(1447, r.badge, 11.6, '#abbe73')
        p.text(r.n, 1447, r.badge + 0.5, sans(12.5, 650), '#161913', 'center')
        p.cover(1098, r.y - 14, 1148, r.y + 14, dark)
        p.text(r.n, 1122, r.y, sans(16), light, 'center')
        p.cover(1070, r.y - 6, 1084, r.y + 6, dark)
        p.text('−', 1076.5, r.y - 0.5, sans(14), r.n > 1 ? light : '#4b5046', 'center')
        p.cover(1326, r.y - 12, 1418, r.y + 12, dark)
        p.text(`Rs ${money(r.n * r.price)}`, 1415, r.y, sans(15.5, 620), light, 'right')
      }
      p.cover(1340, 512, 1453, 536, dark)
      p.text(`Rs ${money(sum)}`, 1452, 524, sans(15.5), '#c5c9bf', 'right')
      p.cover(1290, 656, 1453, 687, dark)
      p.text(`Rs ${money(sum)}`, 1452, 671, sans(22.5, 660), light, 'right')
      p.cover(1350, 735, 1444, 762, dark)
      p.text(String(sum), 1440, 748.5, sans(15.5), '#8d9287', 'right')
      p.cover(862, 803, 1000, 824, dark)
      p.text(`2 lines · ${rows[0].n + rows[1].n} units`, 866, 814, sans(13.2), '#8d9287')
    },
    over: (x, y) => Boolean(find(x, y)),
    press(x, y, start) {
      const f = find(x, y)
      if (!start || !f) return false
      f[0].n = Math.max(1, Math.min(99, f[0].n + f[1]))
      dirty = true
      return true
    },
  }
}

/* Fusion Trail: the savings estimator, with the sums the site does. */
const savings = () => {
  const A = 138, B = 677, blue = '#3164eb', ink = '#10141f'
  const rows = [
    { v: 200, min: 10, max: 2000, step: 10, y: 404, show: (v) => money(v) },
    { v: 8, min: 1, max: 60, step: 1, y: 504.5, show: (v) => `${v} min` },
    { v: 15, min: 3, max: 100, step: 1, y: 606.5, show: (v) => `$${v}` },
    { v: 80, min: 30, max: 95, step: 1, y: 708, show: (v) => `${v}%` },
  ]
  let dirty = true
  let held = null
  let moved = false
  let t = 0
  return {
    at: [108, 340, 1392, 720],
    // Until somebody takes over, the first slider shows how it works.
    tick(dt) { t += dt; if (!moved && t > 1.6 && t < 5.2) { rows[0].v = Math.round((200 + 420 * Math.sin(((t - 1.6) / 3.6) * Math.PI)) / 10) * 10; dirty = true } const d = dirty; dirty = false; return d },
    draw(p) {
      const [tasks, minutes, cost, share] = rows.map((r) => r.v)
      const manual = (tasks * minutes * 52) / 12 / 60, saved = (manual * share) / 100
      for (const r of rows) {
        const x = A + 8 + ((r.v - r.min) / (r.max - r.min)) * (B - A - 16)
        p.cover(560, r.y - 46, 680, r.y - 22, '#fefefe')
        p.text(r.show(r.v), B, r.y - 34, mono(14), blue, 'right')
        p.cover(A - 6, r.y - 11, B + 6, r.y + 11, '#fefefe')
        p.bar(A, r.y - 4, B, r.y + 4, '#dadddc')
        p.dot(x, r.y, held === r ? 10 : 8, blue)
      }
      p.cover(774, 438, 948, 472, '#fefefe'); p.text(`${money(saved)} h`, 780, 456, sans(25, 660), ink)
      p.cover(978, 438, 1150, 472, '#fefefe'); p.text(`$${money(saved * cost)}`, 984, 456, sans(25, 660), ink)
      p.cover(1182, 438, 1354, 472, '#fefefe'); p.text((saved / 160).toFixed(1), 1187, 456, sans(25, 660), ink)
      p.cover(1290, 530, 1364, 550, '#eaedf8'); p.text(`${money(manual)} h`, 1361, 540, sans(13, 640), ink, 'right')
      p.bar(762, 554.5, 1361, 571.5, '#9196a2')
      p.bar(762 + 599 * (1 - share / 100), 554.5, 1361, 571.5, '#3363eb')
      p.cover(760, 578, 1200, 598, '#edf0fa')
      const people = `Still done by people · ${money(manual - saved)} h`
      p.dot(768, 588, 5, '#9196a2'); p.text(people, 779, 588, sans(13), '#545a69')
      p.dot(958, 588, 5, blue); p.text(`Automated · ${money(saved)} h`, 969, 588, sans(13), '#545a69')
      p.cover(760, 616, 1364, 640, '#f0f1fb')
      p.text(`That is roughly $${money(Math.round((saved * cost * 12) / 10) * 10)} a year of time you can put back into growing the business.`, 763, 628, sans(14), '#3a4050')
    },
    over: (x, y) => rows.some((r) => inside(x, y, [A, r.y - 14, B, r.y + 14], 8)),
    press(x, y, start) {
      if (start) held = rows.find((r) => inside(x, y, [A, r.y - 14, B, r.y + 14], 8)) ?? null
      if (!held) return false
      moved = true
      held.v = Math.round((held.min + Math.max(0, Math.min(1, (x - A - 8) / (B - A - 16))) * (held.max - held.min)) / held.step) * held.step
      dirty = true
      return true
    },
    free() { if (held) dirty = true; held = null },
  }
}

const all = { phone, bottles, savings }

// Makes one ready to draw on a canvas.
export function createLive(name, canvas, sharp) {
  const part = all[name]()
  const [a, b, c, d] = part.at
  const g = canvas.getContext('2d')
  const k = sharp
  canvas.width = Math.round((c - a) * k)
  canvas.height = Math.round((d - b) * k)
  const p = kit(g)
  return {
    region: part.at.map((n) => n / 1500),
    tick(dt) { if (!part.tick(dt)) return false; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); g.setTransform(k, 0, 0, k, -a * k, -b * k); part.draw(p); return true },
    over: (x, y) => part.over(x * 1500, y * 1500),
    press: (x, y, start) => part.press(x * 1500, y * 1500, start),
    free: () => part.free?.(),
  }
}
