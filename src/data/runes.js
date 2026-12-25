// Names cut in runes. Every letter is a few straight strokes on a field 12 wide and
// 24 high, after the old Norse row, so it can be drawn stroke by stroke.
const cut = {
  a: 'M3 24V0l8 6M3 7l8 6', b: 'M3 24V0l8 6-8 6 8 6-8 6', d: 'M1 21V3l10 18V3L1 21', e: 'M2 24V1l4 5 4-5v23', f: 'M3 24V0M3 8l8-7M3 14l8-7',
  g: 'M1 3l10 18M11 3 1 21', h: 'M2 24V0M10 24V0M2 9l8 6', i: 'M6 24V0', j: 'M7 3 2 8l5 5M5 11l5 5-5 5', k: 'M9 3 3 12l6 9', l: 'M3 24V0l8 7',
  m: 'M2 24V0l8 9M10 24V0L2 9', n: 'M6 24V0M1 9l10 6', o: 'M6 24V0M1 5l10 6M1 11l10 6', p: 'M3 24V0l4 5 4-4M3 24l4-5 4 4', r: 'M3 24V0l8 6-8 5 8 13',
  s: 'M6 0v13', t: 'M6 24V0L1 6', u: 'M2 24V2l8 6v16', w: 'M3 24V0l8 6-8 6', y: 'M2 24V2l8 6v16M6 14v9', th: 'M3 24V0M3 6l8 6-8 6',
}
const same = { c: 'k', q: 'k', v: 'f', x: 'k', z: 's' }

// [[path, how far to the right]], and how wide the whole row is.
export function inRunes(name) {
  const text = name.toLowerCase().replace(/^the /, '').replaceAll('th', '\u00fe'), row = []
  let x = 0
  for (const c of text) {
    if (c === ' ') { row.push(['M3 8v1.500M3 15v1.500', x]); x += 11; continue }
    const path = cut[c === '\u00fe' ? 'th' : same[c] ?? c]
    if (path) { row.push([path, x]); x += c === 's' ? 14 : 17 }
  }
  return { row, wide: Math.max(12, x - 5) }
}
