import sizes from './shots.json'

const src = (project, file) => `/work/${project}/${file}.webp`

export function getShots(project) {
  return sizes[project].map((s) => ({ name: s.f, title: s.t, w: s.w, h: s.h, full: src(project, s.f), small: src(project, `${s.f}-s`), medium: src(project, `${s.f}-m`) }))
}

// The shots that float around a planet.
export function getScene({ id, scene }) {
  const shots = getShots(id)
  return scene.map((name) => shots.find((s) => s.name === name))
}

// Everything the viewer shows for a project, with its video first.
export function getItems(project) {
  const shots = getShots(project.id)
  if (!project.video) return shots
  return [{ name: 'video', title: project.video, video: `/work/${project.id}/intro.mp4`, small: `/work/${project.id}/intro-poster.webp`, w: 1280, h: 720 }, ...shots]
}
