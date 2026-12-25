import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { stories } from '../data/stories'
import { getShots } from '../data/shots'
import { isStill } from '../hooks'
import Mark from './Mark'

// Walks a visitor through a project: its real screens stand around them, and
// every press leads to the screen that button really opens.
export default function Stage({ project, world, hot, covered, onOpen, onClose }) {
  const dialog = useRef(null)
  const spot = useRef(null)
  const wheel = useRef(0)
  const story = stories[project.id]
  const shots = useMemo(() => getShots(project.id), [project.id])
  const shot = useCallback((name) => shots.find((s) => s.name === name), [shots])
  const [step, setStep] = useState(0)
  const [seen, setSeen] = useState(-1)
  const [playing, setPlaying] = useState(() => !isStill())
  const [pressing, setPressing] = useState(false)
  const now = story[step]
  const last = step === story.length - 1
  const flat = !world.current

  useEffect(() => {
    const box = dialog.current
    box.showModal()
    const told = new Set(story.map((s) => s.shot))
    const rest = [...shots.filter((s) => !told.has(s.name)), ...shots.filter((s) => told.has(s.name)).slice(1)]
    world.current?.visit(project, rest.slice(0, 4))
    hot.current = (x, y) => { if (spot.current) spot.current.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` }
    const engine = world.current
    return () => { engine?.leave(); hot.current = null; if (box.open) box.close() }
    // One visit per project.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (flat) { setSeen(step); return undefined }
    let gone = false
    world.current.show(shot(now.shot), now, story[step + 1] && shot(story[step + 1].shot), () => !gone && setSeen(step))
    return () => { gone = true }
  }, [step, flat, now, shot, story, world])

  const go = useCallback((i) => { setPressing(false); setStep(Math.max(0, Math.min(story.length - 1, i))) }, [story.length])
  const press = useCallback(() => {
    if (!now.tap || pressing) return
    setPressing(true)
    world.current?.press(...now.tap)
    setTimeout(() => go(step + 1), isStill() ? 0 : 420)
  }, [now, pressing, world, go, step])
  const byHand = (run) => () => { setPlaying(false); run() }

  // Left alone, the visit plays itself.
  const ready = seen === step
  useEffect(() => {
    if (!playing || !ready || last || covered) return undefined
    const timer = setTimeout(press, now.draw || now.live ? 9000 : step === 0 ? 5600 : 4600)
    return () => clearTimeout(timer)
  }, [playing, ready, last, covered, press, now, step])

  const keys = (e) => {
    if (e.key === 'ArrowRight') byHand(last ? () => {} : press)()
    if (e.key === 'ArrowLeft') byHand(() => go(step - 1))()
  }
  const roll = (e) => {
    if (flat || Math.abs(e.deltaY) < 12 || e.timeStamp - wheel.current < 900) return
    wheel.current = e.timeStamp
    byHand(() => (e.deltaY > 0 ? !last && press() : go(step - 1)))()
  }
  const touch = (kind) => (e) => {
    if (kind === 'down') e.currentTarget.setPointerCapture(e.pointerId)
    const used = world.current?.pointer(e.nativeEvent, kind)
    if (kind === 'down' && used) setPlaying(false)
    e.currentTarget.style.cursor = used ? (now.draw ? 'crosshair' : 'pointer') : ''
  }
  const link = project.links.find(([, url]) => !url.includes('contra.com'))
  const picture = shot(now.shot)

  return (
    <dialog ref={dialog} className={`stage${flat ? ' flat' : ''}`} aria-label={`Inside ${project.name}`} style={{ '--tint': project.color }} onClose={(e) => e.target === e.currentTarget && !e.currentTarget.open && onClose()} onKeyDown={keys} onWheel={roll}>
      {flat
        ? <div className="stage-flat"><div style={{ '--r': picture.w / picture.h }}><img src={picture.full} width={picture.w} height={picture.h} alt={`${project.name}: ${picture.title}`} />{now.tap && <button type="button" className="spot-flat" style={{ left: `${now.tap[0] * 100}%`, top: `${(now.tap[1] * picture.w / picture.h) * 100}%` }} aria-label={now.label} onClick={press} />}</div></div>
        : <div className="stage-touch" onPointerDown={touch('down')} onPointerMove={touch('move')} onPointerUp={touch('up')} onPointerCancel={touch('up')} />}

      {!flat && now.tap && (
        <div ref={spot} className={`spot${ready ? ' ready' : ''}${pressing ? ' pressing' : ''}`}>
          <button type="button" tabIndex={-1} aria-hidden="true" onClick={byHand(press)}><i /><i /></button>
          {playing && <svg key={step} className="hand" viewBox="0 0 24 24" style={{ '--wait': now.draw || now.live ? '7.2s' : step === 0 ? '3.6s' : '2.6s' }} aria-hidden="true"><path d="M4 2l15 11.500-6.600.9L9 21z" /></svg>}
        </div>
      )}

      <div className="stage-bar">
        <Mark of={project.id} size={34} />
        <p><b>{project.name}</b>{project.note && <span>{project.note}</span>}</p>
        <button type="button" className="btn small" onClick={() => onOpen(project.id, now.shot)}>All screens</button>
        <button type="button" className="round" aria-label={`Leave ${project.name}`} onClick={onClose}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button>
      </div>

      <div className="stage-foot">
        <p className="say" key={step} aria-live="polite">{now.say}</p>
        <div className="stage-actions">
          <button type="button" className="round" aria-label="Go back a step" disabled={step === 0} onClick={byHand(() => go(step - 1))}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4l-8 8 8 8" /></svg></button>
          {last
            ? <>{link && <a className="btn solid" href={link[1]} target="_blank" rel="noreferrer">{link[0]}</a>}<button type="button" className={link ? 'btn' : 'btn solid'} onClick={() => onOpen(project.id, project.scene[0])}>See all {shots.length} screens</button><button type="button" className="btn" onClick={() => go(0)}>Start again</button></>
            : <button type="button" className="btn solid" onClick={byHand(press)}>{now.label}</button>}
          {!last && !isStill() && <button type="button" className="round" aria-label={playing ? 'Pause' : 'Play'} onClick={() => setPlaying(!playing)}><svg viewBox="0 0 24 24" aria-hidden="true">{playing ? <path d="M8 5v14M16 5v14" /> : <path d="M8 5l11 7-11 7z" />}</svg></button>}
        </div>
        <ol className="steps">{story.map((s, i) => <li key={i}><button type="button" className={i === step ? 'on' : i < step ? 'done' : ''} aria-label={`Step ${i + 1}: ${shot(s.shot).title}`} aria-current={i === step ? 'step' : undefined} onClick={byHand(() => go(i))} /></li>)}</ol>
      </div>
    </dialog>
  )
}
