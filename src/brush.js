// The hand that paints the pictures of the painted page (2D). A picture is begun when it
// stands in front of the visitor, on a clock of its own, so nobody arrives too late to see
// it. When it goes, from whichever side, the strokes are taken off again, and the next
// time it is painted anew.

function easel(n) {
  const pic = n.querySelector('picture'), last = Boolean(n.closest('.call'))
  let work = null, wait = 0
  const begin = () => { n.classList.remove('dry'); n.classList.add('wet'); work = pic.getAnimations().find((a) => a.animationName === 'strokes') ?? null; return work }
  const paint = () => {
    if (n.classList.contains('dry') || !(work ?? begin())) return
    work.playbackRate = 1
    work.onfinish = () => { n.classList.add('dry'); n.classList.remove('wet'); work = null } // finished: a plain picture again
    work.play()
  }
  const wipe = () => {
    if (n.classList.contains('dry')) { if (begin()) work.currentTime = work.effect.getComputedTiming().endTime }
    if (!work) return
    work.playbackRate = -1.9
    work.onfinish = () => { n.classList.remove('wet'); work = null }
    work.play()
  }
  return {
    // How much of it can be seen, 0 to 1
    look(part) {
      n.classList.toggle('seen', part > 0)
      if (part >= 0.44) wait ||= setTimeout(paint, 160) // not while the page only flies past
      else if (part <= (last ? 0 : 0.32)) { clearTimeout(wait); wait = 0; wipe() }
    },
    stop() { clearTimeout(wait); work?.cancel(); n.classList.remove('wet') },
  }
}

export function paintAll(list) {
  const easels = new Map(list.map((n) => [n, easel(n)]))
  const watch = new IntersectionObserver((seen) => seen.forEach(({ target, intersectionRect: a, boundingClientRect: b, rootBounds: c }) => easels.get(target).look(b.height ? a.height / Math.min(b.height, c?.height ?? innerHeight) : 0)), { rootMargin: '-60px 0px 0px', threshold: [0, 0.1, 0.2, 0.26, 0.32, 0.38, 0.44, 0.5, 0.6] })
  for (const n of easels.keys()) watch.observe(n)
  return () => { watch.disconnect(); for (const e of easels.values()) e.stop() }
}
