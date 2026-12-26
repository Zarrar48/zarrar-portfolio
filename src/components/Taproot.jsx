import { useEffect, useRef, useState } from 'react'
import { isStill } from '../hooks'

const any = (n) => { const x = Math.sin(n * 127.1 + 31.7) * 43758.5453; return x - Math.floor(x) }
const r1 = (x) => Math.round(x * 10) / 10

// Where the root goes: out of the foot of the painted tree, down beside the words of a
// place, and across to the next one.
function grow(main) {
  const box = main.getBoundingClientRect(), wide = innerWidth > 820, gap = wide ? 40 : 13, sway = wide ? 10 : 2.5
  const at = [...main.querySelectorAll('.sign')].map((el) => {
    const a = el.getBoundingClientRect(), place = el.closest('section, article'), words = place.querySelector('.ledger, .halls > ol') ?? el.closest('.told')
    return { el, x: a.left - box.left - gap, y: a.top - box.top + a.height / 2, end: words.getBoundingClientRect().bottom - box.top }
  })
  if (!at.length) return null
  const tree = main.querySelector('.tree .painting')?.getBoundingClientRect(), points = [tree ? [tree.left - box.left + tree.width * 0.497, tree.top - box.top + tree.height * 0.90] : [at[0].x, 0]]
  at.forEach((n, i) => {
    points.push([n.x, n.y])
    const next = at[i + 1]
    if (!next) return
    // It leaves the words behind before it crosses over.
    const stay = Math.min(n.end, next.y - 160), steps = Math.max(0, Math.floor((stay - n.y) / 190))
    for (let k = 1; k <= steps; k++) points.push([n.x + (k % 2 ? 1 : -1) * sway * (0.5 + any(i * 9 + k)), n.y + ((stay - n.y) * k) / steps])
  })
  const d = points.reduce((all, [x, y], i) => { if (!i) return `M${r1(x)} ${r1(y)}`; const [a, b] = points[i - 1], m = r1((b + y) / 2); return `${all}C${r1(a)} ${m} ${r1(x)} ${m} ${r1(x)} ${r1(y)}` }, '')
  // Small roots that go off to the side and end in a point.
  let twigs = ''
  if (wide) points.slice(1, -1).forEach(([x, y], i) => {
    const s = any(i + 3) > 0.5 ? 1 : -1, l = 34 + 60 * any(i + 40), h = 60 + 90 * any(i + 80), w = 7
    twigs += `M${r1(x)} ${r1(y - w)}C${r1(x + s * l * 0.2)} ${r1(y + h * 0.5)} ${r1(x + s * l)} ${r1(y + h * 0.4)} ${r1(x + s * l * 1.15)} ${r1(y + h)}C${r1(x + s * l * 0.9)} ${r1(y + h * 0.5)} ${r1(x + s * l * 0.1)} ${r1(y + h * 0.62)} ${r1(x)} ${r1(y + w * 3)}Z`
  })
  return { d, twigs, at, wide, h: Math.ceil(box.height), w: Math.ceil(box.width) }
}

/* The root of the loading screen grows on down the painted page. Fire runs along it with
   the visitor and lights the sign of every place it comes to. The burning root lies in a
   window that slides down, so the graphics card does all of the moving. Its bark and moss
   are those of the tree in the world. */
export default function Taproot() {
  const own = useRef(null)
  const [root, setRoot] = useState(null)

  useEffect(() => {
    if (isStill()) return undefined
    const main = own.current.parentElement
    let due = 0
    const measure = () => { cancelAnimationFrame(due); due = requestAnimationFrame(() => setRoot((was) => { const now = grow(main); return now && was?.d === now.d ? was : now })) }
    const watch = new ResizeObserver(measure)
    watch.observe(main)
    document.fonts?.ready.then(measure)
    return () => { watch.disconnect(); cancelAnimationFrame(due) }
  }, [])

  useEffect(() => {
    if (!root) return undefined
    const main = own.current.parentElement, sap = own.current.querySelector('.sap'), held = sap.firstElementChild, top = main.offsetTop, end = root.at.at(-1), stones = [...own.current.querySelectorAll('i')]
    let y = null, due = 0, was = 0, page = scrollY // read before anything is changed, or the browser would lay out the page twice
    const want = () => (top + root.h - innerHeight - page < 40 ? root.h : page - top + innerHeight * 0.56)
    const step = (now) => {
      const dt = Math.min(0.05, (now - was) / 1000), to = want()
      was = now
      // Far away, it is there at once. Nearby it burns its way.
      y = y === null || Math.abs(to - y) > innerHeight * 1.5 ? to : y + (to - y) * (1 - Math.exp(-dt * 4.5))
      sap.style.transform = `translateY(${r1(y - root.h)}px)`
      held.style.transform = `translateY(${r1(root.h - y)}px)`
      root.at.forEach((n, i) => {
        const on = y >= n.y - 4
        if (stones[i].classList.contains('on') === on) return
        stones[i].classList.toggle('on', on)
        n.el.classList.toggle('kindled', on)
        if (n === end) n.el.closest('.call')?.classList.toggle('ablaze', on)
      })
      due = Math.abs(to - y) > 0.4 ? requestAnimationFrame(step) : 0
    }
    const go = () => { page = scrollY; if (!due) { was = performance.now(); due = requestAnimationFrame(step) } }
    go()
    addEventListener('scroll', go, { passive: true })
    return () => { removeEventListener('scroll', go); cancelAnimationFrame(due) }
  }, [root])

  const layer = root && { width: root.w, height: root.h, viewBox: `0 0 ${root.w} ${root.h}` }
  return (
    <div className={`taproot${root?.wide ? ' wide' : ''}`} ref={own} aria-hidden="true">
      {root && (
        <>
          <div className="below">
            <svg {...layer}>
              <defs>
                <pattern id="bark" width="170" height="170" patternUnits="userSpaceOnUse"><image href="/scenes/bark.webp" width="170" height="170" preserveAspectRatio="none" /></pattern>
                <pattern id="moss" width="90" height="90" patternUnits="userSpaceOnUse"><image href="/scenes/moss.webp" width="90" height="90" preserveAspectRatio="none" /></pattern>
              </defs>
              <path className="cast" d={root.d} /><path className="twigs" d={root.twigs} /><path className="bark" d={root.d} />
              <path className="moss" d={root.d} /><path className="shade" d={root.d} /><path className="lit" d={root.d} />
            </svg>
            <div className="sap"><div><svg {...layer}><path className="warmth" d={root.d} /><path className="ember" d={root.d} /></svg></div></div>
          </div>
          {root.at.map((n) => <i key={n.y} style={{ left: n.x, top: n.y, '--tint': getComputedStyle(n.el).getPropertyValue('--tint') }} />)}
        </>
      )}
    </div>
  )
}
