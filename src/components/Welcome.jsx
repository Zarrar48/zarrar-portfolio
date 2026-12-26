import { useEffect, useRef, useState } from 'react'
import Flip from './Flip'
import Mark from './Mark'
import { marks } from '../data/marks'
import { projects } from '../data/projects'
import { inRunes } from '../data/runes'
import { useKey } from '../hooks'
import { sound } from '../sound'

const LAST = projects.length
// The full name in runes, with a mark between the words.
const runes = ['Muhammad', 'Zarrar', 'Shabbir'].flatMap((word) => [...inRunes(word).row.map(([d]) => d), 'M6 7v3M6 15v3'])
const spots = projects.map((_, i) => (i + 0.5) / LAST)
// The root goes right through every stone: its height at each of them, and at both ends.
const heights = [18, 24, 12, 25, 13, 26, 14, 25, 12, 22, 16]
const nodes = heights.map((y, i) => [i === 0 ? 0 : i > LAST ? 1000 : spots[i - 1] * 1000, y])
const root = nodes.reduce((d, [x, y], i) => { if (!i) return `M${x} ${y}`; const [a, b] = nodes[i - 1], m = (a + x) / 2; return `${d}C${m.toFixed(1)} ${b} ${m.toFixed(1)} ${y} ${x.toFixed(1)} ${y}` }, '')
const Root = () => <svg className="root" viewBox="0 0 1000 40" preserveAspectRatio="none"><path d={root} /></svg>

// A ring of runes, before the king can be seen: the name lights up in it rune by
// rune, and it opens like a gate when he is there. Every rune is a layer of its own,
// so the graphics card keeps it moving while the page is busy loading.
// The World Tree grows inside: with part (0 to 1) as far as that, and else by itself.
export function Ring({ part }) {
  return (
    <div className="ring" aria-hidden="true">
      <img src="/emblem.svg" width="96" height="96" alt="" style={part === undefined ? undefined : { clipPath: `circle(${Math.round(16 + part * 60)}% at 50% 64%)` }} />
      <div>{runes.map((d, i) => <span key={i} style={{ rotate: `${(i * 360) / runes.length}deg` }}><svg viewBox="-3 -3 18 30" style={{ animationDelay: `${100 + i * 48}ms` }}><path d={d} /></svg></span>)}</div>
    </div>
  )
}

// The nine marks on the root of the tree. Fire runs along it: to a mark at the moment
// that one is lit, and then slowly on, towards the one that is being made.
// part: how much of the world is there, from 0 to 1.
export function Forging({ part }) {
  const crowned = part >= 1 ? LAST : Math.min(LAST - 1, Math.floor(part * LAST)), lit = part > 0
  const next = projects[Math.min(crowned, LAST - 1)]
  const [reached, setReached] = useState(0)
  const onward = reached === crowned && lit
  const burn = crowned >= LAST ? 1.03 : (crowned ? spots[crowned - 1] : 0) + (onward ? (crowned ? 0.7 : 0.35) / LAST : 0)

  return (
    <div className="loader" role="progressbar" aria-label="Loading the 3D world" aria-valuenow={Math.round(part * 100)} aria-valuemin="0" aria-valuemax="100">
      <div className={`forging${crowned >= LAST ? ' whole' : ''}`} style={{ '--burn': burn }} aria-hidden="true">
        <Root />
        <div className={`blaze${onward ? ' onward' : ''}`} onTransitionEnd={(e) => e.target === e.currentTarget && setReached(crowned)}><div><Root /></div></div>
        {projects.map((p, i) => (
          <span key={p.id} className={i < crowned ? 'on' : i === crowned && lit ? 'next' : ''} style={{ '--tint': p.color }}>
            <svg viewBox="0 0 32 32" className="mark"><path d={marks[p.id]} /><path className="cut" pathLength="1" d={marks[p.id]} /></svg>
            <i style={{ '--y': heights[i + 1] }} />
          </span>
        ))}
      </div>
      <p className="making" key={lit ? crowned : 'first'}>{!lit ? 'The king is sleeping' : crowned >= LAST ? 'The king wakes' : <>Lighting <b style={{ '--tint': next.color }}>{next.myth}</b><span> {next.name}</span></>}</p>
    </div>
  )
}

// First the ring and the root, until everything is loaded. Then the ring opens like a gate: the king sleeps
// on his throne before the black hole. The points of his crown fly home, and he wakes up.
export default function Welcome({ stage, lit, part, onEnter, onScroll, onFlip }) {
  const button = useRef(null)
  const ready = stage === 'ready'
  useEffect(() => {
    if (!ready) return undefined
    button.current?.focus({ preventScroll: true })
    // Scrolling or swiping up enters too.
    let from = null
    const wheel = (e) => e.deltaY > 8 && onEnter()
    const start = (e) => { from = e.touches[0].clientY }
    const move = (e) => from !== null && from - e.touches[0].clientY > 46 && onEnter()
    addEventListener('wheel', wheel, { passive: true })
    addEventListener('touchstart', start, { passive: true })
    addEventListener('touchmove', move, { passive: true })
    return () => {
      removeEventListener('wheel', wheel)
      removeEventListener('touchstart', start)
      removeEventListener('touchmove', move)
    }
  }, [ready, onEnter])
  useKey('ArrowDown', onEnter, ready)

  return (
    <div className={`welcome ${stage}${lit ? ' lit' : ''}`} inert={stage === 'inside'}>
      <Ring part={part} />
      <Forging part={part} />
      <div className="hurry"><span>In a hurry?</span><Flip to="2d" onFlip={onFlip} plate /></div>
      <div className="hello">
        <h1><span>Muhammad</span> <span>Zarrar</span> <span>Shabbir</span></h1>
        <p className="what">Full-stack .NET and React developer</p>
        <div className="doors">
          <button ref={button} type="button" className="btn solid enter" onPointerDown={() => sound.poise()} onClick={onEnter}>Enter the realms</button>
          <button type="button" className="btn" onClick={onScroll}><Mark of="scroll" size={22} />Unroll the resume</button>
        </div>
      </div>
    </div>
  )
}
