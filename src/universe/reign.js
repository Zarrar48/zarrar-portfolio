import { Group, Matrix4, Mesh, Quaternion, Vector3 } from 'three'
import { turned } from './arms'

const v = (x, y, z) => new Vector3(x, y, z)
const clamp = (x) => Math.min(1, Math.max(0, x))
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }

// Where he sits: the floor of the dais, right under him. His throne stands around it.
export const SEAT = v(0, 0.70, -12.89)
export const HIPS = v(0, 0.955, -0.010) // he bends here
const POLE = v(0.640, 0, 0.300) // the foot of his staff
// The legs are as long as they were sculpted in tools/figure/seat.mjs
const HIP = v(0.088, 0.885, 0), THIGH = 0.432, SHIN = 0.415, REST = 0.312 + 0.085

/* How he sits. lean: forward, to his left, over to his left. right: his free hand.
   feet: how far out, how far forward and how much turned, left and right. pole: how the
   staff is tilted. head: what his head does on top of that. */
const hand = (at, fingers, palm, out) => ({ at: v(...at), hand: turned(fingers, palm), out: v(...out) })
const ways = {
  // Upright, his hand on the head of the wolf
  watch: { lean: [0.015, 0, 0], right: hand([-0.487, 1.112, 0.262], [-0.04, -0.16, 1], [0.02, -1, -0.16], [-0.60, -0.80, -0.10]), feet: [0.178, 0.500, 0.26, 0.190, 0.330, 0.30], pole: [0, 0], head: [0, 0, 0] },
  // Bent forward to hear better, one arm across his knee
  heed: { lean: [0.250, 0.10, 0.030], right: hand([-0.172, 0.985, 0.440], [0.42, -0.62, 0.66], [0.30, -0.62, -0.72], [-1, 0.10, -0.45]), feet: [0.170, 0.545, 0.20, 0.200, 0.285, 0.36], pole: [0.045, -0.02], head: [0.02, 0.04, -0.03] },
  // Leaning back, one elbow on the arm of the throne, his hand open while he speaks
  speak: { lean: [-0.055, -0.13, -0.050], right: hand([-0.448, 1.318, 0.218], [-0.22, 0.42, 0.88], [0.42, 0.84, -0.32], [-0.30, -1, -0.12]), feet: [0.176, 0.455, 0.24, 0.206, 0.520, 0.34], pole: [-0.02, -0.055], head: [0, 0.05, 0.02] },
}
// The hand that tells the hammer when to fall, and the one that holds the light
const free = {
  ready: hand([-0.330, 1.190, 0.330], [0.05, 0.62, 0.80], [0.10, -0.75, 0.62], [-0.75, -1, -0.10]),
  raised: hand([-0.330, 1.530, 0.270], [-0.05, 0.96, 0.30], [0.12, -0.30, 0.95], [-0.95, -0.65, 0]),
  struck: hand([-0.275, 1.110, 0.400], [0.10, -0.42, 0.90], [0.05, -0.90, -0.42], [-0.80, -1, -0.20]),
  offer: hand([-0.560, 1.190, 0.285], [-0.70, 0.12, 0.70], [0.04, 1, 0.02], [-0.10, -1, -0.45]),
}
// His other hand, seen from the foot of the staff
const GRIP = { at: v(0.032, 1.232, -0.078), hand: turned([-0.10, -0.04, 1], [-1, 0, -0.10]), out: v(0.20, -1, -0.55) }
const HOLD = new Quaternion().setFromAxisAngle(v(0, 1, 0), 0.62)

// The same as a row of numbers: 0 lean, 3 hand, 6 elbow, 9 how the hand is turned, 13 feet, 19 staff, 21 head
const list = (w) => [...w.lean, ...w.right.at.toArray(), ...w.right.out.toArray(), ...w.right.hand.toArray(), ...w.feet, ...w.pole, ...w.head]
const poses = Object.fromEntries(Object.entries(ways).map(([k, w]) => [k, list(w)]))
// Left alone he shifts now and then, slowly, the way people do who sit for long.
const HABIT = [['watch', 13], ['heed', 10], ['watch', 9], ['speak', 9]], ROUND = HABIT.reduce((n, [, s]) => n + s, 0)

// One leg of three pieces. side: 1 is his left.
function createLeg(models, material, side) {
  const group = new Group(), meshes = ['thigh', 'shin', 'foot'].map((name) => { const m = new Mesh(models[name], material); m.frustumCulled = false; group.add(m); return m }), [thigh, shin, foot] = meshes
  const hip = HIP.clone().multiply(v(side, 1, 1)), a = v(0, 0, 0), b = v(0, 0, 0), c = v(0, 0, 0), d = v(0, 0, 0), knee = v(0, 0, 0), ankle = v(0, 0, 0), m = new Matrix4()
  const frame = (o, from, to, front) => { b.copy(from).sub(to).normalize(); c.copy(front).addScaledVector(b, -front.dot(b)).normalize(); o.position.copy(from); o.quaternion.setFromRotationMatrix(m.makeBasis(d.crossVectors(b, c), b, c)) }
  return {
    group, meshes,
    // The foot stands flat, the knee points up and a little out.
    stand(x, z, toe) {
      ankle.set(side * x, REST, z)
      a.subVectors(ankle, hip)
      const far = Math.min(a.length(), (THIGH + SHIN) * 0.995)
      a.normalize()
      const along = (THIGH * THIGH - SHIN * SHIN + far * far) / (2 * far), high = Math.sqrt(Math.max(0, THIGH * THIGH - along * along))
      const up = knee.set(side * 0.22, 1, 0.9); up.addScaledVector(a, -up.dot(a)).normalize()
      const front = up.clone()
      knee.copy(hip).addScaledVector(a, along).addScaledVector(front, high)
      frame(thigh, hip, knee, front)
      frame(shin, knee, ankle, v(side * Math.sin(toe * 0.55), 0, Math.cos(toe * 0.55)))
      foot.position.copy(ankle)
      foot.rotation.y = side * toe
    },
  }
}

