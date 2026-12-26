import { useEffect, useImperativeHandle, useRef, useState } from 'react'
import { Forging } from './Welcome'
import { paintingOf, scene } from '../data/paintings'
import { isStill } from '../hooks'

const NIGHT = '#05080d'
const ease = (k) => k * k * (3 - 2 * k)
const out = (k) => 1 - (1 - k) ** 3

const picture = async (src) => { const i = new Image(); i.src = src; await i.decode(); return i }
const kept = {}
// The same files the page takes, so nothing is loaded twice.
const load = (name) => (kept[name] ??= picture(scene(name, `${name.startsWith('top') ? (innerWidth > 700 ? '' : '-s') : innerWidth > 820 ? '' : '-t'}.avif`)).catch(() => picture(scene(name, '-s.webp'))).catch((e) => { delete kept[name]; throw e }))
const bristles = () => (kept.bristles ??= picture('/painted/strokes.webp').catch((e) => { delete kept.bristles; throw e }))
async function painted(id) {
  const name = paintingOf(id)
  if (name !== 'top') return load(name)
  const [far, close] = await Promise.all([load('top-back'), load('top-front')]), c = document.createElement('canvas'), g = c.getContext('2d')
  c.width = far.width; c.height = far.height
  g.drawImage(far, 0, 0); g.drawImage(close, 0, 0)
  return c
}

// Where a picture stands when it fills a box, as object-fit: cover does it.
const fill = (pic, box, px = 0.5, py = 0.5) => {
  const s = Math.max(box.width / pic.width, box.height / pic.height), w = pic.width * s, h = pic.height * s
  return [box.x + (box.width - w) * px, box.y + (box.height - h) * py, w, h]
}
const focus = (id) => (paintingOf(id) !== 'top' ? 0.5 : innerWidth > 820 ? 0.55 : 0.66) // as in saga.css
const whole = (pic, id) => fill(pic, { x: -innerWidth * 0.03, y: -innerHeight * 0.03, width: innerWidth * 1.06, height: innerHeight * 1.06 }, focus(id))
const onPage = (pic, id) => {
  const img = document.querySelector(`.saga [data-painting="${paintingOf(id)}"] img`)
  return img ? fill(pic, img.getBoundingClientRect(), focus(id)) : whole(pic, id)
}

// The strokes of one hand: down the picture, back and forth, then once more over the gaps.
const strokes = () => {
  const tall = innerHeight > innerWidth, rows = tall ? 10 : 7, list = []
  for (let i = 0; i < rows; i++) list.push([i % 2 ? -1 : 1, (i + 0.5) / rows, (tall ? 1.75 : 1.85) / rows, i * 0.105, i])
  for (let i = 0; i < rows - 1; i++) list.push([i % 2 ? 1 : -1, (i + 1) / rows, 1.3 / rows, 0.40 + i * 0.09, i + 2])
  const end = Math.max(...list.map((s) => s[3])) + 0.42
  return list.map(([dir, y, h, at, k]) => ({ dir, y, h, at: at / end, long: 0.42 / end, k: k % 4, turn: (((k * 37) % 11) / 11 - 0.5) * 0.10 }))
}

