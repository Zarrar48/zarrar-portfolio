import { useCallback, useEffect, useRef, useState } from 'react'
import { Analytics } from '@vercel/analytics/react'
import World from './components/World'
import Welcome from './components/Welcome'
import Nav from './components/Nav'
import Journey from './components/Journey'
import Stage from './components/Stage'
import Crossing from './components/Crossing'
import Herald from './components/Herald'
import Viewer from './components/Viewer'
import Scroll, { Landed } from './components/Scroll'
import { links } from './data/profile'
import { projects } from './data/projects'
import { getItems } from './data/shots'
import { placeAt } from './data/route'
import { flyTo, useGlide, useHeader } from './hooks'
import { sound } from './sound'
import { expect, lasts, speak } from './voice'

// Always start at the welcome screen, also after a reload.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual'

const find = (id) => projects.find((p) => p.id === id)

export default function App() {
  const world = useRef(null)
  const hot = useRef(null)
  const [progress, setProgress] = useState({ part: 0, name: '' })
  const [lit, setLit] = useState(false) // the king is on screen
  const [stage, setStage] = useState('loading') // loading, ready, inside
  const [stop, setStop] = useState(0)
  const [viewer, setViewer] = useState(null)
  const [visit, setVisit] = useState(null)
  const [scroll, setScroll] = useState(false) // the resume is open
  const [landed, setLanded] = useState(false) // the raven has brought it
  const [layers, setLayers] = useState({})
  const [tools, setTools] = useState({})
  const inside = stage === 'inside'
  useGlide(inside && !visit && !viewer && !scroll)
  useHeader()

  useEffect(() => {
    if (!location.hash) scrollTo(0, 0)
    document.documentElement.classList.toggle('locked', !inside)
  }, [inside])

  const enter = useCallback(() => {
    setStage('inside')
    world.current?.enter()
    sound.start()
    const id = location.hash.slice(1)
    if (id && document.getElementById(id)) setTimeout(() => flyTo(id), 900)
  }, [])

  // The music follows the visitor from place to place.
  // Every place the visitor has been to, for the map.
  const [seen, setSeen] = useState(() => { try { return JSON.parse(sessionStorage.getItem('seen')) ?? ['top'] } catch { return ['top'] } })
  const here = placeAt(stop).id
  if (stage === 'inside' && !seen.includes(here)) setSeen([...seen, here])
  useEffect(() => { try { sessionStorage.setItem('seen', JSON.stringify(seen)) } catch { /* private window */ } }, [seen])
  useEffect(() => { sound.place(here) }, [here])
  useEffect(() => { sound.inside(Boolean(visit)) }, [visit])

  const unroll = useCallback(() => { setLanded(false); setScroll(true) }, [])
  // The raven flies in with the resume. The file comes when it lets go.
  const send = useCallback(() => {
    const page = document.documentElement
    const land = () => {
      page.classList.remove('delivering')
      const a = Object.assign(document.createElement('a'), { href: links.resume, download: '' })
      document.body.append(a)
      a.click()
      a.remove()
      setLanded(true)
    }
    setScroll(false)
    if (!world.current) { land(); return }
    page.classList.add('delivering')
    world.current.deliver(land)
  }, [])
  const quietly = useCallback(() => setLanded(false), [])

  const openItems = useCallback((id, name) => {
    const project = find(id)
    const items = getItems(project)
    setViewer({ project, items, index: Math.max(0, items.findIndex((i) => i.name === name)) })
  }, [])

  const enterProject = useCallback((id) => setVisit(find(id)), [])

  const chooseLayer = useCallback((id, n) => {
    setLayers((all) => ({ ...all, [id]: n }))
    world.current?.layer(id, n)
  }, [])

  const chooseTool = useCallback((k, i) => {
    setTools((all) => ({ ...all, [k]: i }))
    world.current?.skill(k, i)
  }, [])

  return (
    <>
      <World
        api={world}
        onProgress={setProgress}
        onLit={() => setLit(true)}
        onReady={() => setStage((s) => (s === 'loading' ? 'ready' : s))}
        onStop={setStop}
        onLayer={chooseLayer}
        onWorld={(id) => flyTo(id)}
        onSkill={chooseTool}
        onHot={(x, y) => hot.current?.(x, y)}
        onStep={enterProject}
      />
      <Crossing />
      <Herald here={here} active={inside && !visit && !viewer && !scroll} />
      <Welcome stage={stage} lit={lit} progress={progress} onEnter={enter} onScroll={unroll} />
      <div className={`page${visit ? ' away' : ''}`} inert={!inside}>
        <Nav stop={stop} seen={seen} world={world} onEnter={enterProject} onScroll={unroll} />
        <Journey
          stop={stop}
          layers={layers} onLayer={chooseLayer}
          tools={tools} onTool={chooseTool}
          onOpen={openItems} onEnter={enterProject}
          onSignal={(name) => world.current?.signal(name)}
          onSay={(text) => { expect('raven', text); world.current?.say(lasts('raven', text) + 0.75); setTimeout(() => speak('raven', text, { onEnd: () => world.current?.hush() }), sound.off ? 0 : 750) }}
          onTrick={(name) => world.current?.trick(name)}
          onScroll={unroll}
        />
      </div>
      {visit && <Stage key={visit.id} project={visit} world={world} hot={hot} covered={Boolean(viewer)} onOpen={openItems} onClose={() => setVisit(null)} />}
      <Viewer viewer={viewer} onMove={(index) => setViewer((v) => ({ ...v, index }))} onClose={() => setViewer(null)} />
      {scroll && <Scroll onClose={() => setScroll(false)} onSend={send} onReady={() => world.current?.readyCourier()} />}
      {landed && <Landed onClose={quietly} />}
      <Analytics />
    </>
  )
}
