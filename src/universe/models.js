import { BufferAttribute, BufferGeometry } from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

// Loads the sculpted models: packed positions, normals, baked shade and paint.
export async function loadModels(url) {
  const [buffer] = await Promise.all([fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.arrayBuffer() }), MeshoptDecoder.ready])
  const size = new DataView(buffer).getUint32(0, true)
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)))
  const start = 4 + size
  const out = {}
  for (const [name, m] of Object.entries(head)) {
    const part = (i) => new Uint8Array(buffer, start + m.at[i][0], m.at[i][1])
    const read = (i, stride) => { const b = new Uint8Array(m.count * stride); MeshoptDecoder.decodeVertexBuffer(b, m.count, stride, part(i)); return b }
    const packed = new Uint16Array(read(0, 8).buffer)
    const turned = new Int8Array(read(1, 4).buffer)
    const extra = read(2, 4)
    const index = new Uint8Array(m.index * 4)
    MeshoptDecoder.decodeIndexBuffer(index, m.index, 4, part(3))
    const p = new Float32Array(m.count * 3)
    const n = new Int8Array(m.count * 3)
    const e = new Uint8Array(m.count * 4)
    for (let i = 0; i < m.count; i++) {
      for (let c = 0; c < 3; c++) { p[i * 3 + c] = m.lo[c] + (packed[i * 4 + c] / 65535) * m.size[c]; n[i * 3 + c] = turned[i * 4 + c] }
      e.set(extra.subarray(i * 4, i * 4 + 4), i * 4)
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(p, 3))
    g.setAttribute('normal', new BufferAttribute(n, 3, true))
    g.setAttribute('extra', new BufferAttribute(e, 4, true))
    g.setIndex(new BufferAttribute(m.count < 65536 ? new Uint16Array(new Uint32Array(index.buffer)) : new Uint32Array(index.buffer), 1))
    out[name] = g
  }
  return out
}
