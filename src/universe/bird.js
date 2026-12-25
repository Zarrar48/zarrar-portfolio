import { Euler, Group, Matrix4, Mesh, Quaternion, Vector2, Vector3, Vector4 } from 'three'
import { sculpted } from './citadel'
import { ease, rnd, v } from './kit'
import { BONES, wing } from './plumage'

/* The skeleton of the raven. Its feet stay where they are while the body above them
   moves, the neck bends between body and head, and the wings fold in three joints the
   way real ones do: back along the body, forward, and back again. */

const NECK = v(0, 0.345, 0.088), HIP = v(0, 0.150, -0.012), X = v(1, 0, 0), Y = v(0, 1, 0), Z = v(0, 0, 1)
const mix = (a, b, t) => a + (b - a) * t

// A value that swings to where it should be and settles, like something with weight.
// hz: how quick it is. calm: 1 stops dead, less swings past.
export const spring = (hz, calm = 1, at = 0) => ({ at, speed: 0, to(goal, dt) { const w = hz * 6.2832, n = Math.max(1, Math.ceil(dt * hz * 9)), h = dt / n; for (let i = 0; i < n; i++) { this.speed += (w * w * (goal - this.at) - 2 * calm * w * this.speed) * h; this.at += this.speed * h } return this.at }, set(x) { this.at = x; this.speed = 0; return x } })
// A movement drawn by hand: [second, value], soft in between.
export const keys = (t, list) => { if (t <= list[0][0]) return list[0][1]; for (let i = 1; i < list.length; i++) if (t < list[i][0]) { const [a, x] = list[i - 1], [b, y] = list[i]; return mix(x, y, ease((t - a) / (b - a))) } return list[list.length - 1][1] }

// One beat, u from 0 to 1. The stroke down is long and has the wing stretched out. On
// the way up the wrist bends, so the wing gets narrow and slips through the air.
const DOWN = 0.56
export function beat(u) {
  u -= Math.floor(u)
  if (u < DOWN) { const k = u / DOWN; return { lift: Math.cos(Math.PI * k), speed: -Math.sin(Math.PI * k) / DOWN, bend: 0.30 * (1 - ease(k * 3)), reach: Math.sin(Math.PI * k) } }
  const k = (u - DOWN) / (1 - DOWN)
  return { lift: -Math.cos(Math.PI * k), speed: Math.sin(Math.PI * k) / (1 - DOWN), bend: Math.sin(Math.PI * Math.min(1, k * 1.05)) ** 0.8 * 0.95 + 0.30 * ease(k * 3 - 2), reach: -Math.sin(Math.PI * k) * 0.7 }
}
// The shoulder leads the stroke. The forearm comes a little later and the hand last, so
// the wing bends like a whip. How far they are behind, for a stroke this strong.
export const lag = (u, strong) => { const [a, b, c] = [0, 0.050, 0.115].map((d) => beat(Math.max(0, u - d)).lift); return [(b - a) * strong * 0.95, (c - b) * strong * 1.15] }
// The stroke down lifts the body, a little late: where it is, up and down, -1 to 1.
export const heave = (u) => -Math.cos(6.2832 * (u - DOWN / 2 - 0.05))

