import { Worker, isMainThread, parentPort, workerData } from 'worker_threads'
import fs from 'fs'
import v8 from 'v8'
import { fileURLToPath } from 'url'
import { mesh, pack } from './lib.mjs'
import { face, growth } from './face.mjs'
import * as R from './rocks.mjs'
import * as K from './king.mjs'
import * as A from './arms.mjs'
import * as B from './body.mjs'
import * as C from './court.mjs'
import * as W from './wilds.mjs'
import * as D from './wolf.mjs'
import * as Q from './seat.mjs'
import { clothes, hung, throned, worn } from './cloth.mjs'
const sewn = async (nets, list) => { const made = {}; for (const [k, f] of Object.entries(list)) made[k] = await f(nets); return { group: made } }
const point = (i) => () => { const [x, , z] = K.crownAt(i), b = [0.058, 0.058]; return mesh({ map: K.crown(i), paint: K.crownPaint(i), lo: [x - b[0], -0.022, z - b[1]], hi: [x + b[0], 0.076, z + b[1]], cell: 0.0010, target: 4200, error: 0.0008, reach: 0.03 }) }
const own = ([map, paint], lo, hi, cell, target, error, reach) => mesh({ map, paint, lo, hi, cell, target, error, reach })
const jobs = {
  fur: () => mesh({ map: K.fur, paint: () => 9, lo: [-0.44, 1.26, -0.34], hi: [0.44, 1.59, 0.32], cell: 0.0060, target: 5200, error: 0.004, reach: 0.12 }),
  hammer: () => mesh({ map: K.hammer, paint: K.hammerPaint, lo: [-0.17, -0.01, -0.10], hi: [0.17, 1.15, 0.10], cell: 0.0026, target: 17000, error: 0.0012, reach: 0.06 }),
  anvil: () => mesh({ map: K.anvil, paint: K.anvilPaint, lo: [-0.64, -0.01, -0.62], hi: [0.64, 1.02, 0.62], cell: 0.0085, target: 12000, error: 0.003, reach: 0.2 }),
  raven: () => mesh({ map: K.raven, paint: K.ravenPaint, lo: [-0.14, -0.004, -0.36], hi: [0.14, 0.40, 0.18], cell: 0.0024, target: 15000, error: 0.0012, reach: 0.06 }),
  ravenHead: () => mesh({ map: K.ravenHead, paint: K.ravenHeadPaint, lo: [-0.065, -0.10, -0.07], hi: [0.065, 0.095, 0.15], cell: 0.0014, target: 11000, error: 0.0008, reach: 0.04 }),
  ravenJaw: () => mesh({ map: K.ravenJaw, paint: () => 12, lo: [-0.02, 0.01, 0.015], hi: [0.02, 0.045, 0.135], cell: 0.0010, target: 1200, error: 0.0008, reach: 0.02 }),
  beam: () => mesh({ map: K.beam, paint: K.beamPaint, lo: [-1.0, -0.05, -0.75], hi: [2.2, 12.2, 0.75], cell: 0.035, target: 24000, error: 0.002, reach: 0.7 }),
  // The king himself: every part of an arm is its own piece, so that it can move.
  handOpen: () => own(A.hand('open'), [-0.105, -0.205, -0.040], [0.066, 0.062, 0.100], 0.0011, 9000, 0.0022, 0.03),
  handGrip: () => own(A.hand('grip'), [-0.075, -0.135, -0.040], [0.066, 0.062, 0.095], 0.0011, 9500, 0.0022, 0.03),
  fore: () => own(A.fore, [-0.072, -0.272, -0.086], [0.072, 0.072, 0.072], 0.0015, 15000, 0.0022, 0.05),
  cup: () => own(A.cup, [-0.066, -0.076, -0.082], [0.066, 0.070, 0.030], 0.0012, 4500, 0.004, 0.04),
  upper: () => own(A.upper, [-0.080, -0.320, -0.080], [0.080, 0.056, 0.080], 0.0022, 4500, 0.003, 0.06),
  torso: () => own(B.torso, [-0.225, 0.895, -0.165], [0.225, 1.612, 0.190], 0.0023, 30000, 0.004, 0.10),
  belt: () => own(B.belt, [-0.185, 0.905, -0.150], [0.185, 1.005, 0.165], 0.0015, 13000, 0.004, 0.05),
// His legs, piece by piece, so that he can sit in more than one way
  thigh: () => own(Q.thigh, [-0.105, -0.520, -0.105], [0.105, 0.105, 0.105], 0.0032, 2600, 0.003, 0.08),
  shin: () => own(Q.shin, [-0.100, -0.500, -0.105], [0.100, 0.100, 0.110], 0.0017, 15000, 0.0018, 0.05),
  foot: () => own(Q.foot, [-0.070, -0.095, -0.085], [0.070, 0.080, 0.190], 0.0024, 4200, 0.002, 0.05),
  staff: () => own(B.staff, [-0.090, -0.008, -0.090], [0.090, 2.115, 0.090], 0.0017, 16000, 0.002, 0.05),
  clothes: () => sewn(throned(), worn),
  cloak: () => sewn(clothes(), hung),
  // The court: his rock and the throne
  terrace: () => mesh({ map: C.terrace, paint: () => 7, lo: [-8.6, -8.6, -18.2], hi: [8.8, 7.4, 8.8], cell: 0.075, target: 34000, error: 0.006, reach: 2.2 }),
  throne: () => mesh({ map: C.throne, paint: C.thronePaint, more: C.throneMore, lo: [-1.42, -0.02, -0.92], hi: [1.42, 3.80, 1.00], cell: 0.0115, target: 24000, error: 0.0016, reach: 0.30, edges: true }),
  boughs: () => mesh({ map: C.boughs, paint: () => 2, lo: [-0.72, 0.94, -0.64], hi: [0.72, 3.40, -0.38], cell: 0.0068, target: 6500, error: 0.0016, reach: 0.06 }),
  gems: () => mesh({ map: C.gems, paint: () => 6, lo: [-1.28, 0.96, -0.70], hi: [1.28, 3.45, 0.36], cell: 0.0042, target: 2600, error: 0.0016, reach: 0.06 }),
  wolf: () => mesh({ map: D.wolf, paint: () => 7, more: D.wolfMore, lo: [-0.50, -0.02, -0.72], hi: [0.50, 1.92, 0.76], cell: 0.0068, target: 17000, error: 0.0022, reach: 0.16, edges: true }),
  warg: () => mesh({ map: D.warg, paint: D.wargPaint, more: D.wargMore, lo: [-0.52, -0.52, -1.30], hi: [0.52, 0.52, 1.06], cell: 0.0100, target: 9000, error: 0.003, reach: 0.16, edges: true }),
  basket: () => mesh({ map: C.basket, paint: C.basketPaint, more: () => [0, 1], lo: [-0.47, -0.01, -0.47], hi: [0.47, 1.66, 0.47], cell: 0.0052, target: 11000, error: 0.0022, reach: 0.10, edges: true }),
  // Out in the open
  crag: () => mesh({ map: W.crag, paint: () => 7, lo: [-1.25, -2.1, -1.25], hi: [1.25, 0.7, 1.25], cell: 0.0155, target: 13000, error: 0.0032, reach: 0.4 }),
  shelf: () => mesh({ map: W.shelf, paint: () => 7, lo: [-1.95, -1.6, -1.3], hi: [1.95, 0.7, 1.3], cell: 0.0165, target: 14000, error: 0.0032, reach: 0.4 }),
  arch: () => mesh({ map: W.arch, paint: () => 7, lo: [-2.1, -1.7, -1.1], hi: [2.1, 1.5, 1.1], cell: 0.022, target: 15000, error: 0.003, reach: 0.5 }),
  needle: () => mesh({ map: W.needle, paint: () => 7, lo: [-1.25, -2.1, -1.25], hi: [1.25, 3.12, 1.25], cell: 0.022, target: 9000, error: 0.004, reach: 0.5 }),
  wyrm: () => mesh({ map: W.wyrm, paint: W.wyrmPaint, lo: [-0.56, -0.72, -0.98], hi: [0.56, 0.50, 0.92], cell: 0.0062, target: 12000, error: 0.0022, reach: 0.12, edges: true }),
  rock: () => mesh({ map: R.rock(0), paint: () => 7, lo: [-1.1, -1, -1], hi: [1.1, 1, 1], cell: 0.03, target: 1100, error: 0.02, reach: 0.4 }),
  // The face keeps its own space: the eye line is y = 0.
  face: () => mesh({ map: face, paint: () => 8, more: growth, lo: [-0.105, -0.185, -0.150], hi: [0.105, 0.165, 0.125], cell: 0.00105, target: 52000, error: 0.0006, reach: 0.05 }),
  ...Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((i) => ['crown' + i, point(i)])),
}
const FILE = fileURLToPath(new URL('../../public/models.bin', import.meta.url))
if (isMainThread) { // node make.mjs [names]: rebuilds those, everything else comes from cache/ or the file itself
  const all = Object.keys(jobs), names = process.argv[2] ? process.argv[2].split(',') : all, out = {}
  fs.mkdirSync('cache', { recursive: true })
  if (fs.existsSync(FILE)) { const b = fs.readFileSync(FILE), n = b.readUInt32LE(0), head = JSON.parse(b.subarray(4, 4 + n)); for (const [k, m] of Object.entries(head)) if (!fs.existsSync('cache/' + k)) fs.writeFileSync('cache/' + k, v8.serialize({ ...m, parts: m.at.map(([a, l]) => new Uint8Array(b.subarray(4 + n + a, 4 + n + a + l))) })) }
  // The clothes are made together, but lie in the file one by one.
  for (const [job, list] of [['clothes', worn], ['cloak', hung]]) { const k = Object.keys(list), held = fs.existsSync('cache/' + job) && v8.deserialize(fs.readFileSync('cache/' + job)).group; if (!held && k.every((n) => fs.existsSync('cache/' + n))) fs.writeFileSync('cache/' + job, v8.serialize({ group: Object.fromEntries(k.map((n) => [n, v8.deserialize(fs.readFileSync('cache/' + n))])) })) }
  const queue = [...names]
  await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) { const n = queue.shift(); await new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: n }); w.on('message', (m) => { fs.writeFileSync('cache/' + n, v8.serialize(m)); console.log('  ' + n); ok() }); w.on('error', no) }) } }))
  for (const n of all) if (fs.existsSync('cache/' + n)) { const m = v8.deserialize(fs.readFileSync('cache/' + n)); Object.assign(out, m.group ?? { [n]: m }) }
  if (!process.env.DRY) pack(FILE, out)
} else parentPort.postMessage(await jobs[workerData]())
