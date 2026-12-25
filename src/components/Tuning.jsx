import Mark from './Mark'
import { sound, useQuiet } from '../sound'
import { levels, tuning, useFine, useTuning } from '../tuning'
import { speak, useTold } from '../voice'

const ways = [['music', 'Music'], ['speech', 'Voices'], ['effects', 'Effects']]
const kinds = { low: 'Lightest. For old phones and full batteries.', medium: 'Softer shadows and fewer dots.', high: 'Sharp shadows and fine edges.', ultra: 'Every dot your screen has. Needs a strong graphics card.' }
const cap = (s) => s[0].toUpperCase() + s.slice(1)

// Opens from the horn in the header: how loud, how fine, and what has been said.
export default function Tuning() {
  const now = useTuning()
  const quiet = useQuiet()
  const fine = useFine()
  const told = useTold()
  const again = ({ who, text }) => { if (who === 'king') dispatchEvent(new CustomEvent('king', { detail: text })); else speak(who, text) }

  return (
    <div id="tuning" className="tuning" popover="auto" role="dialog" aria-label="Sound and picture">
      <section>
        <h3>Sound</h3>
        <button type="button" className="switch" role="switch" aria-checked={!quiet} onClick={() => sound.toggle()}><span>All sound</span><i /></button>
        {ways.map(([id, label]) => (
          <label key={id} className="level"><span>{label}</span><input type="range" min="0" max="1" step="0.05" value={now[id]} disabled={quiet} style={{ '--v': now[id] }} onChange={(e) => tuning.set({ [id]: Number(e.target.value) })} /></label>
        ))}
        <button type="button" className="switch" role="switch" aria-checked={now.king} onClick={() => tuning.set({ king: !now.king })}><span>The king speaks at each place</span><i /></button>
      </section>
      <section>
        <h3>Picture</h3>
        <div className="grades" role="radiogroup" aria-label="Picture">
          {levels.map((l) => <label key={l}><input type="radio" name="picture" value={l} checked={now.picture === l} onChange={() => tuning.set({ picture: l })} /><span>{cap(l)}</span></label>)}
        </div>
        <p>{now.picture === 'auto' ? <>Follows what your device can carry. Now: <b>{cap(fine)}</b></> : kinds[now.picture]}</p>
      </section>
      <section>
        <h3>What was said</h3>
        {told.length ? <ol className="told-log">{told.map((t) => <li key={t.text}><button type="button" onClick={() => again(t)} aria-label={`Hear again: ${t.text}`}><Mark of={t.who === 'king' ? 'top' : 'guide'} size={20} /><span>{t.text}</span></button></li>)}</ol> : <p>Nobody has spoken yet.</p>}
      </section>
    </div>
  )
}
