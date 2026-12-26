import { useSyncExternalStore } from 'react'
import { lengthOf, perform, scores } from './score'
import { tuning } from './tuning'

/* The music and the effects are made here, out of oscillators and noise. The voices, the
   raven's calls and the wolf are recordings (the animals: U.S. National Park Service).
   It only starts once the visitor has pressed Enter, and one button turns it off. */

const D = 73.416 // the note everything rests on
const note = (steps) => D * 2 ** (steps / 12)
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a))

// How each place sounds: wind, fire, drum, deep voice.
const moods = {
  top: [0.5, 0, 0.45, 0.8], project: [0.7, 0.25, 0.30, 0.6], services: [0.2, 0.9, 1, 0.7], skills: [0.35, 0.1, 0.55, 0.9],
  experience: [0.45, 0, 0.8, 1], guide: [1, 0, 0.12, 0.5], contact: [0.8, 1, 0.35, 0.9], hall: [0.1, 0.6, 0.3, 0.5],
}

// The echo of a hall and the hiss behind the wind are long lists of noise. They are worked
// out while the page loads, a piece at a time, so the first click has nothing to wait for.
const kept = new Map()
const recipes = {
  echo(d) { let low = 0; const n = d.length; for (let i = 0; i < n; i++) { const k = i / n; low += ((Math.random() * 2 - 1) - low) * (0.75 - 0.62 * k); d[i] = low * (1 - k) ** 2.6 * Math.min(1, i / 400) } },
  hiss(d) { let a = 0, b = 0, c = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; a = 0.99765 * a + w * 0.099; b = 0.963 * b + w * 0.2965; c = 0.57 * c + w * 1.0527; d[i] = (a + b + c + w * 0.1848) * 0.16 } }
}
const list = (kind, n, c, keep) => { const name = `${kind}:${n}:${c}`; let d = kept.get(name); if (d) { if (!keep) kept.delete(name); return d } d = new Float32Array(n); recipes[kind](d); if (keep) kept.set(name, d); return d }

