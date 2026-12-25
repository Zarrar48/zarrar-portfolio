import { useEffect, useRef, useState } from 'react'
import Mark from './Mark'

export default function Viewer({ viewer, onMove, onClose }) {
  const dialog = useRef(null)
  const body = useRef(null)
  const strip = useRef(null)
  const open = Boolean(viewer)
  const index = viewer?.index
  const [large, setLarge] = useState(null) // the picture that is shown larger than the screen

  useEffect(() => {
    if (open && !dialog.current.open) dialog.current.showModal()
    if (!open && dialog.current.open) dialog.current.close()
  }, [open])

  useEffect(() => {
    body.current?.scrollTo(0, 0)
    const thumb = strip.current?.children[index]
    if (thumb) strip.current.scrollTo({ left: thumb.offsetLeft - strip.current.clientWidth / 2 + thumb.clientWidth / 2, behavior: 'smooth' })
  }, [index, open])

  const count = viewer?.items.length
  const move = (n) => onMove((index + n + count) % count)
  const keys = (e) => {
    if (!viewer || e.target.tagName === 'VIDEO') return
    if (e.key === 'ArrowRight') move(1)
    if (e.key === 'ArrowLeft') move(-1)
  }
  const item = viewer?.items[index]

  return (
    <dialog
      ref={dialog}
      className="viewer"
      aria-label="Project screens"
      style={viewer && { '--tint': viewer.project.color, '--x': `${viewer.x || innerWidth / 2}px`, '--y': `${viewer.y || innerHeight / 2}px` }}
      onClose={onClose}
      onKeyDown={keys}
    >
      {item && (
        <>
          <div className="viewer-bar">
            <Mark of={viewer.project.id} size={34} />
            <p><b>{viewer.project.name}</b><span>{item.title}, {index + 1} of {count}</span></p>
            <button type="button" className="round" aria-label="Previous screen" onClick={() => move(-1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4l-8 8 8 8" /></svg></button>
            <button type="button" className="round" aria-label="Next screen" onClick={() => move(1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4l8 8-8 8" /></svg></button>
            <button type="button" className="round" aria-label="Close" onClick={onClose}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button>
          </div>
          <div className="viewer-body" ref={body} onClick={(e) => e.target === e.currentTarget && onClose()}>
            {item.video ? (
              <video key={item.video} src={item.video} poster={item.small} width={item.w} height={item.h} controls autoPlay playsInline />
            ) : (
              <button key={item.full} type="button" className={`shown${item.w < 1000 ? ' phone' : ''}${large === item.full ? ' large' : ''}`} aria-label={large === item.full ? 'Show the whole picture' : 'Show it larger'} onClick={() => setLarge(large === item.full ? null : item.full)}>
                <img src={item.full} width={item.w} height={item.h} alt={`${viewer.project.name}: ${item.title}`} />
              </button>
            )}
          </div>
          <div className="strip" ref={strip}>
            {viewer.items.map((x, i) => (
              <button key={x.name} type="button" className={i === index ? 'on' : ''} aria-label={x.title} aria-current={i === index} onClick={() => onMove(i)} style={{ aspectRatio: `${x.w} / ${x.h}` }}>
                <img src={x.small} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        </>
      )}
    </dialog>
  )
}
