import { useEffect, useRef, useState } from 'react'
import icons from '../data/icons.json'
import { projects } from '../data/projects'
import { jobs, services, skills } from '../data/profile'
import { isStill, setWarp, stopY } from '../hooks'
import { sound } from '../sound'

export default function World({ api, onProgress, onLit, onLand, onReady, ...events }) {
  const canvas = useRef(null)
  const tags = useRef(null)
  const latest = useRef(events)
  const [flat, setFlat] = useState(false)
  useEffect(() => { latest.current = events })

  useEffect(() => {
    let gone = false
    let made = null
    const on = (name) => (...a) => latest.current[name](...a)
    const start = async () => {
      try {
        const [{ createUniverse }] = await Promise.all([import('../universe/engine'), document.fonts.load('600 40px Grenze'), document.fonts.load('400 20px "Faculty Glyphic"')])
        if (gone) return
        onProgress({ part: 0.05, name: '' })
        made = await createUniverse({
          canvas: canvas.current, tags: tags.current, projects, skills, services, jobs, icons, still: isStill(), play: sound.play,
          onProgress: (part, name) => !gone && onProgress({ part, name }),
          onLit: () => !gone && onLit(),
          onLand: (n) => !gone && onLand(n),
          onStop: on('onStop'), onLayer: on('onLayer'), onWorld: on('onWorld'), onSkill: on('onSkill'), onHot: on('onHot'), onStep: on('onStep'), onAir: on('onAir'),
        })
        if (gone || !made) { made?.destroy(); return }
        api.current = made
        setWarp(made.warp)
        if (import.meta.env.DEV) window.world = made
      } catch (error) {
        if (gone) return
        // No 3D on this device: the page still works, on a plain sky.
        console.warn('3D is not available here.', error)
        setFlat(true)
      }
      onProgress({ part: 1, name: '' })
      onLand(projects.length)
      // The last mark burns for a moment before the name appears.
      setTimeout(() => !gone && onReady(), isStill() ? 300 : 900)
    }
    start()
    return () => { gone = true; made?.destroy(); api.current = null; setWarp(null) }
    // The world is built once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Without the 3D world, the scroll alone tells where the visitor is.
  useEffect(() => {
    if (!flat) return undefined
    let shown = -1
    const look = () => {
      const far = [...document.querySelectorAll('[data-stop]')].map((el) => Math.abs(stopY(el) - scrollY)), near = far.indexOf(Math.min(...far))
      if (near !== shown) { shown = near; latest.current.onStop(near) }
    }
    look()
    addEventListener('scroll', look, { passive: true })
    addEventListener('resize', look)
    return () => { removeEventListener('scroll', look); removeEventListener('resize', look) }
  }, [flat])

  return (
    <div className={`world${flat ? ' flat' : ''}`} aria-hidden="true">
      <canvas ref={canvas} />
      <div ref={tags} className="tags" />
    </div>
  )
}
