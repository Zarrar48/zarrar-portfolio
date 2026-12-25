// What the raven cannot fly through. Every wall, plank and branch was cut into small cubes
// once: open the local page with ?bake after a building has changed, and put the file it
// gives you in public. So nothing has to be worked out while somebody flies: a cube is there
// or not. The cubes are small on the king's ledge and larger round the halls.
export const zones = [{ cell: 0.18 }, { cell: 0.36 }, { cell: 0.9 }]
export const zoneAt = (x, z) => (x > 27 && z < 30 ? 2 : x * x + z * z > 90 ? 1 : 0)
const SIDE = 8, WORDS = SIDE ** 3 / 32 // cubes along a block, and how many numbers hold them
const key = (x, y, z) => ((x + 2048) * 4096 + (y + 2048)) * 4096 + z + 2048

// One zone: only blocks with something in them are kept.
export class Blocks {
  constructor(cell) { this.cell = cell; this.map = new Map(); this.last = null; this.at = -1 }

  block(i, j, k, make) {
    const n = key(i, j, k)
    if (n === this.at) return this.last
    let b = this.map.get(n)
    if (!b && make) this.map.set(n, (b = new Uint32Array(WORDS)))
    if (b || !make) { this.at = n; this.last = b }
    return b
  }

  has(i, j, k) { const b = this.block(i >> 3, j >> 3, k >> 3), n = (i & 7) | ((j & 7) << 3) | ((k & 7) << 6); return b !== undefined && ((b[n >> 5] >>> (n & 31)) & 1) === 1 }

  mark(x, y, z) { const c = this.cell, i = Math.floor(x / c), j = Math.floor(y / c), k = Math.floor(z / c), n = (i & 7) | ((j & 7) << 3) | ((k & 7) << 6); this.block(i >> 3, j >> 3, k >> 3, true)[n >> 5] |= 1 << (n & 31) }
}

// In a file: for every zone two sets of blocks (walls, then ropes and other thin things
// that do not get in the way of the view). First how many blocks, then where, then the cubes.
export function pack(sets) {
  const out = []
  for (const s of sets) { out.push(s.map.size); for (const n of s.map.keys()) out.push(Math.floor(n / 4096), n % 4096); for (const b of s.map.values()) out.push(...b) }
  return new Uint32Array(out)
}
function unpack(data) {
  let at = 0
  return zones.flatMap(({ cell }) => [0, 1].map(() => {
    const s = new Blocks(cell), n = data[at++], where = at
    at += n * 2
    for (let i = 0; i < n; i++, at += WORDS) s.map.set(data[where + i * 2] * 4096 + data[where + i * 2 + 1], data.subarray(at, at + WORDS))
    return s
  }))
}

export async function loadSolid(url) {
  const got = await fetch(url)
  if (!got.ok) throw new Error(`${url}: ${got.status}`)
  const sets = unpack(new Uint32Array(await new Response(got.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()))
  return {
    sets,
    // Moves a ball out of what it is in. push: gets the way out. Says whether it touched.
    out(p, r, push) {
      const z = zoneAt(p.x, p.z), [walls, thin] = [sets[z * 2], sets[z * 2 + 1]], c = walls.cell
      push.set(0, 0, 0)
      let hit = false
      for (let turn = 0; turn < 6; turn++) {
        const x0 = Math.floor((p.x - r) / c), x1 = Math.floor((p.x + r) / c), y0 = Math.floor((p.y - r) / c), y1 = Math.floor((p.y + r) / c), z0 = Math.floor((p.z - r) / c), z1 = Math.floor((p.z + r) / c)
        let deep = 0.0005, nx = 0, ny = 0, nz = 0
        for (let k = z0; k <= z1; k++) for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
          if (!walls.has(i, j, k) && !thin.has(i, j, k)) continue
          const dx = p.x - Math.min((i + 1) * c, Math.max(i * c, p.x)), dy = p.y - Math.min((j + 1) * c, Math.max(j * c, p.y)), dz = p.z - Math.min((k + 1) * c, Math.max(k * c, p.z)), d = Math.hypot(dx, dy, dz)
          if (r - d > deep) { deep = r - d; if (d > 1e-5) { nx = dx / d; ny = dy / d; nz = dz / d } else { nx = 0; ny = 1; nz = 0 } }
        }
        if (deep <= 0.0005) break
        hit = true
        p.x += nx * deep; p.y += ny * deep; p.z += nz * deep
        push.x += nx * deep; push.y += ny * deep; push.z += nz * deep
      }
      return hit
    },
    // How far one can see from a to b, 0 to 1.
    clear(a, b) {
      const far = a.distanceTo(b)
      for (let s = 0; s < far;) {
        const t = s / far, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, z = a.z + (b.z - a.z) * t, w = sets[zoneAt(x, z) * 2], c = w.cell
        if (w.has(Math.floor(x / c), Math.floor(y / c), Math.floor(z / c))) return Math.max(0, (s - c * 0.8) / far)
        s += c * 0.55
      }
      return 1
    },
  }
}