// The way between the painted page (2D) and the world (3D). The scene in front of the
// visitor is painted over by hand, and the painting takes its place on the page.
// The other way, the painting grows and its strokes are washed off again.
export default function Passage({ api, lit, crowned }) {
  const canvas = useRef(null)
  const [on, setOn] = useState(false)
  const [waiting, setWaiting] = useState(false)

  useImperativeHandle(api, () => {
    const c = canvas.current, g = c.getContext('2d'), mask = document.createElement('canvas'), m = mask.getContext('2d'), sheet = document.createElement('canvas')
    let pic = null, name = 'top', brush = null, hand = []
    const size = () => {
      const k = Math.min(devicePixelRatio, 1.5, 1900 / innerWidth)
      for (const [x, q] of [[c, k], [sheet, k], [mask, k * 0.5]]) { x.width = Math.round(innerWidth * q); x.height = Math.round(innerHeight * q); x.getContext('2d').setTransform(q, 0, 0, q, 0, 0) }
      const s = sheet.getContext('2d')
      s.fillStyle = NIGHT; s.fillRect(0, 0, innerWidth, innerHeight); s.drawImage(pic, ...whole(pic, name))
      hand = strokes()
    }
    const take = async (id) => { name = id; [pic, brush] = await Promise.all([painted(id), bristles()]); size() }
    const full = (x) => g.drawImage(x, 0, 0, innerWidth, innerHeight)
    const sweep = (k) => {
      m.clearRect(0, 0, innerWidth, innerHeight)
      if (k >= 1) { m.fillRect(0, 0, innerWidth, innerHeight); return }
      for (const s of hand) {
        const p = Math.min(1, Math.max(0, (k - s.at) / s.long))
        if (!p) continue
        m.save()
        m.translate(s.dir > 0 ? -innerWidth * 0.10 : innerWidth * 1.10, innerHeight * (s.y - 0.02 * s.dir))
        m.rotate(s.turn); m.scale(s.dir, 1)
        m.drawImage(brush, 0, s.k * 150, 900, 150, 0, -innerHeight * s.h * 0.5, innerWidth * 1.95 * out(p), innerHeight * s.h)
        m.restore()
      }
    }
    const run = (ms, draw) => new Promise((done) => {
      if (isStill()) { draw(1); done(); return }
      const t0 = performance.now()
      const step = () => { const k = Math.min(1, (performance.now() - t0) / ms); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, innerWidth, innerHeight); draw(k); if (k < 1 && !document.hidden) requestAnimationFrame(step); else if (k < 1) setTimeout(step, 100); else done() }
      step()
    })
    const between = (from, to, k) => from.map((x, i) => x + (to[i] - x) * k)
    return {
      // The world is painted over.
      async cover(id) { await take(id); setOn(true); await run(2300, (k) => { sweep(k); full(mask); g.globalCompositeOperation = 'source-in'; full(sheet) }) },
      // The painting goes to its place on the page.
      async settle(id) { const a = whole(pic, id), b = onPage(pic, id); await run(1300, (k) => { const e = ease(k); g.globalAlpha = 1 - e; g.fillStyle = NIGHT; g.fillRect(0, 0, innerWidth, innerHeight); g.globalAlpha = 1; g.drawImage(pic, ...between(a, b, e)) }); setOn(false) },
      // The painting leaves the page and fills the view.
      async lift(id) { await take(id); const a = onPage(pic, id), b = whole(pic, id), light = paintingOf(id) === 'beacon' && document.querySelector('.hologram[data-on]'), at = light && light.getBoundingClientRect(); setOn(true); await run(1300, (k) => { const e = ease(k); g.globalAlpha = e; g.fillStyle = NIGHT; g.fillRect(0, 0, innerWidth, innerHeight); g.globalAlpha = 1; g.drawImage(pic, ...between(a, b, e)); if (light && k < 0.5) { g.globalAlpha = 1 - k * 2; g.drawImage(light, at.x, at.y, at.width, at.height) } }) }, // the light over the beacon goes out
      wait: (is) => setWaiting(is),
      // The paint is washed off, and the world is behind it.
      async wash() { setWaiting(false); await run(2300, (k) => { full(sheet); sweep(k); g.globalCompositeOperation = 'destination-out'; full(mask) }); setOn(false) },
      hide() { setWaiting(false); setOn(false) },
      place: (id) => document.querySelector(`.saga [data-painting="${paintingOf(id)}"]`),
    }
  }, [])

  useEffect(() => { document.documentElement.classList.toggle('turning', on) }, [on])

  return (
    <div className={`passage${on ? ' on' : ''}${waiting ? ' waiting' : ''}`} aria-hidden={!waiting}>
      <canvas ref={canvas} />
      {waiting && <div className="loader"><Forging lit={lit} crowned={crowned} /></div>}
    </div>
  )
}
