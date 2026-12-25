const kept = new WeakMap()

// What lies under a place: the highest surface of a shape that looks up, below `from`. The
// triangles are sorted into squares once, so every question only looks at a few of them.
// Gives { y, up }, how high it is and how far it looks up (1 is flat), or null.
export function under(g, x, z, from = Infinity) {
  let map = kept.get(g)
  if (!map) {
    g.boundingBox ?? g.computeBoundingBox()
    const { min, max } = g.boundingBox, P = g.attributes.position, I = g.index, count = (I?.count ?? P.count) / 3, n = Math.max(4, Math.round(Math.sqrt(count / 3)))
    const wide = (max.x - min.x) / n || 1, deep = (max.z - min.z) / n || 1, cells = Array.from({ length: n * n }, () => []), at = (i) => (I ? I.getX(i) : i), cell = (q, low, size) => Math.min(n - 1, Math.max(0, Math.floor((q - low) / size)))
    for (let t = 0; t < count; t++) {
      const a = at(t * 3), b = at(t * 3 + 1), c = at(t * 3 + 2), ax = P.getX(a), az = P.getZ(a), bx = P.getX(b), bz = P.getZ(b), cx = P.getX(c), cz = P.getZ(c), area = (bz - az) * (cx - ax) - (bx - ax) * (cz - az)
      if (area <= 1e-12) continue // stands upright, or looks down
      const ay = P.getY(a), by = P.getY(b), cy = P.getY(c), nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax), one = [ax, ay, az, bx, by, bz, cx, cy, cz, area, area / Math.hypot(nx, area, nz)]
      const x1 = cell(Math.max(ax, bx, cx), min.x, wide), z1 = cell(Math.max(az, bz, cz), min.z, deep)
      for (let i = cell(Math.min(ax, bx, cx), min.x, wide); i <= x1; i++) for (let j = cell(Math.min(az, bz, cz), min.z, deep); j <= z1; j++) cells[i * n + j].push(one)
    }
    kept.set(g, map = { min, wide, deep, n, cells })
  }
  const i = Math.floor((x - map.min.x) / map.wide), j = Math.floor((z - map.min.z) / map.deep)
  if (i < 0 || j < 0 || i >= map.n || j >= map.n) return null
  let best = null
  for (const [ax, ay, az, bx, by, bz, cx, cy, cz, area, up] of map.cells[i * map.n + j]) {
    const v = ((z - az) * (cx - ax) - (x - ax) * (cz - az)) / area, w = ((bz - az) * (x - ax) - (bx - ax) * (z - az)) / area
    if (v < -1e-6 || w < -1e-6 || v + w > 1.000001) continue
    const y = ay + v * (by - ay) + w * (cy - ay)
    if (y <= from && (!best || y > best.y)) best = { y, up }
  }
  return best
}
