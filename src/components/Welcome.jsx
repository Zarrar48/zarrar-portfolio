import { useEffect, useRef } from 'react'
import Mark from './Mark'
import { marks } from '../data/marks'
import { projects } from '../data/projects'
import { inRunes } from '../data/runes'
import { useKey } from '../hooks'

const LAST = projects.length
// The full name in runes, with a mark between the words.
const runes = ['Muhammad', 'Zarrar', 'Shabbir'].flatMap((word) => [...inRunes(word).row.map(([d]) => d), 'M6 7v3M6 15v3'])
const spots = projects.map((_, i) => (i + 0.5) / LAST)

// A ring of runes, before the king can be seen. It is carved as the first parts
// arrive, and opens like a gate when he is there.
function Ring({ part }) {
  return (
    <svg className="ring" viewBox="-160 -160 320 320" aria-hidden="true">
      <circle r="150" /><circle r="102" />
      <g>{runes.map((d, i) => <path key={i} pathLength="1" d={d} transform={`rotate(${(i * 360) / runes.length}) translate(-6.600 -139) scale(1.100)`} className={i / runes.length < part ? 'on' : ''} style={{ transitionDelay: `${(i % 6) * 70}ms` }} />)}</g>
    </svg>
  )
}

// The king sleeps, and his crown lies in pieces. Every realm that is ready sends
// one piece home: its mark is carved into the root of the tree, and fire runs on
// to the next one. When all seven burn, he wakes up.
export default function Welcome({ stage, lit, progress, crowned, onEnter, onScroll }) {
  const button = useRef(null)
  const ready = stage === 'ready'
  const next = projects[Math.min(crowned, LAST - 1)]
  const burn = crowned >= LAST ? 1 : crowned ? spots[crowned - 1] + 0.2 / LAST : 0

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
      <Ring part={Math.min(1, progress.part * 9)} />
      <div className="loader" role="progressbar" aria-label="Loading the portfolio" aria-valuenow={Math.round((crowned / LAST) * 100)} aria-valuemin="0" aria-valuemax="100">
        <div className={`forging${crowned >= LAST ? ' whole' : ''}`} style={{ '--burn': burn }} aria-hidden="true">
          <svg className="root" viewBox="0 0 1000 40" preserveAspectRatio="none">
            <path d="M0 22C60 8 110 34 170 22S280 10 340 21 450 33 510 20 620 9 690 21 800 33 860 20 950 12 1000 20" />
            <path className="fire" pathLength="1" d="M0 22C60 8 110 34 170 22S280 10 340 21 450 33 510 20 620 9 690 21 800 33 860 20 950 12 1000 20" />
          </svg>
          {projects.map((p, i) => (
            <span key={p.id} className={i < crowned ? 'on' : i === crowned && lit ? 'next' : ''} style={{ '--tint': p.color }}>
              <svg viewBox="0 0 32 32" className="mark"><path d={marks[p.id]} /><path className="cut" pathLength="1" d={marks[p.id]} /></svg>
              <i />
            </span>
          ))}
        </div>
        <p className="making" key={lit ? crowned : 'first'}>{!lit ? 'The king is sleeping' : crowned >= LAST ? 'The king wakes' : <>Lighting <b style={{ '--tint': next.color }}>{next.myth}</b><span> {next.name}</span></>}</p>
      </div>
      <div className="hello">
        <h1><span>Muhammad</span> <span>Zarrar</span> <span>Shabbir</span></h1>
        <p className="what">Full-stack .NET and React developer</p>
        <div className="doors">
          <button ref={button} type="button" className="btn solid enter" onClick={onEnter}>Enter the realms</button>
          <button type="button" className="btn" onClick={onScroll}><Mark of="scroll" size={22} />Unroll the resume</button>
        </div>
      </div>
    </div>
  )
}
