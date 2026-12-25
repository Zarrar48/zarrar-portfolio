import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Analytics } from '@vercel/analytics/react'
import World from './components/World'
import Welcome from './components/Welcome'
import Saga from './components/Saga'
import Passage from './components/Passage'
import Nav from './components/Nav'
import Journey from './components/Journey'
import Stage from './components/Stage'
import Crossing from './components/Crossing'
import Flight from './components/Flight'
import Herald from './components/Herald'
import Viewer from './components/Viewer'
import Scroll, { Landed } from './components/Scroll'
import { links } from './data/profile'
import { projects } from './data/projects'
import { getItems } from './data/shots'
import { placeAt } from './data/route'
import { sections } from './data/paintings'
import { flyTo, isStill, setBack, setWarp, stopY, useGlide, useHeader } from './hooks'
import { sound } from './sound'
import { expect, lasts, speak } from './voice'

// Always start at the welcome screen, also after a reload.
if (typeof history !== 'undefined' && 'scrollRestoration' in history) history.scrollRestoration = 'manual'

const find = (id) => projects.find((p) => p.id === id)
const frames = (n) => new Promise((r) => { const next = () => (n-- ? requestAnimationFrame(next) : r()); setTimeout(r, 400); next() })
// The section in front of the visitor, on the painted page and in the world.
const onSaga = () => { let best = 'top', far = Infinity; for (const id of sections) { const el = document.querySelector(`.saga #${id}`); if (!el) continue; const r = el.getBoundingClientRect(), d = r.top < innerHeight * 0.45 && r.bottom > innerHeight * 0.25 ? 0 : Math.min(Math.abs(r.top - innerHeight * 0.45), Math.abs(r.bottom - innerHeight * 0.25)); if (d <= far) { far = d; best = id } } return best }
const inWorld = () => [...document.querySelectorAll('.page [data-stop]')].reduce((a, b) => (Math.abs(stopY(b) - scrollY) < Math.abs(stopY(a) - scrollY) ? b : a)).id.replace(/-inside$/, '').replace(/^experience-1$/, 'experience')

