import { useEffect, useRef, useState } from 'react'
import { projects } from '../data/projects'
import { jobs, skills } from '../data/profile'
import { getScene } from '../data/shots'

export default function World({ api, onProgress, onReady, ...events }) {
  const canvas = useRef(null)
  const latest = useRef(events)
  const [flat, setFlat] = useState(false)
  useEffect(() => { latest.current = events })

  useEffect(() => {
    let gone = false
    let made = null
    const start = async () => {
      try {
        const [{ createWorld }] = await Promise.all([import('../world/engine'), document.fonts.load('800 40px "Archivo Variable"')])
        if (gone) return
        made = await createWorld({
          canvas: canvas.current,
          projects: projects.map((p) => ({ ...p, scene: getScene(p) })),
          skills,
          jobs,
          still: matchMedia('(prefers-reduced-motion: reduce)').matches,
          onProgress: (part, name) => !gone && onProgress({ part, name }),
          onStop: (i) => latest.current.onStop(i),
          onShot: (...a) => latest.current.onShot(...a),
          onLayer: (...a) => latest.current.onLayer(...a),
          onWorld: (...a) => latest.current.onWorld(...a),
        })
        if (gone) { made?.destroy(); return }
        api.current = made
        if (import.meta.env.DEV) window.world = made
      } catch (error) {
        // No 3D on this device: the page still works, on plain skies.
        console.warn('3D is not available here.', error)
        if (gone) return
        setFlat(true)
      }
      onProgress({ part: 1, name: '' })
      setTimeout(() => !gone && onReady(), 350)
    }
    start()
    return () => { gone = true; made?.destroy(); api.current = null }
    // The world is built once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <canvas ref={canvas} className={`world${flat ? ' flat' : ''}`} aria-hidden="true" />
}
