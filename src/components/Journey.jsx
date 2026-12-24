import { Fragment, useState } from 'react'
import Icon from './Icon'
import Contact from './Contact'
import { projects } from '../data/projects'
import { jobs, links, skills } from '../data/profile'
import { getItems } from '../data/shots'
import { flyTo, useMedia } from '../hooks'

const Words = ({ children }) => children.split(' ').map((w, i) => <Fragment key={i}><span className="word" style={{ '--i': i }}><span>{w}</span></span>{' '}</Fragment>)

export default function Journey({ layers, onLayer, onOpen, onSkill }) {
  return (
    <main>
      <section id="top" className="stop hero" data-stop="hero">
        <div className="text reveal">
          <h2 className="big"><Words>Every project here is a world I built.</Words></h2>
          <p className="lead">I&apos;m Muhammad Zarrar Shabbir, a full-stack .NET and React developer and the team lead at Fusion Trail Solutions. Scroll to fly between seven of my projects, then look inside each one.</p>
          <div className="actions">
            <button type="button" className="btn solid" onClick={() => flyTo(projects[0].id)}>Start the flight</button>
            <a className="btn" href={`mailto:${links.email}`}>Email me</a>
          </div>
        </div>
      </section>

      {projects.map((p, i) => (
        <Planet key={p.id} project={p} index={i} chosen={layers[p.id] ?? 0} onLayer={onLayer} onOpen={onOpen} />
      ))}

      <Skills onSkill={onSkill} />

      <div className="experience">
        {jobs.map((job, i) => (
          <section key={job.company} id={i ? undefined : 'experience'} className="stop job" data-stop="job" data-n={i} style={{ '--lamp': job.colour }}>
            <div className="text reveal">
              {i === 0 && <h2>Experience</h2>}
              <p className="dates">{job.dates}</p>
              <h3>{job.role.split(' ').map((w) => <Fragment key={w}><span className="whole">{w}</span>{' '}</Fragment>)}</h3>
              <p className="company">{job.company}</p>
              <ul>{job.points.map((point) => <li key={point}>{point}</li>)}</ul>
            </div>
          </section>
        ))}
      </div>

      <Contact />
    </main>
  )
}

function Planet({ project: p, index, chosen, onLayer, onOpen }) {
  const touch = useMedia('(pointer: coarse)')
  const items = getItems(p)
  const open = (e, name) => onOpen(p.id, name, e.clientX, e.clientY)

  return (
    <article className={`planet ${index % 2 ? 'left' : 'right'}`} style={{ '--field': p.color, '--w': `${p.width}%` }}>
      <section id={p.id} className="stop arrive" data-stop="arrive" data-n={index}>
        <div className="text reveal">
          <h2>{p.name}</h2>
          <p className="lead">{p.summary}</p>
          <p className="role">{p.role}</p>
          <div className="actions">
            {p.video && <button type="button" className="btn solid" onClick={(e) => open(e, 'video')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z" /></svg>Watch the intro</button>}
            <button type="button" className={p.video ? 'btn' : 'btn solid'} onClick={(e) => open(e, p.scene[0])}>See all {items.length - (p.video ? 1 : 0)} screens</button>
            {p.links.map(([label, url]) => <a key={url} className="btn" href={url} target="_blank" rel="noreferrer">{label}</a>)}
          </div>
          <p className="hint">
            {p.id === 'inkrush' ? 'The planet is paper. Drag across it to draw.' : `Drag the planet to spin it. ${touch ? 'Tap' : 'Click'} it ${p.hint}.`}
          </p>
        </div>
      </section>

      <section id={`${p.id}-inside`} className="stop inside" data-stop="inside" data-n={index}>
        <div className="text reveal">
          <h3>Inside {p.name}</h3>
          <ul className="layers">
            {p.layers.map((layer, i) => (
              <li key={layer.name} className={i === chosen ? 'on' : ''}>
                <button type="button" aria-expanded={i === chosen} onClick={() => onLayer(p.id, i)}>
                  <i className={layer.kind} /><b>{layer.name}</b><span>{layer.tech}</span>
                </button>
                <div className="layer-text"><p>{layer.text}</p></div>
              </li>
            ))}
          </ul>
          <p className="facts">{p.facts.map((f) => <span key={f}>{f}</span>)}</p>
          {p.note && <p className="note">{p.note}</p>}
        </div>
      </section>
    </article>
  )
}

function Skills({ onSkill }) {
  const [on, setOn] = useState(0)
  const pick = (i) => { setOn(i); onSkill(i) }

  return (
    <section id="skills" className="stop skills" data-stop="skills">
      <div className="text reveal">
        <h2>What I work with</h2>
        <ul>
          {skills.map((group, i) => (
            <li key={group.name} className={i === on ? 'on' : ''} style={{ '--c': group.colour }}>
              <button type="button" aria-pressed={i === on} onClick={() => pick(i)} onMouseEnter={() => pick(i)}>
                <b>{group.name}</b>
                <span>{group.tools.map(([name, icon]) => <em key={name}><Icon name={icon} size={17} />{name}</em>)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
