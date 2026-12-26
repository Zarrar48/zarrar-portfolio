import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

// The files the 3D world is built from keep their names, so a browser that has an old copy
// would go on using it with new code, and the world would not open. Each of them gets a
// mark of what is in it: when the file changes, so does its address.
const files = ['models.bin', 'solid.bin', 'sky.webp', 'sky-s.webp', 'face.webp', 'clouds.webp', 'leaves.webp', 'pines.webp', 'fern.bin', 'fern.webp', ...['bark', 'plate', 'moss'].flatMap((n) => [`${n}-c.webp`, `${n}-n.webp`])]

export default function marks() {
  const id = 'virtual:marks'
  return {
    name: 'marks',
    resolveId: (name) => (name === id ? `\0${id}` : null),
    load(name) {
      if (name !== `\0${id}`) return null
      return `export default ${JSON.stringify(Object.fromEntries(files.map((f) => [`/${f}`, createHash('sha256').update(readFileSync(new URL(`../public/${f}`, import.meta.url))).digest('hex').slice(0, 10)])))}`
    },
  }
}
