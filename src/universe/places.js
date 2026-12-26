import { Color, Vector3 } from 'three'
import { pieces } from './armour'

import { eyeOn, stationAt } from './road'
import { SEAT } from './reign'

export const v = (x, y, z) => new Vector3(x, y, z)

// Light of the disk around the black hole: hot inside, warm, cold outside.
export const EMBER = ['#fff0d6', '#ff9a45', '#7a2408']
export const RUNE = '#8fd3ff'

const night = new Color('#141c26')
const skyFor = (tint, mix = 0.1) => { const c = new Color(tint); return { top: new Color('#070b11'), low: night.clone().lerp(c, mix), glow: c.clone().lerp(new Color('#5f7f9c'), 0.72) } }
const dusk = () => ({ top: new Color('#0a1016'), low: new Color('#1a2430'), glow: new Color('#ff9a4a') })

// It stands behind the throne, in the gap of the rock.
export const HERO_HOLE = { at: v(-1, 13, -122), size: 7.6, x: 0.13, z: -0.16 }
const HIGH_HOLE = { ...HERO_HOLE, at: v(-1, 43, -122) } // on a narrow screen it stands over the throne

// The World Tree stands before the king, and each realm lies on a great bough of its own,
// in the order of the map: seen from the throne, from the lowest bough on the left over the
// crown to the lowest on the right. A hanging way leads there from his ledge, and on from each to the next.
const seats = [[114, 1, 130], [83, 12, 115], [50, 23, 107], [16, 31, 97], [-18, 34, 91], [-52, 28, 103], [-86, 18, 109], [-118, 8, 99], [-142, -1, 74]]
export const realmAt = (n) => Array.from({ length: n }, (_, i) => v(...seats[i % seats.length]))

// How far the stone of each place reaches from its middle, so that all of it stands on
// solid ground.
export const stoneOf = { loralaiops: 5.55, 'kaamlo-web': 5.8, 'kaamlo-android': 6.15, inkrush: 5.55, nafaflow: 5.75, 'campus-connect': 5.75, 'fusion-trail': 6.1, privacyguard: 5.75, 'request-stop': 6.0 }

// How each project is seen, on arrival and from close by: how far round it, how high,
// how much of it, and the middle of the picture (right and up).
// A place near the king, counted from his seat
const by = (x, y, z) => v(x, y, z).add(SEAT)
const looks = {
  loralaiops: [[0.10, 0.10, 6.1, 0.2, 1.3], [0.40, 0.13, 5.5, -0.2, 1.0]],
  'kaamlo-web': [[-0.06, 0.16, 6.2, 0, 1.2], [-0.42, 0.30, 5.2, 0, 0.2]],
  'kaamlo-android': [[0.05, 0.07, 5.8, 0, 0.9], [0.24, 0.05, 4.7, 0, 0.6]],
  inkrush: [[-0.10, 0.12, 6.0, 0, 1.1], [0.52, 0.24, 5.2, 0, 0.6]],
  nafaflow: [[0.08, 0.09, 6.4, 0.2, 1.6], [-0.50, 0.14, 5.0, 0.6, 1.4]],
  'campus-connect': [[0, 0.17, 6.0, 0, 1.2], [-0.56, 0.28, 5.3, 0, 0.3]],
  'fusion-trail': [[-0.12, 0.08, 6.2, 0, 1.4], [0.48, 0.10, 5.0, 0.2, 0.8]],
  privacyguard: [[0.08, 0.10, 6.1, 0, 1.2], [-0.42, 0.14, 5.2, 0, 0.9]],
  'request-stop': [[-0.08, 0.15, 6.9, 0, 1.6], [0.46, 0.18, 5.2, 0, 0.6]],
}

