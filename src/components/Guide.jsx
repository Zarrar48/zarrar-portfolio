import { useEffect, useId, useRef, useState } from 'react'
import { aloud, answer, greet, starters } from '../guide/brain'
import { flyTo, isStill } from '../hooks'
import { sound, useQuiet } from '../sound'
import { tuning } from '../tuning'
import { hush, whenQuiet } from '../voice'
import Mark, { Sign } from './Mark'

const tricks = [['Spread your wings', 'flap'], ['Ruffle', 'ruffle'], ['Hop', 'hop'], ['Bow', 'bow']]
const asked = [[/\b(wings?|flap|fly)\b/i, 'flap'], [/\b(hop|jump|dance)\b/i, 'hop'], [/\bbow\b/i, 'bow'], [/\b(ruffle|shake|stroke|pet|trick)\b/i, 'ruffle']]

const hello = { from: 'guide', text: 'Ask me about a project, a skill or a job. I can take you there, and bring you back.', actions: [] }

// The king's raven answers questions about this portfolio, and nothing else.
export function Chat({ onOpen, onEnter, onSay, onTrick, onScroll, onBusy, here = false, seen = null }) {
  const [log, setLog] = useState([hello])
  const [said, setSaid] = useState({ at: -1, word: 0 }) // which answer is being read aloud, and its last word that was heard
  const quiet = useQuiet()
  const [text, setText] = useState('')
  const memory = useRef({})
  const end = useRef(null)
  const field = useId()
  const last = log.at(-1)

  // The question and the start of its answer stay in view, however long the answer is.
  useEffect(() => {
    const box = end.current, from = [...box.querySelectorAll('.me')].at(-1) ?? box.lastElementChild
    box.scrollTo({ top: box.scrollTop + from.getBoundingClientRect().top - box.getBoundingClientRect().top - 30, behavior: isStill() ? 'instant' : 'smooth' })
  }, [log])

  // What it says out loud lights up word by word, as it is heard.
  const tell = useRef(null)
  useEffect(() => { tell.current = (text, at) => { setSaid({ at, word: -1 }); onSay(aloud(text), { onWord: (word) => setSaid({ at, word }), onEnd: () => setSaid({ at: -1, word: 0 }) }) } })
  const again = (at) => {
    const was = said.at === at
    hush()
    if (was) return
    if (sound.off) sound.toggle() // who asks to hear it wants the sound on
    tell.current(log[at].text, at)
  }

  // Whoever comes to it for the first time is greeted, once the king has finished.
  const met = useRef(false)
  useEffect(() => {
    if (!here || !seen || met.current) return undefined
    return whenQuiet(() => {
      met.current = true
      const first = greet(seen)
      setLog((l) => (l.length > 1 ? l : [{ from: 'guide', greeting: true, ...first }]))
      if (tuning.now.king && log.length < 2) tell.current(first.text, 0)
    }, 1900)
  }, [here, seen, log.length])

  const ask = (question) => {
    if (!question.trim()) return
    hush() // whoever is speaking stops
    met.current = true
    const play = question.trim().split(/\s+/).length < 5 && asked.find(([word]) => word.test(question))
    if (play) onTrick(play[1])
    const reply = play ? { text: 'As you wish.', silent: true, actions: [] } : answer(question, memory.current)
    setLog((l) => [...l, { from: 'me', text: question.trim() }, { from: 'guide', ...reply }])
    setText('')
    onBusy?.()
    if (!play) tell.current(reply.text, log.length + 1)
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
              <p>{m.from === 'guide' && (i > 0 || m.greeting) ? m.text.split(' ').map((w, k) => <span key={k} className={said.at === i && k > said.word && k < aloud(m.text).split(' ').length ? 'soon' : ''} style={{ '--i': k }}>{w} </span>) : m.text}</p>
              {m.from === 'guide' && !m.silent && (i > 0 || m.greeting) && (
                <button type="button" className="aloud" aria-live="off" onClick={() => again(i)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={said.at === i ? 'M7 7h10v10H7z' : 'M4 9.500v5h3.500l4.500 4v-13l-4.500 4zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11'} /></svg>
                  {said.at === i ? 'Stop' : quiet ? 'Read aloud' : 'Read aloud again'}
                </button>
              )}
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
