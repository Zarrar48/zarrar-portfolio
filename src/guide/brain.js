// The portfolio's own assistant. It runs in the visitor's browser, uses no
// outside service or key, and only knows what is in src/data.
import { projects } from '../data/projects.js'
import { jobs, links, services, skills } from '../data/profile.js'
import { placeOf } from '../data/route.js'

const clean = (s) => s.toLowerCase().replace(/c#|c sharp/g, 'csharp').replace(/\.net|dot ?net/g, 'dotnet').replace(/next\.?js/g, 'nextjs').replace(/react native/g, 'reactnative').replace(/sql server/g, 'sqlserver').replace(/[^a-z0-9+ ]/g, ' ').replace(/\s+/g, ' ').trim()
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`)
const pick = (id) => projects.find((p) => p.id === id)

const names = {
  loralaiops: ['oil mill', 'olive press', 'loralaiops', 'loralai', 'olive', 'olives', 'farm', 'oil'],
  'kaamlo-web': ['market square', 'the town', 'kaamlo', 'kamlo', 'marketplace', 'plumber', 'city'],
  'kaamlo-android': ['three doors', 'three phones', 'android', 'phone app', 'mobile app', 'apk'],
  inkrush: ['drawing stone', 'slate', 'inkrush', 'ink rush', 'ink', 'drawing', 'game', 'pictionary'],
  nafaflow: ['wheel of hours', 'nafaflow', 'nafa', 'salon', 'booking', 'appointment', 'appointments'],
  'campus-connect': ['shield hall', 'shields', 'campus', 'campus connect', 'university', 'community', 'student', 'students', 'clubs'],
  privacyguard: ['sealed vault', 'vault', 'privacyguard', 'privacy guard', 'privacy safeguard', 'privacy', 'encryption', 'encrypt', 'cipher', 'ciphers', 'personal data'],
  'request-stop': ['wayside stop', 'wagon', 'request stop', 'shopify store', 'streetwear', 'online store', 'ecommerce', 'hoodie', 'hoodies', 'clothes', 'fashion'],
  'fusion-trail': ['rune gate', 'fusion trail website', 'company website', 'company site', 'free tools', 'fusion site'],
}

// What each project uses, taken from its own text.
const tech = {
  csharp: ['C#', ['loralaiops', 'inkrush', 'nafaflow', 'campus-connect']],
  dotnet: ['.NET', ['loralaiops', 'inkrush', 'nafaflow', 'campus-connect', 'fusion-trail']],
  blazor: ['Blazor', ['loralaiops']],
  react: ['React', ['inkrush', 'nafaflow', 'campus-connect', 'privacyguard']],
  reactnative: ['React Native', ['kaamlo-android', 'kaamlo-web']],
  expo: ['Expo', ['kaamlo-android']],
  nextjs: ['Next.js', ['fusion-trail']],
  typescript: ['TypeScript', ['kaamlo-web', 'kaamlo-android', 'inkrush', 'fusion-trail', 'privacyguard']],
  tailwind: ['Tailwind CSS', ['campus-connect']],
  signalr: ['SignalR', ['inkrush', 'nafaflow', 'campus-connect']],
  sqlserver: ['SQL Server', ['loralaiops', 'inkrush', 'nafaflow', 'campus-connect']],
  sqlite: ['SQLite', ['privacyguard']],
  python: ['Python', ['privacyguard']],
  fastapi: ['FastAPI', ['privacyguard']],
  shopify: ['Shopify', ['request-stop']],
  liquid: ['Liquid', ['request-stop']],
  cloudflare: ['Cloudflare', ['campus-connect']],
}
const extra = { aws: 'AWS', s3: 'Amazon S3', stripe: 'Stripe', plaid: 'Plaid', webrtc: 'WebRTC', docker: 'Docker', linux: 'Linux', windows: 'Windows Server', jira: 'Jira', bitbucket: 'Bitbucket', git: 'Git', postgresql: 'PostgreSQL', postgres: 'PostgreSQL', mysql: 'MySQL', oracle: 'Oracle', flutter: 'Flutter', redis: 'Redis', redux: 'Redux' }
const work = {
  aws: 'Zarrar hosts on AWS and added Amazon S3 file storage to a software product at Fusion Trail Solutions.',
  s3: 'Zarrar added Amazon S3 file storage to a software product at Fusion Trail Solutions.',
  stripe: 'Zarrar extended Stripe subscription billing at Fusion Trail Solutions and built Stripe payments into apps at BUH Tech.',
  plaid: 'Zarrar connected Plaid bank transactions to a dental billing platform, with webhooks, sync history, sorting and filtering.',
  webrtc: 'Zarrar built one-to-one and group calls with audio, video and screen sharing, using WebRTC and SignalR.',
  oracle: 'Zarrar designed SQL Server and Oracle schemas at Xinfo Tech.',
  redis: 'Zarrar added Redis caching to APIs as a freelance backend developer.',
  redux: 'Zarrar used Redux in cross-platform apps at BUH Tech.',
  linux: 'Zarrar hosts and delivers on both Windows and Linux servers.',
  windows: 'Zarrar hosts and delivers on both Windows and Linux servers.',
  jira: 'Zarrar delivers work with Bitbucket and Jira at Fusion Trail Solutions.',
  bitbucket: 'Zarrar delivers work with Bitbucket and Jira at Fusion Trail Solutions.',
}

// Allows a typo or two in longer words.
function close(a, b) {
  if (a === b) return true
  const room = b.length > 7 ? 2 : b.length > 4 ? 1 : 0
  if (!room || Math.abs(a.length - b.length) > room || a[0] !== b[0]) return false
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    row = next
  }
  return row[b.length] <= room
}
const has = (text, words, keys) => keys.some((k) => (k.includes(' ') ? ` ${text} `.includes(` ${k} `) : words.some((w) => close(w, k))))

// A way to go somewhere: the name the place has in this world, and what it is.
const fly = (id, name) => { const p = placeOf(id.replace(/-inside$/, '')); return { label: p.myth, note: name ?? p.name, mark: p.id, tint: p.tint, fly: id } }
const inside = (p) => fly(`${p.id}-inside`, `Inside ${p.name}`)
const open = (label, url) => ({ label, url })
const mail = { label: 'Write an email', url: `mailto:${links.email}` }
const resume = { label: 'Unroll the resume', mark: 'scroll', scroll: true }

export const starters = ['What has Zarrar built?', 'Which projects use SQL Server?', 'Can Zarrar host my app?', 'How do I get in touch?']

// The first thing the raven says. It has watched where the visitor has been.
export function greet(seen) {
  const left = projects.filter((p) => !seen.includes(p.id))
  if (left.length === projects.length) return { text: 'You flew past the whole tree to get to me. Ask me something, or let me take you to the first project.', actions: [fly(left[0].id)] }
  if (left.length) return { text: `You haven't been to ${left[0].name} yet. Shall I take you there, or do you have a question first?`, actions: [fly(left[0].id)] }
  if (!seen.includes('experience')) return { text: 'You have seen all nine projects, but not the four halls. Shall we fly to the Bifrost?', actions: [fly('experience')] }
  return { text: 'You have been everywhere, friend. Ask me how any of it was built.', actions: [] }
}

