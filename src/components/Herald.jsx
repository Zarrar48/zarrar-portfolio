import { useCallback, useEffect, useRef, useState } from 'react'
import { asides, sayings } from '../data/sayings'
import { expect, hush, speak } from '../voice'

// The king speaks: once at every place, and whenever somebody taps him. His words
// light up as they are heard.
export default function Herald({ here, active }) {
  const [line, setLine] = useState(null)
  const [at, setAt] = useState(-1)
  const said = useRef(new Set())
  const rest = useRef(false) // the visitor sent him to rest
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
      if (rest.current || said.current.has(here) || !sayings[here]) return
      const page = document.documentElement.classList
      if (['adrift', 'between', 'riding', 'warping', 'mapping', 'delivering', 'flying'].some((c) => page.contains(c))) { wait = setTimeout(look, 400); return }
      said.current.add(here)
      say(sayings[here])
    }
    const early = setTimeout(() => { if (!rest.current && !said.current.has(here) && sayings[here]) expect('king', sayings[here]) }, 500)
    wait = setTimeout(look, here === 'top' ? 2600 : 1500)
    return () => { clearTimeout(early); clearTimeout(wait); stop() }
  }, [here, active, say, stop])

  useEffect(() => {
    const tapped = () => say(asides[next.current++ % asides.length])
    const off = ({ detail }) => { if (detail) stop() }
    addEventListener('king', tapped)
    addEventListener('cross', off)
    return () => { removeEventListener('king', tapped); removeEventListener('cross', off) }
  }, [say, stop])

  return (
    <aside className={`herald${line ? ' show' : ''}`} aria-label="The king">
      <img src="/face.webp" width="46" height="46" alt="" />
      <p role="status">{(line ?? '').split(' ').map((w, i) => <span key={i} className={i <= at ? 'heard' : ''}>{w} </span>)}</p>
      <button type="button" tabIndex={line ? 0 : -1} aria-label="Let the king rest" title="Let the king rest" onClick={() => { rest.current = true; stop() }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
    </aside>
  )
}
