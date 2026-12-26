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
// Behind the loading circle there is no picture to wait for: the graphics card turns the circle
// by itself, so the bites are longer and the next one follows at once.
let hurried = false
export const hurry = (on) => { hurried = on }
const breath = () => new Promise((done) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); since = performance.now(); done() }; port2.postMessage(0) })
export const rest = async () => { if (hurried) { if (performance.now() - since > 36) await breath() } else if (performance.now() - since > bite) await turn() }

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

// Building the world leaves a few hundred megabytes behind that nobody needs any more. Browsers
// only collect them when more memory is asked for, which a finished world never does. So it asks
// once: these pieces are never written to, cost nothing and are let go at once.
export const tidy = async () => {
  for (let n = 0; n < 3; n++) {
    await new Promise((r) => { setTimeout(r, 1600) }) // by now the code that built it has let go
    try { let size = 0; for (let i = 0; i < 4; i++) size += new Uint8Array(6.4e7).byteLength; tidy.asked = size } catch { return } // no room: then the browser is collecting already
  }
}
