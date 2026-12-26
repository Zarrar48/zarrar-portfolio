import { useEffect, useRef, useState } from 'react'
import { landing, landings } from '../data/landings'
import { jobs } from '../data/profile'
import { tales } from '../data/sayings'
import { viewing, views as sights } from '../data/views'
import { useMedia } from '../hooks'
import { sound } from '../sound'
import { phone } from '../turn'
import { tuning } from '../tuning'
import { expect, hush, pieceAt, speak, tells } from '../voice'
import Helm from './Helm'
import Mark from './Mark'

// Keys by where they are, not by what is printed on them: right, forward, up.
const way = { KeyW: [0, 1, 0], KeyS: [0, -1, 0], KeyA: [-1, 0, 0], KeyD: [1, 0, 0], ArrowUp: [0, 1, 0], ArrowDown: [0, -1, 0], Space: [0, 0, 1], ControlLeft: [0, 0, -1], ControlRight: [0, 0, -1], KeyC: [0, 0, -1] }
const views = { ArrowLeft: -1, ArrowRight: 1 }
const REACH = 58 // how far the thumb pulls for full speed
const keep = (list) => { try { sessionStorage.setItem('lit', JSON.stringify(list)) } catch { /* private window */ } }
const kept = () => { try { return (JSON.parse(sessionStorage.getItem('lit')) ?? []).filter((id) => landing[id]) } catch { return [] } }
let taught = false // they know how to fly
let watched = [] // the films they have seen
const heard = [] // what the king said on a perch
const jobOf = (id) => (id.startsWith('experience') ? jobs[Number(id.split('-')[1] ?? 1) - 1] : null)

// Where every place lies on the chart, in percent, as the king sees it from his throne: he
// sits at the foot, the World Tree stands before him, and the Bifrost leaves to the left.
const realms = landings.filter((l) => l.project), halls = landings.filter((l) => l.mark === 'experience')
const arc = [[41, 61], [44, 46], [50, 33], [58, 24], [67, 20], [76, 24], [84, 33], [90, 46], [93, 61]]
const spotOn = { skills: [64, 80], services: [57, 89], guide: [71, 89], contact: [64, 95], ...Object.fromEntries(realms.map((l, i) => [l.id, arc[i % arc.length]])), ...Object.fromEntries(halls.map((l, i) => [l.id, [47 - i * 13, i % 2 ? 79 : 83]])) }
Object.assign(spotOn, { 'view-court': [71, 78], 'view-horn': [49, 95], 'view-gate': [82, 73], 'view-ship': [86, 11], 'view-wyrm': [20, 94], 'view-well': [40, 13], 'view-crown': [66, 7.5] })
const line = (ids) => ids.map((id) => spotOn[id].join(',')).join(' ')
// The tree itself: a trunk that begins at the throne, and a bough for every realm
const bough = ([x, y], i) => `M66 ${62 - 5 * (3 - Math.abs(i - 3))} Q${66 + (x - 66) * 0.55} ${y + 15} ${x} ${y + 4}`

