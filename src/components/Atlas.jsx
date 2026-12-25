import { useEffect, useRef, useState } from 'react'
import Mark from './Mark'
import Platform from './Platform'
import { place, places } from '../data/route'
import { projects } from '../data/projects'
import { jobs, links, services, skills } from '../data/profile'
import { flyTo, isStill, setBack, stopY } from '../hooks'

// What the card of each place says, and the smaller places in it.
const about = {
  top: { text: 'Where the journey starts, at the feet of the king.' },
  services: { text: 'What I can build for you.', parts: services.map((s, i) => [i ? `services-${i + 1}` : 'services', s.name]) },
  skills: { text: 'Every tool I work with, as a piece of armour.', parts: skills.map((s, i) => [i ? `skills-${i + 1}` : 'skills', s.name]) },
  experience: { text: 'Four jobs, four halls along one road.', parts: jobs.map((j, i) => [i ? `experience-${i + 1}` : 'experience', j.company]) },
  guide: { text: 'Ask about a project, a skill or a job.' },
  contact: { text: 'Email, profiles and the resume.' },
  ...Object.fromEntries(projects.map((p) => [p.id, { text: p.summary, project: true }])),
}

// The map: the World Tree in 3D. Every place has a small sign, an ordinary button that
// the running world moves along with the tree. Its name shows when the pointer is on it.
export default function Atlas({ open, stop, seen, world, onClose, onEnter, onFly }) {
  const dialog = useRef(null)
  const field = useRef(null)
  const pins = useRef({})
  const fingers = useRef(new Map())
  const spin = useRef({ far: 0, speed: 0, t: 0 })
  const go = useRef(null)
  const [tour, setTour] = useState(-1) // the raven shows the way: which place it is at
  const [pick, setPick] = useState(null)
  const [over, setOver] = useState(null) // the place under the pointer, sign or building
  const hover = (id) => { if (id === over) return; setOver(id); world.current?.overMap(id) }
  const [leaving, setLeaving] = useState(false)
  const here = places.find((p) => stop >= p.from && stop <= p.to) ?? places[0]
  const flat = open && !world.current

  useEffect(() => {
    const d = dialog.current
    if (!open) { if (d.open) d.close(); return }
    if (!d.open) d.showModal()
    // The names follow their places, and make room for each other.
    const all = new Map()
    let wide = 0
    world.current?.openMap((id, x, y, near, W, H, under) => {
      const el = pins.current[id]
      if (!el) return
      const tall = W < H && W < 620
      if (wide !== W) { wide = W; all.clear() }
      let q = all.get(id)
      if (!q) { el.classList.toggle('slim', tall); q = { w: el.offsetWidth, h: el.offsetHeight, dx: 0, dy: 0 }; all.set(id, q) }
      Object.assign(q, { el, near, x, y: under ? y : y - q.h, px: x, py: under ? y : y - q.h })
      if (id !== places.at(-1).id) return
      const list = [...all.values()], top = tall ? 70 : W < 900 ? 96 : 78, foot = H - (W < 700 ? 122 : 76)
      for (let n = 0; n < 7; n++) {
        for (const p of list) { p.px = Math.max(p.w / 2 + 6, Math.min(W - p.w / 2 - 6, p.px)); p.py = Math.max(top, Math.min(foot - p.h, p.py)) }
        for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
          const p = list[i], r = list[j], ox = (p.w + r.w) / 2 + 6 - Math.abs(p.px - r.px), oy = (p.h + r.h) / 2 + 5 - Math.abs(p.py + p.h / 2 - r.py - r.h / 2)
          if (ox <= 0 || oy <= 0) continue
          if (oy <= ox) { const k = (p.py + p.h / 2 < r.py + r.h / 2 ? -1 : 1) * oy * 0.5; p.py += k; r.py -= k } else { const k = (p.px < r.px ? -1 : 1) * ox * 0.5; p.px += k; r.px -= k }
        }
      }
      for (const p of list) {
        const k = p.on ? 0.14 : 1
        p.dx += (p.px - p.x - p.dx) * k; p.dy += (p.py - p.y - p.dy) * k; p.on = true
        p.el.style.transform = `translate(${(p.x + p.dx - p.w / 2).toFixed(1)}px, ${(p.y + p.dy).toFixed(1)}px)`
        p.el.style.opacity = p.near < -4.5 ? 0.8 : 1
        p.el.style.zIndex = Math.round(p.near * 10) + 200
        // The name stays on the screen.
        const c = p.x + p.dx, shift = Math.round(Math.max(0, 128 - c) - Math.max(0, c + 128 - W)), low = p.y + p.dy < top + 58
        if (shift !== p.shift) { p.shift = shift; p.el.style.setProperty('--shift', `${shift}px`) }
        if (low !== p.low) { p.low = low; p.el.classList.toggle('low', low) }
      }
    })
  }, [open, world])

  const leave = (id, then) => {
    if (leaving) return
    setLeaving(true)
    setPick(null)
    const el = id && document.getElementById(id)
    if (id) setBack(null)
    world.current?.closeMap(el ? stopY(el) : undefined)
    setTimeout(() => {
      setLeaving(false)
      onClose()
      if (el) { if (flat) flyTo(id); el.tabIndex = -1; el.focus({ preventScroll: true }) }
      then?.()
    }, isStill() || flat ? 0 : 560)
  }

  const choose = (id) => {
    if (spin.current.far > 6) return // that was a drag
    setTour(-1)
    if (flat || pick === id) { leave(id); return }
    setPick(id)
    world.current?.pickMap(id)
    setTimeout(() => go.current?.focus({ preventScroll: true }), 40)
  }
  const free = () => { setTour(-1); setPick(null); world.current?.pickMap(null) }
  const zoom = (by) => world.current?.zoomMap(by)

  // The raven flies from place to place until somebody takes over.
  useEffect(() => {
    if (tour < 0) return undefined
    const next = places[tour]
    // Follows the tour, one place at a time.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPick(next?.id ?? null)
    world.current?.pickMap(next?.id ?? null)
    const t = setTimeout(() => setTour(next && tour + 1 < places.length ? tour + 1 : -2), next ? 5200 : 0)
    return () => clearTimeout(t)
  }, [tour, world])
  useEffect(() => {
    if (tour !== -2) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPick(null)
    world.current?.pickMap(null)
  }, [tour, world])

  // Turn the tree by dragging, come closer with the wheel or two fingers.
  useEffect(() => {
    const box = field.current
    if (!open || !box) return undefined
    const wheel = (e) => { e.preventDefault(); world.current?.zoomMap(Math.exp(Math.max(-120, Math.min(120, e.deltaY)) * 0.0011)) }
    const d = dialog.current
    d.addEventListener('wheel', wheel, { passive: false })
    return () => d.removeEventListener('wheel', wheel)
  }, [open, world])
  const down = (e) => { if (!fingers.current.size) Object.assign(spin.current, { far: 0, speed: 0, t: e.timeStamp }); fingers.current.set(e.pointerId, [e.clientX, e.clientY]) }
  const move = (e) => {
    const all = fingers.current, was = all.get(e.pointerId)
    if (!was) { if (e.pointerType !== 'touch' && e.target === field.current && !pick) hover(world.current?.underMap(e.clientX, e.clientY) ?? null); return }
    const dx = e.clientX - was[0], dy = e.clientY - was[1], s = spin.current
    s.far += Math.hypot(dx, dy)
    if (s.far > 6 && !field.current.hasPointerCapture(e.pointerId)) field.current.setPointerCapture(e.pointerId)
    if (all.size === 2) {
      const other = [...all].find(([id]) => id !== e.pointerId)[1]
      const a = Math.hypot(was[0] - other[0], was[1] - other[1]), b = Math.hypot(e.clientX - other[0], e.clientY - other[1])
      if (b > 0) world.current?.zoomMap(a / b)
    } else {
      world.current?.turnMap(dx, dy)
      s.speed = s.speed * 0.6 + ((-dx * 0.006) / Math.max(0.008, (e.timeStamp - s.t) / 1000)) * 0.4
    }
    s.t = e.timeStamp
    all.set(e.pointerId, [e.clientX, e.clientY])
  }
  const up = (e) => {
    if (!fingers.current.delete(e.pointerId) || fingers.current.size) return
    const s = spin.current
    if (s.far <= 6) { if (e.target !== field.current) return; if (pick) { free(); return } const id = world.current?.underMap(e.clientX, e.clientY); if (id) choose(id); else world.current?.shakeMap() } else world.current?.turnMap(e.timeStamp - s.t < 80 ? s.speed : 0, 0, true)
  }
  const keys = (e) => {
    if (e.key === 'Enter' || e.key === ' ') spin.current.far = 0
    const by = { ArrowLeft: [36, 0], ArrowRight: [-36, 0], ArrowUp: [0, 24], ArrowDown: [0, -24] }[e.key]
    if (by) { e.preventDefault(); world.current?.turnMap(...by) }
    if (e.key === '+' || e.key === '=') zoom(0.85)
    if (e.key === '-') zoom(1.18)
  }
  const card = pick && about[pick]

  return (
    <dialog ref={dialog} className={`atlas${flat ? ' flat' : ''}${leaving ? ' leaving' : ''}${pick ? ' picked' : ''}`} aria-label="Map of the portfolio" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={keys} onCancel={(e) => { e.preventDefault(); if (pick) free(); else leave() }}>
      {open && (
        <>
          <div ref={field} className={`atlas-field${over && !pick ? ' found' : ''}`} />
          <div className="atlas-bar">
            <p><Mark of="tree" size={34} /><b>The World Tree</b><span>{flat ? 'Pick a place to go there.' : 'Turn the tree, come closer, pick a place.'}</span></p>
            <button type="button" className="round" onClick={() => leave()} aria-label="Close the map"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button>
          </div>
          <ul className="pins">
            {places.map((p) => (
              <li key={p.id} ref={(el) => { pins.current[p.id] = el }} style={{ '--tint': p.tint }}>
                <button type="button" className={`pin${p.id === here.id ? ' here' : ''}${seen.includes(p.id) ? ' been' : ''}${p.id === pick ? ' on' : ''}${p.id === over && !pick ? ' over' : ''}`} aria-current={p.id === here.id ? 'location' : undefined} aria-description={seen.includes(p.id) ? 'visited' : undefined} onClick={() => choose(p.id)} onPointerEnter={(e) => e.pointerType !== 'touch' && hover(p.id)} onPointerLeave={() => hover(null)}>
                  <Mark of={p.id} size={24} /><span className="tag"><b>{p.myth}</b><span>{p.name}</span></span>
                </button>
              </li>
            ))}
          </ul>
          {card && (
            <div className="atlas-card" key={pick} style={{ '--tint': place[pick].tint }} role="group" aria-label={place[pick].name}>
              <Mark of={pick} size={44} />
              <h2>{place[pick].myth}</h2>
              <p className="atlas-name">{place[pick].name}{tour >= 0 && <span>{tour + 1} of {places.length}</span>}</p>
              <p>{card.text}</p>
              {card.parts && <ul>{card.parts.map(([id, name]) => <li key={id}><button type="button" className="link" onClick={() => leave(id)}>{name}</button></li>)}</ul>}
              <div className="actions">
                <button ref={go} type="button" className="btn solid" onClick={() => leave(pick)}>Go to {place[pick].myth}</button>
                {card.project && <button type="button" className="btn" onClick={() => leave(pick, () => setTimeout(() => onEnter(pick), isStill() ? 0 : 2300))}>Step inside</button>}
              </div>
            </div>
          )}
          {!flat && (
            <div className="atlas-tools">
              <button type="button" className="round" aria-label="Closer" onClick={() => zoom(0.75)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16" /></svg></button>
              <button type="button" className="round" aria-label="Further away" onClick={() => zoom(1.33)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16" /></svg></button>
              <button type="button" className="btn small" aria-pressed={tour >= 0} onClick={() => (tour >= 0 ? free() : setTour(0))}><Mark of="guide" size={22} />{tour >= 0 ? 'Stop here' : 'Follow the raven'}</button>
              {onFly && !pick && <button type="button" className="btn small fly" onClick={() => leave(null, () => setTimeout(onFly, 1700))}><Mark of="wing" size={22} />Fly yourself</button>}
            </div>
          )}
          {!pick && (
            <div className="atlas-foot">
              <ul aria-label="My profiles">{links.platforms.map((p) => <li key={p.name}><a className="round" href={p.url} target="_blank" rel="noreferrer" aria-label={`${p.name}, opens in a new tab`}><Platform of={p} size={21} /><span aria-hidden="true">{p.name}</span></a></li>)}</ul>
              <span className="count">{seen.length} of {places.length} places visited</span>
            </div>
          )}
        </>
      )}
    </dialog>
  )
}