// Where everything is, and how each stop on the page is seen.
export function createPlaces({ projects, jobs, forge, eyes }) {
  const worldAt = realmAt(projects.length)
  const lamp = (az, side, tint, power = 1) => ({
    key: v(Math.sin(az + side * 1.05), 0.48, Math.cos(az + side * 1.05)).normalize(), keyCol: new Color('#fff3e4').multiplyScalar(4.4 * power),
    rim: v(Math.sin(az - side * 2.3), 0.35, Math.cos(az - side * 2.3)).normalize(), rimCol: new Color(tint).lerp(new Color('#ffffff'), 0.25).multiplyScalar(0.8 * power),
    amb: 0.30,
  })

  // half: tan of half the field of view. wide: the words lie over the scene.
  function view(kind, n, { wide, aspect, half }) {
    const fit = (r, share) => (wide ? Math.max(r / (share * half), r / (0.62 * half * aspect)) : Math.max(r / (0.86 * half * aspect), r / (0.42 * half)))
    const base = { kind, n, world: -1, open: 0, ox: 0, oy: 0, near: 0, end: 0, hole: null, ride: null, veins: 0.6, amb: 0.3 }
    const low = wide ? 0 : -0.225
    if (kind === 'hero') return { ...base, c: wide ? by(-1.30, 1.75, 0) : by(0, 1.75, 0), dist: wide ? 7.6 : 9.0, az: wide ? 0.16 : 0.05, el: -0.02, near: 1, hole: wide ? HERO_HOLE : HIGH_HOLE, sky: dusk(), key: v(-0.42, 0.62, 0.72).normalize(), keyCol: new Color(3.3, 2.35, 1.6), rim: HERO_HOLE.at.clone().normalize(), rimCol: new Color(5.2, 2.9, 1.4), veins: 0.22, oy: wide ? 0 : -0.15 }
    // Beside a bowl of fire, with the northern lights over the mountains.
    if (kind === 'contact') return { ...base, c: wide ? by(-0.62, 1.36, 0.3) : by(-0.68, 1.50, 0.3), dist: wide ? Math.max(5.0, 8.5 / aspect) : Math.max(5.2, 1.22 / (half * aspect)), az: wide ? 0.40 : 0.02, el: -0.01, ox: wide ? 0.25 : 0, oy: wide ? 0 : -0.235, end: 1, sky: { top: new Color('#050a12'), low: new Color('#1a3440'), glow: new Color('#4f8f96') }, key: v(-0.62, 0.42, 0.66).normalize(), keyCol: new Color(2.9, 1.75, 1.0), rim: v(-0.35, 0.55, -0.75).normalize(), rimCol: new Color(0.85, 2.1, 2.2), amb: 0.30, veins: 1.9 }
    if (kind === 'service') {
      const az = [0.42, 0.10, 0.62, -0.12, 0.34, 0.74][n % 6]
      return { ...base, c: forge.middle.clone().add(v(0, wide ? 0.05 : 0.1, 0)), dist: fit(wide ? 1.75 : 1.9, 0.72), az, el: [0.02, 0.10, 0.22, 0.03, 0.06, 0.12][n % 6], ox: wide ? -0.015 : 0, oy: wide ? -0.02 : low, sky: { top: new Color('#07090d'), low: new Color('#1b1a1f'), glow: new Color('#ff8a3a') }, key: v(-0.45, 0.75, 0.55).normalize(), keyCol: new Color(1.35, 1.55, 1.95), rim: v(0.75, -0.12, 0.10).normalize(), rimCol: new Color(7.4, 3.0, 0.95), amb: 0.36, veins: 0.5 }
    }
    if (kind === 'skill') {
      const p = pieces[n]
      return { ...base, c: by(...p.at).add(v(0, p.r * 0.20, 0)), dist: fit(p.r * 1.42, 0.80), az: p.az, el: p.el, ox: wide ? p.shift ?? (n ? -0.035 : -0.085) : 0, oy: wide ? 0.0 : low, sky: skyFor(RUNE, 0.05), key: v(Math.sin(p.az - 0.9), 0.62, Math.cos(p.az - 0.9)).normalize(), keyCol: new Color(2.7, 2.6, 2.5), rim: v(Math.sin(p.az + 2.4), 0.3, Math.cos(p.az + 2.4)).normalize(), rimCol: new Color(0.9, 2.1, 3.2), amb: 0.30, veins: 0.8 }
    }
    // The whole armour on him, to choose a piece of it.
    if (kind === 'armory') return { ...base, c: by(0, 1.02, 0.1), dist: fit(wide ? 1.02 : 1.10, 0.86), az: 0.20, el: 0.04, oy: wide ? -0.02 : low, sky: skyFor(RUNE, 0.05), key: v(-0.55, 0.62, 0.62).normalize(), keyCol: new Color(3.0, 2.8, 2.6), rim: v(0.62, 0.35, -0.72).normalize(), rimCol: new Color(0.9, 2.1, 3.2), amb: 0.34, veins: 0.8 }
    if (kind === 'job' || kind === 'hall') { // on the bridge: before a station, and inside it
      const q = stationAt[n], hall = kind === 'hall', tint = jobs[n].tint, track = q.s - (hall ? (wide ? 9.6 : 10.4) : wide ? 57 : 62)
      const c = q.p.clone().add(v(0, hall ? (wide ? 2.75 : 2.9) : wide ? 7.9 : 8.6, 0)), d = eyeOn(track).sub(c), dist = d.length(), az = Math.atan2(d.x, d.z)
      const glow = skyFor(tint, 0.05)
      return { ...base, c, track, dist, az, el: Math.asin(d.y / dist), fov: hall ? (wide ? 52 : 62) : wide ? 38 : 52, ox: hall && wide ? 0.03 : 0, oy: wide ? (hall ? -0.065 : 0.03) : low, sky: { top: new Color('#060a14'), low: new Color('#16243a'), glow: glow.glow }, key: v(Math.sin(az - 0.75), hall ? 0.9 : 0.55, Math.cos(az - 0.75)).normalize(), keyCol: hall ? new Color(1.5, 1.42, 1.32) : new Color(2.5, 2.55, 2.75), rim: v(Math.sin(az + 2.5), 0.35, Math.cos(az + 2.5)).normalize(), rimCol: new Color(tint).lerp(new Color(RUNE), 0.5).multiplyScalar(hall ? 0.32 : 2.2), amb: hall ? 0.30 : 0.34, veins: 1.5, ride: hall && n === jobs.length - 1 ? new Color(RUNE) : null }
    }
    if (kind === 'guide') return { ...base, c: eyes.clone().add(v(wide ? -0.42 : -0.57, wide ? -0.12 : -0.10, 0)), dist: wide ? 3.7 : Math.max(5.2, 1.3 / (half * aspect)), az: wide ? 0.52 : 0.30, el: 0.03, ox: wide ? -0.255 : 0, oy: wide ? 0 : -0.25, sky: dusk(), key: v(-0.55, 0.62, 0.62).normalize(), keyCol: new Color(2.5, 2.6, 2.8), rim: v(0.55, 0.35, -0.75).normalize(), rimCol: new Color(4.6, 2.5, 1.2), amb: 0.45, veins: 0.7 }
    // A project: arriving at it, and then a closer look from a side of its own.
    const inside = kind === 'inside', side = n % 2 ? -1 : 1, tint = projects[n].color, id = projects[n].id
    const [turn, el, room, x, y] = looks[id][inside ? 1 : 0], az = Math.PI - side * 0.26 + turn, c = worldAt[n].clone().add(v(0, y, 0)).addScaledVector(v(Math.cos(az), 0, -Math.sin(az)), x)
    return { ...base, c, world: n, dist: fit(room, inside ? 0.80 : 0.88), az, el, ox: wide ? (inside ? -0.045 : 0.012) : 0, oy: wide ? -0.05 : low, open: inside ? 1 : 0, sky: skyFor(tint, 0.08), ...lamp(az, -side, tint), veins: 0.5 }
  }
  return { view, worldAt }
}
