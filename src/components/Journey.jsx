import { Fragment, useEffect, useState } from 'react'
import Icon from './Icon'
import Mark, { Sign } from './Mark'
import Contact from './Contact'
import Guide from './Guide'
import { projects } from '../data/projects'
import { jobs, links, services, skills, used } from '../data/profile'
import { placeOf, places } from '../data/route'
import { getShots } from '../data/shots'
import { flyTo, stopY, useMedia, wideQuery } from '../hooks'

const startOf = Object.fromEntries(places.map((p) => [p.id, p.from]))
const nameOf = (id) => projects.find((p) => p.id === id)?.name ?? jobs[id === 'experience' ? 0 : Number(id.split('-')[1]) - 1].company
const Words = ({ children }) => children.split(' ').map((w, i) => <Fragment key={i}><span className="word" style={{ '--i': i }}><span>{w}</span></span>{' '}</Fragment>)
// A link to another place on the page, with its mark, and a way back.
const Go = ({ to, from, children }) => <a className="link" href={`#${to}`} style={{ '--tint': placeOf(to).tint }} onClick={(e) => { e.preventDefault(); flyTo(to, from) }}><Mark of={placeOf(to).id} size={20} />{children}</a>

export default function Journey({ stop, seen, layers, onLayer, tools, onTool, onPiece, onWear, onOpen, onEnter, onSignal, onSay, onTrick, onScroll }) {
  // Which stop can be read now.
  const now = (id, n = 0) => (startOf[id] + n === stop ? ' now' : '')
  // Moving through the links with the keyboard takes the scene along.
  const follow = (e) => {
    const section = e.target.closest('[data-stop]')
    if (!section || section === e.target || section.classList.contains('now') || !matchMedia(wideQuery).matches || !e.target.matches(':focus-visible')) return
    scrollTo({ top: stopY(section), behavior: 'instant' })
  }

  return (
    <main onFocus={follow}>
      <section id="top" className={`stop hero${now('top')}`} data-stop="hero">
        <div className="text">
          <div className="head">
            <Sign of="top" />
            <h2 className="big"><Words>Seven realms hang on this tree.</Words></h2>
            <p className="lead">I&apos;m Muhammad Zarrar Shabbir, a full-stack .NET and React developer and the team lead at Fusion Trail Solutions. Each realm is a project I built. Scroll, and follow the path from one to the next.</p>
            <div className="actions">
              <button type="button" className="btn solid" onClick={() => flyTo(projects[0].id)}>Start the journey</button>
              <a className="btn" href={`mailto:${links.email}`}>Email me</a>
            </div>
          </div>
        </div>
      </section>

      {projects.map((p, i) => <Realm key={p.id} project={p} index={i} now={now} chosen={layers[p.id] ?? 0} onLayer={onLayer} onOpen={onOpen} onEnter={onEnter} />)}

      {services.map((s, i) => (
        <section key={s.name} id={i ? `services-${i + 1}` : 'services'} className={`stop service${now('services', i)}`} data-stop="service" data-n={i}>
          <div className="text">
            <div className="head">
              <Sign of="services">{i === 0 ? 'What I can do for you' : `${i + 1} of ${services.length}`}</Sign>
              <h2>{s.name}</h2>
              <p className="lead">{s.text}</p>
            </div>
            <div className="side">
              <ul className="points">{s.points.map((p) => <li key={p}>{p}</li>)}</ul>
              <h3 className="sub">Where to see it</h3>
              <div className="proof">{s.proof.map(([to, label]) => <Go key={label} to={to} from="services">{label}</Go>)}</div>
            </div>
          </div>
        </section>
      ))}

      {skills.map((g, k) => <Skill key={g.name} group={g} k={k} now={now('skills', k)} chosen={tools[k] ?? 0} onTool={onTool} />)}
      <Armour now={now('skills', skills.length)} onPiece={onPiece} onWear={onWear} />

      {jobs.map((job, i) => <Job key={job.company} job={job} i={i} now={now} />)}

      <Guide now={now('guide')} here={Boolean(now('guide'))} seen={seen} onOpen={onOpen} onEnter={onEnter} onSay={onSay} onTrick={onTrick} onScroll={onScroll} />
      <Contact now={now('contact')} onSignal={onSignal} onScroll={onScroll} />
    </main>
  )
}

