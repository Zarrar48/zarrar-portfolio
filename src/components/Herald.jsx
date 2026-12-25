import { useCallback, useEffect, useRef, useState } from 'react'
import { asides, sayings } from '../data/sayings'
import { tuning } from '../tuning'
import { expect, hush, speak } from '../voice'

// What he says comes in short pieces, like the words under a film. Each one: where it
// starts, and its words.
const pieces = (text) => {
  const list = []
  let from = 0
  for (const part of text.split(/(?<=[.!?]) /)) {
    const words = part.split(' '), last = list.at(-1)
    if (last && last.words.join(' ').length + part.length < 78) last.words.push(...words)
    else list.push({ from, words: [...words] })
    from += words.length
  }
  return list
}

// The king speaks: once at every place, and whenever somebody taps him. His words
// light up as they are heard.
// here: the place, or the hall the visitor stands in.
export default function Herald({ here, active }) {
  const [line, setLine] = useState(null)
  const [at, setAt] = useState(-1)
  const said = useRef(new Set())
  const next = useRef(0)
  const timer = useRef(0)

  const say = useCallback((text) => {
    clearTimeout(timer.current)
    setAt(-1)
    setLine(text)
    speak('king', text, { onWord: setAt, onEnd: () => { timer.current = setTimeout(() => setLine(null), 2600) } })
  }, [])
  const stop = useCallback(() => { clearTimeout(timer.current); hush(); clearTimeout(timer.current); setLine(null) }, [])

  useEffect(() => {
    if (!active) return undefined
    let wait = 0
    const look = () => {
      if (!tuning.now.king || said.current.has(here) || !sayings[here]) return
      const page = document.documentElement.classList
      if (['adrift', 'between', 'riding', 'warping', 'mapping', 'delivering', 'flying'].some((c) => page.contains(c))) { wait = setTimeout(look, 400); return }
      said.current.add(here)
      say(sayings[here])
    }
    const early = setTimeout(() => { if (tuning.now.king && !said.current.has(here) && sayings[here]) expect('king', sayings[here]) }, 500)
    wait = setTimeout(look, here === 'top' ? 2600 : 1500)
    return () => { clearTimeout(early); clearTimeout(wait); stop() }
  }, [here, active, say, stop])

  useEffect(() => {
    const tapped = ({ detail }) => say(typeof detail === 'string' ? detail : asides[next.current++ % asides.length])
    const off = ({ detail }) => { if (detail) stop() }
    addEventListener('king', tapped)
    addEventListener('cross', off)
    return () => { removeEventListener('king', tapped); removeEventListener('cross', off) }
  }, [say, stop])

  const now = pieces(line ?? '').findLast((q) => q.from <= Math.max(at, 0))

  return (
    <aside className={`herald${line ? ' show' : ''}`} aria-label="The king">
      <img src="/face.webp" width="46" height="46" alt="" />
      <p role="status" key={now.from}>{now.words.map((w, i) => <span key={i} className={now.from + i <= at ? 'heard' : ''}>{w} </span>)}</p>
      <button type="button" tabIndex={line ? 0 : -1} aria-label="Skip" title="Skip" onClick={stop}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6l7 6-7 6M13 6l7 6-7 6" /></svg></button>
    </aside>
  )
}
