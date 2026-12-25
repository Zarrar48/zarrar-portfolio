import { useEffect, useRef } from 'react'
import icons from '../data/icons.json'
import { projects } from '../data/projects'
import { jobs, services, skills } from '../data/profile'
import { isStill, setWarp } from '../hooks'
import { sound } from '../sound'
import { showFine, tuning } from '../tuning'

export default function World({ api, onLit, onLand, onReady, onFail, resting, ...events }) {
  const canvas = useRef(null)
  const tags = useRef(null)
  const latest = useRef(events)
  useEffect(() => { latest.current = events })

  useEffect(() => {
    let gone = false
    let made = null
    const on = (name) => (...a) => latest.current[name](...a)
    const start = async () => {
      try {
        const [{ createUniverse }] = await Promise.all([import('../universe/engine'), document.fonts.load('600 40px Grenze'), document.fonts.load('400 20px "Faculty Glyphic"')])
        if (gone) return
        made = await createUniverse({
          canvas: canvas.current, tags: tags.current, projects, skills, services, jobs, icons, still: isStill(), closed: () => gone, picture: tuning.now.picture, detail: tuning.now, onFine: showFine, play: (...how) => sound.play(...how),
          onLit: () => !gone && onLit(),
          onLand: (n) => !gone && onLand(n),
          onStop: on('onStop'), onLayer: on('onLayer'), onWorld: on('onWorld'), onSkill: on('onSkill'), onWear: on('onWear'), onHot: on('onHot'), onStep: on('onStep'), onAir: on('onAir'), onHeavy: on('onHeavy'),
        })
        if (gone || !made) { made?.destroy(); return }
        api.current = made
        setWarp(made.warp)
        if (import.meta.env.DEV) window.world = made
      } catch (error) {
        if (gone) return
        // No 3D on this device: the painted page has everything too.
        console.warn('3D is not available here.', error)
        onFail()
        return
      }
      onLand(projects.length)
      // The last mark burns for a moment before the name appears.
      setTimeout(() => !gone && onReady(), isStill() ? 300 : 900)
    }
    start()
    const unwatch = tuning.watch((change) => { if (change.picture) made?.picture(change.picture); made?.fit(change) })
    return () => { gone = true; unwatch(); made?.destroy(); api.current = null; setWarp(null) }
    // The world is built once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className={`world${resting ? ' resting' : ''}`} aria-hidden="true">
      <canvas ref={canvas} />
      <div ref={tags} className="tags" />
    </div>
  )
}
