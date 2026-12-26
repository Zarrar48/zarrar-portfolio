import { jobs, services, skills } from './profile.js'
import { projects } from './projects.js'

// The paintings of the 2D page. They are painted from the 3D world itself with tools/paint.
// at: where the subject stands, in percent from the left. The words take the other side.
// fires: where a fire burns in the picture, in percent, and its size.
export const paintings = {
  tree: { alt: 'The World Tree. Nine small houses hang on its boughs, joined by rope bridges', at: 50, fires: [] },
  loralaiops: { alt: 'An oil mill of timber and stone on a bough of the World Tree', at: 29, fires: [[15.7, 81.7], [42.2, 79.7]] },
  'kaamlo-web': { alt: 'A small market town with a well and stalls, under a large board', at: 70, fires: [[58.8, 79.5], [84.5, 81.5]] },
  'kaamlo-android': { alt: 'A timber hall with three doors, and a phone screen in each', at: 28, fires: [[14.6, 78], [46.8, 73.3]] },
  inkrush: { alt: 'A standing stone with a great quill that draws on it', at: 72, fires: [[58.4, 76.3], [85, 77]] },
  nafaflow: { alt: 'A great wheel hung with lanterns, beside a small house', at: 27, fires: [[16.6, 79.5], [42.7, 78]] },
  'campus-connect': { alt: 'A hall with an open fire and two club houses in front of it', at: 70, fires: [[55.8, 78], [68.3, 71.5, 1.8], [83.3, 82]] },
  'fusion-trail': { alt: 'A castle gate between two round towers', at: 28, fires: [[20.2, 80.3], [48, 75.3]] },
  privacyguard: { alt: 'A round door of bronze in a tower of stone, with a timber gable and a large board above it', at: 69, fires: [[55, 80], [82, 82]] },
  'request-stop': { alt: 'A wayside shelter with clothes on a rail and a trader’s wagon beside it, and a red disc on a pole', at: 29, fires: [[20.1, 82], [38, 82]] },
  forge: { alt: 'Glowing iron on the anvil, the hearth and tools of the smith beside it, and the king on his throne behind', at: 70, fires: [[15.6, 56, 1.3], [53.5, 67, 0.8], [64.8, 66, 0.8], [71, 46.5, 0.6]] },
  armory: { alt: 'The king as a figure of light on his throne, with a staff in his hand', at: 36, fires: [[16.6, 53.8, 0.8], [79.4, 61.5, 0.8]] },
  'hall-1': { alt: 'A steep timber hall with lit windows. Its door is open, and a fire burns inside', at: 50.5, fires: [[24, 80, 0.8], [79.5, 79.5, 0.8], [49.8, 65, 0.8]] },
  'hall-2': { alt: 'A hall of stone and timber under a green roof. A great scale stands behind its open door', at: 51.5, fires: [[20.4, 83, 0.8], [86.7, 80, 0.8]] },
  'hall-3': { alt: 'A round hall with a light at its top and an open door', at: 50.5, fires: [[22.3, 92.5, 0.8], [84.2, 92, 0.8]] },
  'hall-4': { alt: 'A hall like a boat on end, with threads across its front. Two looms stand behind its open door', at: 51.5, fires: [[8.8, 84, 0.9], [97.2, 81, 0.9]] },
  // The insides. The 2D page walks in through the door.
  'in-1': { alt: 'Inside the first hall: five coloured fires run down into one hearth, between carved pillars', at: 49, fires: [] },
  'in-2': { alt: 'Inside the second hall: a scale taller than a man, with a chest of gold and a chest of weights', at: 50, fires: [] },
  'in-3': { alt: 'Inside the third hall: a well with rune stones circling above the water', at: 50, fires: [] },
  'in-4': { alt: 'Inside the fourth hall: two looms weave the same phone screen, on a round carpet', at: 49, fires: [] },
  raven: { alt: 'The raven on its branch, beside the king on his throne', at: 34, fires: [[0.8, 52], [87.5, 67.5, 1.2]] },
  beacon: { alt: 'The king on his throne beside the beacon. Over its fire stands a portrait of Muhammad Zarrar Shabbir in points of light', at: 70, fires: [[59, 61.5, 1.8], [65.3, 53, 1]] },
}
// The address of a picture. Browsers keep them for a week: one that was painted anew gets a new address.
const PAINTED = { tree: 2, 'hall-1': 2, 'hall-2': 2, 'hall-3': 2, 'hall-4': 2, forge: 2, armory: 2, raven: 2, beacon: 2 }
export const scene = (of, end) => { const n = PAINTED[of.replace('ground-', '')]; return `/scenes/${of}${end}${n ? `?v=${n}` : ''}` }

// A phone sees the part of the picture around its subject. Where a point of the whole
// picture is in that part, in percent.
const PART = 1060 / 1920
export const inPart = (id, x) => { const from = Math.min(1 - PART, Math.max(0, paintings[id].at / 100 - PART / 2)); return ((x / 100 - from) / PART) * 100 }

// Where the nine realms hang in the picture of the tree, in percent, and how high above it
// the sign hangs, so no sign covers another.
export const onTree = [[10.5, 57.5, 3.2], [17.8, 53.4, 4.4], [27.4, 48.3, 5], [38, 44.5, 3.4], [49.3, 43, 4.4], [58.9, 45.3, 2.8], [67.6, 49.4, 2], [77.4, 54.3, 1.7], [89.3, 60.9, 2.2]]

// The painting that belongs to a section: "skills-3" and "skills" share one.
export const paintingOf = (id) => {
  const name = id.replace(/-inside$/, ''), [, n] = name.match(/-(\d)$/) ?? []
  if (projects.some((p) => p.id === name)) return name
  if (name.startsWith('experience')) return `hall-${n ?? 1}`
  return { services: 'forge', skills: 'armory', guide: 'raven', contact: 'beacon' }[name.replace(/-\d$/, '')] ?? 'top'
}

// How a project is laid out on a wide screen. beside: words beside the painting, screens in a row.
// held: the painting stays while words and large screens pass. reel: the name across the
// painting, and the screens move along with the page.
export const layout = { 'kaamlo-web': 'reel', 'kaamlo-android': 'held', nafaflow: 'held', 'campus-connect': 'reel', privacyguard: 'held', 'request-stop': 'beside' }

// Every section both pages have.
const count = (id, list) => list.map((_, i) => (i ? `${id}-${i + 1}` : id))
export const sections = ['top', ...projects.map((p) => p.id), ...count('services', services), ...count('skills', skills), ...count('experience', jobs), 'guide', 'contact']