// The whole land on one sheet. A press on a place brings the raven there at once.
function Chart({ world, lit, near, touch, onGo, onClose }) {
  const box = useRef(null)
  const bird = useRef(null)
  const [picked, setPicked] = useState(null)
  useEffect(() => {
    const { spots } = world.current.chart(), at = world.current.airAt()
    let x = 0, y = 0, all = 0
    for (const s of spots) { const w = 1 / (0.02 + ((at.x - s.x) ** 2 + (at.z - s.z) ** 2) / s.reach ** 2) ** 1.5; x += spotOn[s.id][0] * w; y += spotOn[s.id][1] * w; all += w }
    bird.current.style.left = `${x / all}%`
    bird.current.style.top = `${y / all}%`
    box.current.focus({ preventScroll: true })
  }, [world])
  return (
    <div className="airmap" ref={box} tabIndex={-1} role="dialog" aria-label="Chart of the realm" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="airmap-sheet">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path className="airmap-tree" d={`M64 78 Q63.5 70 66 62 L66 12 ${realms.map((l, i) => bough(spotOn[l.id], i)).join(' ')}`} /><polyline points={line(['skills', ...realms.map((l) => l.id)])} /><polyline points={line(['skills', ...halls.map((l) => l.id)])} /></svg>
        <p className="airmap-name" style={{ left: '66%', top: '35%' }}>The realms</p>
        <p className="airmap-name" style={{ left: '20%', top: '70%' }}>The Bifrost</p>
        <ul>
          {landings.map((l) => (
            <li key={l.id} style={{ left: `${spotOn[l.id][0]}%`, top: `${spotOn[l.id][1]}%`, '--tint': l.tint, '--shift': `${spotOn[l.id][0] < 30 ? 46 : spotOn[l.id][0] > 76 ? -46 : 0}px` }}>
              <button type="button" className={`pin${lit.includes(l.id) ? ' been' : ''}${l.id === near ? ' on' : ''}${picked === l.id ? ' over' : ''}`} aria-label={`Go to ${l.myth}, ${l.name}`} onClick={() => (touch && picked !== l.id ? setPicked(l.id) : onGo(l.id))}>
                <Mark of={l.mark} size={24} /><span className="tag"><b>{l.myth}</b><span>{l.name}</span></span>
              </button>
            </li>
          ))}
          {sights.map((w) => (
            <li key={w.id} className="sightseeing" style={{ left: `${spotOn[w.id][0]}%`, top: `${spotOn[w.id][1]}%`, '--tint': w.tint, '--shift': `${spotOn[w.id][0] < 30 ? 46 : spotOn[w.id][0] > 76 ? -46 : 0}px` }}>
              <button type="button" className={`pin${watched.includes(w.id) ? ' been' : ''}${w.id === near ? ' on' : ''}${picked === w.id ? ' over' : ''}`} aria-label={`Go to ${w.name}`} onClick={() => (touch && picked !== w.id ? setPicked(w.id) : onGo(w.id))}>
                <Mark of="view" size={20} /><span className="tag"><b>{w.name}</b><span>{w.sit ? 'A place to sit' : 'Something to watch'}</span></span>
              </button>
            </li>
          ))}
        </ul>
        <i ref={bird} className="airmap-bird"><Mark of="guide" size={26} /></i>
      </div>
      <div className="airmap-foot">
        {picked ? <button type="button" className="btn solid" onClick={() => onGo(picked)}>Go to {landing[picked]?.myth ?? viewing[picked].name}</button> : <p>{touch ? 'Tap a place, and the raven goes there.' : 'Click a place, and the raven is there at once.'}</p>}
        <button type="button" className="btn small" onClick={onClose}>Back to the flight</button>
      </div>
    </div>
  )
}

// The land round the raven, turned the way it looks.
function drawRadar(g, size, air, { spots, ways }, lit, near) {
  const s = window.devicePixelRatio > 1 ? 2 : 1
  if (g.canvas.width !== size * s) { g.canvas.width = size * s; g.canvas.height = size * s }
  let sum = 0, all = 0
  for (const o of spots) { const w = 1 / (0.6 + (air.x - o.x) ** 2 + (air.z - o.z) ** 2) ** 1.5; sum += o.reach * w; all += w }
  const R = size / 2, k = R / ((sum / all) * 6.6), c = Math.cos(air.az), n = Math.sin(air.az)
  const at = (x, z) => { const dx = x - air.x, dz = z - air.z; return [(dx * c - dz * n) * k, (dx * n + dz * c) * k] }
  g.setTransform(s, 0, 0, s, R * s, R * s)
  g.clearRect(-R, -R, size, size)
  g.save()
  g.beginPath(); g.arc(0, 0, R - 5, 0, 7); g.clip()
  const cone = g.createRadialGradient(0, 0, 2, 0, 0, R * 0.8)
  cone.addColorStop(0, 'rgba(255, 214, 140, .34)'); cone.addColorStop(1, 'rgba(255, 214, 140, 0)')
  g.fillStyle = cone
  g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R * 0.8, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); g.fill()
  g.strokeStyle = 'rgba(214, 170, 98, .55)'; g.lineWidth = 2; g.setLineDash([5, 4])
  for (const [a, b] of ways) { g.beginPath(); g.moveTo(...at(a.x, a.z)); g.lineTo(...at(b.x, b.z)); g.stroke() }
  g.setLineDash([])
  for (const o of spots) {
    let [x, y] = at(o.x, o.z)
    const d = Math.hypot(x, y), far = d > R - 13
    if (far) { x *= (R - 13) / d; y *= (R - 13) / d }
    if (far && d > R * 2.6) continue
    const r = far ? 2.6 : o.id === near ? 6 : 4.6
    g.globalAlpha = far ? 0.65 : 1
    if (o.view) { // an open eye
      g.strokeStyle = g.fillStyle = viewing[o.id].tint
      g.lineWidth = 1.5
      g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke()
      g.beginPath(); g.arc(x, y, r * 0.35, 0, 7); g.fill()
      continue
    }
    g.fillStyle = lit.includes(o.id) ? '#ffb95e' : landing[o.id].tint
    g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.fill()
    if (o.id === near) { g.strokeStyle = '#fff1d2'; g.lineWidth = 1.5; g.stroke() }
  }
  g.globalAlpha = 1
  g.rotate(air.az + Math.PI - air.head)
  g.fillStyle = '#fff4dc'
  g.beginPath(); g.moveTo(0, -8); g.lineTo(5.5, 6); g.lineTo(0, 2.6); g.lineTo(-5.5, 6); g.fill()
  g.restore()
}

