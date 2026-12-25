import { CatmullRomCurve3, Vector3 } from 'three'
import { clamp, ease, v } from './kit'

/* The short films of the viewpoints. A film is a list of shots, one after the other. Each
   has a way for the eye, a way for what it looks at, and may follow something that moves.
   fly: the way of the raven through it. */
const way = (points) => { const p = points.map((q) => v(...q)); if (p.length === 1) return (u, o) => o.copy(p[0]); if (p.length === 2) return (u, o) => o.lerpVectors(p[0], p[1], u); const c = new CatmullRomCurve3(p, false, 'centripetal'); return (u, o) => c.getPointAt(clamp(u), o) }
const shot = (long, eye, at, fov = [40, 40], more = {}) => ({ long, eye: way(eye), at: way(at), fov, ...more })
const film = (shots, more = {}) => ({ shots, long: shots.reduce((sum, s) => sum + s.long, 0), ...more })

// ship: { p, turn }, where the ship is right now
export function createFilms({ gate, horn, well, wyrm, stations, realms, ship }) {
  const hall = stations[0], near = (s, w, y) => hall.p.clone().addScaledVector(hall.dir, s).addScaledVector(hall.side, w).add(v(0, y, 0)).toArray()
  const G = gate.at, W = wyrm.at, H = horn.at.clone().add(v(0, horn.size * 2.94, 0)), R = realms, last = R.at(-1), P = well.at
  const g = (x, y, z) => { const c = Math.cos(gate.turn), s = Math.sin(gate.turn); return [G.x + x * c + z * s, G.y + y, G.z - x * s + z * c] } // x across the gate, z through it
  const films = {
    'view-court': film([
      shot(6.5, [[4.6, 2.9, 1.5], [2.4, 2.0, -3.4], [1.1, 1.9, -7.2]], [[0, 1.6, -9], [0, 2.1, -13]], [50, 38]),
      shot(7.0, [[-3.4, 1.9, -9.4], [-1.6, 2.2, -8.2], [2.2, 3.4, -5.6], [4.4, 5.6, -1.6]], [[0, 2.2, -13], [0, 2.1, -13], [0, 2.4, -13.4]], [32, 46]),
    ]),
    'view-horn': film([
      shot(5.5, [[H.x - 5, H.y + 1.5, H.z - 7.5], [H.x + 1, H.y + 2.6, H.z - 10.5], [H.x + 8, H.y + 4.2, H.z - 11]], [[H.x + 0.6, H.y + 1.3, H.z], [H.x + 1.6, H.y + 0.9, H.z + 2], [H.x + 5, H.y - 1.4, H.z + 9]], [42, 48]),
      shot(9.5, [near(-46, 5, 7), near(-30, 0.8, 4.2), near(-15, 0, 3.1), near(-7, -3.2, 3.0), near(0, -5.6, 3.1), near(8, -2.4, 3.1), near(17, 0, 3.6), near(38, 2, 9)], [near(-20, 0, 4), near(-6, 0, 3), near(0, 0, 2.4), near(4, 0, 2.4), near(12, 0, 3), near(30, 0, 4), near(60, -2, 7)], [48, 56]),
    ]),
    'view-gate': film([
      shot(5.5, [[G.x + 9, G.y + 1.5, G.z + 25], [G.x + 4, G.y + 2.6, G.z + 19]], [[G.x, G.y + 5, G.z], [G.x - 1, G.y + 5.5, G.z + 2]], [40, 34]),
      shot(8.5, [g(1.5, 7, -26), g(0, 5.6, -5), g(-1.5, 7, 12), [G.x - 9, G.y + 13, G.z + 30]], [g(0, 5.4, 3), g(-3, 4, 40), [R[2].x, R[2].y + 5, R[2].z], [-6, R[3].y + 7, R[3].z - 12]], [46, 44]),
    ], { fly: [[G.x + 12, G.y + 13, G.z - 34], g(1, 6.6, -10), g(0, 5.4, 0), g(-0.6, 5.6, 10), [G.x - 5, G.y + 5.5, G.z + 30], [G.x - 16, G.y + 1, G.z + 66], [G.x - 26, G.y - 8, G.z + 110]], lights: true }),
    'view-ship': film([
      shot(6.5, [[8.5, 2.6, 19], [6.2, 4.4, 15.5], [6.5, 6.2, 9]], [[0, 7.6, 12.5], [0, 7.2, 10.5], [0, 5.5, 2]], [40, 44], { on: ship }),
      shot(7.5, [[13, 5, -14], [20, 10, 2], [16, 19, 24]], [[0, 6, 0], [0, 6, 3]], [44, 50], { on: ship }),
    ], { fly: [[-26, 16, -20], [-7, 14.6, -10], [2, 14.2, 0.5], [8, 12, 12], [14, 12.5, 26], [10, 16, 50]], on: ship }),
    'view-wyrm': film([
      shot(6.5, [[W.x + 96, -8.6, W.z - 10], [W.x + 62, -8.2, W.z - 5], [W.x + 34, -7.0, W.z + 6]], [[W.x + 60, -2, W.z - 30], [W.x + 34, 0, W.z - 22], [W.x + 8, 9, W.z - 6]], [46, 42]),
      shot(7.5, [[W.x + 10, W.y - 3, W.z + 22], [W.x - 2, W.y + 1.5, W.z + 24], [W.x - 17, W.y + 6, W.z + 21]], [[W.x + 1, W.y - 0.5, W.z + 4], [W.x + 1, W.y, W.z + 4]], [38, 30]),
    ]),
    'view-well': film([
      shot(6.5, [[P.x + 15, P.y + 15, P.z - 13], [P.x + 15, P.y + 10.5, P.z + 4], [P.x + 8, P.y + 7.4, P.z + 11]], [[P.x, P.y + 1.8, P.z]], [40, 34]),
      shot(7.5, [[P.x + 7, P.y + 3.2, P.z + 9], [P.x + 10, P.y + 9, P.z + 14], [P.x + 14, P.y + 22, P.z + 24]], [[P.x, P.y + 4, P.z - 10], [last.x, last.y + 6, last.z], [R[4].x, R[4].y + 6, R[4].z]], [46, 52]),
    ]),
  }
  const turned = new Vector3()
  const onto = (f, o) => { if (!f) return o; const c = Math.cos(f.turn), s = Math.sin(f.turn); return o.set(f.p.x + o.x * c + o.z * s, f.p.y + o.y, f.p.z - o.x * s + o.z * c) }
  return {
    films,
    // Where the camera is, t seconds into it. Says which shot that is.
    look(id, t, eye, at) {
      const f = films[id]
      let n = 0
      while (n < f.shots.length - 1 && t >= f.shots[n].long) { t -= f.shots[n].long; n++ }
      const s = f.shots[n], u = clamp(t / s.long), soft = u * 0.45 + ease(u) * 0.55
      onto(s.on, s.eye(soft, eye))
      onto(s.on, s.at(soft, at))
      return { n, fov: s.fov[0] + (s.fov[1] - s.fov[0]) * soft }
    },
    // The way of the raven through a film, or nothing.
    flight(id) {
      const f = films[id]
      if (!f.fly) return null
      const c = new CatmullRomCurve3(f.fly.map((p) => v(...p)), false, 'centripetal')
      return (t, o) => { c.getPointAt(clamp(t / f.long), turned); return onto(f.on, o.copy(turned)) }
    },
  }
}
