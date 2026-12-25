import { marks } from '../data/marks'
import { place } from '../data/route'

export default function Mark({ of, size = 24 }) {
  return <svg viewBox="0 0 32 32" width={size} height={size} className="mark" aria-hidden="true"><path d={marks[of]} /></svg>
}

// The sign over a section: its mark, its name here, and what it holds.
export function Sign({ of, children }) {
  return <p className="sign" style={{ '--tint': place[of].tint }}><Mark of={of} size={28} /><b>{place[of].myth}</b>{children && <span>{children}</span>}</p>
}
