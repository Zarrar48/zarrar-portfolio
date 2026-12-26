// node tools/nature/bark.cjs <folder of sharp> <folder with the scans> : writes the bark, the older plates and the moss of the World Tree into public/
// The scans are CC0: bark_brown_02 and bark_willow_02 (Poly Haven, 2k jpg: diff, nor_gl, disp, arm), Moss003 (ambientCG, 1K-JPG).
const path = require('path'), sharp = require(process.argv[2]), from = process.argv[3], out = path.join(__dirname, '../../public')
const read = async (f, n) => { const { data, info } = await sharp(path.join(from, f)).resize(n, n, { kernel: 'lanczos3' }).toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true }); return (i, k) => data[i * info.channels + Math.min(k, info.channels - 1)] }
// Two pictures: the colour with a little shade in the corners, and which way the bark leans (red, green) with its height (blue).
async function pack(name, n, [colour, lean, height, shade], [q0, q1]) {
  const C = await read(colour, n), N = await read(lean, n), H = await read(height, n), A = await read(shade, n), k = n * n
  const some = Array.from({ length: Math.floor(k / 7) }, (_, i) => H(i * 7, 0)).sort((a, b) => a - b), lo = some[Math.floor(some.length * 0.005)], hi = some[Math.floor(some.length * 0.995)]
  const c = Buffer.alloc(k * 3), m = Buffer.alloc(k * 3)
  for (let i = 0; i < k; i++) {
    for (let j = 0; j < 3; j++) c[i * 3 + j] = C(i, j) * (0.35 + (0.65 * A(i, 0)) / 255)
    m[i * 3] = N(i, 0); m[i * 3 + 1] = N(i, 1); m[i * 3 + 2] = Math.max(0, Math.min(255, ((H(i, 0) - lo) / (hi - lo)) * 255))
  }
  for (const [buffer, end, quality] of [[c, 'c', q0], [m, 'n', q1]]) { const { size } = await sharp(buffer, { raw: { width: n, height: n, channels: 3 } }).webp({ quality, effort: 6, smartSubsample: true }).toFile(path.join(out, `${name}-${end}.webp`)); console.log(`${name}-${end}.webp`, Math.round(size / 1024), 'kB') }
}
const haven = (k) => ['diff', 'nor_gl', 'disp', 'arm'].map((m) => `bark/${k}_${m}_2k.jpg`)
;(async () => {
  await pack('bark', 1024, haven('bark_brown_02'), [74, 76])
  await pack('plate', 512, haven('bark_willow_02'), [72, 76])
  await pack('moss', 512, ['Color', 'NormalGL', 'Displacement', 'AmbientOcclusion'].map((m) => `moss/Moss003_1K-JPG_${m}.jpg`), [72, 74])
})()
