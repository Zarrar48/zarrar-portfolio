import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Analytics } from '@vercel/analytics/react'
import World from './components/World'
import Tuning from './components/Tuning'
import Welcome from './components/Welcome'
import Greeting from './components/Greeting'
import Saga from './components/Saga'
import Passage from './components/Passage'
import Flip from './components/Flip'
import Mark from './components/Mark'
import Nav from './components/Nav'
import Journey from './components/Journey'
import Stage from './components/Stage'
import Crossing from './components/Crossing'
import Flight from './components/Flight'
import Herald from './components/Herald'
import Viewer from './components/Viewer'
import Scroll, { Landed } from './components/Scroll'
import { links, skills } from './data/profile'
import { projects } from './data/projects'
import { getItems } from './data/shots'
import { place, placeAt } from './data/route'
import { sections } from './data/paintings'
import { able, webgl } from './able'
import { again } from './again'
import { flyTo, isStill, setBack, setWarp, stopY, useGlide, useHeader, useKeep } from './hooks'
import { sound } from './sound'
import { sideways, upright } from './turn'
import { hush, lasts, nevermind, speak } from './voice'

// Always start at the welcome screen, also after a reload.
if (typeof history !== 'undefined' && 'scrollRestoration' in history) history.scrollRestoration = 'manual'

const find = (id) => projects.find((p) => p.id === id)
const frames = (n) => new Promise((r) => { const next = () => (n-- ? requestAnimationFrame(next) : r()); setTimeout(r, 400); next() })
// The section in front of the visitor, on the painted page and in the world.
const onSaga = () => { let best = 'top', far = Infinity; for (const id of sections) { const el = document.querySelector(`.saga #${id}`); if (!el) continue; const r = el.getBoundingClientRect(), d = r.top < innerHeight * 0.45 && r.bottom > innerHeight * 0.25 ? 0 : Math.min(Math.abs(r.top - innerHeight * 0.45), Math.abs(r.bottom - innerHeight * 0.25)); if (d <= far) { far = d; best = id } } return best }
const inWorld = () => [...document.querySelectorAll('.page [data-stop]')].reduce((a, b) => (Math.abs(stopY(b) - scrollY) < Math.abs(stopY(a) - scrollY) ? b : a)).id.replace(/-inside$/, '').replace(/^experience-1$/, 'experience').replace(`skills-${skills.length + 1}`, 'skills')

