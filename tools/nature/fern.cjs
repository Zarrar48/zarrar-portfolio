// node tools/nature/fern.cjs <folder of sharp> <folder with the plant> : writes public/fern.webp and public/fern.bin
// The plant is CC0: fern_02 (Poly Haven, 1k). Only its two small ones are used.
// fern.bin: for each plant the number of corners and of indices (uint16), then places (int16 x 3, in units of 1/40000), then normals (int8 x 3), uv (uint16 x 2), indices (uint16)
const fs = require('fs'), path = require('path'), sharp = require(process.argv[2]), from = process.argv[3], out = path.join(__dirname, '../../public')
const g = JSON.parse(fs.readFileSync(path.join(from, 'fern_02_1k.gltf'))), bin = fs.readFileSync(path.join(from, 'fern_02.bin'))
const read = (k) => { const a = g.accessors[k], b = g.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type] * a.count, at = (b.byteOffset ?? 0) + (a.byteOffset ?? 0); return Array.from({ length: n }, (_, i) => (a.componentType === 5126 ? bin.readFloatLE(at + i * 4) : bin.readUInt16LE(at + i * 2))) }
const parts = []
const put = (list, Kind) => { const a = Buffer.from(Kind.from(list).buffer); parts.push(a, Buffer.alloc((4 - (a.length % 4)) % 4)) }
for (const mesh of [g.meshes[2], g.meshes[3]]) {
  const p = mesh.primitives[0], P = read(p.attributes.POSITION), N = read(p.attributes.NORMAL), T = read(p.attributes.TEXCOORD_0), I = read(p.indices)
  put([P.length / 3, I.length], Uint16Array); put(P.map((x) => Math.round(x * 40000)), Int16Array); put(N.map((x) => Math.round(x * 127)), Int8Array); put(T.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 65535)), Uint16Array); put(I, Uint16Array)
}
fs.writeFileSync(path.join(out, 'fern.bin'), Buffer.concat(parts))
;(async () => {
  // Where the plant is not, the picture of its roughness is white: that gives the outline.
  const n = 512, raw = async (f) => (await sharp(path.join(from, 'textures', f)).resize(n, n, { kernel: 'lanczos3' }).removeAlpha().raw().toBuffer()), C = await raw('fern_02_diff_1k.jpg'), A = await raw('fern_02_arm_1k.jpg'), o = Buffer.alloc(n * n * 4)
  for (let i = 0; i < n * n; i++) { for (let j = 0; j < 3; j++) o[i * 4 + j] = C[i * 3 + j]; o[i * 4 + 3] = Math.max(0, Math.min(255, (242 - A[i * 3 + 1]) * 5)) }
  const { size } = await sharp(o, { raw: { width: n, height: n, channels: 4 } }).webp({ quality: 72, alphaQuality: 80, effort: 6, exact: true }).toFile(path.join(out, 'fern.webp'))
  console.log('fern.bin', fs.statSync(path.join(out, 'fern.bin')).size, 'fern.webp', size)
})()
