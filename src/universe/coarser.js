// Makes the simpler versions of a shape: only new lists of triangles, between the corners it
// has. This runs in a thread of its own (see levels.js), so nothing on the page waits for it.
export const CELLS = [0.012, 0.034, 0.10] // how far corners may move, in units of the world

// Corners that share a small cell, and face the same way, become one. Triangles that
// have no surface left are dropped.
function coarser(P, N, box, index, cell) {
  const [x0, y0, z0, x1, y1] = box, count = P.length / 3
  let bits = 1
  while (bits < index.length) bits <<= 1
  const mask = bits - 1, held = new Int32Array(bits).fill(-1), keys = new Float64Array(bits), to = new Int32Array(count).fill(-1)
  const wide = Math.ceil((x1 - x0) / cell) + 2, high = Math.ceil((y1 - y0) / cell) + 2
  const place = (i) => {
    if (to[i] >= 0) return to[i]
    const j = i * 3, x = Math.round((P[j] - x0) / cell), y = Math.round((P[j + 1] - y0) / cell), z = Math.round((P[j + 2] - z0) / cell)
    let face = 0
    if (N) { const a = N[j], b = N[j + 1], c = N[j + 2], A = Math.abs(a), B = Math.abs(b), C = Math.abs(c); face = A > B && A > C ? (a > 0 ? 0 : 1) : B > C ? (b > 0 ? 2 : 3) : c > 0 ? 4 : 5 }
    const key = ((z * high + y) * wide + x) * 6 + face
    let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791) ^ Math.imul(face, 2654435761)) & mask
    while (held[h] >= 0 && keys[h] !== key) h = (h + 1) & mask
    if (held[h] < 0) { held[h] = i; keys[h] = key }
    to[i] = held[h]
    return held[h]
  }
  const made = new Uint32Array(index.length)
  let n = 0
  for (let i = 0; i < index.length; i += 3) {
    const a = place(index[i]), b = place(index[i + 1]), c = place(index[i + 2])
    if (a === b || b === c || a === c) continue
    // two sides of a thin thing that fell onto each other
    const A = a * 3, B = b * 3, C = c * 3
    if ((P[A] === P[B] && P[A + 1] === P[B + 1] && P[A + 2] === P[B + 2]) || (P[B] === P[C] && P[B + 1] === P[C + 1] && P[B + 2] === P[C + 2])) continue
    made[n++] = a; made[n++] = b; made[n++] = c
  }
  return made.slice(0, n)
}

// index: null when the corners simply follow each other. scale: how big the shape stands in the world.
export function simpler({ P, N, box, index, scale }) {
  const count = P.length / 3, made = []
  let now = index ?? Uint32Array.from({ length: count }, (_, i) => i)
  for (const cell of CELLS) {
    const less = coarser(P, N, box, now, cell / scale)
    if (less.length > now.length * 0.8) continue
    made.push({ list: count < 65536 ? new Uint16Array(less) : less.slice(), cell: cell / scale })
    now = less
    if (less.length < 60) break
  }
  return made
}

// In its own thread: corners arrive once, and are kept until the page says they are done.
if (typeof document === 'undefined' && typeof postMessage === 'function') {
  const kept = new Map()
  self.onmessage = ({ data }) => {
    if (data.drop) { for (const id of data.drop) kept.delete(id); return }
    if (data.P) kept.set(data.of, { P: data.P, N: data.N })
    const made = simpler({ ...data, ...kept.get(data.of) })
    self.postMessage({ id: data.id, made }, made.map((m) => m.list.buffer))
  }
}