export default function App() {
  const world = useRef(null)
  const hot = useRef(null)
  const [lit, setLit] = useState(false) // the king is on screen
  const [part, setPart] = useState(0) // how much of the world is there, 0 to 1
  const [swift, setSwift] = useState(false) // it opens behind a painting, without the welcome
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
  // The painted page (2D) or the world (3D). index.html has chosen already: 2D, or 3D for
  // those who had gone there and load the page again.
  const [view, setView] = useState(() => (typeof document === 'undefined' ? '2d' : document.documentElement.dataset.view ?? '3d'))
  const [asked, setAsked] = useState(view === '3d') // the world is only built when somebody wants to see it
  const [short, setShort] = useState(false) // it did not open
  const [blind, setBlind] = useState(null) // why this browser can't draw in 3D: 'none' or 'off'
  const [heavy, setHeavy] = useState(false) // the world is too much for this device
  const [greet, setGreet] = useState(view === '2d') // the painted page says who it is about
  const [offer, setOffer] = useState(false) // this device can show the world as well
  const passage = useRef(null)
  const turning = useRef(false)
  const loaded = useRef(null)
  const inside = stage === 'inside' && view === '3d'
  useGlide((inside || view === '2d') && !visit && !viewer && !scroll && !flight, view)
  useHeader(view === '3d' && inside)
  useKeep(inside || view === '2d', view === '3d' ? '.page [data-stop]' : '.saga :is(section, article, li)[id]')

  useEffect(() => { if (view === '3d' && !location.hash) scrollTo(0, 0) }, [view, inside])
  useEffect(() => { document.documentElement.classList.toggle('locked', view === '3d' && (!inside || flight)) }, [view, inside, flight])
  useEffect(() => { document.documentElement.dataset.view = view }, [view])

  // Once the page stands and the visitor has looked around, those who can walk through the
  // world with ease hear about it. Who said no is not asked again on this visit.
  const greeted = useCallback(() => setGreet(false), [])
  useEffect(() => {
    if (view !== '2d' || greet || asked) return undefined
    try { if (sessionStorage.getItem('offered')) return undefined } catch { /* private window */ }
    let idle = 0
    // On a narrow screen it would lie over the first buttons, so there it waits until the page moves on.
    let word = () => {}
    const past = () => { if (scrollY > innerHeight * 0.6) { removeEventListener('scroll', past); if (!turning.current) word() } }
    const look = () => {
      if (turning.current) return
      const can = webgl()
      if (can === 'yes' && !able()) return
      word = can === 'yes' ? () => setOffer(true) : () => { setBlind(can); try { sessionStorage.setItem('offered', '1') } catch { /* private window */ } }
      if (innerWidth >= 1000 || scrollY > innerHeight * 0.6) word(); else addEventListener('scroll', past, { passive: true })
    }
    const wait = setTimeout(() => { if (window.requestIdleCallback) idle = requestIdleCallback(look, { timeout: 4000 }); else look() }, 1200)
    return () => { clearTimeout(wait); window.cancelIdleCallback?.(idle); removeEventListener('scroll', past) }
  }, [view, greet, asked])
  // It goes by itself when it is not answered. The way to 3D stays in the header.
  const notice = useRef(null)
  useEffect(() => {
    if (!offer) return undefined
    const timer = offer === 'going' ? setTimeout(() => setOffer(false), 500) : setInterval(() => { if (!document.hidden && !notice.current?.matches(':hover, :focus-within')) setOffer('going') }, innerWidth < 1000 ? 9000 : 16000)
    return () => { clearTimeout(timer); clearInterval(timer) }
  }, [offer])
  const decline = () => { setOffer(false); try { sessionStorage.setItem('offered', '1') } catch { /* private window */ } }

  const enter = useCallback(() => {
    setStage('inside')
    world.current?.enter()
    sound.start()
    const id = location.hash.slice(1)
    if (id && document.getElementById(id)) setTimeout(() => flyTo(id), 900)
  }, [])

  // The music follows the visitor from place to place.
  // Every place the visitor has been to, for the map and for the raven. Flying past doesn't count.
  const [seen, setSeen] = useState(() => { try { return JSON.parse(sessionStorage.getItem('seen')) ?? ['top'] } catch { return ['top'] } })
  const here = placeAt(stop).id
  useEffect(() => {
    if (!inside) return undefined
    const stay = setTimeout(() => setSeen((all) => (all.includes(here) ? all : [...all, here])), 1300)
    return () => clearTimeout(stay)
  }, [here, inside])
  useEffect(() => { try { sessionStorage.setItem('seen', JSON.stringify(seen)) } catch { /* private window */ } }, [seen])
  useEffect(() => { if (!flight && view === '3d') sound.place(here) }, [here, flight, view])
  useEffect(() => { sound.inside(Boolean(visit)) }, [visit])

  // In the halls, the king speaks about the one the visitor stands in.
  const along = stop - place.experience.from
  const spot = here === 'experience' && along % 2 ? `hall-${(along + 1) / 2}` : here
  // The raven calls first, then it speaks. Who walks on has heard enough.
  useEffect(() => nevermind, [here])
  const tellAloud = (text, how) => {
    hush()
    world.current?.say(lasts('raven', text) + 0.75)
    speak('raven', text, { ...how, after: sound.off ? 0 : 750, onEnd: () => { how?.onEnd?.(); world.current?.hush() } })
  }
  // On the painted page it is the only thing that is heard, and only when it was asked.
  const tellPainted = (text, how) => { hush(); sound.start(true); speak('raven', text, { ...how, onEnd: () => { how?.onEnd?.(); sound.rest() } }) }
  useEffect(() => {
    const el = view === '2d' && document.getElementById('guide')
    if (!el) return undefined
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); sound.prepare() } }, { rootMargin: '600px' })
    near.observe(el)
    return () => near.disconnect()
  }, [view])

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
  const takeOff = useCallback(() => { sideways(); setBack(null); setNear(null); setFlight(true) }, [])
  const touchDown = useCallback((id) => { upright(); setFlight(false); if (id) { setBack({ from: 'sky' }); const el = document.getElementById(id); el.tabIndex = -1; el.focus({ preventScroll: true }) } }, [])

  const openItems = useCallback((id, name) => {
    const project = find(id)
    const items = getItems(project)
    setViewer({ project, items, index: Math.max(0, items.findIndex((i) => i.name === name)) })
  }, [])

  const flip = async (to) => {
    if (turning.current) return
    if (to === '3d' && webgl() !== 'yes') { setOffer(false); setShort(false); setBlind(webgl()); return }
    turning.current = true
    try { sessionStorage.setItem('view', to); sessionStorage.setItem('offered', '1') } catch { /* private window */ }
    setShort(false); setHeavy(false); setOffer(false); setGreet(false)
    if (to === '3d') sound.start() // while the click still counts
    try {
      if (to === '2d') {
        sound.leave()
        const id = inside ? inWorld() : 'top'
        await passage.current.cover(id)
        flushSync(() => { setView('2d'); setFlight(false); setBack(null); if (stage !== 'inside') { setAsked(false); setStage('loading'); setLit(false); setPart(0); setSwift(false) } })
        world.current?.rest(true)
        setWarp(null)
        scrollTo({ top: id === 'top' ? 0 : stopY(document.querySelector(`.saga #${id}`)), behavior: 'instant' })
        // This one is painted already.
        const own = passage.current.place(id)
        own?.classList.add('sighted', 'dry')
        await Promise.race([own?.querySelector('img')?.decode().catch(() => {}), new Promise((r) => { setTimeout(r, 900) })])
        await frames(2)
        await passage.current.settle(id)
      } else {
        const id = onSaga()
        await passage.current.lift(id)
        const waits = world.current ? null : new Promise((yes, no) => { loaded.current = { yes, no } })
        flushSync(() => { setView('3d'); setAsked(true); if (waits) setSwift(true) })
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
    setAsked(false); setView('2d'); setLit(false); setPart(0); setSwift(false)
    again.stay(); setOffer(false); if (webgl() === 'yes') setShort(true); else setBlind(webgl())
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

  // Back to one set of skills, from the armour they belong to
  const wear = (k) => flyTo(k ? `skills-${k + 1}` : 'skills')

  return (
    <>
      {view === '2d' && greet && <Greeting onEnd={greeted} />}
      {view === '2d' && <Saga onFlip={flip} onOpen={openItems} onScroll={unroll} onSay={tellPainted} />}
      {asked && <World
        resting={view === '2d'}
        onFail={fail}
        onHeavy={() => { try { localStorage.setItem('heavy', '1') } catch { /* private window */ } setHeavy(true) }}
        api={world}
        onLit={() => setLit(true)}
        onPart={setPart}
        swift={swift}
        onReady={awake}
        onStop={setStop}
        onLayer={chooseLayer}
        onWorld={(id) => flyTo(id)}
        onSkill={chooseTool}
        onWear={wear}
        onHot={(x, y) => hot.current?.(x, y)}
        onStep={enterProject}
        onAir={setNear}
      />}
      {asked && <Crossing />}
      <Herald here={spot} active={inside && !visit && !viewer && !scroll && !flight} />
      {asked && view === '3d' && <Welcome onFlip={flip} stage={stage} lit={lit} part={part} onEnter={enter} onScroll={unroll} />}
      {asked && <div className={`page${visit ? ' away' : ''}`} hidden={view === '2d'} inert={!inside || flight}>
        <Nav onFlip={flip} stop={stop} seen={seen} world={world} onEnter={enterProject} onScroll={unroll} onFly={lit && !isStill() ? takeOff : null} />
        <Journey
          stop={stop} seen={seen}
          layers={layers} onLayer={chooseLayer}
          tools={tools} onTool={chooseTool}
          onPiece={(k) => world.current?.piece(k)} onWear={wear}
          onOpen={openItems} onEnter={enterProject}
          onSignal={(name) => world.current?.signal(name)}
          onSay={tellAloud}
          onTrick={(name) => world.current?.trick(name)}
          onScroll={unroll}
        />
      </div>}
      {asked && view === '3d' && <Tuning />}
      <Passage api={passage} part={part} />
      {blind && view === '2d' && !viewer && !scroll && <div className="landed offer" role="status">
        <Mark of="world" size={42} />
        <p><b>{blind === 'none' ? 'This browser has no WebGL support.' : 'WebGL is turned off in this browser.'}</b><span>{blind === 'none' ? 'The 3D world needs WebGL 2. It opens in a current Chrome, Edge, Firefox or Safari. Everything is here in 2D too.' : 'The 3D world needs it. Switch on graphics acceleration in the browser’s settings and restart it. Everything is here in 2D too.'}</span></p>
        <div><button type="button" className="btn solid small" onClick={() => setBlind(null)}>Stay in 2D</button></div>
      </div>}
      {short && view === '2d' && !viewer && !scroll && <div className="landed offer" role="status">
        <Mark of="world" size={42} />
        <p><b>The 3D world did not open.</b><span>{again.light ? 'It did not open in its lightest form either. If graphics acceleration is off in your browser’s settings, switch it on and try again.' : 'It may be too much for this device. You can open it anyway, in a lighter form.'}</span></p>
        <div><button type="button" className="btn solid small" onClick={again.lightly}>{again.light ? 'Try again' : 'Open anyway'}</button><button type="button" className="btn small" onClick={() => setShort(false)}>Stay in 2D</button></div>
      </div>}
      {offer && view === '2d' && !viewer && !scroll && <div ref={notice} className={`landed offer${offer === 'going' ? ' going' : ''}`} role="status">
        <Mark of="world" size={42} />
        <p><b>Your device can show this in 3D.</b><span>Walk the same portfolio as a world, or fly over it as a raven.</span></p>
        <div><button type="button" className="btn solid small" onClick={() => flip('3d')}>Go to 3D</button><button type="button" className="btn small" onClick={decline}>Stay in 2D</button></div>
      </div>}
      {heavy && view === '3d' && <div className="landed" role="status"><p><b>The 3D world runs slowly here. The 2D view has everything too.</b></p><Flip to="2d" onFlip={flip} plate /><button type="button" className="round" aria-label="Close" onClick={() => setHeavy(false)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button></div>}
      {flight && <Flight world={world} near={near} away={Boolean(visit)} onClose={touchDown} onEnter={enterProject} />}
      {visit && <Stage key={visit.id} project={visit} world={world} hot={hot} covered={Boolean(viewer)} onOpen={openItems} onClose={() => setVisit(null)} />}
      <Viewer viewer={viewer} onMove={(index) => setViewer((v) => ({ ...v, index }))} onClose={() => setViewer(null)} />
      {scroll && <Scroll onClose={() => setScroll(false)} onSend={send} onReady={() => world.current?.readyCourier()} />}
      {landed && <Landed onClose={quietly} />}
      <Analytics />
    </>
  )
}