// All voices, on any audio context. dry goes straight out, wet through the hall.
export function createVoices(ctx, dry, wet, shared = null) {
  const rate = ctx.sampleRate
  const noise = shared ?? ctx.createBuffer(1, rate * 3, rate)
  if (!shared) noise.copyToChannel(list('hiss', noise.length, 0), 0)
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; to && g.connect(to); return g }
  const filter = (type, f, q, to) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; to && n.connect(to); return n }
  const osc = (type, f, t, end, to) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); to && o.connect(to); o.start(t); if (end) o.stop(end); return o }
  const hiss = (t, end, to, speed = 1) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = speed; s.connect(to); s.start(t, rnd(2.5)); if (end) s.stop(end); return s }
  // A gain that rises and falls. steps: [seconds from t, level]
  const env = (t, steps, to, send = 0) => { const g = gain(0); g.gain.setValueAtTime(0.0001, t); for (const [s, v] of steps) g.gain.exponentialRampToValueAtTime(Math.max(0.0001, v), t + s); g.connect(to); if (send) g.connect(gain(send, wet)); return g }
  const bell = (t, f, level, long, parts = [[1, 1], [2.01, 0.5], [2.98, 0.32], [4.21, 0.2], [5.43, 0.12]]) => parts.forEach(([k, v], i) => osc('sine', f * k, t, t + long + 0.1, env(t, [[0.004, level * v], [long / (1 + i * 0.7), 0.0001]], dry, 0.7)))
  const thud = (t, f, level, long = 0.4) => { const g = env(t, [[0.006, level], [long, 0.0001]], dry, 0.35), o = osc('sine', f * 2.1, t, t + long + 0.1, g); o.frequency.exponentialRampToValueAtTime(f, t + 0.07) }
  const puff = (t, level, long, type, f, q, send = 0.3, rise = 0.01) => hiss(t, t + long + 0.05, filter(type, f, q, env(t, [[rise, level], [long, 0.0001]], dry, send)))

  return {
    noise, gain, filter, osc, hiss,
    wings(t, beats = 6, level = 0.5, every = 0.217) { for (let i = 0; i < beats; i++) { const at = t + i * every * rnd(0.97, 1.03); puff(at, level * (1 - i / beats * 0.6), 0.13, 'lowpass', rnd(620, 900), 0.8, 0.2, 0.045) } },
    anvil(t) {
      bell(t, 612, 0.13, 1.5, [[1, 1], [1.51, 0.5], [2.76, 0.75], [4.07, 0.45], [5.40, 0.4], [8.93, 0.2]])
      puff(t, 0.35, 0.05, 'highpass', 2600, 0.7, 0.5, 0.002)
      thud(t, 62, 0.5, 0.5)
    },
    // Wind that comes, passes and is gone.
    wind(t, level = 0.22) {
      const f = filter('bandpass', 260, 0.7, env(t, [[0.7, level], [2.3, 0.0001]], dry, 0.7))
      f.frequency.exponentialRampToValueAtTime(760, t + 0.8)
      f.frequency.exponentialRampToValueAtTime(230, t + 2.2)
      hiss(t, t + 2.4, f)
    },
    door(t) {
      const f = filter('lowpass', 170, 4, env(t, [[0.12, 0.42], [0.9, 0.2], [1.35, 0.0001]], dry, 0.7))
      hiss(t, t + 1.4, f, 0.6)
      for (let i = 0; i < 5; i++) { const o = osc('sawtooth', rnd(70, 96), t + i * 0.19, t + i * 0.19 + 0.14, filter('bandpass', rnd(420, 700), 9, env(t + i * 0.19, [[0.03, 0.05], [0.13, 0.0001]], dry, 0.6))); o.frequency.linearRampToValueAtTime(rnd(90, 130), t + i * 0.19 + 0.12) }
      thud(t + 1.18, 52, 0.5, 0.6)
    },
    knock(t, level = 0.12) { thud(t, 190, level, 0.09); puff(t, level * 0.8, 0.03, 'bandpass', 1500, 1.5, 0.2, 0.002) },
    tink(t, n = 0) { bell(t, note(36 + [0, 3, 5, 7, 10, 12, 15, 17, 19][n % 9]), 0.055, 1.1) },
    // A rune stone is pressed: low, with a tone of its own.
    stone(t, n = 0) { thud(t, 82, 0.36, 0.35); puff(t, 0.12, 0.22, 'lowpass', 900, 0.8, 0.4); bell(t + 0.05, note(24 + [0, 7, 3, 10, 5][n % 5]), 0.07, 1.6) },
    brush(t) { for (let i = 0; i < 4; i++) { const at = t + i * 0.24 + rnd(0.05), f = filter('bandpass', rnd(1500, 2300), 1.1, env(at, [[0.09, 0.32], [0.25, 0.0001]], dry, 0.25)); f.frequency.linearRampToValueAtTime(rnd(2600, 4200), at + 0.22); hiss(at, at + 0.3, f) } },
    parchment(t, long = 1.1) { for (let i = 0; i < long * 26; i++) { const at = t + rnd(long); puff(at, rnd(0.12, 0.6) * (1 - (at - t) / long * 0.5), rnd(0.015, 0.05), 'bandpass', rnd(2200, 6200), 1.6, 0.12, 0.004) } },
    // The fire catches, and far away a horn answers.
    ignite(t) {
      puff(t, 0.5, 0.85, 'lowpass', 620, 0.7, 0.5, 0.10)
      for (let i = 0; i < 9; i++) puff(t + 0.1 + rnd(0.8), rnd(0.05, 0.16), 0.03, 'bandpass', rnd(1400, 3800), 3, 0.3, 0.002)
      for (const [at, s, long, v] of [[1.5, 12, 1.5, 0.11], [2.8, 19, 3.0, 0.13]]) {
        const low = filter('lowpass', 320, 0.9, env(t + at, [[0.28, v], [long * 0.6, v * 0.8], [long, 0.0001]], gain(0.35, dry), 1.5))
        low.frequency.linearRampToValueAtTime(1150, t + at + 0.45)
        low.frequency.linearRampToValueAtTime(420, t + at + long)
        for (const c of [-5, 4]) { const o = osc('sawtooth', note(s) * 0.985, t + at, t + at + long + 0.1, low); o.detune.value = c; o.frequency.linearRampToValueAtTime(note(s), t + at + 0.22) }
      }
    },
    crackle(t, level) { puff(t, level * rnd(0.03, 0.13), rnd(0.008, 0.03), 'bandpass', rnd(1100, 4200), 2.5, 0.25, 0.002) },
    // One step: on planks, or in the snow.
    tread(t, wood, level = 1) { if (wood) { thud(t, rnd(84, 104), 0.13 * level, 0.13); puff(t + 0.01, 0.05 * level, 0.05, 'bandpass', rnd(420, 700), 2.2, 0.3, 0.003); if (Math.random() < 0.16) { const o = osc('sawtooth', rnd(88, 120), t + 0.05, t + 0.30, filter('bandpass', rnd(500, 900), 9, env(t + 0.05, [[0.05, 0.022 * level], [0.24, 0.0001]], dry, 0.5))); o.frequency.linearRampToValueAtTime(rnd(120, 150), t + 0.28) } } else for (let i = 0; i < 5; i++) puff(t + i * 0.022 + rnd(0.012), rnd(0.03, 0.07) * level, 0.04, 'bandpass', rnd(1100, 2600), 1.2, 0.15, 0.006) },
    // A frame drum, struck in the middle (hard) or at the rim.
    drum(t, level, rim) { thud(t, rim ? 118 : 61, level * (rim ? 0.45 : 1), rim ? 0.22 : 0.62); puff(t, level * 0.22, rim ? 0.05 : 0.09, 'bandpass', rim ? 900 : 380, 1.2, 0.5, 0.003) },
    // A plucked lyre: a soft string, warm at first, that rings in the hall.
    pluck(t, steps, level) {
      const f = note(steps), tone = filter('lowpass', 1500, 0.4, env(t, [[0.012, level], [0.5, level * 0.42], [3.4, 0.0001]], dry, 1.3))
      tone.frequency.exponentialRampToValueAtTime(420, t + 1.1)
      for (const [k, v, c] of [[1, 1, -2], [1, 0.6, 3], [2, 0.30, 0], [3, 0.10, 1]]) osc('triangle', f * k, t, t + 3.5, gain(v * 0.5, tone)).detune.value = c
      puff(t, level * 0.25, 0.03, 'bandpass', 1900, 1, 0.3, 0.003)
    },
    // What sounds under the voice of the king.
    hum(t, long) { for (const [s, v] of [[-12, 0.075], [0, 0.030], [7, 0.012]]) osc('sine', note(s), t, t + long + 1.6, env(t, [[0.9, v], [long, v], [long + 1.5, 0.0001]], dry, 0.8)) },
  }
}