function Realm({ project: p, index, now, chosen, onLayer, onOpen, onEnter }) {
  const touch = useMedia('(pointer: coarse)')
  const count = getShots(p.id).length
  const hint = touch ? 'Tap the painting to step inside. Drag to look around it.' : 'Point at the painting to clear it, or click to step inside. Drag to look around.'

  return (
    <article style={{ '--tint': p.color }}>
      <section id={p.id} className={`stop arrive${now(p.id)}`} data-stop="arrive" data-n={index}>
        <div className="text">
          <div className="head">
            <Sign of={p.id}>{p.kind}</Sign>
            <h2>{p.name}</h2>
            <p className="lead">{p.summary}</p>
          </div>
          <div className="side">
            <p className="role">{p.role}</p>
            <div className="actions">
              <button type="button" className="btn solid" onClick={() => onEnter(p.id)}>Step inside</button>
              {p.video && <button type="button" className="btn" onClick={() => onOpen(p.id, 'video')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z" /></svg>Watch the intro</button>}
            </div>
            <p className="links">
              <button type="button" className="link" onClick={() => onOpen(p.id, p.scene[0])}>All {count} screens</button>
              {p.links.map(([label, url]) => <a key={url} className="link" href={url} target="_blank" rel="noreferrer">{label}</a>)}
            </p>
            <p className="hint">{hint}</p>
          </div>
        </div>
      </section>

      <section id={`${p.id}-inside`} className={`stop inside${now(p.id, 1)}`} data-stop="inside" data-n={index}>
        <div className="text">
          <div className="head">
            <h3>How {p.name} works</h3>
            <p className="lead">{p.opens}</p>
            <p className="facts">{p.facts.map((f) => <span key={f}>{f}</span>)}</p>
            {p.note && <p className="note">{p.note}</p>}
          </div>
          <div className="side">
            <ul className="layers">
              {p.layers.map((layer, i) => (
                <li key={layer.name} className={i === chosen ? 'on' : ''}>
                  <button type="button" aria-expanded={i === chosen} onClick={() => onLayer(p.id, i)}><b>{layer.name}</b><span>{layer.tech}</span></button>
                  <div className="layer-text"><p>{layer.text}</p></div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </article>
  )
}

function Skill({ group, k, now, chosen, onTool }) {
  const [name] = group.tools[chosen]
  const [text, where] = used[name] ?? ['Part of the toolkit.', []]

  return (
    <section id={k ? `skills-${k + 1}` : 'skills'} className={`stop skill${now}`} data-stop="skill" data-n={k} style={{ '--tint': group.colour }}>
      <div className="text">
        <div className="head">
          <Sign of="skills">The {group.piece}</Sign>
          <h2>{group.name}</h2>
          <p className="lead">{group.text}</p>
        </div>
        <div className="side">
          <div className="tool" aria-live="polite">
            <h3>{name}</h3>
            <p>{text}</p>
            {where.length > 0 && <p className="links">{where.map((to) => <Go key={to} to={to} from="skills">{nameOf(to)}</Go>)}</p>}
          </div>
          <ul className="tools">
            {group.tools.map(([tool, icon], i) => (
              <li key={tool}><button type="button" aria-pressed={i === chosen} onClick={() => onTool(k, i)}>{icon ? <Icon name={icon} size={17} /> : <i>{tool[0]}</i>}{tool}</button></li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

// All of the armour on him. Every piece leads back to its tools, here and on the model.
function Armour({ now, onPiece, onWear }) {
  const touch = useMedia('(pointer: coarse)')
  const [lit, setLit] = useState(-1)
  useEffect(() => {
    const show = (e) => setLit(e.detail)
    addEventListener('piece', show)
    return () => removeEventListener('piece', show)
  }, [])

  return (
    <section id={`skills-${skills.length + 1}`} className={`stop skill whole-armour${now}`} data-stop="armory" data-n={0}>
      <div className="text">
        <div className="head">
          <Sign of="skills">The whole armour</Sign>
          <h2>Choose a piece</h2>
          <p className="lead">{touch ? 'Tap a part of the armour to light it up. Tap it again to go back to its tools.' : 'Point at any part of the armour, and click it to see its tools again.'}</p>
        </div>
        <div className="side">
          <ul className="wear" onPointerLeave={() => onPiece(-1)}>
            {skills.map((g, k) => (
              <li key={g.name} style={{ '--tint': g.colour }}>
                <button type="button" className={k === lit ? 'lit' : ''} onPointerEnter={() => onPiece(k)} onFocus={() => onPiece(k)} onBlur={() => onPiece(-1)} onClick={() => onWear(k)}><b>The {g.piece}</b><span>{g.name}</span></button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

// A job is a hall on the Bifrost: first from the bridge, then from the inside.
function Job({ job, i, now }) {
  const touch = useMedia('(pointer: coarse)')
  // What the hall is showing lights up in the text.
  const [told, setTold] = useState(-1)
  useEffect(() => {
    let off = 0
    const tell = ({ detail: [n, k] }) => { if (n !== i) return; setTold(k); clearTimeout(off); off = setTimeout(() => setTold(-1), 3600) }
    addEventListener('tell', tell)
    return () => { clearTimeout(off); removeEventListener('tell', tell) }
  }, [i])
  return (
    <article style={{ '--tint': job.tint }}>
      <section id={i ? `experience-${i + 1}` : 'experience'} className={`stop job${now('experience', i * 2)}`} data-stop="job" data-n={i}>
        <div className="text">
          <div className="head">
            <Sign of="experience">{['First', 'Second', 'Third', 'Last'][i]} hall</Sign>
            <h2>{job.role.split(' ').map((w, k) => <Fragment key={k}>{k > 0 && ' '}<span className="whole">{w}</span></Fragment>)}</h2>
            <p className="company">{job.company}<span>{job.dates}</span></p>
          </div>
          <div className="side">
            <p className="lead">{job.short}</p>
            <ul className="chips" aria-label="Tools">{job.tools.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
        </div>
      </section>
      <section id={`experience-${i + 1}-inside`} className={`stop hall${now('experience', i * 2 + 1)}`} data-stop="hall" data-n={i}>
        <div className="text">
          <div className="head">
            <h3>{job.rite.name}</h3>
            <ul className="points">{job.points.map((point, k) => <li key={point} className={k === told ? 'told' : undefined}>{point}</li>)}</ul>
          </div>
          <div className="side">
            <p className="hint">{job.rite.text} {(touch ? 'Tap ' : 'Click ') + job.rite.ask}</p>
            <h3 className="sub">The same kind of work, in my projects</h3>
            <ul className="seen">
              {job.seen.map(([id, why]) => {
                const p = projects.find((q) => q.id === id)
                return <li key={id} style={{ '--tint': p.color }}><button type="button" onClick={() => flyTo(id, 'experience')}><Mark of={id} size={28} /><b>{p.name}</b><span>{why}</span></button></li>
              })}
            </ul>
          </div>
        </div>
      </section>
    </article>
  )
}
