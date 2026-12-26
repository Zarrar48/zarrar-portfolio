import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { isStill } from '../hooks'

const r1 = (x) => Math.round(x * 10) / 10

// The way of the root, place by place: in at the top where it left the last one, over to
// the sign, and down beside the words. Every piece belongs to its own place and holds
// still with it, and the pieces meet at the edges.
function grow(main) {
  const upright = !matchMedia('(min-width: 821px) and (min-aspect-ratio: 11/10) and (min-height: 560px)').matches, gap = upright ? 13 : 40, list = []
  let was = upright ? null : innerWidth * 0.497 // the foot of the painted tree
  for (const sign of main.querySelectorAll('.sign')) {
    const place = sign.closest('[data-hold]'), title = sign.closest('.title'), host = title ?? sign.closest(upright ? '.name > div' : '.words'), box = host.getBoundingClientRect(), a = sign.getBoundingClientRect()
    const x = a.left - gap, y = a.top - box.top + a.height / 2, end = title ? y : box.height, from = was ?? x, left = Math.min(from, x) - 60, wide = Math.abs(from - x) + 120
    const to = title ? '' : `C${r1(x - left)} ${r1(y + (end - y) * 0.3)} ${r1(x - left + (upright ? 2 : 9))} ${r1(y + (end - y) * 0.6)} ${r1(x - left)} ${r1(end + 1)}`
    list.push({ host, style: { left: r1(left - box.left), top: 0, width: r1(wide), height: Math.ceil(end) }, d: `M${r1(from - left)} -2C${r1(from - left)} ${r1(y * 0.62)} ${r1(x - left)} ${r1(y * 0.42)} ${r1(x - left)} ${r1(y)}${to}`, stone: { left: r1(x - left), top: r1(y) } })
    // On past the screens and the ledger under it.
    const row = parseFloat(getComputedStyle(place).gridTemplateRows), more = place.offsetHeight - row
    if (!title && more > 4) list.push({ host: place, style: { left: r1(x - 60 - place.getBoundingClientRect().left), top: Math.floor(row), width: 120, height: Math.ceil(more) + 1 }, d: `M60 -1V${Math.ceil(more) + 2}` })
    was = title ? null : upright ? null : x
  }
  return { list, upright }
}
const same = (a, b) => a && a.list.length === b.list.length && a.list.every((n, i) => n.host === b.list[i].host && n.d === b.list[i].d && n.style.left === b.list[i].style.left && n.style.top === b.list[i].style.top)

/* The root of the loading screen grows on down the painted page and ties its places
   together. Fire runs along it with the brush that paints the picture, and lights the sign.
   Its bark and moss are those of the tree in the world. */
export default function Taproot() {
  const own = useRef(null)
  const [root, setRoot] = useState(null)

  useEffect(() => {
    if (isStill()) return undefined
    const main = own.current.parentElement
    let due = 0
    const measure = () => { cancelAnimationFrame(due); due = requestAnimationFrame(() => setRoot((was) => { const now = grow(main); return same(was, now) ? was : now })) }
    const watch = new ResizeObserver(measure)
    watch.observe(main)
    document.fonts?.ready.then(measure)
    return () => { watch.disconnect(); cancelAnimationFrame(due) }
  }, [])

  return (
    <>
      <svg className="defs" ref={own} width="0" height="0" aria-hidden="true">
        <defs>
          <pattern id="bark" width="170" height="170" patternUnits="userSpaceOnUse"><image href="/scenes/bark.webp" width="170" height="170" preserveAspectRatio="none" /></pattern>
          <pattern id="moss" width="90" height="90" patternUnits="userSpaceOnUse"><image href="/scenes/moss.webp" width="90" height="90" preserveAspectRatio="none" /></pattern>
        </defs>
      </svg>
      {root?.list.map((n, i) => createPortal(
        <div className={`taproot${root.upright ? '' : ' wide'}${n.stone ? '' : ' burnt'}`} style={n.style} aria-hidden="true">
          <svg width={n.style.width} height={n.style.height}><path className="cast" d={n.d} /><path className="bark" d={n.d} /><path className="moss" d={n.d} /><path className="shade" d={n.d} /><path className="lit" d={n.d} /></svg>
          <div className={n.stone ? 'sap' : undefined}><div><svg width={n.style.width} height={n.style.height}><path className="warmth" d={n.d} /><path className="ember" d={n.d} /></svg></div></div>
          {n.stone && <i style={n.stone} />}
        </div>, n.host, i))}
    </>
  )
}
