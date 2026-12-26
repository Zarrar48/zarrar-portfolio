import { useEffect, useRef } from 'react'
import { Ring } from './Welcome'
import { isStill } from '../hooks'

const OPEN = 2400 // when the ring goes and the cover follows it, as in saga.css

// The welcome of the painted page, each time it is opened. The name is cut in runes and
// painted, and then one sweep takes the cover off the first painting. It is all CSS, so
// it plays before any script is here. A click, a key or the wheel goes straight on.
export default function Greeting({ onEnd }) {
  const el = useRef(null)
  useEffect(() => {
    const all = el.current
    if (getComputedStyle(all).visibility === 'hidden') { onEnd(); return undefined } // over before the script came
    // Without animations nothing would ever take it away: it shows the name for a moment.
    if (isStill()) { const end = setTimeout(onEnd, 1300); return () => clearTimeout(end) }
    const on = () => document.getAnimations().forEach((a) => { if ((all.contains(a.effect?.target) || a.animationName === 'step-up') && a.animationName !== 'turn' && a.currentTime < OPEN) a.currentTime = OPEN })
    const ways = ['wheel', 'touchmove', 'keydown', 'pointerdown']
    ways.forEach((w) => addEventListener(w, on, { passive: true }))
    return () => ways.forEach((w) => removeEventListener(w, on))
  }, [onEnd])

  return (
    <div ref={el} className="greeting" aria-hidden="true" onAnimationEnd={(e) => e.animationName === 'uncovered' && onEnd()}>
      <i />
      <Ring />
      <img src="/logo.webp" width="96" height="96" alt="" />
      <p className="who-is">Muhammad Zarrar Shabbir</p>
      <p className="does">Full-stack .NET and React developer</p>
    </div>
  )
}