// The hall that everything rings in.
export function createHall(ctx, to, long = 3.4) {
  const n = Math.floor(ctx.sampleRate * long), b = ctx.createBuffer(2, n, ctx.sampleRate)
  for (let c = 0; c < 2; c++) b.copyToChannel(list('echo', n, c), c)
  const node = ctx.createConvolver()
  node.buffer = b
  node.connect(to)
  return node
}

// Phrases for the lyre: [step above the ground note, beats].
const phrases = [
  [[24, 2], [27, 1], [26, 1], [24, 3], [19, 4]], [[19, 2], [24, 2], [26, 1], [27, 2], [24, 4]], [[31, 3], [29, 1], [27, 2], [26, 1], [24, 4]],
  [[24, 1], [26, 1], [27, 3], [31, 2], [29, 4]], [[19, 3], [22, 1], [24, 5]], [[27, 2], [26, 2], [22, 1], [24, 5]],
]

let ctx = null
let voices = null
let master = null
let beds = null
let music = null
let stage = null // the music of a film: { all, own }, all of it, and the one that plays
let echo = null // the hall the music rings in
let ducked = false
let hall = null
let out = null // the three ways out: music, speech, effects, each with its own volume
const seats = {} // where the king and the raven are, as the visitor hears them
let gone = false // nobody is in the world
let only = false // the painted page: the raven is heard, and no music, wind or fire
let howled = 0
let cried = 0
const files = new Map() // sound files on their way, or kept
const calls = {} // the raven's calls, ready to play
let mood = 'top'
let inside = false
let quiet = (() => { try { return localStorage.getItem('sound') === 'off' } catch { return false } })()
const watchers = new Set()