function aboutProject(p, text, words) {
  const actions = [fly(p.id)]
  const layer = p.layers.find((l) => has(text, words, clean(l.name).split(' ').filter((w) => w.length > 3)))
  if (has(text, words, ['database', 'data', 'sql', 'store', 'stored', 'storage', 'schema'])) {
    const d = p.layers.find((l) => l.kind === 'data') ?? p.layers.at(-1)
    if (d.plan) return { text: `The interface of ${p.name} is finished. Its backend is a proposal: a .NET 10 API with SQL Server or PostgreSQL behind it.`, actions: [inside(p)] }
    return { text: /SQL/.test(d.tech) ? `${p.name} keeps its data in ${d.tech.split(',')[0]}. ${d.text}` : `This is how it is in ${p.name}: ${d.text[0].toLowerCase()}${d.text.slice(1)}`, actions: [inside(p)] }
  }
  if (has(text, words, ['tech', 'stack', 'technology', 'technologies', 'built with', 'made with', 'framework', 'language', 'languages', 'backend', 'frontend', 'architecture', 'layers', 'inside'])) {
    return { text: `${p.name} has ${p.layers.length} layers: ${list(p.layers.map((l) => `${l.name} (${l.tech})`))}.`, actions: [inside(p)] }
  }
  if (has(text, words, ['screenshot', 'screenshots', 'screens', 'images', 'pictures', 'see it', 'show', 'demo', 'video', 'look'])) {
    if (p.video) actions.push({ label: 'Watch the intro', shot: [p.id, 'video'] })
    return { text: `Here are the screens of ${p.name}.${p.note ? ` ${p.note}` : ''}`, actions: [{ label: `Step inside ${p.name}`, enter: p.id }, { label: 'All screens', shot: [p.id, p.scene[0]] }, ...actions.slice(1)] }
  }
  if (has(text, words, ['live', 'link', 'url', 'try', 'play', 'code', 'github', 'repo', 'source', 'download'])) {
    return { text: p.links.length > 1 || !p.links[0][1].includes('contra') ? `You can open ${p.name} here.` : `${p.name} has no public link to try, but its full page is on Contra.`, actions: [...p.links.map(([l, u]) => open(l, u)), ...actions] }
  }
  if (has(text, words, ['role', 'team', 'alone', 'who built', 'teammate', 'responsible', 'part'])) return { text: `About ${p.name}, in Zarrar's words: "${p.role}"`, actions }
  if (has(text, words, ['test', 'tests', 'tested', 'quality'])) return { text: `${p.name}: ${p.facts.join('. ')}.`, actions }
  if (has(text, words, ['offline', 'internet'])) {
    const d = p.layers.find((l) => l.kind === 'device')
    if (d) return { text: d.text, actions }
  }
  if (layer) return { text: `${layer.name}, ${layer.tech}: ${layer.text}`, actions: [inside(p)] }
  return { text: `${p.summary} ${p.note ?? ''}`.trim(), actions: [...actions, { label: 'Step inside', enter: p.id }] }
}

