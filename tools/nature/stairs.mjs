// Finds the places for the houses on the World Tree and the stairs between them, for the full
// and for the light version of the tree, and writes them to src/data/stairs.json.
// Has to run again whenever the tree, the realms or the houses change:
//   npx esbuild tools/nature/stairs.mjs --bundle --platform=node --format=esm --outfile=stairs.tmp.mjs && node stairs.tmp.mjs && rm stairs.tmp.mjs
import { writeFileSync } from 'node:fs'
import { legsOf } from '../../src/universe/path.js'
import { realmAt, stoneOf } from '../../src/universe/places.js'
import { climbs } from '../../src/universe/stairs.js'
import { growTree } from '../../src/universe/tree.js'
import { sites } from '../../src/universe/village.js'

const realms = realmAt(Object.keys(stoneOf).length), legs = legsOf(realms, Object.values(stoneOf)), round = (x) => Math.round(x * 100) / 100, near = (l) => l && { ...l, at: l.at.map(round), turn: round(l.turn), far: round(l.far) }
const [full, light] = [false, true].map((low) => {
  const grow = growTree(realms, low)
  let r
  do r = grow.next(); while (!r.done)
  const homes = sites(realms, legs, r.value), stairs = climbs(r.value, homes)
  let long = 0
  for (const s of stairs) {
    const l = s.pts.reduce((sum, p, i) => sum + (i ? Math.hypot(p[0] - s.pts[i - 1][0], p[2] - s.pts[i - 1][2]) : 0), 0)
    const name = (id) => (id < 0 ? `bough ${-1 - id}` : `house ${id}`)
    console.log(low ? 'light' : 'full ', `${name(s.from)} -> ${name(s.to)}`.padEnd(24), 'up', (s.pts.at(-1)[1] - s.pts[0][1]).toFixed(1).padStart(5), 'along', l.toFixed(0).padStart(3), 'from', s.pts[0][1].toFixed(0))
    long += l
  }
  console.log(low ? 'light' : 'full ', homes.length, 'houses', stairs.length, 'stairs', long.toFixed(0), 'units in all')
  return {
    homes: homes.map((h) => ({ ...h, at: h.at.toArray().map(round), turn: round(h.turn), ...(h.wall === undefined ? {} : { wall: round(h.wall) }) })),
    stairs: stairs.map((s) => ({ ...s, pts: s.pts.map((p) => p.map(round)), first: near(s.first), last: near(s.last) })),
  }
})
writeFileSync('src/data/stairs.json', JSON.stringify({ full, light }))
