import { useSyncExternalStore } from 'react'

// What the visitor has set: how fine the picture is and what is in it, how loud each
// thing is, and whether the king speaks on his own.
export const levels = ['auto', 'low', 'medium', 'high', 'ultra']
const plain = { picture: 'auto', shadows: true, glow: true, sway: true, pace: false, music: 1, speech: 1, effects: 1, king: true }
let now = (() => { try { return { ...plain, ...JSON.parse(localStorage.getItem('tuning')) } } catch { return plain } })()
const watchers = new Set()

export const tuning = {
  get now() { return now },
  set(change) {
    now = { ...now, ...change }
    try { localStorage.setItem('tuning', JSON.stringify(now)) } catch { /* private window */ }
    watchers.forEach((run) => run(change))
  },
  watch(run) { watchers.add(run); return () => watchers.delete(run) },
}
export const useTuning = () => useSyncExternalStore(tuning.watch, () => now, () => plain)

// The level the picture has at this moment.
let fine = 'high'
const seers = new Set()
export const showFine = (name) => { fine = name; seers.forEach((run) => run()) }
export const useFine = () => useSyncExternalStore((run) => { seers.add(run); return () => seers.delete(run) }, () => fine, () => fine)