export function createReign(models, material, { king, chest, left, right, staff, lean }) {
  const legs = [1, -1].map((s) => createLeg(models, material, s))
  king.add(...legs.map((l) => l.group))
  staff.position.copy(POLE)
  const half = Float64Array.from(poses.watch), now = Float64Array.from(poses.watch), q = new Quaternion(), mid = new Matrix4()
  const mine = { at: v(0, 0, 0), out: v(0, 0, 0), hand: new Quaternion() }, his = { at: v(0, 0, 0), out: v(0, 0, 0), hand: new Quaternion() }, work = { at: v(0, 0, 0), out: v(0, 0, 0), hand: new Quaternion() }
  const homes = [left, right].map((arm) => arm.shoulder.clone())
  const mix = (o, a, b, k) => { o.at.lerpVectors(a.at, b.at, k); o.out.lerpVectors(a.out, b.out, k); o.hand.slerpQuaternions(a.hand, b.hand, k); return o }
  let clock = 0, spoke = 9, began = false
  return {
    legs, now,
    // What his head has to give back, so that he goes on looking where he looks.
    head: v(0, 0, 0),
    /* mood: one of the ways to sit, or nothing for his own habit. forge: how far his hand
       leads the hammer, with its swing. offer: how far it holds the light. voice: 0 to 1 */
    tick({ time, dt, still, mood = null, forge = 0, swing = null, offer = 0, voice = 0 }) {
      clock += dt
      spoke = voice > 0.02 ? 0 : spoke + dt
      let way = mood
      if (!way && !still) { if (spoke < 1.2 && began) way = 'speak'; else { let t = clock % ROUND; for (const [name, long] of HABIT) { if (t < long) { way = name; break } t -= long } } }
      began = true
      const goal = poses[way ?? 'watch'], k = still ? 1 : 1 - Math.exp(-dt / 0.62)
      // Twice eased: he starts slowly and comes to rest slowly.
      const flip = goal[9] * half[9] + goal[10] * half[10] + goal[11] * half[11] + goal[12] * half[12] < 0 ? -1 : 1
      for (let i = 0; i < goal.length; i++) { half[i] += (goal[i] * (i > 8 && i < 13 ? flip : 1) - half[i]) * k; now[i] += (half[i] - now[i]) * k }
      const s = still ? 0 : 1, breath = Math.sin(time * 1.15) * s
      // The trunk, and with it the cape that hangs from it
      const pitch = now[0] * (1 - offer * 0.4) + 0.05 * forge - 0.006 * breath, yaw = now[1] * (1 - forge) - 0.16 * offer, roll = now[2] * (1 - forge) + 0.05 * offer
      chest.rotation.set(pitch, yaw, roll, 'YXZ')
      chest.updateMatrix()
      lean.copy(chest.matrix).multiply(mid.makeTranslation(-HIPS.x, -HIPS.y, -HIPS.z))
      this.head.set(-pitch * 0.72 + now[21], -yaw * 0.8 + now[22], -roll * 0.7 + now[23])
      ;[left, right].forEach((arm, i) => { arm.shoulder.copy(homes[i]).applyMatrix4(lean); arm.shoulder.y += 0.0035 * breath })
      // The staff, and the hand that never lets go of it
      staff.rotation.set(now[19], 0, now[20])
      his.at.copy(GRIP.at).applyQuaternion(HOLD).applyQuaternion(staff.quaternion).add(POLE)
      his.hand.copy(staff.quaternion).multiply(HOLD).multiply(GRIP.hand)
      his.out.copy(GRIP.out)
      left.pose(his)
      // The free hand
      mine.at.set(now[3], now[4], now[5])
      mine.out.set(now[6], now[7], now[8])
      mine.hand.copy(q.set(now[9], now[10], now[11], now[12]).normalize())
      const talk = smooth(0.4, 0, spoke) * s // it moves with what he says
      if (talk > 0) { mine.at.y += 0.022 * talk * Math.sin(time * 2.3) * Math.sin(time * 0.9 + 1); mine.at.x += 0.016 * talk * Math.sin(time * 1.7) }
      if (forge > 0.001 && swing) {
        const { raise, fall, back } = swing
        if (back > 0) mix(work, free.struck, free.ready, back); else if (fall > 0) mix(work, free.raised, free.struck, fall ** 1.6); else mix(work, free.ready, free.raised, raise)
        mix(mine, { at: mine.at.clone(), out: mine.out.clone(), hand: mine.hand.clone() }, work, forge)
      }
      if (offer > 0.001) mix(mine, { at: mine.at.clone(), out: mine.out.clone(), hand: mine.hand.clone() }, free.offer, offer)
      right.pose(mine, mine, 0, 0.003 * breath)
      legs[0].stand(now[13], now[14], now[15])
      legs[1].stand(now[16], now[17], now[18])
    },
  }
}
