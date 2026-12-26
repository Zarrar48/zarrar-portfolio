import { useEffect, useRef, useSyncExternalStore } from 'react'
import { restOf } from './brush'

export function useMedia(query) {
  return useSyncExternalStore(
    (done) => {
      const m = matchMedia(query)
      m.addEventListener('change', done)
      return () => m.removeEventListener('change', done)
    },
    () => matchMedia(query).matches,
    () => false,
  )
}

export function useKey(key, run, on = true) {
  const saved = useRef(run)
  useEffect(() => { saved.current = run })
  useEffect(() => {
    if (!on) return undefined
    const press = (e) => e.key === key && saved.current(e)
    addEventListener('keydown', press)
    return () => removeEventListener('keydown', press)
  }, [key, on])
}

export const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// Words over the scene on wide screens, below it on tall ones.
export const wideQuery = '(min-aspect-ratio: 11/10) and (min-width: 640px)'

// The scroll position at which a stop is right in front of the visitor.
export function stopY(el) {
  if (el.dataset.stop === 'hero') return 0
  if (!el.dataset.stop) return restOf(el) ?? Math.max(0, el.getBoundingClientRect().top + scrollY - 76) // on the painted page
  if (matchMedia(wideQuery).matches) {
    const r = el.getBoundingClientRect()
    return r.top + scrollY + r.height / 2 - innerHeight / 2
  }
  return el.querySelector('.text').getBoundingClientRect().top + scrollY - 0.49 * innerHeight
}

/* The page walks after the wheel: it starts softly, never goes faster than a calm
   step, and comes to rest where the hand stops. Touch, keys and the scrollbar keep
   working as usual. */
