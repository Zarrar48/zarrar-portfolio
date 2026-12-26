import { useCallback, useEffect, useRef, useState } from 'react'
import Atlas from './Atlas'
import Flip from './Flip'
import Mark from './Mark'
import { marks } from '../data/marks'
import { place, places } from '../data/route'
import { useQuiet } from '../sound'
import { flyTo, setBack, stopY, travel, useBack } from '../hooks'

export default function Nav({ stop, seen, world, onEnter, onScroll, onFly, onFlip }) {
  const [map, setMap] = useState(false)
  const back = useBack()
  const quiet = useQuiet()
  const close = useCallback(() => setMap(false), [])
  const go = (e, id) => { e.preventDefault(); flyTo(id) }

  return (
    <>
      <header className="nav">
        <a className="me" href="#top" onClick={(e) => go(e, 'top')}><img src="/emblem-s.svg" width="96" height="96" alt="" /><span className="named">Zarrar</span></a>
        <button type="button" className="link scroll" onClick={onScroll} aria-haspopup="dialog" aria-label="Resume"><Mark of="scroll" size={22} /><span className="called">Resume</span></button>
        <a className="link ask-raven" href="#guide" onClick={(e) => go(e, 'guide')} aria-label="Ask the raven"><Mark of="guide" size={22} /><span className="called">Ask<span className="long"> the raven</span></span></a>
        <button type="button" className={`link sound${quiet ? ' off' : ''}`} popoverTarget="tuning" aria-label="Settings: sound and graphics" title="Sound and graphics"><Mark of="horn" size={24} /><svg className="waves" viewBox="0 0 12 24" aria-hidden="true">{quiet ? <path d="M2 8l8 8M10 8l-8 8" /> : <path d="M2 9c1.500 2 1.500 4 0 6M6 6c3 4 3 8 0 12" />}</svg><span className="called long">Settings</span></button>
        {onFly && <button type="button" className="link fly" onClick={onFly} aria-label="Fly over everything" title="Fly over everything"><Mark of="wing" size={24} /><span className="called">Fly</span></button>}
        <Flip to="2d" onFlip={onFlip} />
        <button type="button" className="btn small" onClick={() => setMap(true)} aria-haspopup="dialog" aria-label="Map"><Mark of="tree" size={22} /><span className="chart">Map</span></button>
      </header>
      <Rail stop={stop} />
      {back && (
        <div className="back" style={{ '--tint': place[back.from]?.tint ?? '#9fd8c4' }}>
          {back.from === 'sky'
            ? <button type="button" onClick={onFly}><Mark of="wing" size={24} />Fly on</button>
            : <button type="button" onClick={() => { const { y } = back; setBack(null); travel(y) }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4l-8 8 8 8" /></svg><Mark of={back.from} size={22} />Back to {place[back.from].myth}</button>}
          <button type="button" aria-label="Stay here" onClick={() => setBack(null)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
        </div>
      )}
      <Atlas open={map} stop={stop} seen={seen} world={world} onClose={close} onEnter={onEnter} onFly={onFly} />
    </>
  )
}

// The scrollbar: a root of the tree with a notch for every place, and a rune
// stone that shows where you are. Drag it, or press a notch.
function Rail({ stop }) {
  const rail = useRef(null)
  const stone = useRef(null)
  const tops = useRef([0, 1]) // where every place is on the page, 0 to 1
  const drag = useRef(null)
  const here = places.findIndex((p) => stop >= p.from && stop <= p.to)
  const max = () => Math.max(1, document.documentElement.scrollHeight - innerHeight)

  // The notches stand at even distances, however long a place is.
  const place = useCallback(() => {
    const list = tops.current, page = scrollY / max(), i = Math.max(0, Math.min(list.length - 2, list.findLastIndex((t) => t <= page))), part = Math.min(1, (i + Math.min(1, (page - list[i]) / Math.max(1e-4, list[i + 1] - list[i]))) / (list.length - 1))
    if (!stone.current) return
    stone.current.style.setProperty('--at', part.toFixed(5))
    stone.current.setAttribute('aria-valuenow', Math.round(part * 100))
  }, [])
  useEffect(() => {
    const measure = () => { tops.current = places.map((p) => stopY(document.getElementById(p.id)) / max()); place() }
    const watch = new ResizeObserver(measure)
    watch.observe(document.body)
    addEventListener('scroll', place, { passive: true })
    return () => { watch.disconnect(); removeEventListener('scroll', place) }
  }, [place])

  // On a trip the names of the rail close. They open again when the pointer comes back.
  useEffect(() => {
    const spend = (e) => { if (e.detail) rail.current?.classList.add('spent') }
    addEventListener('cross', spend)
    return () => removeEventListener('cross', spend)
  }, [])

  const down = (e) => { drag.current = e.clientY - e.currentTarget.getBoundingClientRect().top - e.currentTarget.offsetHeight / 2; e.currentTarget.setPointerCapture(e.pointerId); rail.current.classList.add('held') }
  const move = (e) => {
    if (drag.current === null) return
    const box = rail.current.querySelector('.line').getBoundingClientRect(), list = tops.current
    const at = Math.max(0, Math.min(1, (e.clientY - drag.current - box.top) / box.height)) * (list.length - 1), i = Math.min(list.length - 2, Math.floor(at))
    scrollTo({ top: (list[i] + (list[i + 1] - list[i]) * (at - i)) * max(), behavior: 'instant' })
  }
  const up = () => { drag.current = null; rail.current.classList.remove('held') }
  const keys = (e) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const stops = [...document.querySelectorAll('[data-stop]')]
    travel(stopY(stops[Math.max(0, Math.min(stops.length - 1, stop + step))]))
  }

  return (
    <nav className="rail" ref={rail} aria-label="Places" onPointerLeave={(e) => e.currentTarget.classList.remove('spent')}>
      <div className="line">
        <svg viewBox="0 0 12 1000" preserveAspectRatio="none" aria-hidden="true"><path d="M6 0C9 90 3 170 6 260S9 420 6 520 3 690 6 780s3 150 0 220" /></svg>
        {places.map((p, i) => (
          <a key={p.id} href={`#${p.id}`} className={i === here ? 'on' : ''} style={{ '--at': i / (places.length - 1), '--tint': p.tint }} aria-current={i === here ? 'location' : undefined} onClick={(e) => { e.preventDefault(); rail.current.classList.add('spent'); flyTo(p.id) }}><span><Mark of={p.id} size={20} />{p.myth}<em>{p.name}</em></span><i /></a>
        ))}
        <button type="button" ref={stone} className="stone" style={{ '--tint': places[here].tint }} role="scrollbar" aria-controls="root" aria-label="Scroll" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={keys}><svg viewBox="0 0 24 34" aria-hidden="true"><path className="s-body" d="M12 1 22 9v16l-10 8L2 25V9z" /><path className="s-rune" transform="translate(4 9) scale(.5)" d={marks[places[here].id]} /></svg></button>
      </div>
    </nav>
  )
}