export default function App() {
  const world = useRef(null)
  const hot = useRef(null)
  const [lit, setLit] = useState(false) // the king is on screen
  const [crowned, setCrowned] = useState(0) // how many points of the crown are home
  const [stage, setStage] = useState('loading') // loading, ready, inside
  const [stop, setStop] = useState(0)
  const [viewer, setViewer] = useState(null)
  const [visit, setVisit] = useState(null)
  const [scroll, setScroll] = useState(false) // the resume is open
  const [flight, setFlight] = useState(false) // up in the air, over everything
  const [near, setNear] = useState(null) // the place under the raven
  const [landed, setLanded] = useState(false) // the raven has brought it
  const [layers, setLayers] = useState({})
  const [tools, setTools] = useState({})
  // The painted page (2D) or the world (3D). index.html has chosen already: the visitor's
  // last choice, else what this device can carry.
  const [view, setView] = useState(() => (typeof document === 'undefined' ? '2d' : document.documentElement.dataset.view ?? '3d'))
  const [asked, setAsked] = useState(view === '3d') // the world is only built when somebody wants to see it
  const [short, setShort] = useState('') // a word about it
  const passage = useRef(null)
  const turning = useRef(false)
  const loaded = useRef(null)
  const inside = stage === 'inside' && view === '3d'
  useGlide(inside && !visit && !viewer && !scroll && !flight)
  useHeader()

  useEffect(() => { if (view === '3d' && !location.hash) scrollTo(0, 0) }, [view, inside])
  useEffect(() => { document.documentElement.classList.toggle('locked', view === '3d' && (!inside || flight)) }, [view, inside, flight])
  useEffect(() => { document.documentElement.dataset.view = view }, [view])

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
  if (inside && !seen.includes(here)) setSeen([...seen, here])
  useEffect(() => { try { sessionStorage.setItem('seen', JSON.stringify(seen)) } catch { /* private window */ } }, [seen])
  useEffect(() => { if (!flight && view === '3d') sound.place(here) }, [here, flight, view])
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
    if (!world.current || view === '2d') { land(); return }
    page.classList.add('delivering')
    world.current.deliver(land)
  }, [view])
  const quietly = useCallback(() => setLanded(false), [])
  const takeOff = useCallback(() => { setBack(null); setNear(null); setFlight(true) }, [])
  const touchDown = useCallback((id) => { setFlight(false); if (id) { setBack({ from: 'sky' }); const el = document.getElementById(id); el.tabIndex = -1; el.focus({ preventScroll: true }) } }, [])

  const openItems = useCallback((id, name) => {
    const project = find(id)
    const items = getItems(project)
    setViewer({ project, items, index: Math.max(0, items.findIndex((i) => i.name === name)) })
  }, [])

  const flip = async (to) => {
    if (turning.current) return
    turning.current = true
    try { localStorage.setItem('view', to) } catch { /* private window */ }
    setShort('')
    if (to === '3d') sound.start() // while the click still counts
    try {
      if (to === '2d') {
        sound.leave()
        const id = inside ? inWorld() : 'top'
        await passage.current.cover(id)
        flushSync(() => { setView('2d'); setFlight(false); setBack(null); if (stage !== 'inside') { setAsked(false); setStage('loading'); setLit(false); setCrowned(0) } })
        world.current?.rest(true)
        setWarp(null)
        scrollTo({ top: id === 'top' ? 0 : stopY(document.querySelector(`.saga #${id}`)), behavior: 'instant' })
        // This one is painted already.
        const own = passage.current.place(id)
        own?.classList.add('inked', 'dry')
        await Promise.race([own?.querySelector('img')?.decode().catch(() => {}), new Promise((r) => { setTimeout(r, 900) })])
        await frames(2)
        await passage.current.settle(id)
      } else {
        const id = onSaga()
        await passage.current.lift(id)
        const waits = world.current ? null : new Promise((yes, no) => { loaded.current = { yes, no } })
        flushSync(() => { setView('3d'); setAsked(true) })
        if (waits) { passage.current.wait(true); await waits }
        flushSync(() => setStage('inside'))
        const el = document.querySelector(`.page #${id}`)
        scrollTo({ top: el && id !== 'top' ? stopY(el) : 0, behavior: 'instant' })
        world.current.rest(false)
        setWarp(world.current.warp)
        await new Promise((r) => { setTimeout(r, isStill() ? 0 : 900) })
        await passage.current.wash()
      }
    } catch (error) {
      console.warn('The passage did not work.', error)
      passage.current?.hide()
      if (to === '2d') setView('2d')
    }
    loaded.current = null
    turning.current = false
  }
  // The world could not be built: back to the painted page, with a word about it.
  const fail = () => {
    setAsked(false); setView('2d'); setLit(false); setCrowned(0)
    setShort('This device can’t show the 3D world. This page has everything that is in it.')
    loaded.current?.no(new Error('no 3D'))
  }
  const awake = () => { if (loaded.current) loaded.current.yes(); else setStage((s) => (s === 'loading' ? 'ready' : s)) }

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
      {view === '2d' && <Saga onFlip={flip} onOpen={openItems} onScroll={unroll} onSay={(text) => speak('raven', text)} />}
      {asked && <World
        resting={view === '2d'}
        onFail={fail}
        api={world}
        onLit={() => setLit(true)}
        onLand={setCrowned}
        onReady={awake}
        onStop={setStop}
        onLayer={chooseLayer}
        onWorld={(id) => flyTo(id)}
        onSkill={chooseTool}
        onHot={(x, y) => hot.current?.(x, y)}
        onStep={enterProject}
        onAir={setNear}
      />}
      {asked && <Crossing />}
      <Herald here={here} active={inside && !visit && !viewer && !scroll && !flight} />
      {asked && view === '3d' && <Welcome onFlip={flip} stage={stage} lit={lit} crowned={crowned} onEnter={enter} onScroll={unroll} />}
      {asked && <div className={`page${visit ? ' away' : ''}`} hidden={view === '2d'} inert={!inside || flight}>
        <Nav onFlip={flip} stop={stop} seen={seen} world={world} onEnter={enterProject} onScroll={unroll} onFly={lit && !isStill() ? takeOff : null} />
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
      </div>}
      <Passage api={passage} lit={lit} crowned={crowned} />
      {short && <div className="landed" role="status"><p><b>{short}</b></p><button type="button" className="round" aria-label="Close" onClick={() => setShort('')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button></div>}
      {flight && <Flight world={world} near={near} onClose={touchDown} onEnter={enterProject} />}
      {visit && <Stage key={visit.id} project={visit} world={world} hot={hot} covered={Boolean(viewer)} onOpen={openItems} onClose={() => setVisit(null)} />}
      <Viewer viewer={viewer} onMove={(index) => setViewer((v) => ({ ...v, index }))} onClose={() => setViewer(null)} />
      {scroll && <Scroll onClose={() => setScroll(false)} onSend={send} onReady={() => world.current?.readyCourier()} />}
      {landed && <Landed onClose={quietly} />}
      <Analytics />
    </>
  )
}
