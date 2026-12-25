import { abs, atan2, box, cap, clamp, cos, ell, exp, fbm, hypot, max, min, mix, noise, PI, sin, smin, step } from './lib.mjs'
import { T } from './paints.mjs'
import { trunk } from './body.mjs'
import { bench } from './court.mjs'

/* The king on his throne, in his own space: x to his left, z to the front, the floor of
   the dais at 0. His legs are pieces with joints, so that he can sit in more than one way. */
export const HIP = [0.088, 0.885, 0.0], THIGH = 0.432, SHIN = 0.415, ANKLE = 0.085
// How the legs stand while the cloth is laid over them: hip, knee, ankle, left and right
const LEGS = [[[0.088, 0.885, 0], [0.185, 0.802, 0.413], [0.178, 0.397, 0.500]], [[-0.088, 0.885, 0], [-0.185, 0.802, 0.413], [-0.186, 0.397, 0.322]]]
// And the arms: shoulder, elbow, wrist
const ARMS = [[[0.205, 1.372, -0.012], [0.400, 1.150, 0.040], [0.607, 1.232, 0.222]], [[-0.205, 1.372, -0.012], [-0.420, 1.180, 0.000], [-0.478, 1.140, 0.250]]]
export const POLE = [0.640, 0.300] // where the staff stands
const part = (f) => { const least = (l) => { let d = 9, m = 0; for (const [v, t] of l) if (v < d) { d = v; m = t } return [d, m] }; return [(x, y, z) => least(f(x, y, z))[0], (x, y, z) => least(f(x, y, z))[1]] }

/* Wool over the thigh. The hip is 0, the knee lies at -y, z is what shows on top. */
export const thigh = part((x, y, z) => {
  const wr = 0.0038 * sin(y * 70 + 3 * sin(atan2(x, z) * 2)) * exp(-(((y + THIGH) / 0.12) ** 2)) + 0.0065 * (noise(x * 24, y * 20, z * 24) - 0.5)
  return [[cap(x, y, z, 0, 0, 0, 0, -THIGH, 0, 0.082, 0.064) + wr, T.wool]]
})
/* From the knee to the ankle: wool, a boot with crossed straps, and iron over knee and
   shin. The knee is 0. */
