import { useEffect, useRef, useState } from 'react'
import Flip from './Flip'
import Icon from './Icon'
import Mark, { Sign } from './Mark'
import Platform from './Platform'
import { Chat } from './Guide'
import { jobs, links, services, skills } from '../data/profile'
import { projects } from '../data/projects'
import { paintings } from '../data/paintings'
import { placeOf } from '../data/route'
import { getScene, getShots } from '../data/shots'
import { flyTo, isStill } from '../hooks'

const go = (id) => (e) => { e.preventDefault(); flyTo(id) }
const parts = [['loralaiops', 'Projects'], ['services', 'Services'], ['skills', 'Skills'], ['experience', 'Experience'], ['contact', 'Contact']]

function Picture({ of, sizes = '(max-width: 700px) 100vw, 66vw' }) {
  return (
    <picture>
      <source type="image/avif" srcSet={`/painted/${of}-s.avif 900w, /painted/${of}.avif 1600w`} sizes={sizes} />
      <img src={`/painted/${of}-s.webp`} width="1600" height="1000" alt={paintings[of]?.alt ?? ''} loading="lazy" />
    </picture>
  )
}

// A painting that is painted as it comes into view. Its fires keep burning.
function Painting({ of }) {
  return (
    <figure className="painting" data-ink data-painting={of}>
      <Picture of={of} />
      {paintings[of].fires.map(([x, y, s = 1]) => <i key={x} className="fire" style={{ left: `${x}%`, top: `${y}%`, '--s': s, '--d': `${-x * 0.13}s` }}><u /><u /><u /></i>)}
    </figure>
  )
}

function Tale({ project: p, index, onOpen }) {
  const count = getShots(p.id).length
  return (
    <article id={p.id} className={`tale${index % 2 ? ' turned' : ''}`} style={{ '--tint': p.color }}>
      <Painting of={p.id} />
      <div className="told">
        <Sign of={p.id}>{p.kind}</Sign>
        <h2>{p.name}</h2>
        <p className="lead">{p.summary}</p>
        <p className="role">{p.role}</p>
        <p className="facts">{p.facts.map((f) => <span key={f}>{f}</span>)}</p>
        {p.note && <p className="note">{p.note}</p>}
        <dl className="made">{p.layers.map((l) => <div key={l.name}><dt>{l.name}</dt><dd>{l.tech}</dd></div>)}</dl>
        <p className="links">
          {p.links.map(([label, url]) => <a key={url} className="link" href={url} target="_blank" rel="noreferrer">{label}</a>)}
          {p.video && <button type="button" className="link" onClick={() => onOpen(p.id, 'video')}>Watch the intro</button>}
        </p>
      </div>
      <div className="shots">
        {getScene(p).slice(0, 3).map((s) => (
          <button key={s.name} type="button" style={{ '--r': s.w / s.h }} onClick={() => onOpen(p.id, s.name)}>
            <img src={s.medium} width={s.w} height={s.h} alt={`${p.name}: ${s.title}`} loading="lazy" /><span>{s.title}</span>
          </button>
        ))}
        <button type="button" className="btn small" onClick={() => onOpen(p.id, p.scene[0])}>All {count} screens</button>
      </div>
    </article>
  )
}

