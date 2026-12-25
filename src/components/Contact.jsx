import { useEffect, useRef, useState } from 'react'
import Mark, { Sign } from './Mark'
import Platform from './Platform'
import { links } from '../data/profile'
import { isStill } from '../hooks'

const shapes = ['email', 'linkedin', 'github', 'upwork', 'contra', 'resume']

export default function Contact({ now, onSignal, onScroll }) {
  const box = useRef(null)
  const held = useRef(false)
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(links.email)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      location.href = `mailto:${links.email}`
    }
  }

  // The light over the fire is a portrait. Now and then, and whenever a link is
  // pointed at, it turns into the sign of that link.
  const [lit, setLit] = useState('')
  const show = (name) => { onSignal(name); setLit(name) }
  useEffect(() => {
    let i = 0
    let timer = 0
    let seen = false
    const next = (name) => { timer = setTimeout(() => { if (!held.current && !document.hidden) show(name); next(name ? '' : shapes[i++ % shapes.length]) }, name ? 7200 : 2800) }
    const watch = new IntersectionObserver(([e]) => {
      if (e.isIntersecting === seen) return
      seen = e.isIntersecting
      clearTimeout(timer)
      i = 0
      if (!held.current) show('')
      if (seen && !isStill()) next(shapes[i++])
    }, { threshold: 0.3 })
    watch.observe(box.current)
    return () => { watch.disconnect(); clearTimeout(timer) }
    // onSignal only reaches the running world.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const free = () => { held.current = false; show('') }
  const point = (name) => ({
    className: lit === name ? 'lit' : undefined,
    onPointerEnter: () => { held.current = true; show(name) }, onPointerLeave: free,
    onFocus: () => { held.current = true; show(name) }, onBlur: free,
  })

  return (
    <section id="contact" className={`stop contact${now}`} data-stop="contact" ref={box}>
      <div className="text">
        <div className="head">
        <Sign of="contact">Contact</Sign>
        <h2>Light the beacon.</h2>
        <p className="lead">Tell me what you&apos;re building, or what needs fixing. I take on new web apps and SaaS products, API and payment integrations, live features, and existing codebases.</p>
        <p className="mail">
          <a href={`mailto:${links.email}`} {...point('email')}>{links.email}</a>
          <button type="button" className="btn small" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
        </p>
        <ul className="platforms">
          {links.platforms.map((p) => (
            <li key={p.name}>
              <a href={p.url} target="_blank" rel="noreferrer" {...point(p.name.toLowerCase())}>
                <Platform of={p} size={20} />
                <b>{p.name}</b><span>{p.note}</span>
              </a>
            </li>
          ))}
          <li>
            <button type="button" onClick={onScroll} {...point('resume')}>
              <Mark of="scroll" size={22} />
              <b>Resume</b><span>Read it, or have it flown to you</span>
            </button>
          </li>
        </ul>
        <div className="who">
          <img src="/me.webp" width="720" height="900" alt="Muhammad Zarrar Shabbir" loading="lazy" />
          <p><b>Muhammad Zarrar Shabbir</b><span>Sargodha, Pakistan. I work remotely.</span><a href={`tel:${links.phone.replace(/ /g, '')}`}>{links.phone}</a></p>
        </div>
        </div>
      </div>
    </section>
  )
}
