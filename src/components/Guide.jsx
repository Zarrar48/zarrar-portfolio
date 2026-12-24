import { useEffect, useRef, useState } from 'react'
import { answer, starters } from '../guide/brain'
import { flyTo, useKey } from '../hooks'

const Face = () => (
  <svg viewBox="0 0 64 64" className="face" aria-hidden="true">
    <path className="wing" d="M2 24h12v16H2zM50 24h12v16H50z" />
    <path className="mast" d="M32 14V6" />
    <circle className="lamp" cx="32" cy="5" r="3.500" />
    <rect className="body" x="14" y="14" width="36" height="36" rx="13" />
    <rect className="glass" x="19" y="21" width="26" height="17" rx="8.500" />
    <circle className="eye" cx="27" cy="29.500" r="2.600" /><circle className="eye" cx="37" cy="29.500" r="2.600" />
  </svg>
)

const hello = { from: 'guide', text: "I'm the guide here. Ask me about Zarrar's projects, skills or experience, and I'll take you there.", actions: [] }

export default function Guide({ onOpen }) {
  const [open, setOpen] = useState(false)
  const [log, setLog] = useState([hello])
  const [text, setText] = useState('')
  const memory = useRef({})
  const input = useRef(null)
  const launcher = useRef(null)
  const end = useRef(null)
  const close = () => { setOpen(false); launcher.current?.focus() }
  useKey('Escape', close, open)

  useEffect(() => { if (open && matchMedia('(pointer: fine)').matches) input.current?.focus() }, [open])
  useEffect(() => { end.current?.scrollTo({ top: end.current.scrollHeight, behavior: 'smooth' }) }, [log, open])

  const ask = (question) => {
    if (!question.trim()) return
    const reply = answer(question, memory.current)
    setLog((l) => [...l, { from: 'me', text: question.trim() }, { from: 'guide', ...reply }])
    setText('')
  }
  const act = (a, e) => {
    if (a.fly) { flyTo(a.fly); if (innerWidth < 760) setOpen(false) }
    if (a.shot) onOpen(...a.shot, e.clientX, e.clientY)
  }

  return (
    <aside className={`guide${open ? ' open' : ''}`} aria-label="Portfolio guide">
      <button ref={launcher} type="button" className="launcher" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Face /><span>Ask the guide</span>
      </button>
      <div className="panel" inert={!open}>
        <div className="panel-head">
          <Face />
          <p><b>Guide</b><span>Knows this portfolio, nothing else</span></p>
          <button type="button" className="round" aria-label="Close the guide" onClick={close}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button>
        </div>
        <div className="log" ref={end} role="log" aria-live="polite">
          {log.map((m, i) => (
            <div key={i} className={m.from}>
              <p>{m.text}</p>
              {m.actions?.length > 0 && (
                <div className="acts">
                  {m.actions.map((a) => a.url
                    ? <a key={a.label} href={a.url} target={a.url.startsWith('mailto') ? undefined : '_blank'} rel="noreferrer">{a.label}</a>
                    : <button key={a.label} type="button" onClick={(e) => act(a, e)}>{a.label}</button>)}
                </div>
              )}
            </div>
          ))}
          {log.length === 1 && <div className="starters">{starters.map((s) => <button key={s} type="button" onClick={() => ask(s)}>{s}</button>)}</div>}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); ask(text) }}>
          <label className="hide" htmlFor="ask">Your question</label>
          <input id="ask" ref={input} value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask about a project or skill" autoComplete="off" maxLength={200} />
          <button type="submit" aria-label="Send"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 5l7 7-7 7" /></svg></button>
        </form>
      </div>
    </aside>
  )
}
