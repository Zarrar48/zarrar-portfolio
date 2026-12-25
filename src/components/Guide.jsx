import { useEffect, useId, useRef, useState } from 'react'
import { answer, starters } from '../guide/brain'
import { flyTo, isStill } from '../hooks'
import Mark, { Sign } from './Mark'

const tricks = [['Spread your wings', 'flap'], ['Ruffle', 'ruffle'], ['Hop', 'hop'], ['Bow', 'bow']]
const asked = [[/\b(wings?|flap|fly)\b/i, 'flap'], [/\b(hop|jump|dance)\b/i, 'hop'], [/\bbow\b/i, 'bow'], [/\b(ruffle|shake|stroke|pet|trick)\b/i, 'ruffle']]
// As much as a raven says out loud: the first sentence or two.
const aloud = (text) => { const parts = text.match(/[^.!?]+[.!?]+(?=\s|$)/g) ?? [text]; return parts[0].length < 70 && parts[1] ? parts[0] + parts[1] : parts[0] }

const hello = { from: 'guide', text: 'Ask me about a project, a skill or a job. I can take you there, and bring you back.', actions: [] }

// The king's raven answers questions about this portfolio, and nothing else.
export function Chat({ onOpen, onEnter, onSay, onTrick, onScroll, onBusy }) {
  const [log, setLog] = useState([hello])
  const [text, setText] = useState('')
  const memory = useRef({})
  const end = useRef(null)
  const field = useId()
  const last = log.at(-1)

  useEffect(() => { end.current?.scrollTo({ top: end.current.scrollHeight, behavior: isStill() ? 'instant' : 'smooth' }) }, [log])

  const ask = (question) => {
    if (!question.trim()) return
    const play = question.trim().split(/\s+/).length < 5 && asked.find(([word]) => word.test(question))
    if (play) onTrick(play[1])
    const reply = play ? { text: 'As you wish.', actions: [] } : answer(question, memory.current)
    setLog((l) => [...l, { from: 'me', text: question.trim() }, { from: 'guide', ...reply }])
    setText('')
    onBusy?.()
    if (!play) onSay(aloud(reply.text))
  }
  const act = (a) => {
    if (a.fly) flyTo(a.fly, 'guide')
    if (a.shot) onOpen(...a.shot)
    if (a.enter) onEnter(a.enter)
    if (a.scroll) onScroll()
  }

  return (
    <>
      <div className="chat">
        <div className="log" ref={end} role="log" aria-live="polite" tabIndex={0}>
          {log.map((m, i) => (
            <div key={i} className={`${m.from}${m === last ? ' last' : ''}`}>
              {m.from === 'guide' && <Mark of="guide" size={26} />}
              {m.photo && <img className="face" src="/me.webp" width="720" height="900" alt="Muhammad Zarrar Shabbir" />}
              <p>{m.from === 'guide' && m === last && i > 0 ? m.text.split(' ').map((w, k) => <span key={k} style={{ '--i': k }}>{w} </span>) : m.text}</p>
              {m.actions?.length > 0 && (
                <div className="acts">
                  {m.actions.map((a) => a.url
                    ? <a key={a.label} href={a.url} target={a.url.startsWith('mailto') ? undefined : '_blank'} rel="noreferrer">{a.label}</a>
                    : <button key={a.label + a.fly} type="button" style={a.tint && { '--tint': a.tint }} onClick={() => act(a)}>{a.mark && <Mark of={a.mark} size={24} />}<span>{a.label}{a.note && <em>{a.note}</em>}</span></button>)}
                </div>
              )}
            </div>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); ask(text) }}>
          <label className="hide" htmlFor={field}>Your question</label>
          <input id={field} value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask about a project or skill" autoComplete="off" maxLength={200} />
          <button type="submit" aria-label="Send"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 5l7 7-7 7" /></svg></button>
        </form>
      </div>
      <ul className="starters">{starters.map((s) => <li key={s}><button type="button" onClick={() => ask(s)}>{s}</button></li>)}</ul>
    </>
  )
}

export default function Guide({ now, onTrick, ...rest }) {
  const [busy, setBusy] = useState(false)

  return (
    <section id="guide" className={`stop guide${now}${busy ? ' busy' : ''}`} data-stop="guide" aria-label="Ask the raven">
      <div className="text">
        <div className="head">
          <Sign of="guide">Questions</Sign>
          <h2>Ask the raven.</h2>
          <p className="lead">It flies over all of this, and knows nothing else. It answers right here in your browser, without an outside AI.</p>
          <Chat onTrick={onTrick} onBusy={() => setBusy(true)} {...rest} />
          <p className="tricks"><span>Play with it:</span>{tricks.map(([name, id]) => <button key={id} type="button" className="link" onClick={() => onTrick(id)}>{name}</button>)}</p>
          <p className="thanks">Its calls, and the wolf you may hear, were recorded by the U.S. National Park Service.</p>
        </div>
      </div>
    </section>
  )
}
