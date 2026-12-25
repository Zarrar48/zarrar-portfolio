import { useEffect, useId, useRef, useState } from 'react'
import { answer, greet, starters } from '../guide/brain'
import { flyTo, isStill } from '../hooks'
import { tuning } from '../tuning'
import { hush, whenQuiet } from '../voice'
import Mark, { Sign } from './Mark'

const tricks = [['Spread your wings', 'flap'], ['Ruffle', 'ruffle'], ['Hop', 'hop'], ['Bow', 'bow']]
const asked = [[/\b(wings?|flap|fly)\b/i, 'flap'], [/\b(hop|jump|dance)\b/i, 'hop'], [/\bbow\b/i, 'bow'], [/\b(ruffle|shake|stroke|pet|trick)\b/i, 'ruffle']]
// As much as a raven says out loud: the first sentence or two.
const aloud = (text) => { const parts = text.match(/[^.!?]+[.!?]+(?=\s|$)/g) ?? [text]; return parts[0].length < 70 && parts[1] ? parts[0] + parts[1] : parts[0] }

const hello = { from: 'guide', text: 'Ask me about a project, a skill or a job. I can take you there, and bring you back.', actions: [] }

// The king's raven answers questions about this portfolio, and nothing else.
export function Chat({ onOpen, onEnter, onSay, onTrick, onScroll, onBusy, here = false, seen = null }) {
  const [log, setLog] = useState([hello])
  const [heard, setHeard] = useState(Infinity) // the last word of the raven that has been heard
  const [text, setText] = useState('')
  const memory = useRef({})
  const end = useRef(null)
  const field = useId()
  const last = log.at(-1)

  useEffect(() => { end.current?.scrollTo({ top: end.current.scrollHeight, behavior: isStill() ? 'instant' : 'smooth' }) }, [log])

  // What it says out loud lights up word by word, as it is heard.
  const tell = useRef(null)
  useEffect(() => { tell.current = (text) => { setHeard(-1); onSay(aloud(text), { onWord: setHeard, onEnd: () => setHeard(Infinity) }) } })

  // Whoever comes to it for the first time is greeted, once the king has finished.
  const met = useRef(false)
  useEffect(() => {
    if (!here || !seen || met.current) return undefined
    return whenQuiet(() => {
      met.current = true
      const first = greet(seen)
      setLog((l) => (l.length > 1 ? l : [{ from: 'guide', greeting: true, ...first }]))
      if (tuning.now.king && log.length < 2) tell.current(first.text)
    }, 1900)
  }, [here, seen, log.length])

  const ask = (question) => {
    if (!question.trim()) return
    hush() // whoever is speaking stops
    met.current = true
    const play = question.trim().split(/\s+/).length < 5 && asked.find(([word]) => word.test(question))
    if (play) onTrick(play[1])
    const reply = play ? { text: 'As you wish.', actions: [] } : answer(question, memory.current)
    setLog((l) => [...l, { from: 'me', text: question.trim() }, { from: 'guide', ...reply }])
    setText('')
    onBusy?.()
    if (!play) tell.current(reply.text)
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
              <p>{m.from === 'guide' && m === last && (i > 0 || m.greeting) ? m.text.split(' ').map((w, k) => <span key={k} className={k > heard && k < aloud(m.text).split(' ').length ? 'soon' : ''} style={{ '--i': k }}>{w} </span>) : m.text}</p>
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

export default function Guide({ now, here, onTrick, ...rest }) {
  const [busy, setBusy] = useState(false)

  return (
    <section id="guide" className={`stop guide${now}${busy ? ' busy' : ''}`} data-stop="guide" aria-label="Ask the raven">
      <div className="text">
        <div className="head">
          <Sign of="guide">Questions</Sign>
          <h2>Ask the raven.</h2>
          <p className="lead">It flies over all of this, and knows nothing else. It answers right here in your browser, without an outside AI.</p>
          <Chat here={here} onTrick={onTrick} onBusy={() => setBusy(true)} {...rest} />
          <p className="tricks"><span>Play with it:</span>{tricks.map(([name, id]) => <button key={id} type="button" className="link" onClick={() => onTrick(id)}>{name}</button>)}</p>
          <p className="thanks">Its calls, and the wolf you may hear, were recorded by the U.S. National Park Service.</p>
        </div>
      </div>
    </section>
  )
}
