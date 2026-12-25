import { useEffect, useMemo, useState } from 'react'
import { place } from '../data/route'
import { inRunes } from '../data/runes'
import Mark from './Mark'

const tree = { id: 'tree', myth: 'The World Tree', name: 'Map', tint: '#9fd8c4' }

// Between two places the mist closes, and the name of the next one is cut into it.
export default function Crossing() {
  const [to, setTo] = useState(tree)
  const [on, setOn] = useState(false)

  useEffect(() => {
    const hear = ({ detail }) => { if (detail) setTo(place[detail] ?? tree); setOn(Boolean(detail)) }
    addEventListener('cross', hear)
    return () => removeEventListener('cross', hear)
  }, [])

  const { row, wide } = useMemo(() => inRunes(to.myth), [to])
  return (
    <div className={`crossing${on ? ' on' : ''}`} style={{ '--tint': to.tint }} aria-hidden="true">
      <Mark of={to.id} size={58} />
      <svg className="runes" viewBox={`-2 -2 ${wide + 4} 28`} style={{ '--wide': wide }}>
        {['halo', 'halo near', 'halo close', 'cut'].map((kind) => <g key={kind} className={kind}>{row.map(([d, x], i) => <path key={x} d={d} transform={`translate(${x} 0)`} pathLength="1" style={{ '--i': i }} />)}</g>)}
      </svg>
      <b>{to.myth}</b>
      <span>{to.name}</span>
    </div>
  )
}
