// The emblem of the site: the World Tree in its ring, with a light for each of the nine
// projects. Drawn here in three weights, because a browser tab has 16 pixels for it.
//   node tools/emblem/emblem.mjs <folder with sharp>   writes the files in public/
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const NIGHT = '#0a1019'
const f = (n) => +n.toFixed(1)
const at = ([a, b, c, d], t) => { const u = 1 - t; return [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]) }
// A limb is a curve that gets thinner from w0 to w1.
const limb = (curves, w0, w1, n) => {
  const pts = curves.flatMap((c, i) => Array.from({ length: n + (i === curves.length - 1) }, (_, k) => at(c, k / n))), left = [], right = []
  pts.forEach(([x, y], i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], w = (w0 + ((w1 - w0) * i) / (pts.length - 1)) / 2 / Math.hypot(dx, dy)
    left.push([x - dy * w, y + dx * w]); right.push([x + dy * w, y - dx * w])
  })
  return `M${[...right, ...left.reverse()].map((p) => p.map(f).join(' ')).join('L')}Z`
}
const mirrored = (curves) => curves.map((c) => c.map(([x, y]) => [96 - x, y]))
// from, then three points for every curve; the same again on the other side
const pair = (w0, w1, from, ...rest) => {
  const curves = []
  for (let i = 0, p = from; i < rest.length; i += 3) { curves.push([p, ...rest.slice(i, i + 3)]); p = rest[i + 2] }
  return limb(curves, w0, w1, 10) + limb(mirrored(curves), w0, w1, 10)
}

const TREES = {
  large: { ring: [43.4, 3.4], limbs: [
    'M43.8 62C45.4 48 46 34 48 12.5C50 34 50.6 48 52.2 62C52.8 67 52.6 71 51.2 75L48 87.5L44.8 75C43.4 71 43.2 67 43.8 62Z',
    pair(6, 1.1, [48, 54], [43, 44.5], [31, 51], [20.5, 44], [13, 38.5], [16.5, 30], [22.5, 32.4], [26.4, 34.3], [24.6, 38.8], [21.8, 37.4]),
    pair(4.8, 1, [48, 42.5], [44.5, 33.5], [35.5, 38], [29.5, 30.5], [24.5, 23.5], [30, 17.8], [34, 21.2], [36.4, 23.8], [33.8, 26.7], [32, 25]),
    pair(3.5, 1, [48, 31], [46.5, 24], [42, 25], [39.8, 19.4], [38.4, 14.6], [42.2, 12.4], [44, 15.2]),
    pair(6, 1.1, [47, 60.5], [44, 72], [31, 65.5], [21.5, 66.5], [14.5, 67.6], [15.2, 75.2], [20.4, 74.6], [23.6, 74], [23, 70.4], [20.6, 71]),
    pair(5.2, 1.1, [47, 66], [43.5, 76.5], [35, 72], [30.5, 77], [27.6, 80.8], [31, 84], [33.4, 82]),
    pair(4.2, 1.1, [47.6, 70], [46.4, 78], [42, 80], [40.6, 86]),
  ] },
  small: { ring: [44.6, 5], limbs: [
    'M42.5 60C44 46 45 30 48 11C51 30 52 46 53.5 60C54.5 68 52 76 48 89C44 76 41.5 68 42.5 60Z',
    pair(9, 1.6, [48, 56], [42, 46], [29, 53], [20.5, 44], [13, 35.5], [17.5, 26], [25.5, 29.5]),
    pair(7.2, 1.6, [48, 39], [44, 30], [37, 33.5], [32.5, 26], [28.5, 18.5], [34.5, 12.5], [39.5, 17.5]),
    pair(9, 1.6, [47, 60], [43, 73], [30, 62.5], [20, 67], [13, 71], [18, 79], [23.5, 76.5]),
    pair(7.2, 1.6, [47, 68], [43, 78], [37, 77], [33.5, 86]),
  ] },
  tiny: { ring: [44, 7.5], limbs: [
    'M40.5 60C43 48 43.5 34 43.5 6L52.5 6C52.5 34 53 48 55.5 60C57 68 58 76 61 90L35 90C38 76 39 68 40.5 60Z',
    pair(11, 7, [48, 58], [43, 48], [28, 50], [8, 34]),
    pair(9.5, 6.5, [48, 38], [44, 30], [35, 27], [28, 10]),
    pair(11, 7, [45, 62], [40, 72], [28, 68], [12, 74]),
  ] },
}

const light = (k) => {
  const turn = k * 25, a = (turn * Math.PI) / 180, x = 48 + 43.4 * Math.sin(a), y = 48 - 43.4 * Math.cos(a), r = k ? 2.9 : 4.2, w = r * 0.78
  return `<path transform="rotate(${turn} ${f(x)} ${f(y)})" d="M${f(x)} ${f(y - r)}L${f(x + w)} ${f(y)}L${f(x)} ${f(y + r)}L${f(x - w)} ${f(y)}Z"/>`
}
export function emblem(size, square) {
  const { ring: [r, w], limbs } = TREES[size]
  const lights = size === 'large' ? `<g fill="#ffefc9" stroke="${NIGHT}" stroke-width="1.5" paint-order="stroke">${[-4, -3, -2, -1, 0, 1, 2, 3, 4].map(light).join('')}</g>` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${square ? '-9 -9 114 114' : '0 0 96 96'}"><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="28" y1="2" x2="62" y2="94"><stop stop-color="#ffe7b0"/><stop offset=".45" stop-color="#e2b765"/><stop offset="1" stop-color="#a26c2c"/></linearGradient></defs>${square ? `<path fill="${NIGHT}" d="M-9-9h114v114H-9z"/>` : ''}<circle cx="48" cy="48" r="${r}" fill="${NIGHT}" stroke="url(#g)" stroke-width="${w}"/><path fill="url(#g)" d="${limbs.join('')}"/>${lights}</svg>`
}

const sharp = createRequire(`${process.argv[2]}/package.json`)('sharp')
const png = (svg, size) => sharp(Buffer.from(svg), { density: 600 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer()
writeFileSync('public/emblem.svg', emblem('large'))
writeFileSync('public/emblem-s.svg', emblem('small'))
writeFileSync('public/icon.png', await png(emblem('large'), 192))
writeFileSync('public/apple-touch-icon.png', await png(emblem('large', true), 180))
// favicon.ico: three pictures behind one list of them
const icons = [[16, 'tiny'], [32, 'small'], [48, 'small']], pictures = await Promise.all(icons.map(([n, s]) => png(emblem(s), n))), head = Buffer.alloc(6 + 16 * icons.length)
head.writeUInt16LE(1, 2); head.writeUInt16LE(icons.length, 4)
icons.reduce((from, [n], i) => { const o = 6 + 16 * i; head[o] = n; head[o + 1] = n; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(pictures[i].length, o + 8); head.writeUInt32LE(from, o + 12); return from + pictures[i].length }, head.length)
writeFileSync('public/favicon.ico', Buffer.concat([head, ...pictures]))
