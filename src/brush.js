// The hand that paints the pictures of the painted page (2D). Every place holds still for a
// while, and the page moves the brush: fast or slow, forth and back, and nothing else does.
const WHOLE = 4000 // how long 'strokes' is in saga.css
const QUICK = 1.6 // pictures a second, at most: after a jump down the page the hand is seen as well
const BEFORE = 0.55 // it is begun when the place is so many screens away from standing still
const AFTER = 0.58 // and is finished so many screens after that
const LEAVING = [0.52, 0.94] // the strokes come off again while it leaves the screen

const wide = () => matchMedia('(min-width: 821px) and (min-aspect-ratio: 11/10) and (min-height: 560px)').matches
const screen = () => document.documentElement.clientHeight // the same with and without a phone's address bar
const between = (x) => Math.max(0, Math.min(1, x))
const topOf = (el) => el.getBoundingClientRect().top + scrollY

// Where a place stands still, and until where its picture does.
function stand(place) {
  const job = place.matches('.job'), box = job && !wide() ? place.querySelector('.hold') : place, bar = wide() ? 0 : parseFloat(getComputedStyle(place.querySelector(job ? '.stand' : '.frame')).top) || 0
  const from = topOf(box) - bar, whole = place.offsetHeight
  if (job) return { from, out: Infinity, end: from + whole }
  // A painting that stays beside the screens of its project leaves with the last of them.
  return { from, out: from + (wide() && place.matches('.held') ? whole : parseFloat(getComputedStyle(place).gridTemplateRows)) - (screen() - bar), end: from + whole }
}
// Where a link into a place goes: its picture is just finished there.
export function restOf(el) {
  const place = el.matches('[data-hold]') ? el : el.matches('.halls') ? el.querySelector('[data-hold]') : null
  return place?.closest('.live') ? Math.round(stand(place).from + AFTER * screen()) + 2 : null
}

function easel(n) {
  const pic = n.querySelector('picture'), place = n.closest('[data-hold]')
  let work = null, shown = 0
  const set = (p) => {
    if (p === shown) return
    shown = p
    if (p <= 0 || p >= 1) { n.classList.remove('wet'); n.classList.toggle('dry', p >= 1); work = null } // finished: a plain picture again
    else {
      if (!work) { n.classList.remove('dry'); n.classList.add('wet'); work = pic.getAnimations().find((a) => a.animationName === 'strokes') ?? null }
      if (work) work.currentTime = p * WHOLE
    }
    place.classList.toggle('kindled', p > 0.2)
    place.classList.toggle('known', p > 0.34)
    // Fire runs down the root with the brush.
    const sap = place.querySelector('.sap')
    if (sap) { sap.style.transform = `translateY(${((p - 1) * 100).toFixed(2)}%)`; sap.firstElementChild.style.transform = `translateY(${((1 - p) * 100).toFixed(2)}%)` }
  }
  return { n, place, last: place.matches('.call'), set, shown: () => { if (shown < 1 && n.classList.contains('dry')) set(1); return shown } } // the way from the world brings a finished one
}

export function paintAll(page) {
  const list = [...page.querySelectorAll('[data-ink]')].map(easel)
  let high = 1, y = scrollY, due = 0, was = 0
  const measure = () => {
    high = screen(); y = scrollY
    // Words that are taller than the screen get the room they need.
    for (const n of page.querySelectorAll('.words')) { const tall = wide() && n.offsetHeight > high ? `${n.offsetHeight}px` : '', { style } = n.closest('.scene'); if (style.getPropertyValue('--tall') !== tall) style.setProperty('--tall', tall) }
    for (const e of list) Object.assign(e, stand(e.place))
    go()
  }
  const step = (now) => {
    const dt = Math.min(0.05, (now - was) / 1000)
    was = now
    let busy = false
    for (const e of list) {
      const near = y + high > e.from - high * 0.1 && y < e.end + high * 0.1, shown = e.shown()
      e.n.classList.toggle('sighted', near)
      const goal = between(Math.min((y - e.from + BEFORE * high) / ((BEFORE + AFTER) * high), e.last ? 1 : 1 - (y - e.out - LEAVING[0] * high) / ((LEAVING[1] - LEAVING[0]) * high)))
      if (goal === shown) continue
      if (!near) { e.set(goal); continue }
      const most = QUICK * dt, next = shown + Math.max(-most, Math.min(most, (goal - shown) * (1 - Math.exp(-dt * 16))))
      e.set(Math.abs(goal - next) < 0.004 ? goal : next)
      busy ||= e.shown() !== goal
    }
    due = busy ? requestAnimationFrame(step) : 0
  }
  const go = () => { y = scrollY; if (!due) { was = performance.now() - 7; due = requestAnimationFrame(step) } }
  const watch = new ResizeObserver(measure)
  watch.observe(page)
  addEventListener('scroll', go, { passive: true })
  return () => { watch.disconnect(); removeEventListener('scroll', go); cancelAnimationFrame(due) }
}
