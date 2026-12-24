import { useCallback, useEffect, useRef, useState } from 'react'
import { Analytics } from '@vercel/analytics/react'
import World from './components/World'
import Welcome from './components/Welcome'
import Nav from './components/Nav'
import Journey from './components/Journey'
import Viewer from './components/Viewer'
import Guide from './components/Guide'
import { projects } from './data/projects'
import { getItems } from './data/shots'
import { flyTo, useReveal } from './hooks'

// Always start at the welcome screen, also after a reload.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual'

export default function App() {
  const world = useRef(null)
  const [progress, setProgress] = useState({ part: 0, name: '' })
  const [stage, setStage] = useState('loading') // loading, ready, inside
  const [stop, setStop] = useState(0)
  const [viewer, setViewer] = useState(null)
  const [layers, setLayers] = useState({})
  const inside = stage === 'inside'
  useReveal(inside)

  useEffect(() => {
    if (!location.hash) scrollTo(0, 0)
    document.documentElement.classList.toggle('locked', !inside)
  }, [inside])

  const enter = useCallback(() => {
    setStage('inside')
    world.current?.enter()
    const id = location.hash.slice(1)
    if (id && document.getElementById(id)) setTimeout(() => flyTo(id), 500)
  }, [])

  const openItems = useCallback((id, name, x, y) => {
    const project = projects.find((p) => p.id === id)
    const items = getItems(project)
    setViewer({ project, items, index: Math.max(0, items.findIndex((i) => i.name === name)), x, y })
  }, [])

  const chooseLayer = useCallback((id, n) => {
    setLayers((all) => ({ ...all, [id]: n }))
    world.current?.layer(id, n)
  }, [])

  return (
    <>
      <World
        api={world}
        onProgress={setProgress}
        onReady={() => setStage((s) => (s === 'loading' ? 'ready' : s))}
        onStop={setStop}
        onShot={openItems}
        onLayer={chooseLayer}
        onWorld={flyTo}
      />
      <Welcome stage={stage} progress={progress} onEnter={enter} />
      <div className="page" inert={!inside}>
        <Nav stop={stop} />
        <Journey layers={layers} onLayer={chooseLayer} onOpen={openItems} onSkill={(n) => world.current?.skill(n)} />
        <Guide onOpen={openItems} />
      </div>
      <Viewer viewer={viewer} onMove={(index) => setViewer((v) => ({ ...v, index }))} onClose={() => setViewer(null)} />
      <Analytics />
    </>
  )
}
