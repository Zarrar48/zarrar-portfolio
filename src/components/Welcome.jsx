import { useEffect, useRef } from 'react'
import Mark from './Mark'
import { projects } from '../data/projects'
import { useKey } from '../hooks'

// While the realms load, the king sleeps and their seven marks light up one by
// one. When all of them burn, the king wakes up.
export default function Welcome({ stage, lit, progress, onEnter, onScroll }) {
  const button = useRef(null)
  const ready = stage === 'ready'
  const percent = Math.round(progress.part * 100)
  const names = projects.map((p) => p.name)
  const at = names.indexOf(progress.name)
  const done = progress.part > 0.97 || (progress.name && at < 0) ? names.length : Math.max(0, at)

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
      <div className="loader" role="progressbar" aria-label="Loading the portfolio" aria-valuenow={percent} aria-valuemin="0" aria-valuemax="100">
        <div className="forging" aria-hidden="true">
          {projects.map((p, i) => <span key={p.id} className={i < done ? 'on' : i === done ? 'next' : ''} style={{ '--tint': p.color }}><Mark of={p.id} size={34} /></span>)}
        </div>
        <p className="making">{progress.name && at >= 0 ? <>Lighting <b>{projects[at].myth}</b>, the realm of {progress.name}</> : percent > 80 ? 'Waking the king' : 'Welcome'}</p>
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
