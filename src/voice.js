import { sound } from './sound'

/* The king and the raven speak with the voices that are already on the visitor's own
   device. Nothing is loaded, and no text is sent anywhere. Without a voice, or with
   the sound off, the words light up at the pace of reading. */

const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null
const people = {
  king: { pitch: 0.5, rate: 0.86, volume: 0.85, like: [/daniel/i, /george/i, /arthur|oliver|gordon|ryan|thomas/i, /david/i, /mark|james|aaron|guy|alex\b/i, /(^|[^e])male/i] },
  raven: { pitch: 1.7, rate: 1.14, volume: 0.7, like: [/fred|ralph|albert/i, /mark/i, /david|george|daniel/i, /(^|[^e])male/i] },
}
let list = []
const learn = () => { list = (synth?.getVoices() ?? []).filter((v) => v.localService && /^en/i.test(v.lang)) }
learn()
synth?.addEventListener?.('voiceschanged', learn)

const pick = (who) => {
  if (!list.length) learn()
  for (const like of people[who].like) { const found = list.find((v) => like.test(v.name)); if (found) return found }
  return list.find((v) => /gb|uk/i.test(v.lang)) ?? list[0] ?? null
}

let now = null // what is being said
export const hush = () => {
  const was = now
  now = null
  if (!was) return
  clearInterval(was.clock)
  synth?.cancel()
  sound.duck(false)
  was.onEnd?.()
}

// word: called with the number of each word as it is heard. end: when it is over.
// Written one way, said another. The number of words stays the same.
const aloud = (text) => text.replace(/C#/g, 'C-sharp').replace(/(ASP)?\.NET/g, (m, asp) => `${asp ? 'A-S-P-' : ''}dot-net`).replace(/\bAPI(s?)\b/g, 'A-P-I$1').replace(/\bSQL\b/g, 'sequel')

export function speak(who, written, { onWord, onEnd } = {}) {
  hush()
  const text = aloud(written)
  const words = text.split(' '), starts = [], voice = sound.off || document.hidden ? null : pick(who), me = { onEnd, clock: 0, at: -1 }
  words.reduce((at, w) => { starts.push(at); return at + w.length + 1 }, 0)
  now = me
  const reach = (i) => { if (now === me && i > me.at) { me.at = i; onWord?.(i) } }
  const over = () => { if (now !== me) return; reach(words.length - 1); hush() }
  // Not every voice tells which word it is at, so a clock keeps the pace until one does.
  const began = performance.now(), pace = voice ? 13.5 * people[who].rate : 17
  me.clock = setInterval(() => {
    if (me.told) return
    const chars = ((performance.now() - began) / 1000 - 0.25) * pace
    if (!voice && chars > text.length) { over(); return }
    if (chars > text.length * 1.9 + 40) { over(); return } // a voice that never says it is done
    reach(starts.findLastIndex((s) => s <= chars))
  }, 60)
  if (!voice) return
  const u = new SpeechSynthesisUtterance(text)
  Object.assign(u, { voice, lang: voice.lang, pitch: people[who].pitch, rate: people[who].rate, volume: people[who].volume })
  u.onboundary = (e) => { if (e.name && e.name !== 'word') return; me.told = true; reach(starts.findLastIndex((s) => s <= e.charIndex)) }
  u.onend = over
  u.onerror = () => { if (now === me && me.at < 0) me.told = false }
  me.u = u // kept, or some browsers forget it halfway
  sound.duck(true)
  if (who === 'king') sound.play('hum', text.length / (13 * people.king.rate))
  synth.speak(u)
}
sound.watch(() => { if (sound.off && now?.u) hush() })
