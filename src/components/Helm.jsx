import Mark from './Mark'

const arrow = { up: 'M5 15l7-7 7 7', down: 'M5 9l7 7 7-7', fast: 'M5 18l7-6 7 6M5 11l7-6 7 6' }

// The right thumb on a phone: one large button for what can be done here, and round it
// up, down and faster, which work for as long as they are held.
export default function Helm({ act, onHold }) {
  const hold = (part, off) => ({
    onPointerDown: (e) => { e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.classList.add('held'); onHold(part) },
    onPointerUp: (e) => { e.currentTarget.classList.remove('held'); onHold(off) },
    onPointerCancel: (e) => { e.currentTarget.classList.remove('held'); onHold(off) },
    onContextMenu: (e) => e.preventDefault(),
  })
  const round = (name, label, ...how) => <button type="button" className={`round ${name}`} aria-label={label} {...hold(...how)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={arrow[name]} /></svg></button>
  return (
    <div className="helm">
      {round('up', 'Fly up', { up: 1 }, { up: 0 })}
      {round('fast', 'Fly faster', { fast: true }, { fast: false })}
      {round('down', 'Fly down', { up: -1 }, { up: 0 })}
      <button type="button" className="act" disabled={!act} onClick={act?.run} style={act && { '--tint': act.tint }}><Mark of={act?.mark ?? 'guide'} size={30} /><span>{act?.label ?? 'Fly'}</span></button>
    </div>
  )
}
