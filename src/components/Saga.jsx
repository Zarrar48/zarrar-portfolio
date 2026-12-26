import { useEffect, useRef, useState } from 'react'
import Flip from './Flip'
import Hologram from './Hologram'
import Icon from './Icon'
import Mark, { Sign } from './Mark'
import Platform from './Platform'
import Taproot from './Taproot'
import { Chat } from './Guide'
import { jobs, links, services, skills } from '../data/profile'
import { projects } from '../data/projects'
import { inPart, layout, onTree, paintings, scene } from '../data/paintings'
import { placeOf } from '../data/route'
import { getScene, getShots } from '../data/shots'
import { paintAll } from '../brush'
import { flyTo, isStill } from '../hooks'

const go = (id) => (e) => { e.preventDefault(); flyTo(id) }
const parts = [['loralaiops', 'Projects'], ['services', 'Services'], ['skills', 'Skills'], ['experience', 'Experience'], ['contact', 'Contact']]

// The way through the page. It knows which part is in front of the visitor.
function Ways() {
  const [here, setHere] = useState(null)
  useEffect(() => {
    const part = new IntersectionObserver((list) => list.forEach(({ target, isIntersecting }) => { if (isIntersecting) setHere(target.dataset.part) }), { rootMargin: '-45% 0px -54%' })
    document.querySelectorAll('.saga [data-part]').forEach((n) => part.observe(n))
    return () => part.disconnect()
  }, [])
  return <nav aria-label="Sections">{parts.map(([id, label]) => <a key={id} className="link" href={`#${id}`} aria-current={here === id || undefined} onClick={go(id)}>{label}</a>)}</nav>
}

// An upright screen gets the part around the subject, nearly square; every other one the whole scene.
function Picture({ of }) {
  return (
    <picture>
      <source type="image/avif" media="(max-aspect-ratio: 11/10)" srcSet={scene(of, '-t.avif')} width="900" height="1019" />
      <source type="image/avif" srcSet={`${scene(of, '-s.avif')} 1200w, ${scene(of, '.avif')} 1920w`} sizes="100vw" />
      <img src={scene(of, '-s.webp')} width="1920" height="1200" alt={paintings[of].alt} loading="lazy" decoding="async" />
    </picture>
  )
}

// The first broad strokes under a section, in the colours of its painting. They stand still
// with it, and reach under the sections above and below, so nowhere is there a seam.
const Ground = ({ of }) => (
  <picture className="ground" aria-hidden="true">
    <source type="image/avif" media="(max-width: 700px)" srcSet={scene(`ground-${of}`, '-s.avif')} />
    <img src={scene(`ground-${of}`, '.avif')} width="1100" height="1375" alt="" loading="lazy" decoding="async" />
  </picture>
)

// What the visitor is about to see, in one breath. The words heat up like iron in the forge
// as the page moves; the browser ties them to the scroll by itself.
const oath = 'I start with the data. Then comes the API that guards it, then the screens people use all day, and in the end the server it runs on. Below are nine projects I built or helped to build, from the order desk of an olive oil brand to a drawing game for twenty.'.split(' ')
const Oath = () => <section className="oath"><p>{oath.map((word, i) => <span key={i} style={{ '--w': (i / oath.length).toFixed(3) }}>{word} </span>)}</p></section>

// A painting. Its place holds still while the page moves the brush, forth and back (brush.js).
// Its fires burn while it is finished.
function Painting({ of, children }) {
  return (
    <figure className="painting" data-ink data-painting={of}>
      <div className="frame"><div className="canvas">
        <Picture of={of} />
        {paintings[of].fires.map(([x, y, s = 1]) => <i key={x} className="fire" style={{ '--x': `${x}%`, '--part': `${inPart(of, x).toFixed(1)}%`, top: `${y}%`, '--s': s, '--d': `${-x * 0.13}s` }}><u /><u /><u /></i>)}
        {children}
      </div></div>
    </figure>
  )
}
// Where the words stand: across from the subject of the painting.
const side = (of) => (paintings[of].at < 50 ? ' turned' : '')

