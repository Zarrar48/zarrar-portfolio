import { useEffect, useRef, useState } from 'react'
import Mark from './Mark'
import { sound, useQuiet } from '../sound'
import { levels, tuning, useFine, useTuning } from '../tuning'
import { speak, useTold } from '../voice'

const ways = [['music', 'Music'], ['speech', 'Voices'], ['effects', 'Effects']]
const kinds = {
  auto: 'Finds the best your device can hold by itself.',
  low: 'Lightest. For old phones and nearly empty batteries.',
  medium: 'Softer shadows and fewer dots.',
  high: 'Sharp shadows and fine edges.',
  ultra: 'Every dot your screen has. Needs a strong graphics card.',
}
const parts = [['sound', 'Sound'], ['graphics', 'Graphics'], ['said', 'Spoken']]
const cap = (s) => s[0].toUpperCase() + s.slice(1)

const Switch = ({ on, onTurn, children }) => <button type="button" className="switch" role="switch" aria-checked={on} onClick={onTurn}><span>{children}</span><i /></button>

// How many pictures a second the world is drawn with at this moment.
function Pace() {
  const own = useRef(null)
  useEffect(() => {
    let due = 0, n = 0, from = performance.now()
    const step = (now) => {
      n++
      if (now - from > 600) { if (own.current) own.current.textContent = Math.round((n * 1000) / (now - from)); n = 0; from = now }
      due = requestAnimationFrame(step)
    }
    due = requestAnimationFrame(step)
    return () => cancelAnimationFrame(due)
  }, [])
  return <p className="pace" aria-hidden="true"><b ref={own}>–</b> frames a second</p>
}

// Opens from the header and from the flight: how loud, how fine, and what has been said.
export default function Tuning() {
  const box = useRef(null)
  const [part, setPart] = useState('sound')
  const now = useTuning()
  const quiet = useQuiet()
  const fine = useFine()
  const told = useTold()
  const again = ({ who, text }) => { if (who === 'king') dispatchEvent(new CustomEvent('king', { detail: text })); else speak(who, text) }
  // Who moves a slider wants to hear something.
  const loud = (id, value) => { tuning.set({ [id]: Math.round(Math.max(0, Math.min(1, value)) * 20) / 20 }); if (quiet && value > 0) sound.toggle() }

  // The wheel belongs to the panel while the pointer is on it: over a slider it sets the
  // slider, anywhere else it scrolls the panel, and the page behind keeps still.
  useEffect(() => {
    const el = box.current
    const wheel = (e) => {
      if (e.ctrlKey) return
      const id = e.target.closest('.level')?.dataset.way
      if (id) { e.preventDefault(); loud(id, tuning.now[id] - Math.sign(e.deltaY) * 0.05) } else if (el.scrollHeight <= el.clientHeight + 1) e.preventDefault()
      e.stopPropagation()
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  })
  const turn = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const to = parts[(parts.findIndex(([id]) => id === part) + step + parts.length) % parts.length][0]
    setPart(to)
    document.getElementById(`tab-${to}`).focus()
  }

  return (
    <>
      <div id="tuning" className="tuning" popover="auto" role="dialog" aria-label="Settings" ref={box}>
        <div className="tabs" role="tablist" aria-label="Settings" onKeyDown={turn}>
          {parts.map(([id, label]) => <button key={id} id={`tab-${id}`} type="button" role="tab" aria-selected={part === id} aria-controls="tuning-part" tabIndex={part === id ? 0 : -1} onClick={() => setPart(id)}>{label}</button>)}
        </div>
        <section id="tuning-part" role="tabpanel" aria-labelledby={`tab-${part}`}>
          {part === 'sound' && (
            <>
              <Switch on={!quiet} onTurn={() => sound.toggle()}>All sound</Switch>
              {ways.map(([id, label]) => (
                <label key={id} className={`level${quiet ? ' off' : ''}`} data-way={id}><span>{label}</span><input type="range" min="0" max="1" step="0.05" value={now[id]} style={{ '--v': now[id] }} onChange={(e) => loud(id, Number(e.target.value))} /><output>{Math.round(now[id] * 100)}</output></label>
              ))}
              <Switch on={now.king} onTurn={() => tuning.set({ king: !now.king })}>The king speaks at each place</Switch>
            </>
          )}
          {part === 'graphics' && (
            <>
              <div className="grades" role="radiogroup" aria-label="Quality">
                {levels.map((l) => <label key={l}><input type="radio" name="picture" value={l} checked={now.picture === l} onChange={() => tuning.set({ picture: l })} /><span>{cap(l)}</span></label>)}
              </div>
              <p>{kinds[now.picture]}{now.picture === 'auto' && <> Now: <b>{cap(fine)}</b></>}</p>
              <Switch on={now.shadows} onTurn={() => tuning.set({ shadows: !now.shadows })}>Shadows</Switch>
              <Switch on={now.glow} onTurn={() => tuning.set({ glow: !now.glow })}>Glow around fire and light</Switch>
              <Switch on={now.sway} onTurn={() => tuning.set({ sway: !now.sway })}>The camera follows the pointer</Switch>
              <Switch on={now.pace} onTurn={() => tuning.set({ pace: !now.pace })}>Show frames a second</Switch>
            </>
          )}
          {part === 'said' && (told.length
            ? <ol className="told-log">{told.map((t) => <li key={t.text}><button type="button" onClick={() => again(t)} aria-label={`Hear again: ${t.text}`}><Mark of={t.who === 'king' ? 'top' : 'guide'} size={20} /><span>{t.text}</span></button></li>)}</ol>
            : <p>Nothing yet. What the king and the raven say is kept here, to read or hear again.</p>)}
        </section>
      </div>
      {now.pace && <Pace />}
    </>
  )
}
