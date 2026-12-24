import { useEffect, useRef, useSyncExternalStore } from 'react'

export function useMedia(query) {
  return useSyncExternalStore(
    (done) => {
      const m = matchMedia(query)
      m.addEventListener('change', done)
      return () => m.removeEventListener('change', done)
    },
    () => matchMedia(query).matches,
  )
}

// Marks blocks as they come into view, so their text can animate in.
export function useReveal(ready) {
  useEffect(() => {
    if (!ready) return undefined
    const watcher = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.target.classList.toggle('in', e.isIntersecting)),
      { rootMargin: '-12% 0px -14% 0px' },
    )
    document.querySelectorAll('.reveal').forEach((el) => watcher.observe(el))
    return () => watcher.disconnect()
  }, [ready])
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

// Side by side on wide screens, planet above text on tall ones.
export const wideQuery = '(min-aspect-ratio: 11/10) and (min-width: 640px)'
const share = { hero: 1, arrive: 0.47, inside: 0.42, skills: 0.43, job: 0.13, contact: 0.42 }

// The scroll position at which a stop is right in front of the visitor.
export function stopY(el) {
  const kind = el.dataset.stop
  if (kind === 'hero') return 0
  if (matchMedia(wideQuery).matches) {
    const r = el.getBoundingClientRect()
    return r.top + scrollY + r.height / 2 - innerHeight / 2
  }
  return el.querySelector('.text').getBoundingClientRect().top + scrollY - share[kind] * innerHeight
}

export const flyTo = (id) => {
  const el = document.getElementById(id)
  if (!el) return
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  scrollTo({ top: stopY(el), behavior: still ? 'auto' : 'smooth' })
}
