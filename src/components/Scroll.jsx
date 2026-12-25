import { useEffect, useRef, useState } from 'react'
import { jobs, links, skills } from '../data/profile'
import { projects } from '../data/projects'
import { isStill } from '../hooks'
import { sound } from '../sound'
import Mark from './Mark'

const Part = ({ of, children }) => <h3><Mark of={of} size={26} />{children}</h3>

// The resume as an old scroll: it unrolls to be read, and the raven can bring it.
export default function Scroll({ onClose, onSend, onReady }) {
  const dialog = useRef(null)
  const [away, setAway] = useState(false)

  useEffect(() => {
    const box = dialog.current
    box.showModal()
    sound.play('parchment', 1.2)
    onReady()
    return () => { if (box.open) box.close() }
    // Opens once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // It rolls itself up before it goes.
  const roll = (then) => {
    if (away) return
    setAway(true)
    sound.play('parchment', 0.6)
    setTimeout(then, isStill() ? 0 : 620)
  }

  return (
    <dialog ref={dialog} className={`scroll-box${away ? ' away' : ''}`} aria-label="Resume of Muhammad Zarrar Shabbir" onCancel={(e) => { e.preventDefault(); roll(onClose) }} onClick={(e) => e.target === e.currentTarget && roll(onClose)}>
      <div className="paper">
        <div className="rod" aria-hidden="true" />
        <div className="sheet" tabIndex={0} role="document">
          <header>
            <img src="/me.webp" width="720" height="900" alt="Muhammad Zarrar Shabbir" />
            <div>
              <h2>Muhammad Zarrar Shabbir</h2>
              <p className="what">Full-stack .NET and React developer, team lead</p>
              <p><a href={`mailto:${links.email}`}>{links.email}</a> <a href={`tel:${links.phone.replace(/ /g, '')}`}>{links.phone}</a></p>
              <p>{links.platforms.map((p) => <a key={p.name} href={p.url} target="_blank" rel="noreferrer">{p.name}</a>)}</p>
              <p>Sargodha, Pakistan. Works remotely.</p>
            </div>
          </header>
          <p className="intro">I design, build and run business software from end to end: the database, the API, the interface and the servers it runs on. As team lead I review what goes into the product, and build features alongside the team.</p>

          <Part of="experience">Experience</Part>
          {jobs.map((j) => (
            <section key={j.company}>
              <h4>{j.role}<span>{j.dates}</span></h4>
              <p className="at">{j.company}</p>
              <ul>{j.points.map((p) => <li key={p}>{p}</li>)}</ul>
            </section>
          ))}

          <Part of="tree">Projects</Part>
          <dl>{projects.map((p) => <div key={p.id}><dt><Mark of={p.id} size={22} />{p.name}</dt><dd>{p.summary}</dd></div>)}</dl>

          <Part of="skills">Skills</Part>
          <dl>{skills.map((s) => <div key={s.name}><dt>{s.name}</dt><dd>{s.tools.map(([n]) => n).join(', ')}</dd></div>)}</dl>
        </div>
        <div className="rod low" aria-hidden="true" />
      </div>
      <div className="scroll-acts">
        <button type="button" className="btn solid" autoFocus onClick={() => roll(onSend)}><Mark of="guide" size={24} />Send it by raven</button>
        <a className="btn" href={links.resume} download>Download the PDF</a>
        <button type="button" className="btn" onClick={() => roll(onClose)}>Roll it up</button>
      </div>
    </dialog>
  )
}

// A short word when the raven has been here.
export function Landed({ onClose }) {
  useEffect(() => { const t = setTimeout(onClose, 9000); return () => clearTimeout(t) }, [onClose])
  return (
    <div className="landed" role="status">
      <Mark of="scroll" size={34} />
      <p><b>Your scroll has landed.</b><span>The resume is in your downloads. <a href={links.resume} target="_blank" rel="noreferrer">Open it here</a></span></p>
      <button type="button" className="round" aria-label="Close" onClick={onClose}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
    </div>
  )
}
