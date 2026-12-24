import { useEffect, useRef } from 'react'
import { links } from '../data/profile'
import { useKey } from '../hooks'

const rings = [[92, '#f6f1e4'], [71, '#e8553c'], [50, '#2f6bf2'], [29, '#12a08c']]

export default function Welcome({ stage, progress, onEnter }) {
  const button = useRef(null)
  const ready = stage === 'ready'
  const percent = Math.round(progress.part * 100)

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
    <div className={`welcome ${stage}`} inert={stage === 'inside'}>
      <div className="loader" role="progressbar" aria-label="Building the worlds" aria-valuenow={percent} aria-valuemin="0" aria-valuemax="100">
        <svg viewBox="0 0 200 200" aria-hidden="true">
          {rings.map(([r, c], i) => {
            const part = Math.min(1, Math.max(0, progress.part * 4 - (3 - i)))
            return <circle key={r} cx="100" cy="100" r={r - 10} stroke={c} pathLength="1" strokeDasharray={`${part} 1`} />
          })}
        </svg>
        <p className="count" style={{ fontStretch: `${50 + percent}%` }}>{percent}</p>
        <p className="making">{progress.name ? `Built ${progress.name}` : 'Warming up the sun'}</p>
      </div>
      <div className="hello">
        <p className="hi">Welcome to the worlds of</p>
        <h1>
          <span>Muhammad</span>
          <span>Zarrar</span>
          <span>Shabbir</span>
        </h1>
        <p className="what">Full-stack .NET and React developer</p>
        <button ref={button} type="button" className="enter" onClick={onEnter}><i aria-hidden="true" />Enter</button>
        <a className="skip-cv" href={links.resume} target="_blank" rel="noreferrer">Just want the resume? Open the PDF</a>
      </div>
    </div>
  )
}
