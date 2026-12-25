import { jobs, services, skills } from './profile'
import { projects } from './projects'
import { place } from './route'

// The places the raven can land at: the mark, the names, and what is there.
const kings = { services: `${services.length} services, and where to see each of them.`, skills: `${skills.length} groups of tools, and where I used them.`, guide: 'Ask about a project, a skill or a job.', contact: 'Email, profiles and the resume.' }
export const landings = [
  ...projects.map((p) => ({ id: p.id, mark: p.id, tint: p.color, myth: p.myth, name: p.name, text: p.kind, project: true })),
  ...['services', 'skills'].map((id) => ({ id, mark: id, tint: place[id].tint, myth: place[id].myth, name: place[id].name, text: kings[id] })),
  ...jobs.map((j, i) => ({ id: i ? `experience-${i + 1}` : 'experience', mark: 'experience', tint: j.tint, myth: j.rite.name, name: j.company, text: `${j.role}, ${j.dates}` })),
  ...['guide', 'contact'].map((id) => ({ id, mark: id, tint: place[id].tint, myth: place[id].myth, name: place[id].name, text: kings[id] })),
]
export const landing = Object.fromEntries(landings.map((l) => [l.id, l]))