// The painted page: the same places, words and links as the world, as a page that
// opens at once and runs on anything.
export default function Saga({ onFlip, onOpen, onScroll, onSay }) {
  const page = useRef(null)
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try { await navigator.clipboard.writeText(links.email); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { location.href = `mailto:${links.email}` }
  }

  useEffect(() => {
    const el = page.current
    if (isStill()) return undefined
    el.classList.add('live')
    // Paintings paint themselves, and rest when nobody looks.
    const watch = new IntersectionObserver((list) => list.forEach(({ target, isIntersecting, intersectionRatio }) => {
      target.classList.toggle('seen', isIntersecting)
      if (intersectionRatio > 0.16) target.classList.add('inked')
    }), { threshold: [0, 0.18] })
    el.querySelectorAll('[data-ink]').forEach((n) => watch.observe(n))
    const dry = (e) => { if (e.animationName === 'strokes') e.target.parentElement.classList.add('dry') }
    el.addEventListener('animationend', dry)
    // The first picture has depth: its layers follow the page and the pointer.
    const hero = el.querySelector('.saga-top')
    let due = 0, x = 0, y = 0, px = 0, py = 0
    const draw = () => {
      due = 0
      el.style.setProperty('--s', Math.min(1, scrollY / innerHeight).toFixed(4)) // also gives the header its ground
      if (scrollY > innerHeight) return
      px += (x - px) * 0.08; py += (y - py) * 0.08
      hero.style.setProperty('--x', px.toFixed(4)); hero.style.setProperty('--y', py.toFixed(4))
      if (Math.abs(x - px) + Math.abs(y - py) > 0.002) later()
    }
    const later = () => { due ||= requestAnimationFrame(draw) }
    const point = (e) => { if (e.pointerType !== 'mouse') return; x = e.clientX / innerWidth - 0.5; y = e.clientY / innerHeight - 0.5; later() }
    addEventListener('scroll', later, { passive: true })
    addEventListener('pointermove', point, { passive: true })
    return () => { watch.disconnect(); cancelAnimationFrame(due); el.removeEventListener('animationend', dry); removeEventListener('scroll', later); removeEventListener('pointermove', point) }
  }, [])

  return (
    <div className="saga" ref={page}>
      <header className="nav">
        <a className="me" href="#top" onClick={go('top')}><img src="/logo.webp" width="96" height="96" alt="" /><span className="named">Zarrar</span></a>
        <nav aria-label="Sections">{parts.map(([id, label]) => <a key={id} className="link" href={`#${id}`} onClick={go(id)}>{label}</a>)}</nav>
        <button type="button" className="link scroll" onClick={onScroll} aria-haspopup="dialog"><Mark of="scroll" size={22} /><span>Resume</span></button>
        <Flip to="3d" onFlip={onFlip} plate />
      </header>

      <main>
        <section id="top" className="saga-top">
          <div className="depth" data-painting="top" aria-hidden="true">
            <picture className="far"><source type="image/avif" media="(max-width: 700px)" srcSet="/painted/top-back-s.avif" /><source type="image/avif" srcSet="/painted/top-back.avif" /><img src="/painted/top-back-s.webp" width="2000" height="1125" alt="" loading="lazy" /></picture>
            <i className="shine" />
            <picture className="close"><source type="image/avif" media="(max-width: 700px)" srcSet="/painted/top-front-s.avif" /><source type="image/avif" srcSet="/painted/top-front.avif" /><img src="/painted/top-front-s.webp" width="2000" height="1125" alt="" loading="lazy" /></picture>
            <div className="sparks">{Array.from({ length: 14 }, (_, i) => <u key={i} style={{ '--i': i }} />)}</div>
          </div>
          <div className="told">
            <h1><span>Muhammad</span> <span>Zarrar</span> <span>Shabbir</span></h1>
            <p className="what">Full-stack .NET and React developer, team lead</p>
            <p className="lead">I design, build and run business software from end to end: the database, the API, the interface and the servers it runs on.</p>
            <div className="actions">
              <a className="btn solid" href={`mailto:${links.email}`}>Email me</a>
              <a className="btn" href={links.resume} download><Mark of="scroll" size={22} />Resume, PDF</a>
            </div>
            <ul className="reach">{links.platforms.map((p) => <li key={p.name}><a className="link" href={p.url} target="_blank" rel="noreferrer"><Platform of={p} size={18} />{p.name}</a></li>)}</ul>
            <nav className="jump" aria-label="Sections">{parts.map(([id, label]) => <a key={id} className="link" href={`#${id}`} onClick={go(id)}>{label}</a>)}</nav>
          </div>
        </section>

        {projects.map((p, i) => <Tale key={p.id} project={p} index={i} onOpen={onOpen} />)}

        <section id="services" className="craft" style={{ '--tint': placeOf('services').tint }}>
          <Painting of="forge" />
          <div className="told"><Sign of="services">What I can do for you</Sign><h2>Hire me for this.</h2></div>
          <ol className="offers">
            {services.map((s, i) => (
              <li key={s.name} id={i ? `services-${i + 1}` : undefined}>
                <h3>{s.name}</h3>
                <p>{s.text}</p>
                <ul className="points">{s.points.map((x) => <li key={x}>{x}</li>)}</ul>
                <p className="links">{s.proof.map(([to, label]) => <a key={label} className="link" href={`#${to}`} onClick={go(to)}>{label}</a>)}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="skills" className="kit" style={{ '--tint': placeOf('skills').tint }}>
          <Painting of="armory" />
          <div className="told">
            <Sign of="skills">Skills</Sign>
            <h2>What I work with.</h2>
            <ul className="groups">
              {skills.map((g, k) => (
                <li key={g.name} id={k ? `skills-${k + 1}` : undefined} style={{ '--tint': g.colour }}>
                  <h3>{g.name}</h3>
                  <ul>{g.tools.map(([tool, icon]) => <li key={tool}>{icon && <Icon name={icon} size={17} />}{tool}</li>)}</ul>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="experience" className="halls" style={{ '--tint': placeOf('experience').tint }}>
          <div className="told"><Sign of="experience">Experience</Sign><h2>Where I have worked.</h2></div>
          <ol>
            {jobs.map((job, i) => (
              <li key={job.company} id={i ? `experience-${i + 1}` : undefined} className="job" style={{ '--tint': job.tint }}>
                <Painting of={`hall-${i + 1}`} />
                <div className="told">
                  <h3>{job.role}</h3>
                  <p className="company">{job.company}<span>{job.dates}</span></p>
                  <ul className="points">{job.points.map((x) => <li key={x}>{x}</li>)}</ul>
                  <ul className="chips" aria-label="Tools">{job.tools.map((t) => <li key={t}>{t}</li>)}</ul>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section id="guide" className="ask" style={{ '--tint': placeOf('guide').tint }}>
          <Painting of="raven" />
          <div className="told guide">
            <Sign of="guide">Questions</Sign>
            <h2>Ask the raven.</h2>
            <p className="lead">It knows this portfolio and nothing else. It answers right here in your browser, without an outside AI.</p>
            <Chat onOpen={onOpen} onEnter={(id) => onOpen(id)} onSay={onSay} onTrick={() => {}} onScroll={onScroll} />
          </div>
        </section>

        <section id="contact" className="call" style={{ '--tint': placeOf('contact').tint }}>
          <Painting of="beacon" />
          <div className="told">
            <Sign of="contact">Contact</Sign>
            <h2>Light the beacon.</h2>
            <p className="lead">Tell me what you&apos;re building, or what needs fixing.</p>
            <p className="mail"><a href={`mailto:${links.email}`}>{links.email}</a><button type="button" className="btn small" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button></p>
            <ul className="platforms">{links.platforms.map((p) => <li key={p.name}><a href={p.url} target="_blank" rel="noreferrer"><Platform of={p} size={20} /><b>{p.name}</b><span>{p.note}</span></a></li>)}</ul>
            <div className="who">
              <img src="/me.webp" width="720" height="900" alt="Muhammad Zarrar Shabbir" loading="lazy" />
              <p><b>Muhammad Zarrar Shabbir</b><span>Sargodha, Pakistan. I work remotely.</span><a href={`tel:${links.phone.replace(/ /g, '')}`}>{links.phone}</a></p>
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
