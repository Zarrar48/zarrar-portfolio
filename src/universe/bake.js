import { NormalBlending, Vector3 } from 'three'
import { Blocks, pack, zoneAt, zones } from './solid'

// Only on the local page, with ?bake: cuts everything that stands in the world
// into cubes and packs them for public/solid.bin.
export async function bake({ planets, worldAt, groups, skip }) {
  const sets = zones.flatMap(({ cell }) => [new Blocks(cell), new Blocks(cell)])
  const box = [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]].flatMap(([a, b, c, d]) => [a, b, c, a, c, d])
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), p = new Vector3(), told = {}
  const mark = (q, thin) => sets[zoneAt(q.x, q.z) * 2 + thin].mark(q.x, q.y, q.z)
  const face = (thin) => {
    const long = Math.sqrt(Math.max(a.distanceToSquared(b), b.distanceToSquared(c), c.distanceToSquared(a))), n = Math.min(400, Math.max(1, Math.ceil(long / (zones[zoneAt(a.x, a.z)].cell * 0.6))))
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) mark(p.set(0, 0, 0).addScaledVector(a, i / n).addScaledVector(b, j / n).addScaledVector(c, (n - i - j) / n), thin)
  }
  const mesh = (o, name) => {
    const g = o.geometry, q = g?.attributes.position, m = o.material
    if (!o.isMesh || !q || !q.array.length || g.isInstancedBufferGeometry || (m.transparent && o.name !== 'land') || m.blending !== NormalBlending || skip.includes(o) || o.name === 'leaf') return
    told[name] = (told[name] ?? 0) + (g.index?.count ?? q.count) / 3 * (o.isInstancedMesh ? o.count : 1)
    const n = g.index?.count ?? q.count, m4 = o.matrixWorld.clone(), get = (i, v) => v.fromBufferAttribute(q, g.index ? g.index.getX(i) : i).applyMatrix4(m4)
    const whole = () => { for (let i = 0; i < n; i += 3) { get(i, a); get(i + 1, b); get(i + 2, c); face(0) } }
    if (o.isInstancedMesh && o.userData.shape) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); m4.premultiply(o.matrixWorld); whole() } return }
    if (o.isInstancedMesh) { // each one as the box it fits in
      g.computeBoundingBox()
      const { min, max } = g.boundingBox.clone(), at = o.matrixWorld.clone(), slim = o.userData.slim ?? 1
      min.x *= slim; max.x *= slim; min.z *= slim; max.z *= slim
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, at)
        at.premultiply(o.matrixWorld)
        const k = Array.from({ length: 8 }, (_, n) => new Vector3(n & 1 ? max.x : min.x, n & 2 ? max.y : min.y, n & 4 ? max.z : min.z).applyMatrix4(at)), sizes = [k[0].distanceTo(k[1]), k[0].distanceTo(k[2]), k[0].distanceTo(k[4])].sort((x, y) => x - y)
        if (!(sizes[2] > 0.001)) continue
        const thin = Number(sizes[1] < zones[zoneAt(k[0].x, k[0].z)].cell * 0.35)
        for (let t = 0; t < 36; t += 3) { a.copy(k[box[t]]); b.copy(k[box[t + 1]]); c.copy(k[box[t + 2]]); face(thin) }
      }
      return
    }
    whole()
  }
  const walk = (o, name) => { if (skip.includes(o)) return; mesh(o, name); for (const child of o.children) walk(child, name) }
  for (const w of planets) {
    w.planet.group.position.copy(worldAt[w.i]); w.planet.group.scale.setScalar(1); w.planet.ground.rotation.set(0, 0, 0); w.planet.group.updateMatrixWorld(true)
    walk(w.planet.group, w.id)
  }
  for (const [name, g] of Object.entries(groups)) { g.updateMatrixWorld(true); walk(g, name) }
  const raw = pack(sets), zip = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer())
  return { told, blocks: sets.map((s) => s.map.size), size: raw.byteLength, zip }
}