export function createBird(models, uniforms, feathers, low) {
  const group = new Group(), trunk = new Group(), head = new Group()
  const live = { uBody: { value: new Matrix4() }, uNeck: { value: new Matrix4() }, uLegs: { value: new Matrix4() }, uTwist: { value: new Vector2() }, uTail: { value: new Vector2() }, uLift: { value: new Vector4() } }
  const flesh_ = (part, side = 1) => { const own = { ...live, uPart: { value: part }, uPuff: { value: 0 }, uOpen: { value: new Vector3() }, uJoint: { value: Array.from({ length: 4 }, () => new Matrix4()) }, uLoad: { value: 0 }, uSlot: { value: 0 }, uSide: { value: side } }, m = sculpted({ ...uniforms, ...own }, { low, bird: true }); m.userData.own = own; return m }
  const add = (to, geometry, material) => {
    const m = new Mesh(geometry, material)
    m.frustumCulled = false
    m.userData.whole = true // its thin legs would grow together in a simpler shape
    // The shadow bends with it.
    m.onBeforeRender = (_r, _s, _c, _g, used) => { if (used !== material && used.uniforms?.uPart) { for (const k of Object.keys(material.userData.own)) used.uniforms[k].value = material.userData.own[k].value; used.uniformsNeedUpdate = true } }
    m.onAfterRender = (_r, _s, _c, _g, used) => { if (used !== material && used.uniforms?.uPart) { used.uniforms.uPart.value = -1; used.uniformsNeedUpdate = true } }
    to.add(m)
    return m
  }
  const skin = flesh_(0), face = flesh_(1), rudder = flesh_(3)
  add(group, models.raven, skin)
  add(group, feathers.body, skin)
  add(group, feathers.tail, rudder)
  const folded = [-1, 1].map((s, i) => add(group, feathers.fold[i], skin))
  add(head, models.ravenHead, face)
  add(head, feathers.head, face)
  const jaw = add(head, models.ravenJaw, face)
  trunk.matrixAutoUpdate = false
  const wings = [-1, 1].map((s) => {
    const material = flesh_(2, s)
    return { s, mesh: add(trunk, wing(s, low), material), own: material.userData.own, base: v(s * 0.052, 0.266, 0.032) }
  })
  group.add(trunk, head)

  const q = new Quaternion(), q2 = new Quaternion(), q3 = new Quaternion(), e = new Euler(), p = v(0, 0, 0), one = v(1, 1, 1), small = v(1, 1, 1), M = new Matrix4()
  const bodyQ = new Quaternion(), hinge = new Matrix4(), still_ = new Quaternion(), armQ = new Quaternion()
  // Turns the wing at a joint that lies at x on the stretched-out wing.
  const joint = (out, from, x, turn) => out.copy(from).multiply(hinge.makeTranslation(x, 0, 0)).multiply(hinge.makeRotationFromQuaternion(turn)).multiply(hinge.makeTranslation(-x, 0, 0))
  return {
    group, head, jaw,
    // lean, sway, turn: how the body tips forward, sideways, and round. at: where it is moved to.
    body({ lean = 0, sway = 0, turn = 0, x = 0, y = 0, z = 0 }, legs = null) {
      bodyQ.setFromEuler(e.set(lean, turn, sway, 'YXZ'))
      live.uBody.value.compose(p.set(HIP.x + x, HIP.y + y, HIP.z + z), bodyQ, one).multiply(M.makeTranslation(-HIP.x, -HIP.y, -HIP.z))
      trunk.matrix.copy(live.uBody.value)
      trunk.matrixWorldNeedsUpdate = true
      this.lean = lean
      // On the ground the feet stay. In the air they swing from the hip, and on a flight they
      // are drawn up into the feathers of the belly, where nobody sees them (tuck, 0 to 1).
      if (legs) live.uLegs.value.compose(p.set(HIP.x + x + (legs.x ?? 0), HIP.y + y + (legs.y ?? 0), HIP.z + z + (legs.z ?? 0)), q.setFromAxisAngle(X, legs.swing), small.setScalar(1 - 0.86 * ease(legs.tuck ?? 0))).multiply(M.makeTranslation(-HIP.x, -HIP.y, -HIP.z))
      else live.uLegs.value.identity()
    },
    // pitch, yaw, roll of the head as the visitor sees it. still: how much it keeps its
    // place in the air while the body moves. x, y, z: stretched out from there.
    look({ pitch = 0, yaw = 0, roll = 0, still = 0, x = 0, y = 0, z = 0 }) {
      head.position.copy(NECK).applyMatrix4(live.uBody.value).lerp(NECK, still)
      head.position.x += x; head.position.y += y; head.position.z += z
      head.quaternion.setFromEuler(e.set(pitch, yaw, roll, 'YXZ'))
      live.uNeck.value.compose(head.position, q.copy(bodyQ).slerp(head.quaternion, 0.5), one).multiply(M.makeTranslation(-NECK.x, -NECK.y, -NECK.z))
    },
    // Where the claws are, seen from the group.
    grip: (out) => out.set(0, 0.004, 0.020).applyMatrix4(live.uLegs.value),
    feathers({ puff = 0, ruff = puff, twist = 0, phase = 0, fan = 0, tail = 0 }) {
      skin.userData.own.uPuff.value = puff
      face.userData.own.uPuff.value = ruff
      live.uTwist.value.set(twist, phase)
      live.uTail.value.set(fan, tail)
    },
    // open: 0 lies on the body, 1 is stretched out. lift: up, in radians. bend: how far the
    // wrist is drawn in. reach: forward. tilt: the front edge goes up. speed: of the stroke.
    // late: how far forearm and hand still are behind the shoulder, which leads.
    wing(i, { open = 0, lift = 0, bend = 0, reach = 0, tilt = 0, speed = 0, late = null }) {
      const { s, mesh, own, base } = wings[i], there = open > 0.015, J = own.uJoint.value
      mesh.visible = there
      folded[i].visible = open < 0.36 // the real wing slides out over them
      live.uLift.value.setComponent(i, there ? ease(open) * lift : 0).setComponent(i + 2, there ? open : 0)
      if (!there) return
      const o = ease(open), a = mix(-1.32, -0.36 + reach * 0.34, o), b = mix(1.40, 0.24 + reach * 0.20 + bend * 0.62, o), c = mix(-1.52, -0.20 - bend * 0.86, o)
      // From lying along the flank to level with the ground
      q.setFromAxisAngle(X, -0.50).multiply(q2.setFromAxisAngle(Z, s * -1.28))
      q3.setFromAxisAngle(X, -this.lean - tilt).multiply(q2.setFromAxisAngle(Z, s * lift))
      // What grows on the body side of the shoulder goes less than half the way.
      still_.copy(q).slerp(armQ.setFromAxisAngle(Z, s * (-0.42 + 0.40 * lift)), o)
      armQ.copy(q).slerp(q3, o).multiply(q2.setFromAxisAngle(Y, -s * a))
      J[0].compose(base, still_.multiply(q2), one)
      J[1].compose(base, armQ, one)
      joint(J[2], J[1], s * BONES[0], q.setFromAxisAngle(Y, -s * (b - a)).multiply(q2.setFromAxisAngle(Z, s * o * (-bend * 0.13 + (late ? late[0] : -speed * 0.035)))))
      joint(J[3], J[2], s * (BONES[0] + BONES[1]), q.setFromAxisAngle(Y, -s * (c - b)).multiply(q2.setFromAxisAngle(Z, s * o * (-bend * 0.10 + (late ? late[1] : -speed * 0.12)))))
      own.uOpen.value.set(o, o * (1 - 0.22 * bend), o * (1 - 0.46 * bend))
      own.uLoad.value = -speed * 0.036 * o + 0.012 * o
      own.uSlot.value = Math.max(0, speed) * 0.42 * o
    },
  }
}

// Syllables for when the sound is off: short bursts, never two alike.
export function mutter() {
  let left = 0, gap = 0, high = 0, at = 0, n = 0
  return (dt) => { left -= dt; if (left <= 0) { n++; if (gap > 0) { left = gap; gap = 0; high = 0 } else { left = 0.09 + 0.11 * rnd(n, 1); high = 0.35 + 0.65 * rnd(n, 2); gap = rnd(n, 3) > 0.8 ? 0.22 : 0.03 + 0.05 * rnd(n, 4) } } at += (high - at) * Math.min(1, dt * (high > at ? 38 : 20)); return at }
}
