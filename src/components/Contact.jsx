import { useState } from 'react'
import Icon from './Icon'
import { links } from '../data/profile'

export default function Contact() {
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

  return (
    <section id="contact" className="stop contact" data-stop="contact">
      <div className="text reveal">
        <div className="who">
          <img src="/portrait.webp" width="900" height="1125" alt="Muhammad Zarrar Shabbir" loading="lazy" />
          <h2>Send me a signal.</h2>
        </div>
        <p className="lead">Tell me what you&apos;re building, or what needs fixing. I take on new web apps and SaaS products, API and payment integrations, live features, and existing codebases.</p>
        <p className="mail">
          <a href={`mailto:${links.email}`}>{links.email}</a>
          <button type="button" className="btn" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
        </p>
        <p className="more"><a href={`tel:${links.phone.replace(/ /g, '')}`}>{links.phone}</a> <span>Sargodha, Pakistan. I work remotely.</span></p>
        <ul className="platforms">
          {links.platforms.map((p) => (
            <li key={p.name}>
              <a href={p.url} target="_blank" rel="noreferrer">{p.icon ? <Icon name={p.icon} size={22} /> : <i className="letter">C</i>}{p.name}</a>
            </li>
          ))}
          <li><a href={links.resume} target="_blank" rel="noreferrer"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M6 2h8l5 5v15H6zm7 1.8V8h4.2zM8.500 12v1.600h7V12zm0 3.500v1.600h7v-1.600z" /></svg>Resume</a></li>
        </ul>
      </div>
    </section>
  )
}