// step: how much of a turn of the wheel counts. fast: screens a second, at most.
// lead: how many screens the page may still go when the wheel stops.
const PACE = { '3d': { step: 0.7, fast: 0.5, lead: 0.34 }, '2d': { step: 0.9, fast: 1.15, lead: 0.6 } }
let pace = PACE['3d']
let goal = null
let place = 0
let last = 0
let frame = 0
let speed = 0
const stopGlide = () => { goal = null; speed = 0; cancelAnimationFrame(frame); frame = 0 }
const walk = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(glide) } }
function glide(now) {
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  if (goal === null) { frame = 0; return }
  if (Math.abs(scrollY - place) > 6) { stopGlide(); return } // a link, a search or the keyboard has moved the page
  const most = pace.fast * innerHeight
  speed += (Math.max(-most, Math.min(most, (goal - place) * 2.8)) - speed) * (1 - Math.exp(-dt * 9))
  place += speed * dt
  if (Math.abs(goal - place) < 0.6 && Math.abs(speed) < 30) place = goal
  scrollTo({ top: place, behavior: 'instant' })
  if (place === goal) { stopGlide(); return }
  frame = requestAnimationFrame(glide)
}
// Keeps the visitor's place when the page gets another width, as when a phone is turned.
export function useKeep(on, what) {
  useEffect(() => {
    if (!on) return undefined
    let width = innerWidth, kept = null, timer = 0
    const remember = () => {
      if (innerWidth !== width) return
      const list = [...document.querySelectorAll(what)].map((el) => ({ el, y: stopY(el) })).sort((a, b) => a.y - b.y)
      let i = 0
      while (i < list.length - 1 && list[i + 1].y <= scrollY + 1) i++
      const here = list[i], next = list[i + 1]
      kept = here && { el: here.el, next: next?.el, part: next ? Math.max(0, Math.min(1, (scrollY - here.y) / Math.max(1, next.y - here.y))) : 0 }
    }
    const moved = () => { clearTimeout(timer); timer = setTimeout(remember, 160) }
    const turned = () => {
      if (innerWidth === width) return // only a phone's address bar
      width = innerWidth
      clearTimeout(timer)
      const held = kept
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!held?.el.isConnected) return
        stopGlide()
        const y = stopY(held.el), z = held.next?.isConnected ? stopY(held.next) : y
        scrollTo({ top: y + (z - y) * held.part, behavior: 'instant' })
        moved()
      }))
    }
    moved()
    addEventListener('scroll', moved, { passive: true })
    addEventListener('resize', turned)
    return () => { clearTimeout(timer); removeEventListener('scroll', moved); removeEventListener('resize', turned) }
  }, [on, what])
}
// On tall screens the words pass under the header: it gets a ground of its own then.
export function useHeader(on) {
  useEffect(() => {
    if (!on) return undefined
    const { classList } = document.documentElement
    let watch = null
    const begin = () => {
      const here = new Set()
      watch?.disconnect()
      classList.remove('under')
      if (matchMedia(wideQuery).matches) return
      // A thin line through the header: whatever words touch it
      watch = new IntersectionObserver((list) => { list.forEach((e) => here[e.isIntersecting ? 'add' : 'delete'](e.target)); classList.toggle('under', here.size > 0) }, { rootMargin: `-58px 0px ${59 - innerHeight}px 0px` })
      document.querySelectorAll('.page .text').forEach((n) => watch.observe(n))
    }
    begin()
    addEventListener('resize', begin)
    return () => { watch?.disconnect(); classList.remove('under'); removeEventListener('resize', begin) }
  }, [on])
}
// Something under the pointer that can still scroll by itself.
const nested = (el, dy) => {
  for (let n = el; n && n !== document.body && n instanceof Element; n = n.parentElement) {
    if (n.tagName === 'DIALOG' || n.popover) return true
    const s = getComputedStyle(n).overflowY
    if ((s === 'auto' || s === 'scroll') && n.scrollHeight > n.clientHeight + 1 && (dy > 0 ? n.scrollTop + n.clientHeight < n.scrollHeight - 1 : n.scrollTop > 0)) return true
  }
  return false
}
export function useGlide(on, view = '3d') {
  useEffect(() => {
    if (!on || isStill()) return undefined
    pace = PACE[view]
    const wheel = (e) => {
      if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY) || nested(e.target, e.deltaY)) return
      e.preventDefault()
      const step = e.deltaY * (e.deltaMode === 1 ? 34 : e.deltaMode === 2 ? innerHeight : 1)
      const end = document.documentElement.scrollHeight - innerHeight
      if (goal === null) place = scrollY
      const lead = innerHeight * pace.lead
      goal = Math.max(0, place - lead, Math.min(end, place + lead, (goal ?? scrollY) + Math.max(-240, Math.min(240, step)) * pace.step))
      walk()
    }
    addEventListener('wheel', wheel, { passive: false })
    addEventListener('keydown', stopGlide)
    addEventListener('pointerdown', stopGlide)
    addEventListener('touchstart', stopGlide, { passive: true })
    return () => { stopGlide(); removeEventListener('wheel', wheel); removeEventListener('keydown', stopGlide); removeEventListener('pointerdown', stopGlide); removeEventListener('touchstart', stopGlide) }
  }, [on, view])
}

/* Far trips take the Bifrost, short ones just scroll. */
let warp = null
export const setWarp = (run) => { warp = run }

// Where a visitor came from when a link took them somewhere else.
let origin = null
const watchers = new Set()
export const setBack = (value) => { origin = value; watchers.forEach((run) => run()) }
export const useBack = () => useSyncExternalStore((run) => { watchers.add(run); return () => watchers.delete(run) }, () => origin, () => null)

export const travel = (top, el) => {
  stopGlide()
  if (isStill()) scrollTo(0, top)
  else if (!warp) scrollTo({ top, behavior: 'smooth' })
  else if (warp && Math.abs(top - scrollY) > innerHeight * 2.2) warp(top)
  else { place = scrollY; goal = Math.max(0, Math.min(document.documentElement.scrollHeight - innerHeight, top)); walk() }
  if (el) { el.tabIndex = -1; el.focus({ preventScroll: true }) }
}

// from: the id of the place to offer a way back to.
export const flyTo = (id, from) => {
  const el = document.getElementById(id)
  if (!el) return
  setBack(from ? { from, y: scrollY } : null)
  travel(stopY(el), el)
}