const t0 = () => performance.now() / 1000
const grab = (url) => { if (!files.has(url)) files.set(url, fetch(url).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)); return files.get(url) }
const load = async (url) => { const bytes = await grab(url); files.delete(url); try { return bytes && await ctx.decodeAudioData(bytes) } catch { return null } }
// The voice that is heard right now, so that a beak can follow it.
let heard = null
const hear = (b, at = 0, who = 'raven') => { const d = b.getChannelData(0); let top = 0.01; for (let i = 0; i < d.length; i += 97) top = Math.max(top, Math.abs(d[i])); heard = { who, d, top, rate: b.sampleRate, from: ctx.currentTime + at } }
// A place in the room for somebody who makes a sound. Heard with headphones, it is where
// they are in the picture. Nobody gets so far away that they can't be understood.
const seat = (who, way) => (seats[who + way] ??= (() => {
  const p = ctx.createPanner()
  p.panningModel = who === 'raven' && !matchMedia('(pointer: coarse)').matches ? 'HRTF' : 'equalpower'
  p.distanceModel = 'linear'
  p.refDistance = 4
  p.maxDistance = 40
  p.rolloffFactor = way === 'speech' ? 0.35 : 0.6
  p.connect(out[way])
  return p
})())
const spots = {}
const settle = (who, soon = 0) => { const s = spots[who]; if (s) for (const way of ['speech', 'effects']) { const p = seats[who + way]; if (p) ['positionX', 'positionY', 'positionZ'].forEach((k, i) => (soon ? p[k].setTargetAtTime(s[i], ctx.currentTime, soon) : p[k].setValueAtTime(s[i], ctx.currentTime))) } }
// Plays a recording: how loud, how much of the hall, through what, and who it is.
const roll = (buffer, level, send, at = 0, low = 0, who = null, way = 'effects') => {
  const s = ctx.createBufferSource(), g = voices.gain(level, who && spots[who] && !only ? seat(who, way) : out[way])
  if (who) settle(who)
  g.connect(voices.gain(send * tuning.now[way], hall))
  s.buffer = buffer
  s.connect(low ? voices.filter('lowpass', low, 0.4, g) : g)
  s.start(ctx.currentTime + at)
  return { s, g }
}
// Far away another raven calls, and once in a long while a wolf.
const howl = async () => {
  if (only) return
  if (!inside && !ducked && !quiet && !document.hidden && ['top', 'project', 'guide', 'experience'].includes(mood) && t0() - cried > 34 && Math.random() < 0.06) {
    cried = t0()
    const b = calls[`far-${1 + Math.floor(rnd(4))}`]
    if (b) { const side = ctx.createStereoPanner(); side.pan.value = rnd(-0.8, 0.8); side.connect(out.effects); const { g } = roll(b, 0.10, 0.12, 0, 2600); g.disconnect(out.effects); g.connect(side) }
  }
  if (inside || ducked || quiet || document.hidden || !['experience', 'guide', 'contact'].includes(mood) || t0() - howled < 100 || Math.random() > 0.05) return
  howled = t0()
  const b = await load('/voice/calls/wolf.mp3')
  if (b && !quiet) roll(b, 0.05, 0.16, 0, 1500)
}