// The whole tree, with a sign at each of the nine realms.
const Tree = () => (
  <section className="tree scene" data-hold>
    <Ground of="tree" />
    <Painting of="tree" />
    <nav className="signs" aria-label="Projects"><div className="canvas">
      {projects.map((p, i) => <a key={p.id} href={`#${p.id}`} onClick={go(p.id)} className={i < 4 || i > 7 ? 'left' : undefined} style={{ '--x': `${onTree[i][0]}%`, '--y': `${onTree[i][1]}%`, '--up': `${onTree[i][2]}vw`, '--tint': p.color, '--i': i }}><Mark of={p.id} size={24} /><span>{p.name}</span></a>)}
    </div></nav>
  </section>
)

function Tale({ project: p, onOpen }) {
  const as = layout[p.id] ?? 'beside', count = getShots(p.id).length, shown = getScene(p).slice(0, as === 'reel' ? 6 : 3)
  return (
    <article id={p.id} data-part="loralaiops" className={`tale scene ${as}${side(p.id)}`} data-hold style={{ '--tint': p.color }}>
      <Ground of={p.id} />
      <Painting of={p.id} />
      <div className="told"><div className="words">
        <div className="name"><div><Sign of={p.id}>{p.kind}</Sign><h2>{p.name}</h2><p className="lead">{p.summary}</p></div></div>
        <div className="proofs">
          <p className="role">{p.role}</p>
          <p className="facts">{p.facts.map((f) => <span key={f}>{f}</span>)}</p>
          {p.note && <p className="note">{p.note}</p>}
        </div>
        <dl className="made">{p.layers.map((l) => <div key={l.name}><dt>{l.name}</dt><dd>{l.tech}</dd></div>)}</dl>
        <p className="links">
          {p.links.map(([label, url]) => <a key={url} className="link" href={url} target="_blank" rel="noreferrer">{label}</a>)}
          {p.video && <button type="button" className="link" onClick={() => onOpen(p.id, 'video')}>Watch the intro</button>}
        </p>
      </div></div>
      <div className={`shots${shown.every((s) => s.w < s.h) ? ' phones' : ''}`} style={{ '--m': Math.max(...shown.map((s) => s.w / s.h)).toFixed(3), '--sum': shown.reduce((n, s) => n + s.w / s.h, 0).toFixed(3), '--count': shown.length }}>
        <div className="pass">
        {as === 'reel' && <img className="back" src={scene(`ground-${p.id}`, '.avif')} width="1100" height="1375" alt="" loading="lazy" decoding="async" />}
        <div className="strip-of">
          {shown.map((s) => (
            <button key={s.name} type="button" style={{ '--r': (s.w / s.h).toFixed(3) }} onClick={() => onOpen(p.id, s.name)}>
              <img src={s.medium} width={s.w} height={s.h} alt={`${p.name}: ${s.title}`} loading="lazy" decoding="async" /><span>{s.title}</span>
            </button>
          ))}
        </div>
        <button type="button" className="btn small" onClick={() => onOpen(p.id, p.scene[0])}>All {count} screens</button>
        </div>
      </div>
    </article>
  )
}

