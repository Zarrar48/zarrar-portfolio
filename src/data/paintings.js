import { jobs, services, skills } from './profile.js'
import { projects } from './projects.js'

// The paintings of the 2D page. They are painted from the 3D world itself with
// tools/paint. fires: where a fire burns in the picture, in percent, and its size.
export const paintings = {
  loralaiops: { alt: 'An oil mill of timber and stone on the World Tree', fires: [[43.1, 60.8], [60.8, 60.4]] },
  'kaamlo-web': { alt: 'A small market town with a well and stalls, under a large board', fires: [[40, 62.9], [56.7, 63.8]] },
  'kaamlo-android': { alt: 'A timber hall with three doors, and a phone screen in each', fires: [[42.5, 62.5], [60.8, 62.5]] },
  inkrush: { alt: 'A standing stone with a great quill that draws on it', fires: [[39.2, 62.5], [56.2, 62.5]] },
  nafaflow: { alt: 'A great wheel hung with lanterns, beside a small house', fires: [[43.1, 64.2], [59.6, 63.3]] },
  'campus-connect': { alt: 'A hall with open fires and a ring of club houses', fires: [[40.6, 63.3], [50, 60, 1.8], [56.7, 63.3]] },
  'fusion-trail': { alt: 'A castle gate between two round towers', fires: [[44.2, 64.6], [58.8, 64.6]] },
  forge: { alt: 'The king at the forge, with glowing iron on the anvil', fires: [[57.5, 45.8, 1.4]] },
  armory: { alt: 'A suit of armour made of light, with tools around it', fires: [] },
  'hall-1': { alt: 'A steep timber hall with lit windows in the snow', fires: [[51.7, 73.3, 0.8], [43.3, 40, 1.2]] },
  'hall-2': { alt: 'A tower hall with three roofs, where coins are counted', fires: [[47.2, 74.2, 0.8], [69.2, 70.8, 0.7]] },
  'hall-3': { alt: 'A round hall with a light at its top', fires: [[31.7, 70, 0.7], [51.2, 71.7, 0.8]] },
  'hall-4': { alt: 'A hall like a boat on end, with threads across its front', fires: [[44.2, 74.2, 0.8], [71.2, 70, 0.7]] },
  raven: { alt: 'The raven on its branch, in front of snowy mountains', fires: [] },
  beacon: { alt: 'The king lights a beacon, and a portrait of light stands over the fire', fires: [[40.8, 55, 1.8]] },
}

// The painting that belongs to a section: "skills-3" and "skills" share one.
export const paintingOf = (id) => {
  const name = id.replace(/-inside$/, ''), [, n] = name.match(/-(\d)$/) ?? []
  if (projects.some((p) => p.id === name)) return name
  if (name.startsWith('experience')) return `hall-${n ?? 1}`
  return { services: 'forge', skills: 'armory', guide: 'raven', contact: 'beacon' }[name.replace(/-\d$/, '')] ?? 'top'
}

// Every section both pages have.
const count = (id, list) => list.map((_, i) => (i ? `${id}-${i + 1}` : id))
export const sections = ['top', ...projects.map((p) => p.id), ...count('services', services), ...count('skills', skills), ...count('experience', jobs), 'guide', 'contact']