// The screen while a film runs: its name, its own music, and what the king says about it.
const BEFORE = 2.6 // seconds until he speaks
function Film({ id, touch, onCut }) {
  const [at, setAt] = useState(null)
  const { name, text, tint } = viewing[id]
  useEffect(() => {
    sound.score(id)
    const timer = setTimeout(() => { if (tuning.now.king) { setAt(-1); speak('king', tales[id], { onWord: setAt }) } }, BEFORE * 1000)
    return () => { clearTimeout(timer); hush(); sound.score() }
  }, [id])
  const now = at !== null && pieceAt(tales[id], at)
  return (
    <div className="film" style={{ '--tint': tint }} onPointerDown={onCut}>
      <i /><i />
      <p><b>{name}</b><span>{text}</span></p>
      {now && <q role="status" key={now.from}>{now.words.map((w, i) => <span key={i} className={now.from + i <= at ? 'heard' : ''}>{w} </span>)}</q>}
      <small>{touch ? 'Tap to skip' : 'Any key skips'}</small>
    </div>
  )
}

// The whole portfolio from the air. The visitor is the raven: it goes wherever they steer
// it, lights a fire at every place, and lands to read what is there.
// away: the visitor is inside of a project, and comes back to the air afterwards.
export default function Flight({ world, near: at, away, onClose, onEnter }) {
  const [near, how] = at?.split('/') ?? [null], within = how === 'in', sits = how === 'sit'
  const touch = useMedia('(pointer: coarse)'), small = useMedia(phone), tall = useMedia('(orientation: portrait)')
  const box = useRef(null)
  const pins = useRef({})
  const stick = useRef(null)
  const radar = useRef(null)
  const held = useRef(new Set())
  const fingers = useRef(new Map())
  const aim = useRef(null)
  const pad = useRef({ x: 0, y: 0, up: 0, fast: false, over: false }) // what the thumbs hold
  const mouse = useRef({ on: false, x: 0, y: 0 })
  const [lit, setLit] = useState(kept)
  const [moved, setMoved] = useState(() => taught)
  const [keys, setKeys] = useState(true) // the list of keys
  const [locked, setLocked] = useState(false)
  const [refused, setRefused] = useState(false) // the browser keeps the pointer to itself
  const [chart, setChart] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [said, setSaid] = useState(() => kept().length === landings.length) // all fires burn, and that was said
  const here = near && landing[near], sight = near && viewing[near], job = here && jobOf(near)
  const [film, setFilm] = useState(null) // { id, on }: what is being watched
  const [told, setTold_] = useState(-1) // which line of the job its hall is showing
  const all = lit.length === landings.length
  const now = useRef({})
  useEffect(() => { now.current = { lit, near, chart } })

  useEffect(() => {
    if (!moved || taught) return undefined
    const timer = setTimeout(() => { taught = true; setKeys(false) }, 14000)
    return () => clearTimeout(timer)
  }, [moved])

  // The mouse belongs to the flight, as in any game, until Escape gives it back.
  const grab = () => {
    if (touch || document.pointerLockElement) return
    const no = () => { if (!document.pointerLockElement) setRefused(true) }
    try { const asked = box.current.requestPointerLock?.(); if (asked?.catch) asked.catch((e) => { if (e.name !== 'InvalidStateError' && e.name !== 'NotAllowedError') { if (import.meta.env.DEV) console.warn('pointer:', e.name, e.message); no() } }); else if (!box.current.requestPointerLock) no() } catch { no() }
  }
  const steer = () => {
    let x = 0, y = 0, up = 0
    for (const k of held.current) if (way[k]) { x += way[k][0]; y += way[k][1]; up += way[k][2] }
    if (mouse.current.on) y += 1
    world.current?.steer(x, Math.max(-1, Math.min(1, y)), Math.max(-1, Math.min(1, up)), held.current.has('ShiftLeft') || held.current.has('ShiftRight'))
  }

  // The signs follow their places. Those out of sight wait at the edge of the screen,
  // but only the nearest ones, so the edge stays quiet.
  useEffect(() => {
    const far = new Map(), mid = new Map()
    const fly = () => world.current?.fly((id, x, y, behind, away, W, H) => {
      const el = pins.current[id]
      if (!el) return
      const narrow = W < 700, top = narrow ? 118 : 104, foot = H - (narrow ? 150 : 96), side = 30
      const out = behind || x < side || x > W - side || y < top || y > foot
      far.set(id, away)
      mid.set(id, out ? 1e9 : Math.hypot(x - W / 2, y - H / 2))
      if (id === landings.at(-1).id) { // the sign in the middle of the view can be chosen
        let best = null, close = 62
        if (document.pointerLockElement) for (const [k, d] of mid) if (d < close) { close = d; best = k }
        if (best !== aim.current) { for (const k of [aim.current, best]) pins.current[k]?.firstChild.classList.toggle('over', k === best); aim.current = best }
      }
      if (out) {
        if (behind) { x = W - x; y = H + 200 }
        const cx = W / 2, cy = (top + foot) / 2, dx = x - cx, dy = y - cy, k = Math.min((cx - side) / Math.abs(dx || 1), (foot - top) / 2 / Math.abs(dy || 1))
        x = cx + dx * Math.min(1, k); y = cy + dy * Math.min(1, k)
      }
      const rank = out ? [...far.values()].filter((d) => d < away).length : 0, show = id !== now.current.near && (!out || (away > 0.4 && rank < 4))
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) scale(${Math.max(0.66, Math.min(1, 1.18 - away * 0.07)).toFixed(3)})`
      el.style.opacity = show ? (out ? 0.7 : Math.max(0.55, 1.2 - away * 0.05)) : 0
      el.style.pointerEvents = show ? '' : 'none'
      el.style.zIndex = Math.round(200 - away * 10)
      el.classList.toggle('low', y < top + 70)
      const shift = Math.round(Math.max(0, 130 - x) - Math.max(0, x + 130 - W))
      el.style.setProperty('--shift', `${shift}px`)
    }, kept())
    // It may still be on its way out of a place.
    let timer = 0, frame = 0, was = 0, n = 0, land_ = null
    const start = () => { if (fly() === false) timer = setTimeout(start, 200) }
    start()
    box.current.focus({ preventScroll: true })
    const g = radar.current.getContext('2d'), size = radar.current.clientWidth
    const loop = (t) => {
      frame = requestAnimationFrame(loop)
      const dt = Math.min(0.05, (t - was) / 1000)
      was = t
      // The arrow keys turn the view. So does the edge of the screen, where the browser
      // does not let the mouse go on.
      let turn = 0, tip = 0
      for (const k of held.current) turn += views[k] ?? 0
      const m = mouse.current
      if (m.edge) { turn += m.edge[0]; tip += m.edge[1] }
      if (turn || tip) world.current?.turnAir(turn * 1.9 * dt, tip * 1.1 * dt)
      if (n++ % 2) return
      const air = world.current?.airAt()
      land_ ??= world.current?.chart()
      if (air && land_) drawRadar(g, size, air, land_, now.current.lit, now.current.near)
    }
    frame = requestAnimationFrame(loop)
    return () => { clearTimeout(timer); cancelAnimationFrame(frame) }
  }, [world])

  useEffect(() => { world.current?.selfAir(touch) }, [touch, world])

  useEffect(() => {
    if (touch) return undefined
    const change = () => { const on = document.pointerLockElement === box.current; setLocked(on); if (on) setRefused(false); else { mouse.current.on = false; held.current.clear(); world.current?.steer(0, 0, 0, false) } }
    const turn = (e) => {
      if (document.pointerLockElement !== box.current) return
      const cap = (v) => Math.max(-140, Math.min(140, v))
      world.current?.turnAir(cap(e.movementX) * 0.0026, cap(e.movementY) * 0.0021)
    }
    document.addEventListener('pointerlockchange', change)
    document.addEventListener('mousemove', turn)
    grab()
    return () => { document.removeEventListener('pointerlockchange', change); document.removeEventListener('mousemove', turn); if (document.pointerLockElement) document.exitPointerLock() }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on the way up
  }, [touch])

  // A fire is lit by flying to it.
  useEffect(() => {
    if (!near || film || !landing[near]) return undefined
    sound.place(near.startsWith('experience') ? 'experience' : near)
    if (lit.includes(near)) return undefined
    const timer = setTimeout(() => {
      world.current?.lightAir(near)
      sound.play('ignite')
      setLit((l) => { const next = l.includes(near) ? l : [...l, near]; keep(next); return next })
    }, 350)
    return () => clearTimeout(timer)
  }, [near, lit, world, film])
  useEffect(() => { if (all && !said) sound.caw(2, true) }, [all, said])

  const land = (id, then) => {
    if (leaving) return
    setLeaving(true)
    if (document.pointerLockElement) document.exitPointerLock()
    world.current?.land(id, () => { onClose(id); then?.() })
  }
  // Right into the painting, and back into the air afterwards.
  const enter = (id) => { if (document.pointerLockElement) document.exitPointerLock(); held.current.clear(); steer(); onEnter(id) }
  const fly = (id) => { setMoved(true); world.current?.flyIn(id) }
  // The film of a viewpoint. Any key, or a press, brings the raven back.
  const watch = (id) => {
    held.current.clear()
    setMoved(true)
    const began = () => setFilm({ id, on: true }), done = (seen) => { if (seen && !watched.includes(id)) watched = [...watched, id]; setFilm(null) }
    if (!world.current?.film(id, tuning.now.king ? BEFORE + tells(tales[id]) + 2.2 : 0, began, done)) return
    setFilm({ id, on: false })
    expect('king', tales[id])
  }
  // High in the crown there is no film. The music comes to the raven, and the king says his
  // line once.
  const rests = sits && Boolean(sight?.sit)
  useEffect(() => {
    if (!rests) return undefined
    sound.score(near)
    const timer = setTimeout(() => { if (tuning.now.king && !heard.includes(near)) { heard.push(near); dispatchEvent(new CustomEvent('king', { detail: tales[near] })) } }, 3200)
    return () => { clearTimeout(timer); sound.score() }
  }, [rests, near])
  // Onto a perch, and off again
  const sit = (id) => { held.current.clear(); setMoved(true); if (sits) world.current?.riseAir(); else if (world.current?.sitAir(id) && !watched.includes(id)) watched = [...watched, id] }
  const see = (id) => (viewing[id].sit || (sits && id === near) ? sit : watch)(id)
  const open = () => { if (document.pointerLockElement) document.exitPointerLock(); setChart(true) }
  const shut = () => { setChart(false); box.current.focus({ preventScroll: true }); grab() }
  const go = (id) => { shut(); setMoved(true); world.current?.jumpAir(id) }
  const choose = (id) => { setMoved(true); if (id === near) (viewing[id] ? see : land)(id); else world.current?.flyTo(id) }

  // Keys: every direction that is held counts.
  useEffect(() => {
    const down = (e) => {
      if (e.metaKey || e.altKey || leaving || away || document.querySelector('#tuning:popover-open')) return
      if (film) { e.preventDefault(); if (!e.repeat) world.current?.cut(); return }
      const k = e.code, button = e.target.closest?.('button, a')
      if (chart) { if (k === 'Escape' || k === 'KeyM') { e.preventDefault(); shut() } return }
      if (button && !locked && (k === 'Space' || k === 'Enter')) return
      if (way[k] || views[k] || k.startsWith('Shift')) {
        e.preventDefault()
        if (e.repeat) return
        held.current.add(k)
        if (way[k]) setMoved(true)
        steer()
        return
      }
      if (e.repeat) return
      if (k === 'KeyM') open()
      else if (k === 'KeyH') setKeys((on) => !on)
      else if (k === 'Escape') land(null)
      else if (k === 'Equal' || k === 'NumpadAdd') world.current?.zoomAir(0.85)
      else if (k === 'Minus' || k === 'NumpadSubtract') world.current?.zoomAir(1.18)
      else if ((k === 'Enter' || k === 'KeyE') && sight) see(near)
      else if ((k === 'Enter' || k === 'KeyE') && near) land(near)
      else if (k === 'KeyF' && sits && !sight.sit) watch(near)
      else if (k === 'KeyF' && here?.project) enter(near)
      else if (k === 'KeyF' && job) fly(near)
      else return
      e.preventDefault()
    }
    const up = (e) => { if (held.current.delete(e.code)) steer() }
    const drop = () => { held.current.clear(); mouse.current.on = false; steer() }
    // Ctrl and W together close a tab. Whoever only wants to fly down is asked first.
    const stay = (e) => { if (held.current.has('ControlLeft') || held.current.has('ControlRight')) e.preventDefault() }
    addEventListener('keydown', down)
    addEventListener('keyup', up)
    addEventListener('blur', drop)
    addEventListener('beforeunload', stay)
    return () => { removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', drop); removeEventListener('beforeunload', stay) }
  })

  useEffect(() => {
    const el = box.current, wheel = (e) => { e.preventDefault(); world.current?.zoomAir(Math.exp(Math.max(-120, Math.min(120, e.deltaY)) * 0.0011)) }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [world])

  // Which part of the work a hall is showing
  useEffect(() => {
    const tell = ({ detail: [n, k] }) => { if (within && jobs[n] === job) setTold_(k) }
    addEventListener('tell', tell)
    return () => removeEventListener('tell', tell)
  }, [within, job])
  // Back in the air after a visit
  const was = useRef(away)
  useEffect(() => { if (was.current && !away) { box.current.focus({ preventScroll: true }); grab(); sound.place(near ?? 'top') } was.current = away })

  // Faster on its own flies straight on.
  const push = (part) => {
    const p = Object.assign(pad.current, part), quick = p.fast || p.over
    world.current?.steer(p.x, quick && !p.x && !p.y ? 1 : p.y, p.up, quick)
  }
  // Mouse: a press on a sign goes there, a press anywhere else flies ahead as long as it is
  // held. Fingers: the left thumb steers, the right one looks around, two come closer.
  const press = (e) => {
    if (e.target !== e.currentTarget || leaving) return
    if (film) { world.current?.cut(); return }
    if (e.pointerType === 'mouse') {
      if (document.pointerLockElement !== box.current) { grab(); if (!refused) return }
      if (e.button === 0 && aim.current) { choose(aim.current); return }
      mouse.current.on = true
      setMoved(true)
      steer()
      return
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    const left = e.clientX < innerWidth * 0.5 && ![...fingers.current.values()].some((f) => f.left)
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, far: 0, left })
  }
  const move = (e) => {
    if (e.pointerType === 'mouse') {
      if (!refused) return
      const m = mouse.current, edge = (p, size) => (p < size * 0.10 ? p / (size * 0.10) - 1 : p > size * 0.90 ? (p - size * 0.90) / (size * 0.10) : 0)
      if (m.seen) world.current?.turnAir(e.movementX * 0.0042, e.movementY * 0.0032)
      m.seen = true
      m.edge = [edge(e.clientX, innerWidth), edge(e.clientY, innerHeight)]
      return
    }
    const f = fingers.current.get(e.pointerId)
    if (!f) return
    const dx = e.clientX - f.x, dy = e.clientY - f.y, others = [...fingers.current].filter(([id]) => id !== e.pointerId).map(([, o]) => o)
    if (!f.left && others.length && !others[0].left) { // two on the right side
      const a = Math.hypot(f.x - others[0].x, f.y - others[0].y), b = Math.hypot(e.clientX - others[0].x, e.clientY - others[0].y)
      if (a && b) world.current?.zoomAir(a / b)
    } else if (!f.left) world.current?.turnAir(dx * 0.0062, dy * 0.0048)
    f.x = e.clientX; f.y = e.clientY
    f.far = Math.max(f.far, Math.hypot(f.x - f.x0, f.y - f.y0))
    if (f.left && f.far > 7) {
      const x = (f.x - f.x0) / REACH, y = (f.y0 - f.y) / REACH, m = Math.max(1, Math.hypot(x, y)), s = stick.current
      push({ x: x / m, y: y / m, over: m > 1.7 })
      if (!moved) setMoved(true)
      s.classList.add('on')
      s.style.transform = `translate(${f.x0}px, ${f.y0}px)`
      s.style.setProperty('--x', `${((x / m) * 38).toFixed(1)}px`)
      s.style.setProperty('--y', `${((-y / m) * 38).toFixed(1)}px`)
    }
  }
  const release = (e) => {
    if (e.pointerType === 'mouse') { if (mouse.current.on) { mouse.current.on = false; steer() } return }
    const f = fingers.current.get(e.pointerId)
    if (!fingers.current.delete(e.pointerId)) return
    if (f.left) { const s = stick.current; if (s) { s.classList.remove('on'); s.style.transform = ''; s.style.setProperty('--x', '0px'); s.style.setProperty('--y', '0px') } push({ x: 0, y: 0, over: false }) }
    if (f.far <= 9 && !fingers.current.size && e.type === 'pointerup') { world.current?.flyToward(e.clientX, e.clientY); setMoved(true) }
  }
  const lifting = (up) => ({ onPointerDown: (e) => { e.currentTarget.setPointerCapture(e.pointerId); setMoved(true); push({ up }) }, onPointerUp: () => push({ up: 0 }), onPointerCancel: () => push({ up: 0 }), onContextMenu: (e) => e.preventDefault() })
  const back = (act) => () => { act(); box.current.focus({ preventScroll: true }) }
  // What the large button on a phone does here
  const act = !small ? null
    : here ? { tint: here.tint, mark: here.mark, ...(here.project ? { label: 'Enter', run: () => enter(near) } : job ? { label: within ? 'Fly out' : 'Fly in', run: back(() => fly(near)) } : { label: 'Land', run: () => land(near) }) }
      : sight ? { tint: sight.tint, mark: 'view', label: sits ? 'Fly on' : sight.sit ? 'Sit' : 'Watch', run: back(() => see(near)) } : null

  return (
    <div className={`flight${leaving ? ' leaving' : ''}${locked ? ' locked-in' : ''}${chart ? ' charting' : ''}${film || away ? ' filming' : ''}${within ? ' within' : ''}${small ? ' by-hand' : ''}`} inert={away} role="region" aria-label="Flight over the portfolio">
      <div ref={box} className="flight-field" tabIndex={-1} onPointerDown={press} onPointerMove={move} onPointerUp={release} onPointerCancel={release} onPointerLeave={() => { mouse.current.edge = null; mouse.current.seen = false }} onContextMenu={(e) => e.preventDefault()} />
      <div className="atlas-bar">
        <p><Mark of="guide" size={34} /><b>The raven&apos;s flight</b><span aria-live="polite">{all ? 'Every fire burns.' : `${lit.length} of ${landings.length} fires lit`}</span></p>
        <button type="button" className="btn small tune" popoverTarget="tuning" aria-label="Settings: sound and graphics"><Mark of="horn" size={22} /><span className="long">Settings</span></button>
        <button type="button" className="btn small" onClick={() => land(null)}>Land<span className="long"> where I was</span></button>
      </div>
      <ul className="pins">
        {landings.map((p) => (
          <li key={p.id} ref={(el) => { pins.current[p.id] = el }} style={{ '--tint': p.tint }}>
            <button type="button" className={`pin${lit.includes(p.id) ? ' been' : ''}${p.id === near ? ' on' : ''}`} aria-label={`Fly to ${p.myth}, ${p.name}`} onClick={back(() => choose(p.id))}>
              <Mark of={p.mark} size={24} /><span className="tag"><b>{p.myth}</b><span>{p.name}</span></span>
            </button>
          </li>
        ))}
        {sights.map((w) => (
          <li key={w.id} ref={(el) => { pins.current[w.id] = el }} className="sightseeing" style={{ '--tint': w.tint }}>
            <button type="button" className={`pin${watched.includes(w.id) ? ' been' : ''}${w.id === near ? ' on' : ''}`} aria-label={`Fly to ${w.name}`} onClick={back(() => choose(w.id))}>
              <Mark of="view" size={20} /><span className="tag"><b>{w.name}</b><span>{w.sit ? 'A place to sit' : 'Something to watch'}</span></span>
            </button>
          </li>
        ))}
      </ul>
      {locked && <i className="sight" aria-hidden="true" />}
      <div ref={stick} className="stick" aria-hidden="true"><i /></div>
      <button type="button" className="radar" aria-label="Open the chart" onClick={open}><canvas ref={radar} /><kbd>M</kbd></button>
      {small ? <Helm act={act} onHold={(part) => { setMoved(true); push(part) }} /> : touch ? (
        <div className="lifts">
          <button type="button" className="round" aria-label="Fly up" {...lifting(1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 15l7-7 7 7" /></svg></button>
          <button type="button" className="round" aria-label="Fly down" {...lifting(-1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7" /></svg></button>
        </div>
      ) : (
        <div className="keys">
          {keys && !chart && (
            <dl>
              <div><dt><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></dt><dd>Fly</dd></div>
              <div><dt><b>Mouse</b></dt><dd>Look around</dd></div>
              <div><dt><kbd>Space</kbd></dt><dd>Up</dd></div>
              <div><dt><kbd>Ctrl</kbd><kbd>C</kbd></dt><dd>Down</dd></div>
              <div><dt><kbd>Shift</kbd></dt><dd>Faster</dd></div>
              <div><dt><kbd>M</kbd></dt><dd>Chart, to jump anywhere</dd></div>
            </dl>
          )}
          <p>{locked ? <><kbd>Esc</kbd> frees the mouse</> : refused ? <><kbd>Esc</kbd> lands</> : 'Click the view to look around'}<span><kbd>H</kbd> {keys ? 'hides' : 'shows'} the keys</span></p>
        </div>
      )}
      <div className="flight-foot" aria-live="polite">
        {small && tall && !moved ? <p className="flight-hint turn"><svg viewBox="0 0 32 32" aria-hidden="true"><rect x="10" y="4" width="12" height="24" rx="2.5" /></svg>Turn your phone on its side to see more.</p>
          : touch && !moved && <p className="flight-hint">Left thumb flies, right thumb looks around. Tap a sign to go there.</p>}
        {all && !said ? (
          <div className="flight-card" key="all" style={{ '--tint': '#ffb35c' }}>
            <Mark of="contact" size={42} />
            <div><h2>Every fire burns.</h2><p>You have seen the whole realm. If you want something built like this, light one more.</p></div>
            <div className="actions"><button type="button" className="btn solid" onClick={() => land('contact')}>Go to the beacon</button><button type="button" className="btn" onClick={back(() => setSaid(true))}>Keep flying</button></div>
          </div>
        ) : here ? (
          <div className="flight-card" key={near} style={{ '--tint': here.tint }}>
            <Mark of={here.mark} size={42} />
            <div><h2>{here.myth}</h2><p><b>{here.name}</b><span key={told}>{within ? (job.points[told] ?? 'Fly past a light, and it shows a part of the work.') : here.text}</span></p></div>
            <div className="actions">
              <button type="button" className={`${here.project || (job && !within) ? 'btn' : 'btn solid'}${small && !here.project && !job ? ' spare' : ''}`} onClick={() => land(near)}>Land here{!touch && <kbd>E</kbd>}</button>
              {job && !small && <button type="button" className={within ? 'btn' : 'btn solid'} onClick={back(() => fly(near))}>{within ? 'Fly out' : 'Fly inside'}{!touch && <kbd>F</kbd>}</button>}
              {here.project && !small && <button type="button" className="btn solid" onClick={() => enter(near)}>Step inside{!touch && <kbd>F</kbd>}</button>}
            </div>
          </div>
        ) : sight ? (
          <div className="flight-card" key={near} style={{ '--tint': sight.tint }}>
            <Mark of="view" size={42} />
            <div><h2>{sight.name}</h2><p>{sits ? (touch ? 'Look around as long as you like. The left thumb flies on.' : 'Look around as long as you like. Any key that flies takes off again.') : sight.text}</p></div>
            <div className="actions"><button type="button" className={`${sits ? 'btn' : 'btn solid'}${small ? ' spare' : ''}`} onClick={back(() => see(near))}>{sits ? 'Fly on' : sight.sit ? 'Sit down' : 'Watch'}{!touch && <kbd>E</kbd>}</button>{sits && !sight.sit && <button type="button" className="btn" onClick={back(() => watch(near))}>Watch again{!touch && <kbd>F</kbd>}</button>}</div>
          </div>
        ) : null}
      </div>
      {film?.on && <Film key={film.id} id={film.id} touch={touch} onCut={() => world.current?.cut()} />}
      {chart && <Chart world={world} lit={lit} near={near} touch={touch} onGo={go} onClose={shut} />}
    </div>
  )
}
