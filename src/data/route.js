import { projects } from './projects.js'
import { jobs, services, skills } from './profile.js'

// Every place on the page in order, and which stops belong to it.
// name: the plain word. myth: what the place is called in this world.
let at = 0
const take = (count) => { const from = at; at += count; return { from, to: at - 1 } }

export const places = [
  { id: 'top', name: 'Start', myth: 'The Throne', tint: '#ecc277', ...take(1) },
  ...projects.map((p) => ({ id: p.id, name: p.name, myth: p.myth, tint: p.color, project: true, ...take(2) })),
  { id: 'services', name: 'Services', myth: 'The Forge', tint: '#ff9a55', ...take(services.length) },
  { id: 'skills', name: 'Skills', myth: 'The Armory', tint: '#8fd3ff', ...take(skills.length + 1) }, // and one stop to choose from
  { id: 'experience', name: 'Experience', myth: 'The Bifrost', tint: '#d2b4ff', ...take(jobs.length * 2) },
  { id: 'guide', name: 'Questions', myth: 'The Raven', tint: '#b9c9dc', ...take(1) },
  { id: 'contact', name: 'Contact', myth: 'The Beacon', tint: '#ffb35c', ...take(1) },
]
export const place = Object.fromEntries(places.map((p) => [p.id, p]))
// The place a section belongs to: "skills-3" is part of "skills".
export const placeOf = (id) => place[id] ?? places.find((p) => id.startsWith(`${p.id}-`)) ?? places[0]
// The place a stop on the page belongs to.
export const placeAt = (stop) => places.find((p) => stop >= p.from && stop <= p.to) ?? places[0]
