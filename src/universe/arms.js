import { Group, Matrix4, Mesh, Quaternion, Vector3 } from 'three'

const v = (x, y, z) => new Vector3(x, y, z)
const L1 = 0.290, L2 = 0.255 // upper arm, forearm: the same as in the sculpt
const m = new Matrix4()
const a = v(0, 0, 0), b = v(0, 0, 0), c = v(0, 0, 0), d = v(0, 0, 0), e = v(0, 0, 0)

// How a hand is held: where its fingers point and where its palm looks.
const turned = (fingers, palm) => { const Y = v(...fingers).normalize().negate(), Z = v(...palm); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(v(0, 0, 0).crossVectors(Y, Z), Y, Z)) }
export const STAFF = v(0.468, 0, 0.236)
export const poses = {
  staff: { at: v(0.500, 1.232, 0.158), hand: turned([-0.10, -0.04, 1], [-1, 0, -0.10]), out: v(0.55, -1, -0.45) },
  rest: { at: v(-0.318, 0.852, 0.052), hand: turned([-0.06, -1, 0.16], [0.86, 0.02, -0.42]), out: v(-0.45, -0.2, -1) },
  offer: { at: v(-0.500, 1.150, 0.240), hand: turned([-0.52, 0.10, 0.85], [0.06, 1, 0.02]), out: v(-0.45, -1, -0.35) },
  // The hand that tells the hammer when to fall.
  ready: { at: v(-0.300, 1.160, 0.330), hand: turned([0.05, 0.62, 0.80], [0.10, -0.75, 0.62]), out: v(-0.75, -1, -0.10) },
  raised: { at: v(-0.310, 1.520, 0.270), hand: turned([-0.05, 0.96, 0.30], [0.12, -0.30, 0.95]), out: v(-0.95, -0.65, 0) },
  struck: { at: v(-0.235, 1.060, 0.395), hand: turned([0.10, -0.42, 0.90], [0.05, -0.90, -0.42]), out: v(-0.80, -1, -0.20) },
}

// One arm of three pieces, always bent the way an elbow bends. side: 1 is his left.
export function createArm(models, material, side, hand) {
  const group = new Group(), upper = new Group(), fore = new Group(), palm = new Group(), cup = new Group()
  const shoulder = v(side * 0.205, 1.372, -0.012)
  const put = (to, name) => { const mesh = new Mesh(models[name], material); mesh.scale.x = -side; mesh.frustumCulled = false; to.add(mesh); return mesh }
  const meshes = [put(upper, 'upper'), put(fore, 'fore'), put(palm, hand), put(cup, 'cup')]
  group.add(upper, fore, palm, cup)
  const at = v(0, 0, 0), out = v(0, 0, 0), turn = new Quaternion()
  const frame = (o, from, to, front) => { // -y runs along the bone, z looks at front
    b.copy(from).sub(to).normalize()
    c.copy(front).addScaledVector(b, -front.dot(b)).normalize()
    o.position.copy(from)
    o.quaternion.setFromRotationMatrix(m.makeBasis(d.crossVectors(b, c), b, c))
  }
  return {
    group, meshes, palm, shoulder,
    // from, to: two poses, k: how far it is from one to the other. lift: breath.
    pose(from, to = from, k = 0, lift = 0) {
      at.lerpVectors(from.at, to.at, k)
      out.lerpVectors(from.out, to.out, k)
      turn.slerpQuaternions(from.hand, to.hand, k)
      at.y += lift
      a.subVectors(at, shoulder)
      const far = Math.min(a.length(), (L1 + L2) * 0.998)
      a.normalize()
      at.copy(shoulder).addScaledVector(a, far)
      const along = (L1 * L1 - L2 * L2 + far * far) / (2 * far), high = Math.sqrt(Math.max(0, L1 * L1 - along * along))
      out.addScaledVector(a, -out.dot(a)).normalize()
      const elbow = e.copy(shoulder).addScaledVector(a, along).addScaledVector(out, high)
      palm.position.copy(at)
      palm.quaternion.copy(turn)
      const inner = out.clone().negate()
      frame(upper, shoulder, elbow, inner)
      // The forearm turns half of the way with the hand.
      const want = v(0, 0, 1).applyQuaternion(turn)
      frame(cup, elbow, inner.clone().cross(a).cross(inner).add(elbow), inner)
      frame(fore, elbow, at, inner.multiplyScalar(1.15).add(want))
    },
  }
}