function build() {
  ctx = new AudioContext({ latencyHint: 'playback' })
  const press = ctx.createDynamicsCompressor()
  press.threshold.value = -20
  press.ratio.value = 6
  press.connect(ctx.destination)
  master = ctx.createGain()
  master.gain.value = 0
  master.connect(press)
  out = Object.fromEntries(['music', 'speech', 'effects'].map((k) => { const g = ctx.createGain(); g.gain.value = tuning.now[k]; g.connect(master); return [k, g] }))
  tuning.watch((change) => { for (const k in change) out[k]?.gain.setTargetAtTime(change[k], ctx.currentTime, 0.05); if ('effects' in change) dim.gain.setTargetAtTime(change.effects, ctx.currentTime, 0.05) })
  const wet = ctx.createGain()
  wet.gain.value = 0.55
  wet.connect(createHall(ctx, master))
  hall = wet
  // The echo of the effects is as loud as the effects are.
  const dim = ctx.createGain()
  dim.gain.value = tuning.now.effects
  dim.connect(wet)
  for (const n of ['near-1', 'near-2', 'near-3', 'near-4', 'far-1', 'far-2', 'far-3', 'far-4']) load(`/voice/calls/${n}.mp3`).then((b) => { calls[n] = b })
  howled = t0()
  voices = createVoices(ctx, out.effects, dim)
  const { gain, filter, osc, hiss } = voices, t = ctx.currentTime
  // The music has its own way out, so it can step back while somebody speaks.
  music = gain(1, out.music)
  const far = gain(1, music)
  far.gain.value = 0.55
  const away = createHall(ctx, far, 4.2), player = createVoices(ctx, music, away, voices.noise)
  stage = { all: gain(1, out.music), own: null }
  echo = createHall(ctx, gain(0.55, stage.all), 4.2)

  // The ground: strings that never stop.
  const ground = gain(0.030, music)
  ground.connect(gain(0.6, away))
  const tone = filter('lowpass', 230, 0.5, ground)
  for (const [f, c, v] of [[D, -4, 1], [D, 5, 1], [D * 1.5, 2, 0.55], [D * 2, -3, 0.3]]) osc('sawtooth', f, t, 0, gain(v, tone)).detune.value = c
  osc('sine', 0.045, t, 0, gain(70, tone.frequency))
  // A deep voice that sings on its overtones.
  const voice = gain(0, music)
  voice.connect(gain(0.9, away))
  const throat = filter('bandpass', D * 6, 9, voice)
  osc('sawtooth', D, t, 0, throat)
  // Wind and fire
  const wind = gain(0, gain(1, out.effects))
  const air = filter('bandpass', 420, 0.8, wind)
  hiss(t, 0, air, 0.7)
  osc('sine', 0.07, t, 0, gain(190, air.frequency))
  const fire = gain(0, gain(1, out.effects))
  hiss(t, 0, filter('lowpass', 260, 0.6, fire), 0.8)
  beds = { wind, fire, voice, throat, drum: 0, burn: 0 }

  // Plans the music a little ahead.
  const beat = 1.5
  let next = t + 3, count = 0, song = null, rest = 3
  const plan = () => {
    if (ctx.state !== 'running' || quiet || only) { next = Math.max(next, ctx.currentTime + 0.3); return }
    while (next < ctx.currentTime + 1.3) {
      const k = count % 8, v = beds.drum
      if (v > 0.05) { if (k === 0) player.drum(next, 0.15 * v, false); if (k === 5 && v > 0.4) player.drum(next, 0.09 * v, false) }
      if (count % 4 === 0) { const h = [4, 5, 6, 8][Math.floor(rnd(4))]; beds.throat.frequency.setTargetAtTime(D * h, next, 2.2) }
      if (!song && --rest <= 0) song = { list: phrases[Math.floor(rnd(phrases.length))], i: 0, left: 0 }
      if (song) {
        if (song.left <= 0) { const p = song.list[song.i++]; if (p) { player.pluck(next + rnd(0.04), p[0], 0.075 + rnd(0.02)); if (p[1] > 2) player.pluck(next + 0.09, p[0] - 12, 0.05); song.left = p[1] } else { song = null; rest = Math.floor(rnd(6, 13)) } }
        if (song) song.left--
      }
      next += beat
      count++
    }
    if (beds.burn > 0) for (let i = 0; i < beds.burn * 5; i++) if (Math.random() < 0.6) voices.crackle(ctx.currentTime + rnd(0.45), beds.burn * 0.5)
  }
  setInterval(plan, 420)
  setInterval(howl, 2000)
  document.addEventListener('visibilitychange', () => { if (document.hidden) ctx.suspend(); else if (!quiet && !gone) ctx.resume() })
}

