import { abs, box, ell, fbm, hypot, max, min, noise, ridge, smax, smin, step, clamp, mix } from './lib.mjs'
// The rock right under the king, at 0,0,0. His cape was laid over this one, so the
// terrace in court.mjs has the same shape there.
export function ledge(x, y, z) {
  const n = fbm(x * 0.7 + 5, y * 0.9, z * 0.7, 4) - 0.47, r = ridge(x * 0.9 + 3, y * 1.5 + 1, z * 0.9 + 8, 5) - 0.6
  const w = mix(0.75, 3.4, step(1.6, -6, z)) + 0.5 * n
  const top = -0.01 + 0.10 * (noise(x * 1.4, 3, z * 1.4) - 0.5) * step(0.5, 1.5, hypot(x, z)) + step(-2.5, -7.5, z) * (0.9 * fbm(x * 0.8, 1, z * 0.8) - 0.1) + 0.35 * step(w * 0.55, w, abs(x)) * noise(x * 1.8, 9, z * 1.8)
  const depth = mix(0.35, 3.8, step(2.2, -5, z))
  const under = -(y + depth * (1 - 0.62 * clamp(abs(x) / w) ** 1.6) + 0.9 * r)
  let d = smax(y - top - 0.05 * r, under * 0.6, 0.06)
  d = smax(d, (abs(x) - w - 0.55 * r) * 0.75, 0.12)
  d = smax(d, (z - 1.75 - 0.9 * r - 0.3 * n) * 0.75, 0.12)
  d = max(d, -8.8 - z)
  const s = abs((((y + 0.12 * n) * 3.1) % 1) + (y < 0 ? 1 : 0) - 0.5) // strata
  return (d + 0.05 * step(-0.06, -0.25, y) * (s - 0.25) - 0.06 * r * step(0, -0.3, y)) * 0.72
}
export const rock = (k) => (x, y, z) => { const r = ridge(x * 1.6 + k * 7, y * 1.6, z * 1.6 + k, 4) - 0.6; let d = ell(x, y, z, 0.80, 0.52 + 0.1 * k, 0.60); d = smax(d, 0.72 * x + 0.6 * y - 0.42 - 0.1 * k, 0.05); d = smax(d, -0.55 * x + 0.35 * y + 0.75 * z - 0.45, 0.05); d = smax(d, -0.3 * x - 0.85 * y + 0.4 * z - 0.44, 0.05); return (d - 0.17 * r) * 0.7 }
