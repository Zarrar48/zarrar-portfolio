// Long work in small bites: after a few milliseconds it lets the next picture be drawn
// first, so whatever moves on the screen keeps moving while the world is being built.
// Where a picture takes long, the page only waits for the graphics card in between: the
// bites grow with it, and that time is not lost.
let bite = 7
let since = 0
let last = 0
const turn = () => new Promise((done) => {
  let over = false
  const go = () => { if (over) return; over = true; clearTimeout(late); since = performance.now(); if (since - last < 200) bite += (Math.min(18, Math.max(7, (since - last) * 0.6)) - bite) * 0.2; last = since; done() }
  const late = setTimeout(go, 60) // a hidden page draws nothing
  requestAnimationFrame(() => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); go() }; port2.postMessage(0) })
})
export const rest = async () => { if (performance.now() - since > bite) await turn() }

// Runs something that was written down in steps (function*, with a yield after each of
// them). A step may hand out a promise that has to be waited for.
export async function paced(steps) {
  for (;;) {
    const { done, value } = steps.next()
    if (done) return value
    if (value) await value
    await rest()
  }
}
