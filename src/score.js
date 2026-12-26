/* The music of the films. Written down as notes, and played by the instruments below: a
   slow bowed string, a low horn, voices that sing "oh", the lyre, the drum and small bells.
   Every number of a note is steps above the ground note, times are seconds.
   Quiet on purpose: the king speaks over it. */
const long = (t, notes, len, level = 1) => ({ kind: 'bow', t, notes, len, level })
const sing = (t, notes, len, level = 1) => ({ kind: 'choir', t, notes, len, level })
const horn = (t, note, len, level = 1) => ({ kind: 'horn', t, notes: [note], len, level })
const lyre = (t, notes, every = 0, level = 1) => notes.map((n, i) => ({ kind: 'lyre', t: t + i * every, notes: [n], level }))
const drum = (list, level = 1, rim = false) => list.map((t) => ({ kind: 'drum', t, level, rim }))
const bells = (t, notes, every, level = 1) => notes.map((n, i) => ({ kind: 'bell', t: t + i * every, notes: [n], level }))
const beats = (from, to, every) => Array.from({ length: Math.floor((to - from) / every) + 1 }, (_, i) => from + i * every)

export const scores = {
  // The throne: four slow chords, and the drum of a hall under them.
  'view-court': [
    long(0, [0, 7, 15], 4.2), long(3.6, [-4, 8, 15], 4), long(7.2, [3, 10, 19], 4), long(10.8, [0, 7, 16], 6),
    sing(7.2, [15, 22], 3.8, 0.7), sing(10.8, [12, 19, 24], 6), ...lyre(1.8, [24, 27, 31, 26], 0.9), ...lyre(9, [27, 31, 34, 36], 0.9),
    ...drum([0, 3.6, 7.2, 10.8]), ...drum([2.7, 6.3, 9.9], 0.5), horn(10.9, 12, 3.6),
  ],
  // The watch: a call, an answer, and then the drums run down the road.
  'view-horn': [
    horn(0.3, 7, 1.5, 1.3), horn(1.7, 12, 3.2, 1.5), long(1.5, [0, 7], 5, 0.8), ...drum(beats(5, 13.4, 1.2)), ...drum(beats(5.6, 13.4, 1.2), 0.45, true), ...drum(beats(9.8, 13.4, 1.2), 0.5),
    long(5, [0, 7, 12], 4.4), long(9.2, [-2, 5, 14], 2.6), long(11.6, [0, 7, 15], 6), ...lyre(6.2, [24, 26, 27, 31, 29, 27], 0.6), ...lyre(10.4, [31, 34, 36], 0.6), horn(12, 12, 3.6, 0.9),
  ],
  // The gate: cold voices, and the tree comes in with the light.
  'view-gate': [
    sing(0, [0, 7], 6), sing(4.6, [3, 10, 14], 4.4), sing(8.2, [8, 15, 20], 3.6, 1.2), sing(11, [0, 12, 16, 19], 7, 1.2), long(5, [-4, 8], 4), long(8.2, [-7, 5, 12], 3.4), long(11, [0, 7, 16], 7),
    ...bells(0.9, [36, 43, 39], 1.3, 0.7), ...bells(11.2, [36, 40, 43, 48], 0.35, 0.7), ...drum([5, 8.2, 11]), horn(11.1, 7, 4, 0.8),
  ],
  // The ship: a song to row by.
  'view-ship': [
    ...drum(beats(0, 12.8, 1.6)), ...drum(beats(1.07, 13, 1.6), 0.5, true), long(0, [0, 7], 6.6, 0.8), long(6.4, [5, 12], 3.4), long(9.6, [-2, 10, 14], 3.4), long(12.8, [0, 7, 15], 5),
    ...lyre(0.53, [24, 27, 31, 31, 29, 27], 0.533), ...lyre(4.8, [26, 29, 33, 31], 0.533), ...lyre(6.93, [29, 32, 36, 34, 32], 0.533), ...lyre(10.13, [34, 31, 29, 26, 27, 24], 0.533), sing(6.4, [17, 24], 3.2, 0.6), sing(9.6, [14, 22], 3.2, 0.7), sing(12.8, [12, 19], 5, 0.8),
  ],
  // The serpent: two notes that lie too close together, and something that breathes.
  'view-wyrm': [
    long(0, [-12, 0], 7, 1.2), long(3, [1], 3.4, 0.6), long(6.5, [-12, -4], 4, 1.2), long(8, [3, 13], 3.2, 0.6), long(10.6, [-12, 0, 7], 7, 1.1), sing(4.2, [1, 8], 3.6, 0.6), sing(10.6, [0, 3], 6, 0.8),
    ...drum([0.4, 0.85, 3.4, 3.85, 6.5, 6.95, 9.4, 9.85], 0.8), ...lyre(1.8, [19, 20, 24], 1.1, 0.8), ...lyre(8.4, [27, 25, 24], 0.9, 0.8), horn(6.6, -4, 3.4, 0.8),
  ],
  // The well: drops, and the long way up into the light.
  'view-well': [
    ...bells(0.5, [43, 36, 39, 46, 41, 36, 48], 0.87, 0.9), sing(0.6, [0, 7], 5.4, 0.7), long(5.6, [-4, 3, 8], 3.6, 0.8), long(8.8, [-2, 5, 14], 3, 0.9), long(11.4, [0, 7, 16], 6.6), sing(8.8, [17, 22], 3, 0.8), sing(11.4, [12, 19, 28], 6.4),
    ...lyre(6, [24, 27, 32, 36], 0.7), ...lyre(9, [26, 29, 34, 38], 0.6), ...bells(11.5, [40, 43, 48], 0.5, 0.7),
  ],
  // The crown: nobody has to be anywhere.
  'view-crown': [
    long(0, [0, 7, 14], 7), long(6, [-4, 8, 15], 6), long(11, [3, 10, 19], 5.6), long(15.6, [0, 7, 16], 8), sing(6, [15, 20], 5.4, 0.6), sing(11, [19, 22], 5, 0.7), sing(15.6, [12, 24], 8, 0.8),
    ...lyre(1.4, [24, 31, 26, 27], 1.2), ...lyre(7.2, [27, 32, 31], 1.2), ...lyre(12, [31, 34, 39, 36], 1.2), ...bells(16, [40, 43, 48], 0.7, 0.6),
  ],
}
// How long it sounds, with the last note fading.
export const lengthOf = (id) => Math.max(...scores[id].map((n) => n.t + (n.len ?? 2.5))) + 1.5