// The painted page: the same places, words and links as the world, as a page that
// opens at once and runs on anything.
export default function Saga({ onFlip, onOpen, onScroll, onSay }) {
  const page = useRef(null)
  const [copied, setCopied] = useState(false)
  // The light over the beacon turns into the sign of the link that is pointed at.
  const [lit, setLit] = useState('')
  const light = (name) => ({ onPointerEnter: () => setLit(name), onPointerLeave: () => setLit(''), onFocus: () => setLit(name), onBlur: () => setLit('') })
  const copy = async () => {
    try { await navigator.clipboard.writeText(links.email); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { location.href = `mailto:${links.email}` }
  }

  useEffect(() => {
    const el = page.current
    if (isStill()) return undefined
    el.classList.add('live')
    const rest = paintAll(el)
    // The first picture has depth: its layers follow the page and the pointer.
    const hero = el.querySelector('.saga-top')
    let due = 0, x = 0, y = 0, px = 0, py = 0, at = scrollY
    const draw = () => {
      due = 0
      if (at > innerHeight) return
      hero.style.setProperty('--s', (at / innerHeight).toFixed(4))
      px += (x - px) * 0.08; py += (y - py) * 0.08
      hero.style.setProperty('--x', px.toFixed(4)); hero.style.setProperty('--y', py.toFixed(4))
      if (Math.abs(x - px) + Math.abs(y - py) > 0.002) later()
    }
    const later = () => { due ||= requestAnimationFrame(draw) }
    // The top row of the header steps aside on the way down, on phones.
    const beam = el.querySelector('.nav')
    const moved = () => { const go = scrollY - at; if (Math.abs(go) > 3 || scrollY < 200) beam.classList.toggle('tucked', go > 0 && scrollY > 260); at = scrollY; hero.classList.toggle('past', at > innerHeight * 1.1); later() }
    const point = (e) => { if (e.pointerType !== 'mouse') return; x = e.clientX / innerWidth - 0.5; y = e.clientY / innerHeight - 0.5; later() }
    addEventListener('scroll', moved, { passive: true })
    addEventListener('pointermove', point, { passive: true })
    return () => { rest(); cancelAnimationFrame(due); removeEventListener('scroll', moved); removeEventListener('pointermove', point) }
  }, [])

  return (
    <div className="saga" ref={page}>
      <header className="nav">
        <a className="me" href="#top" onClick={go('top')}><img src="/emblem-s.svg" width="96" height="96" alt="" /><span className="named">Zarrar</span></a>
        <Ways />
        <button type="button" className="link scroll" onClick={onScroll} aria-haspopup="dialog"><Mark of="scroll" size={22} /><span>Resume</span></button>
        <Flip to="3d" onFlip={onFlip} plate />
      </header>

      <main>
        <section id="top" className="saga-top" data-part="top">
          <div className="depth" data-painting="top" aria-hidden="true">
            <picture className="far"><source type="image/avif" media="(max-width: 700px)" srcSet="/scenes/top-back-s.avif" /><source type="image/avif" srcSet="/scenes/top-back.avif" /><img src="/scenes/top-back-s.webp" width="2200" height="1238" alt="" loading="lazy" /></picture>
            <i className="shine" />
            <picture className="close"><source type="image/avif" media="(max-width: 700px)" srcSet="/scenes/top-front-s.avif" /><source type="image/avif" srcSet="/scenes/top-front.avif" /><img src="/scenes/top-front-s.webp" width="2200" height="1238" alt="" loading="lazy" /></picture>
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
          </div>
        </section>

        <Oath />
        <Tree />

        {projects.map((p) => <Tale key={p.id} project={p} onOpen={onOpen} />)}

        <section id="services" data-part="services" className={`craft scene${side('forge')}`} data-hold style={{ '--tint': placeOf('services').tint }}>
          <Ground of="forge" />
          <Painting of="forge" />
          <div className="told"><div className="words">
            <div className="name"><div><Sign of="services">What I can do for you</Sign><h2>Hire me for this.</h2></div></div>
            <ul className="index">{services.map((s, i) => { const at = i ? `services-${i + 1}` : 'ledger'; return <li key={s.name}><a href={`#${at}`} onClick={go(at)}><Mark of={s.mark} size={24} />{s.name}</a></li> })}</ul>
          </div></div>
          {/* The smith's ledger: one line for each kind of work, on calm dark iron. */}
          <ol className="ledger">
            {services.map((s, i) => (
              <li key={s.name} id={i ? `services-${i + 1}` : 'ledger'}>
                <div className="work"><Mark of={s.mark} size={38} /><h3>{s.name}</h3><p>{s.text}</p></div>
                <ul className="points">{s.points.map((x) => <li key={x}>{x}</li>)}</ul>
                <p className="seen-in">{s.proof.map(([to, label]) => <a key={label} className="link" href={`#${to}`} onClick={go(to)}><Mark of={to} size={20} /><span>{label}</span></a>)}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="skills" data-part="skills" className={`kit scene${side('armory')}`} data-hold style={{ '--tint': placeOf('skills').tint }}>
          <Ground of="armory" />
          <Painting of="armory" />
          <div className="told"><div className="words">
            <div className="name"><div><Sign of="skills">Skills</Sign><h2>What I work with.</h2></div></div>
            <ul className="groups">
              {skills.map((g, k) => (
                <li key={g.name} id={k ? `skills-${k + 1}` : undefined} style={{ '--tint': g.colour }}>
                  <h3>{g.name}</h3>
                  <ul>{g.tools.map(([tool, icon]) => <li key={tool}>{icon && <Icon name={icon} size={17} />}{tool}</li>)}</ul>
                </li>
              ))}
            </ul>
          </div></div>
        </section>

        <section id="experience" data-part="experience" className="halls" style={{ '--tint': placeOf('experience').tint }}>
          <ol>
            {jobs.map((job, i) => (
              <li key={job.company} id={i ? `experience-${i + 1}` : undefined} className={`job${i % 2 ? ' turned' : ''}`} data-hold style={{ '--tint': job.tint }}>
                <Ground of={`hall-${i + 1}`} />
                {/* The visitor stands before the open door. The page walks in, and the work is told inside. */}
                <div className="hallway">
                  {!i && <div className="told title"><Sign of="experience">Experience</Sign><h2>Where I have worked.</h2></div>}
                  <div className="hold"><div className="stand">
                  <div className="door">
                    <Painting of={`hall-${i + 1}`} />
                    <figure className="within"><Picture of={`in-${i + 1}`} /></figure>
                  </div>
                  <div className="told before">
                    <h3>{job.role.split(/(Full-Stack)/).map((w, k) => (k % 2 ? <span key={k} className="one">{w}</span> : w))}</h3>
                    <p className="company">{job.company}<span>{job.dates}</span></p>
                    <p className="lead">{job.short}</p>
                  </div>
                  </div></div>
                  <div className="told after">
                    <p className="rite">{job.rite.name}</p>
                    <ul className="points">{job.points.map((x, n) => <li key={x} style={{ '--k': n }}>{x}</li>)}</ul>
                    <ul className="chips" aria-label="Tools" style={{ '--k': job.points.length }}>{job.tools.map((t) => <li key={t}>{t}</li>)}</ul>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section id="guide" data-part="guide" className={`ask scene${side('raven')}`} data-hold style={{ '--tint': placeOf('guide').tint }}>
          <Ground of="raven" />
          <Painting of="raven" />
          <div className="told guide"><div className="words">
            <div className="name"><div><Sign of="guide">Questions</Sign><h2>Ask the raven.</h2><p className="lead">It knows this portfolio and nothing else. It answers right here in your browser, without an outside AI.</p></div></div>
            <Chat onOpen={onOpen} onEnter={(id) => onOpen(id)} onSay={onSay} onTrick={() => {}} onScroll={onScroll} />
          </div></div>
        </section>

        <section id="contact" data-part="contact" className={`call scene${side('beacon')}`} data-hold style={{ '--tint': placeOf('contact').tint }}>
          <Ground of="beacon" />
          <Painting of="beacon"><Hologram sign={lit} style={{ '--x': `${paintings.beacon.fires[0][0]}%`, '--part': `${inPart('beacon', paintings.beacon.fires[0][0]).toFixed(1)}%`, bottom: `${100 - paintings.beacon.fires[0][1]}%` }} /></Painting>
          <div className="told"><div className="words">
            <div className="name"><div><Sign of="contact">Contact</Sign><h2>Light the beacon.</h2><p className="lead">Tell me what you&apos;re building, or what needs fixing.</p></div></div>
            <p className="mail"><a href={`mailto:${links.email}`} {...light('email')}>{links.email}</a><button type="button" className="btn small" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button></p>
            <ul className="platforms">{links.platforms.map((p) => <li key={p.name}><a href={p.url} target="_blank" rel="noreferrer" {...light(p.name.toLowerCase())}><Platform of={p} size={20} /><b>{p.name}</b><span>{p.note}</span></a></li>)}</ul>
            <div className="who">
              <img src="/me.webp" width="720" height="900" alt="Muhammad Zarrar Shabbir" loading="lazy" />
              <p><b>Muhammad Zarrar Shabbir</b><span>Sargodha, Pakistan. I work remotely.</span><a href={`tel:${links.phone.replace(/ /g, '')}`}>{links.phone}</a></p>
            </div>
          </div></div>
        </section>
        <Taproot />
      </main>
      <footer className="foot">
        <p suppressHydrationWarning>© {new Date().getFullYear()} Muhammad Zarrar Shabbir</p>
        <a className="link" href="#top" onClick={go('top')}>Back to the top</a>
      </footer>
    </div>
  )
}
