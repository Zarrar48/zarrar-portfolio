import { useSyncExternalStore } from 'react'
import { sound } from './sound'
import spoken from './data/spoken.json'

/* The king and the raven speak recorded lines (made by tools/voice). A line is fetched
   when it is about to be heard. With the sound off, or for words nobody has recorded,
   the text lights up at the pace of reading. */

const name = (who, text) => {
  let h = 2166136261
  for (const c of who + text) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0
  return h.toString(36)
}
const file = (who, text) => `/voice/${name(who, text)}.mp3`

let now = null // what is being said
// Everything that has been said, newest first, so it can be read and heard again.
let told = []
const readers = new Set()
const note = (who, text) => { told = [{ who, text }, ...told.filter((t) => t.text !== text)].slice(0, 24); readers.forEach((run) => run()) }
export const useTold = () => useSyncExternalStore((run) => { readers.add(run); return () => readers.delete(run) }, () => told, () => told)
export const hush = () => {
  const was = now
  now = null
  if (!was) return
  clearInterval(was.clock)
  was.line?.stop()
  sound.duck(false)
  was.onEnd?.()
}

// Runs once nobody has spoken for a moment. Gives back a way to call it off.
export function whenQuiet(run, still = 700) {
  let since = performance.now()
  const look = setInterval(() => { if (now) since = performance.now(); else if (performance.now() - since > still) { clearInterval(look); run() } }, 120)
  return () => clearInterval(look)
}

// Fetches a line a little before it is needed.
export const expect = (who, text) => { if (name(who, text) in spoken) sound.fetch(file(who, text)) }
// How long the raven will talk, in seconds.
export const lasts = (who, text) => { const s = spoken[name(who, text)]; return sound.off || !s ? 1.2 : s }
// How long the king talks, or how long his words take to read.
export const tells = (text) => { const s = spoken[name('king', text)]; return sound.off || !s ? text.length / 17 + 0.5 : s.at(-1) + 0.9 }

// Spoken words come in short pieces, like those under a film. Each one: where it starts,
// and its words.
export const pieces = (text) => {
  const list = []
  let from = 0
  for (const part of text.split(/(?<=[.!?]) /)) {
    const words = part.split(' '), last = list.at(-1)
    if (last && last.words.join(' ').length + part.length < 78) last.words.push(...words)
    else list.push({ from, words: [...words] })
    from += words.length
  }
  return list
}
// The piece that is heard now. at: the last word that was heard.
export const pieceAt = (text, at) => pieces(text).findLast((q) => q.from <= Math.max(at, 0))

// What has not begun yet is not said any more.
export const nevermind = () => { if (now && !now.begun) hush() }

// onWord: called with the number of each word as it is heard. onEnd: when it is over.
// after: how long to wait before the first word, in milliseconds.
export async function speak(who, text, { onWord, onEnd, after = 0 } = {}) {
  hush()
  note(who, text)
  const me = { onEnd, clock: 0, at: -1, begun: !after }, words = text.split(' '), times = spoken[name(who, text)]
  now = me
  const reach = (i) => { if (now === me && i > me.at) { me.at = i; onWord?.(i) } }
  const over = () => { if (now === me) { reach(words.length - 1); hush() } }
  if (after) { expect(who, text); await new Promise((r) => { setTimeout(r, after) }); if (now !== me) return; me.begun = true }
  const line = times && !sound.off && !document.hidden ? await sound.say(file(who, text), who === 'king' ? [1, 0.16] : [1.25, 0.12], over, who) : null
  if (now !== me) { line?.stop(); return }
  if (line) {
    me.line = line
    sound.duck(true)
    if (who === 'king') sound.play('hum', line.long)
    // The king's words have their times. The raven's go by their length.
    let sum = 0
    const at = who === 'king' ? times : words.map((w) => { const s = (sum / text.length) * line.long; sum += w.length + 1; return s })
    me.clock = setInterval(() => reach(at.findLastIndex((s) => s <= line.time() + 0.04)), 50)
    return
  }
  const starts = [], began = performance.now()
  words.reduce((at, w) => { starts.push(at); return at + w.length + 1 }, 0)
  me.clock = setInterval(() => { const at = ((performance.now() - began) / 1000 - 0.25) * 17; if (at > text.length) over(); else reach(starts.findLastIndex((s) => s <= at)) }, 60)
}
sound.watch(() => { if (sound.off && now?.line) hush() })
