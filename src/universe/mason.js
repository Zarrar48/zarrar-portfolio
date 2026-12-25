import { BufferAttribute, BufferGeometry } from 'three'
import { rnd, TAU } from './kit'

// Lays walls stone by stone and roofs shingle by shingle, all in one mesh. A face
// says where the work goes: face(u, v, out) gives a place, with u to the right, v up
// and out towards whoever looks at it, in metres. Each corner carries `own`: a number
// that belongs to its stone, and how far out it lies (0 in the joint, 1 in front).

// Courses of uneven height between v0 and v1, about h high.
export const courses = (v0, v1, h, seed = 1) => {
  const n = Math.max(1, Math.round((v1 - v0) / h)), w = Array.from({ length: n }, (_, i) => 0.72 + 0.56 * rnd(i, seed)), all = w.reduce((a, b) => a + b, 0)
  let at = v0
  return w.map((x) => [at, (at += (x / all) * (v1 - v0))])
}
// What is left of a row once the holes are taken out of it.
const rest = (a, b, holes) => holes.reduce((list, [p, q]) => list.flatMap(([x, y]) => (q <= x || p >= y ? [[x, y]] : [[x, p], [q, y]].filter(([s, t]) => t - s > 0.10))), [[a, b]])

export function mason(low, seed = 0) {
  const pos = [], uv = [], own = [], idx = []
  let count = seed * 977
  const patch = (nu, nv, at) => {
    const start = pos.length / 3
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const [p, u, v, id, level] = at(i, j)
      pos.push(p[0], p[1], p[2]); uv.push(u, v); own.push(id, level)
      if (i < nu && j < nv) { const a = start + i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, a + 1, b, b + 1) }
    }
  }
  // Across a stone: into the joint, out to the rim, over the worn edge, along the front.
  const U = low ? [[-1, 0], [-9, 2], [9, 2], [1, 0]] : [[-1, 0], [-1, 1], [-9, 2], [0, 2], [9, 2], [1, 1], [1, 0]]
  const V = low ? U : [[-1, 0], [-1, 1], [-9, 2], [9, 2], [1, 1], [1, 0]]
  const self = {
    // lap: how far its lower edge lies over what is below it.
    stone(face, u0, u1, v0, v1, { push = 0, gap = 0.012, bevel = 0.075, deep = 0.16, worn = 1, lap = 0 } = {}) {
      const k = count++, cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, hu = Math.max(0.02, (u1 - u0) / 2 - gap), hv = Math.max(0.02, (v1 - v0) / 2 - gap), id = rnd(k, 1)
      const tu = (rnd(k, 2) - 0.5) * 0.05 * worn, tv = (rnd(k, 3) - 0.5) * 0.05 * worn, front = push + (rnd(k, 4) - 0.4) * 0.075 * worn
      patch(U.length - 1, V.length - 1, (i, j) => {
        const [a, la] = U[i], [b, lb] = V[j], level = Math.min(la, lb)
        const x = Math.abs(a) === 9 ? Math.sign(a) * Math.max(0.2, 1 - bevel / hu) : a, y = Math.abs(b) === 9 ? Math.sign(b) * Math.max(0.2, 1 - bevel / hv) : b
        const c = Math.abs(x) > 0.15 && Math.abs(y) > 0.15 ? rnd(k * 7 + (x > 0 ? 1 : 0) + (y > 0 ? 2 : 0), 5) ** 2 * worn : 0 // corners wear off first
        const u = cu + x * hu - Math.sign(x) * c * Math.min(0.055, hu * 0.2), v = cv + y * hv - Math.sign(y) * c * Math.min(0.055, hv * 0.2)
        const out = level === 0 ? -deep : front + x * tu + y * (tv - lap) - (level === 1 ? bevel * 0.8 : 0) - c * bevel * 0.7 + (a === 0 ? bevel * 0.22 : 0) + (rnd(k * 31 + i * 7 + j, 6) - 0.5) * 0.02 * worn
        return [face(u, v, out), u, v, id, level / 2]
      })
      return self
    },
    // What shows between the stones.
    sheet(face, u0, u1, v0, v1, nu, nv, out = -0.055) { patch(nu, nv, (i, j) => { const u = u0 + ((u1 - u0) * i) / nu, v = v0 + ((v1 - v0) * j) / nv; return [face(u, v, out), u, v, 2, 0.25] }); return self },
    // rows: [from, to, how far it stands out, how wide its stones are]. cut(from, to): holes.
    wall(face, u0, u1, rows, { size = low ? 1.7 : 1.2, cut = () => [], loop = false, ...look } = {}) {
      rows.forEach(([v0, v1, push = 0, wide = size], r) => {
        const s = loop ? rnd(r, 11 + seed) * wide : 0
        for (const [a, b] of rest(u0 + s, u1 + s, cut(v0, v1, r))) {
          const n = Math.max(1, Math.round((b - a) / wide)), at = (i) => a + ((b - a) * (i + (i && i < n ? (rnd(r * 53 + i, 12 + seed) - 0.5) * 0.62 : 0))) / n
          for (let i = 0; i < n; i++) self.stone(face, at(i), at(i + 1), v0, v1, { push, ...look })
        }
      })
      return self
    },
    // Upright boards along a wall. top(u): how high the wall is there, so that each board is
    // cut to the slope. holes: [u, v, half width, half height] of what stays open.
    boards(face, u0, u1, v0, top, { wide = low ? 0.8 : 0.52, holes = [], split = 6.2, ...look } = {}) {
      const up = typeof top === 'function' ? top : () => top, how = { gap: 0.007, bevel: 0.034, deep: 0.10, worn: 0.45, ...look }
      const breaks = [...new Set([u0, u1, ...holes.flatMap(([u, , w]) => [u - w, u + w])].filter((x) => x >= u0 && x <= u1))].sort((a, b) => a - b).filter((x, i, l) => !i || x - l[i - 1] > 0.02)
      for (let s = 0; s < breaks.length - 1; s++) {
        const [p, q] = [breaks[s], breaks[s + 1]], n = Math.max(1, Math.round((q - p) / (holes.some(([u, , w, , ring]) => ring && p >= u - w - 0.01 && q <= u + w + 0.01) ? wide * 0.5 : wide))), at = (i) => p + ((q - p) * (i + (i && i < n ? (rnd(i + s * 41, 14 + seed) - 0.5) * 0.46 : 0))) / n
        for (let i = 0; i < n; i++) {
          const a = at(i), b = at(i + 1), m = (a + b) / 2, h = up(m), parts = rest(v0, h, holes.filter(([u, , w]) => Math.abs(m - u) < w - 0.001).map(([u, v, w, t, ring]) => { const q = ring ? Math.sqrt(Math.max(0, w * w - (m - u) ** 2)) : t; return [v - q, v + q] }).sort((x, y) => x[0] - y[0]))
          parts.flatMap(([x, y]) => { if (y - x < split) return [[x, y]]; const c = x + (y - x) * (0.34 + 0.32 * rnd(i + s * 17, 15 + seed)); return [[x, c], [c, y]] }).forEach(([x, y]) => {
            const tip = y > h - 0.01, bent = tip ? (u, v, d) => face(u, v + Math.max(0, (v - x) / (y - x)) * (up(u) - h), d) : face
            self.stone(bent, a, b, x, y, { ...how, push: (how.push ?? 0) + 0.045 * rnd(count, 16) ** 2 })
          })
        }
      }
      return self
    },
    // A block of masonry with four sides and a ledge on top: x, y and z from and to.
    block([x0, x1], [y0, y1], [z0, z1], { ledge = 0.75, ...look } = {}) {
      const rows = courses(y0, y1, 0.7, count), top = [[-z1, -z1 + ledge], [-z0 - ledge, -z0]]
      for (const [face, a, b] of [[(u, v, d) => [u, v, z1 + d], x0, x1], [(u, v, d) => [x1 + d, v, -u], -z1, -z0], [(u, v, d) => [-u, v, z0 - d], -x1, -x0], [(u, v, d) => [x0 - d, v, u], z0, z1]]) self.sheet(face, a, b, y0, y1, 1, 1).wall(face, a, b, rows, look)
      const lid = (u, v, d) => [u, y1 + d - 0.02, -v]
      self.sheet(lid, x0, x1, -z1, -z0, 1, 1).wall(lid, x0, x1, top, look)
      for (const [a, b] of [[x0, x0 + ledge], [x1 - ledge, x1]]) self.wall(lid, a, b, courses(-z1 + ledge, -z0 - ledge, 1.1, 2), look)
      return self
    },
    // A loose boulder.
    rock(x, y, z, s) {
      const k = count++, id = rnd(k, 1), nu = low ? 6 : 9, nv = low ? 4 : 6
      patch(nu, nv, (i, j) => { const a = (i / nu) * TAU, b = (j / nv - 0.5) * Math.PI, r = s * (0.78 + 0.44 * rnd(k * 13 + (j % nv ? (i % nu) + j * nu : j), 8)), c = Math.cos(b); return [[x + Math.sin(a) * c * r * (1 + 0.4 * id), y + Math.sin(b) * r * 0.72, z + Math.cos(a) * c * r], a * s, b * s, id, 1] })
      return self
    },
    // Shingles in rows from the eaves up. face(a, s, out): a from 0 to 1 along the row, s
    // metres up the slope. wide(s): how long a row is there. dyed(row, column): has colour.
    shakes(face, long, wide, { row = low ? 0.62 : 0.42, col = low ? 0.62 : 0.40, dyed = () => false, open = false, fat = 1 } = {}) {
      const X = [-1, -0.5, 0.5, 1], R = Math.max(2, Math.round(long / row)), most = wide(0)
      for (let r = 0; r < R; r++) {
        const s0 = (r / R) * long, e = long / R, n = Math.max(5, Math.round(wide(s0) / col)), shift = (r % 2) * 0.5 + rnd(r, 21) * 0.3
        for (let c = open ? -1 : 0; c < n; c++) {
          const k = count++, id = rnd(k, 1) * 0.999 + (dyed(r, c) ? 2 : 0), half = (0.5 - 0.035 - 0.05 * rnd(k, 2)) / n, mid = (c + 0.5 + shift) / n, slip = (rnd(k, 3) - 0.5) * 0.16 * e - (rnd(k, 7) > 0.96 ? 0.22 * e : 0), turn = (rnd(k, 4) - 0.5) * 0.10 * e, thick = fat * (0.055 + 0.055 * rnd(k, 5) + (rnd(k, 8) > 0.95 ? 0.06 : 0))
          if (open && (mid + half < 0.004 || mid - half > 0.996)) continue
          const edge = (i) => { const a = mid + X[i] * half; return open ? Math.min(1, Math.max(0, a)) : a }
          const low_ = (i) => s0 + slip + X[i] * turn + (Math.abs(X[i]) === 1 ? 0.26 * e : 0)
          patch(3, 1, (i, j) => { const a = edge(i), s = j ? Math.min(long, s0 + 1.35 * e) : low_(i); return [face(a, s, j ? 0.012 : thick - (Math.abs(X[i]) === 1 ? 0.018 : 0)), a * most, s, id, j] })
          patch(3, 1, (i, j) => { const a = edge(i), s = low_(i); return [face(a, s, j ? thick - (Math.abs(X[i]) === 1 ? 0.018 : 0) : -0.01), a * most, s, id, 0] })
        }
      }
      return self
    },
    done() {
      const g = new BufferGeometry()
      g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
      g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
      g.setAttribute('own', new BufferAttribute(new Float32Array(own), 2))
      g.setIndex(idx)
      g.computeVertexNormals()
      return g
    },
  }
  return self
}

// Walks along a line of points [x, y]: where you are after s metres, and which way is out.
export function slope(points) {
  const run = [0]
  for (let i = 1; i < points.length; i++) run.push(run[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]))
  const at = (s) => { let i = 1; while (i < points.length - 1 && run[i] < s) i++; const t = Math.min(1, Math.max(0, (s - run[i - 1]) / (run[i] - run[i - 1]))), [a, b] = [points[i - 1], points[i]], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [a[0] + dx * t, a[1] + dy * t, dy / l, -dx / l] }
  return { long: run[run.length - 1], at }
}
