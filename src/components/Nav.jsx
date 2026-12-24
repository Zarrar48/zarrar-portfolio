import { useRef, useState } from 'react'
import { projects } from '../data/projects'
import { links } from '../data/profile'
import { skies } from '../world/skies'
import { flyTo } from '../hooks'

const n = projects.length
const places = [
  { id: 'top', name: 'Start', from: 0, to: 0, sky: skies.hero },
  ...projects.map((p, i) => ({ id: p.id, name: p.name, from: 1 + i * 2, to: 2 + i * 2, sky: skies[p.id] })),
  { id: 'skills', name: 'Skills', from: 1 + n * 2, to: 1 + n * 2, sky: skies.skills },
  { id: 'experience', name: 'Experience', from: 2 + n * 2, to: 5 + n * 2, sky: skies.job[0] },
  { id: 'contact', name: 'Contact', from: 6 + n * 2, to: 99, sky: skies.contact },
]

export default function Nav({ stop }) {
  const map = useRef(null)
  const [open, setOpen] = useState(false)
  const here = places.findIndex((p) => stop >= p.from && stop <= p.to)
  const show = () => { map.current.showModal(); setOpen(true) }
  const go = (e, id) => { e.preventDefault(); map.current.close(); flyTo(id) }

  return (
    <>
      <header className="nav">
        <a className="me" href="#top" onClick={(e) => go(e, 'top')}>Zarrar</a>
        <a className="resume" href={links.resume} target="_blank" rel="noreferrer">Resume</a>
        <button type="button" className="map-button" onClick={show} aria-expanded={open}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.4" /><ellipse cx="12" cy="12" rx="10.4" ry="4.6" transform="rotate(-28 12 12)" /></svg>
          <span>Star map</span>
        </button>
      </header>

      <nav className="dots" aria-label="Places">
        {places.map((p, i) => (
          <a key={p.id} href={`#${p.id}`} className={i === here ? 'on' : ''} aria-current={i === here ? 'location' : undefined} onClick={(e) => go(e, p.id)}>
            <span>{p.name}</span><i />
          </a>
        ))}
      </nav>

      <dialog ref={map} className="map" aria-label="Star map" onClose={() => setOpen(false)} onClick={(e) => e.target === e.currentTarget && map.current.close()}>
        <div className="map-head">
          <h2>Where to?</h2>
          <button type="button" className="round" aria-label="Close the star map" onClick={() => map.current.close()}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
          </button>
        </div>
        <ol>
          {places.map((p, i) => (
            <li key={p.id} style={{ '--i': i, '--a': p.sky.glow, '--b': p.sky.low, '--c': p.sky.top }}>
              <a href={`#${p.id}`} className={i === here ? 'on' : ''} onClick={(e) => go(e, p.id)}><i />{p.name}</a>
            </li>
          ))}
        </ol>
      </dialog>
    </>
  )
}