// Who is heard how loud: the everyday music, and that of a film.
const blend = () => {
  if (!ctx) return
  music.gain.setTargetAtTime(stage.own || only ? 0 : ducked ? 0.30 : 1, ctx.currentTime, ducked || stage.own ? 0.3 : 1.2)
  stage.all.gain.setTargetAtTime(ducked ? 0.55 : 1, ctx.currentTime, 0.4)
}

const tune = () => {
  if (!ctx) return
  const [wind, fire, drum, voice] = moods[inside ? 'hall' : mood] ?? moods.project, t = ctx.currentTime
  beds.wind.gain.setTargetAtTime(only ? 0 : wind * 0.085, t, only ? 0.02 : 2.2)
  beds.fire.gain.setTargetAtTime(only ? 0 : fire * 0.07, t, only ? 0.02 : 1.6)
  beds.voice.gain.setTargetAtTime(voice * 0.013, t, 3)
  beds.drum = drum
  beds.burn = fire
}

export const sound = {
  // While the page loads: everything that takes a moment.
  async prepare() {
    if (ctx || quiet) return
    for (const [kind, long, c] of [['echo', 3.4, 0], ['echo', 3.4, 1], ['echo', 4.2, 0], ['echo', 4.2, 1], ['hiss', 3, 0]]) { list(kind, Math.floor(48000 * long), c, true); await new Promise((r) => { setTimeout(r, 30) }) }
    sound.poise() // put together now, silent and asleep until the first click
  },
  // The finger is on the button: everything is put together before it lets go.
  poise() { if (!ctx && !quiet) try { build() } catch { ctx = null } },
  // Has to run inside a click. alone: only the raven is heard.
  start(alone = false) {
    gone = false
    only = alone
    if (quiet) return
    try {
      if (!ctx) build()
      ctx.resume()
      master.gain.setTargetAtTime(0.5, ctx.currentTime, only ? 0.03 : 1.6)
      if (only) { music.gain.cancelScheduledValues(ctx.currentTime); music.gain.setValueAtTime(0, ctx.currentTime) }
      tune()
      blend()
    } catch { ctx = null }
  },
  // The painted page is silent: everything fades and stops until the world is back.
  leave() { if (!ctx) return; gone = true; master.gain.setTargetAtTime(0, ctx.currentTime, 0.4); setTimeout(() => gone && ctx.suspend(), 1800) },
  // The raven of the painted page has finished.
  rest() { if (only) sound.leave() },
  play(name, ...how) { if (ctx && !quiet && ctx.state === 'running') voices[name]?.(ctx.currentTime + 0.01, ...how) },
  // The raven calls: close by, or with the mountains answering.
  caw(times = 1, far = false) {
    if (!ctx || quiet || ctx.state !== 'running') return
    for (let i = 0, at = 0.01; i < times; i++, at += far ? rnd(0.75, 1.05) : rnd(0.42, 0.60)) { const b = calls[`${far ? 'far' : 'near'}-${1 + Math.floor(rnd(4))}`]; if (b) { roll(b, far ? 0.30 : 0.34, far ? 0.12 : 0.08, at, 0, far ? null : 'raven').s.playbackRate.value = rnd(0.94, 1.04); if (!far && !i) hear(b, at) } }
  },
  fetch(url) { if (!quiet) grab(url) },
  // A spoken line. Gives back its length, how far it is, and a way to stop it.
  async say(url, [level, send], over, who) {
    const b = ctx && !quiet ? await load(url) : null
    if (b && ctx.state !== 'running' && !gone && !quiet) await Promise.race([ctx.resume(), new Promise((r) => { setTimeout(r, 700) })]) // it may still be waking up
    if (!b || quiet || ctx.state !== 'running') return null
    const { s, g } = roll(b, level, send, 0, 0, who, 'speech'), began = ctx.currentTime
    hear(b, 0, who)
    s.onended = over
    return { long: b.duration, time: () => ctx.currentTime - began, stop() { s.onended = null; g.gain.setTargetAtTime(0, ctx.currentTime, 0.05); s.stop(ctx.currentTime + 0.3) } }
  },
  // How loud the last voice is at this moment, 0 to 1. null: nothing can be heard.
  loud(who) {
    if (!ctx || quiet || ctx.state !== 'running') return null
    if (heard?.who !== who) return 0
    const from = Math.floor((ctx.currentTime - (ctx.outputLatency || 0) - heard.from) * heard.rate)
    if (from < 0 || from + 900 > heard.d.length) return 0
    let sum = 0
    for (let i = 0; i < 900; i += 6) sum += heard.d[from + i] ** 2
    return Math.min(1, Math.sqrt(sum / 150) / (heard.top * 0.42))
  },
  // Where somebody is, seen from the visitor: right, up, back, in metres.
  put(who, x, y, z) { spots[who] = [x, y, z]; if (ctx) settle(who, 0.12) },
  place(id) { mood = moods[id] ? id : 'project'; tune() },
  inside(on) { inside = on; tune() },
  get off() { return quiet },
  // The music steps back while somebody speaks.
  duck(on) { if (on === ducked) return; ducked = on; blend() },
  // The music of a film. The everyday music waits until it is over. Without a name: enough.
  score(id = null) {
    if (stage?.own) { const { own } = stage; stage.own = null; own.gain.cancelScheduledValues(ctx.currentTime); own.gain.setTargetAtTime(0, ctx.currentTime, 0.7); setTimeout(() => own.disconnect(), 4500) }
    if (ctx && !quiet && scores[id] && ctx.state === 'running') {
      const own = stage.own = voices.gain(1, stage.all), ring = voices.gain(1, echo)
      perform(id, ctx.currentTime + 0.15, createVoices(ctx, own, ring, voices.noise), note, own, ring)
      setTimeout(() => { if (stage.own === own) sound.score() }, lengthOf(id) * 1000)
    }
    blend()
  },
  watch(run) { watchers.add(run); return () => watchers.delete(run) },
  toggle() {
    quiet = !quiet
    try { localStorage.setItem('sound', quiet ? 'off' : 'on') } catch { /* private window */ }
    if (quiet && ctx) { master.gain.setTargetAtTime(0, ctx.currentTime, 0.12); setTimeout(() => quiet && ctx.suspend(), 600) } else sound.start(only)
    watchers.forEach((run) => run())
  },
}
export const useQuiet = () => useSyncExternalStore((run) => { watchers.add(run); return () => watchers.delete(run) }, () => quiet, () => false)