export const shin = part((x, y, z) => {
  const Y = y + 0.5, a = atan2(x, z + 0.012), out = []
  const wr = 0.0035 * sin(Y * 95 + 3 * sin(a * 2)) * exp(-(((Y - 0.44) / 0.06) ** 2)) + 0.005 * (noise(x * 24, Y * 22, z * 24) - 0.5)
  let leg = cap(x, Y, z, 0, 0.5, 0, 0, 0.11, -0.006, 0.0635, 0.043)
  leg = smin(leg, ell(x, Y - 0.350, z + 0.024, 0.052, 0.095, 0.056), 0.03) + wr
  out.push([max(leg, 0.2 - Y), T.wool])
  let boot = cap(x, Y, z, 0, 0.330, -0.010, 0, 0.078, -0.012, 0.0660, 0.0485) + 0.0026 * sin(Y * 120 + 5 * x) * exp(-(((Y - 0.120) / 0.045) ** 2)) * step(-0.03, 0.03, z)
  out.push([max(boot, Y - 0.340), T.leather])
  const pitch = 0.074, w1 = abs(((Y / pitch + a / (2 * PI)) % 1 + 1) % 1 - 0.5) * pitch, w2 = abs(((Y / pitch - a / (2 * PI) + 0.5) % 1 + 1) % 1 - 0.5) * pitch
  out.push([max(abs(boot - 0.0022) - 0.0028, min(w1, w2) - 0.0070, abs(Y - 0.215) - 0.088), T.dark])
  out.push([max(abs(boot - 0.003) - 0.0046, abs(Y - 0.306) - 0.0100), T.leather])
  out.push([(hypot((hypot(x, z + 0.010) - 0.0680) / 1.05, (Y - 0.338) / 1.4) - 0.0135 - 0.012 * (fbm(x * 70, Y * 70, z * 70, 2) - 0.4)) * 0.75, T.fur])
  // The greave: one plate down the shin, with a ridge in the middle and an edge of gold
  const under = min(boot, leg), rib = 0.0050 * exp(-((x / 0.008) ** 2)), lie = abs(under - 0.0135 - rib) - 0.0026
  const wide = mix(0.034, 0.052, step(0.13, 0.36, Y)), edge = max(abs(x) - wide, Y - 0.402 - 0.9 * x * x * 6, 0.128 + 3.2 * x * x - Y, 0.004 - z)
  out.push([max(lie, edge), T.steel], [max(hypot(max(0, abs(under - 0.0140 - rib) - 0.0022), edge + 0.0032) - 0.0040, 0.004 - z), T.gold])
  // The knee: a cup with a ridge, and a small round boss at its side
  const q = hypot(x / 0.0735, (Y - 0.497) / 0.0800, (z - 0.004) / 0.0790), rr = (q - 1) * 0.076, kr = 0.0055 * exp(-((x / 0.010) ** 2)), kup = max(abs(Y - 0.500) - 0.058 + 0.5 * x * x * 10 * 0.6, 0.012 - z + 0.0)
  out.push([max(abs(rr - 0.0040 - kr) - 0.0028, kup), T.steel], [max(hypot(max(0, abs(rr - 0.0045 - kr) - 0.0024), kup + 0.0032) - 0.0042, 0.006 - z), T.gold])
  const bx = abs(x) - 0.071, bh = hypot(Y - 0.500, z - 0.018); out.push([max(bh - 0.0205, abs(bx - 0.004) - 0.0052 + 0.10 * bh), T.gold], [hypot(bx - 0.006, bh * 0.9) - 0.0085, T.steel])
  return out
})
/* The foot of the boot. The ankle is 0, the toes point along z. */
export const foot = part((x, y, z) => {
  const Y = y + ANKLE
  let boot = cap(x, Y, z, 0, 0.100, -0.012, 0, 0.062, -0.016, 0.0500, 0.0478)
  boot = smin(boot, cap(x, Y, z, 0, 0.060, -0.022, 0, 0.044, 0.105, 0.0460, 0.0340), 0.035)
  boot = smin(boot, ell(x - 0.002, Y - 0.034, z - 0.118, 0.0440, 0.0360, 0.0560), 0.030)
  boot = max(boot + 0.0030 * sin(Y * 120 + 5 * x) * exp(-(((Y - 0.110) / 0.035) ** 2)) * step(-0.03, 0.03, z), -Y + 0.002)
  const sole = max(min(hypot(x / 0.0470, (z - 0.108) / 0.0780) - 1, hypot(x / 0.0400, (z + 0.020) / 0.0560) - 1, max(abs(x) - 0.0360, abs(z - 0.04) - 0.07) * 20) * 0.04, abs(Y - 0.0080) - 0.0085)
  const strap = max(abs(boot - 0.0022) - 0.0030, abs(z * 0.72 + Y * 0.70 - 0.078) - 0.0085, Y - 0.12), ring = max(abs(hypot(x - 0.046, (Y - 0.062) * 1.0) - 0.0105) - 0.0026, abs(boot - 0.007) - 0.004)
  return [[boot, T.leather], [sole, T.dark], [strap, T.dark], [ring, T.gold]]
})

/* Everything his clothes lie on: himself, the throne, the arms and the staff. */
export const seated = (x, y, z) => {
  let d = trunk(x, y, z)
  d = min(d, ell(x, y - 0.865, z + 0.010, 0.165, 0.085, 0.125))
  for (const [h, k, a] of LEGS) d = min(d, cap(x, y, z, ...h, ...k, 0.084, 0.070), cap(x, y, z, ...k, ...a, 0.082, 0.056), cap(x, y, z, a[0], a[1] - 0.04, a[2], a[0], a[1] - 0.045, a[2] + 0.11, 0.05, 0.04))
  for (const [s, e, w] of ARMS) d = min(d, cap(x, y, z, ...s, ...e, 0.074, 0.062), cap(x, y, z, ...e, ...w, 0.062, 0.052))
  return min(d, cap(x, y, z, POLE[0], 0, POLE[1], POLE[0], 2, POLE[1], 0.024), bench(x, y, z - 0.14))
}
void [box, clamp, cos]