// memory.project remembers what the visitor asked about last.
export function answer(question, memory = {}) {
  const text = clean(question)
  const words = text.split(' ')
  if (!text) return { text: 'Ask me about a project, a skill, or how to get in touch.', actions: [] }
  const ask = (...keys) => has(text, words, keys)

  let project = null
  if (ask('kaamlo', 'kamlo')) project = ask('android', 'mobile', 'phone', 'app') ? 'kaamlo-android' : 'kaamlo-web'
  else for (const id in names) if (!project && ask(...names[id])) project = id
  const techs = [...Object.keys(tech), ...Object.keys(extra)].filter((k) => words.some((w) => w === k || (k.length > 5 && close(w, k))))
  if (/\bmongo|\bphp|laravel|\bjava\b|spring|angular|\bvue|django|ruby|\brust\b|golang|kubernetes|azure|firebase|wordpress|unity|swift|kotlin/.test(text) && !techs.length && !project) {
    return { text: "That one isn't listed on this portfolio, so I can't say yes. The main tools are C#, ASP.NET Core, React, Next.js and SQL Server. Zarrar can tell you directly.", actions: [mail, fly('skills')] }
  }

  if (ask('contact', 'beacon', 'email', 'hire', 'hiring', 'reach', 'touch', 'message', 'call', 'whatsapp', 'number', 'talk') && !(project && ask('call', 'message')) && !techs.length) {
    return { text: `Email ${links.email} or call ${links.phone}. Zarrar works remotely from Sargodha, Pakistan.`, actions: [mail, fly('contact')] }
  }
  if (ask('rate', 'rates', 'price', 'pricing', 'cost', 'charge', 'budget', 'salary', 'available', 'availability', 'notice', 'timezone')) {
    return { text: "That isn't on the portfolio, and I won't guess. Send an email with what you need and you'll get a real answer.", actions: [mail] }
  }
  if (ask('resume', 'cv')) return { text: 'The resume is a scroll here. Read it on the page, or let me fly the PDF over to you.', actions: [resume] }
  if (ask('linkedin', 'upwork', 'contra', 'profiles', 'social') || (ask('github') && !project)) {
    return { text: 'Here are the other places to find Zarrar.', actions: links.platforms.map((p) => open(p.name, p.url)) }
  }
  if (ask('are you ai', 'are you a bot', 'are you human', 'who are you', 'what are you', 'raven', 'chatgpt', 'gemini', 'openai', 'who made you', 'your name')) {
    return { text: "I'm the raven of this portfolio. I run inside this page, I don't use an outside AI service, and I only know what is written here.", actions: [] }
  }
  if (ask('degree', 'education', 'university degree', 'study', 'studied', 'graduate')) return { text: "Education isn't listed on this portfolio. Please ask Zarrar directly.", actions: [mail] }

  if (techs.length && (!project || ask('which', 'who', 'know', 'used'))) {
    const key = techs[0]
    if (tech[key]) {
      const [name, ids] = tech[key]
      const found = ids.map(pick)
      memory.project = ids[0]
      return { text: `${name} is used in ${list(found.map((p) => p.name))}.${work[key] ? ` ${work[key]}` : ''}`, actions: found.slice(0, 3).map((p) => fly(p.id)) }
    }
    return { text: work[key] ?? `Yes, ${extra[key]} is one of the tools Zarrar works with.`, actions: [fly(work[key] ? 'experience' : 'skills')] }
  }
  if (project) {
    memory.project = project
    return aboutProject(pick(project), text, words)
  }

  // "it" is the project they asked about last.
  if (memory.project && words.some((w) => ['it', 'its', 'this', 'that'].includes(w))) {
    const p = pick(memory.project), reply = aboutProject(p, text, words)
    if (!reply.text.startsWith(p.summary)) return reply
  }
  if (ask('forge', 'service', 'services', 'offer', 'help', 'do for me', 'freelance')) {
    return { text: `Zarrar takes on ${list(services.map((s) => (s.name.startsWith('API') ? s.name : s.name[0].toLowerCase() + s.name.slice(1))))}.`, actions: [fly('services'), mail] }
  }
  if (ask('host', 'hosting', 'deploy', 'deployment', 'server', 'servers', 'devops', 'cloud')) {
    return { text: `Yes. ${list(skills.at(-1).tools.map(([n]) => n))} are all part of the toolkit, on both Windows and Linux servers.`, actions: [fly(`skills-${skills.length}`, skills.at(-1).name), mail] }
  }
  if (ask('bifrost', 'bridge', 'experience', 'job', 'jobs', 'career', 'worked', 'company', 'companies', 'years', 'history', 'current', 'lead', 'fusion trail', 'xinfo', 'buh')) {
    const job = jobs.findIndex((j) => has(text, words, clean(j.company).split(' ').filter((w) => !['solutions', 'tech', 'trail'].includes(w))))
    if (job > 0) return { text: `${jobs[job].role} at ${jobs[job].company}, ${jobs[job].dates}. ${jobs[job].points[0]}`.replace(' at Freelance', ', freelance'), actions: [fly(`experience-${job + 1}`, jobs[job].company), ...(jobs[job].seen ?? []).slice(0, 2).map(([id]) => fly(id))] }
    return { text: `Zarrar is ${jobs[0].role} at ${jobs[0].company}, since December 2024. Before that: ${list(jobs.slice(1).map((j) => `${j.role} (${j.company}, ${j.dates})`))}.`, actions: [fly('experience'), resume] }
  }
  const group = skills.find((g) => has(text, words, clean(g.name).split(' ').filter((w) => w.length > 3 && !['live', 'features'].includes(w))))
  if (ask('armory', 'armoury', 'skill', 'skills', 'tools', 'stack', 'know', 'technologies', 'tech', 'good at') || group) {
    if (group) return { text: `${group.name}: ${list(group.tools.map(([n]) => n))}.`, actions: [fly(skills.indexOf(group) ? `skills-${skills.indexOf(group) + 1}` : 'skills', group.name)] }
    return { text: `The main ones are C#, ASP.NET Core, React, Next.js, TypeScript and SQL Server. There is also mobile, payments, live features, and hosting on Windows, Linux, AWS and Cloudflare.`, actions: [fly('skills')] }
  }
  if (ask('real time', 'realtime', 'live', 'chat', 'calls', 'video')) {
    return { text: `${work.webrtc} SignalR also runs the live parts of InkRush, NafaFlow and Campus Connect.`, actions: [fly('inkrush'), fly('experience')] }
  }
  if (ask('payment', 'payments', 'billing', 'bank')) return { text: `${work.stripe} ${work.plaid}`, actions: [fly('experience')] }
  if (ask('project', 'projects', 'built', 'build', 'work', 'portfolio', 'best', 'favourite', 'favorite', 'planets', 'worlds', 'made', 'apps')) {
    return { text: `Nine projects, each with a place of its own on the tree. They are ${list(projects.map((p) => p.name))}. LoralaiOps is a good first stop for business software, and InkRush is one you can play. PrivacyGuard is open source, and Request Stop shows a Shopify store.`, actions: projects.map((p) => fly(p.id)) }
  }
  if (memory.project && (ask('it', 'that', 'this', 'its') || words.length < 7)) {
    const reply = aboutProject(pick(memory.project), text, words)
    if (reply.text !== `${pick(memory.project).summary} ${pick(memory.project).note ?? ''}`.trim() || ask('it', 'more', 'about')) return reply
  }
  if (ask('hi', 'hello', 'hey', 'salam', 'assalam', 'aoa')) return { text: 'Hello! Ask me about a project, a skill or the experience, and I can fly you there.', actions: [] }
  if (ask('thanks', 'thank', 'thankyou', 'shukriya', 'great', 'cool', 'nice')) return { text: "You're welcome. Enjoy the journey!", actions: [fly('contact')] }
  if (ask('who', 'about', 'zarrar', 'muhammad', 'king', 'throne')) {
    return { text: `Muhammad Zarrar Shabbir is a full-stack .NET and React developer, and the team lead at Fusion Trail Solutions. Zarrar works remotely from Sargodha, Pakistan.`, photo: true, actions: [fly('experience'), fly('contact'), resume] }
  }
  return { text: "I only know what is on this portfolio, and I couldn't find that. Try a project name or a skill, or ask Zarrar directly.", actions: [mail] }
}