// Plays one from the time t. v: the voices of sound.js, on their way to `to` and the hall.
export function perform(id, t, v, note, to, hall) {
  const { osc, gain, filter } = v
  const swell = (at, len, level, rise, fall) => { const g = gain(0, to); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(level, at + rise); g.gain.setValueAtTime(level, at + Math.max(rise, len - fall)); g.gain.linearRampToValueAtTime(0, at + len + fall * 0.5); g.connect(gain(0.8, hall)); return g }
  const play = {
    bow({ t: s, notes, len, level }) {
      const g = swell(t + s, len, 0.034 * level, 1.3, 1.6), tone = filter('lowpass', 520, 0.4, g)
      tone.frequency.setValueAtTime(420, t + s); tone.frequency.linearRampToValueAtTime(980, t + s + len * 0.5); tone.frequency.linearRampToValueAtTime(420, t + s + len)
      for (const n of notes) for (const c of [-6, 5]) { const o = osc('sawtooth', note(n + 12), t + s, t + s + len + 1, gain(n > 12 ? 0.34 : 0.55, tone)); o.detune.value = c }
    },
    choir({ t: s, notes, len, level }) {
      const g = swell(t + s, len, 0.16 * level, 1.7, 2)
      for (const [f, q, k] of [[430, 6, 1], [810, 8, 0.42], [2500, 9, 0.05]]) { const mouth = filter('bandpass', f, q, gain(k, g)); for (const n of notes) for (const c of [-9, 2, 8]) { const o = osc('sawtooth', note(n + 12), t + s, t + s + len + 1.2, gain(0.13, mouth)); o.detune.value = c } }
    },
    horn({ t: s, notes: [n], len, level }) {
      const g = swell(t + s, len, 0.10 * level, 0.3, 1.2), tone = filter('lowpass', 300, 0.8, g)
      tone.frequency.setValueAtTime(260, t + s); tone.frequency.linearRampToValueAtTime(980, t + s + 0.5); tone.frequency.linearRampToValueAtTime(380, t + s + len)
      for (const c of [-5, 4]) { const o = osc('sawtooth', note(n + 12) * 0.985, t + s, t + s + len + 0.8, gain(0.5, tone)); o.detune.value = c; o.frequency.linearRampToValueAtTime(note(n + 12), t + s + 0.2) }
    },
    lyre: ({ t: s, notes: [n], level }) => v.pluck(t + s, n, 0.095 * level),
    drum: ({ t: s, level, rim }) => v.drum(t + s, 0.24 * level, rim),
    bell: ({ t: s, notes: [n], level }) => { for (const [k, w] of [[1, 1], [2.01, 0.3]]) { const g = gain(0, to); g.gain.setValueAtTime(0.0001, t + s); g.gain.exponentialRampToValueAtTime(0.030 * level * w, t + s + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + s + 2.6); g.connect(gain(1, hall)); osc('sine', note(n) * k, t + s, t + s + 2.7, g) } },
  }
  for (const n of scores[id]) play[n.kind](n)
}
