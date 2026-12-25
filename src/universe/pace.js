// Long work in small bites: after a few milliseconds it lets the next picture be drawn
// first, so whatever moves on the screen keeps moving while the world is being built.
const BITE = 7
let since = 0
const turn = () => new Promise((done) => {
  let over = false
  const go = () => { if (over) return; over = true; clearTimeout(late); since = performance.now(); done() }
  const late = setTimeout(go, 60) // a hidden page draws nothing
  requestAnimationFrame(() => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); go() }; port2.postMessage(0) })
})
export const rest = async () => { if (performance.now() - since > BITE) await turn() }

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
