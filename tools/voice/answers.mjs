// Every answer the raven can give, collected by asking it everything.
import fs from 'node:fs'
const root = new URL('../../src/', import.meta.url).href
const { answer, greet, starters } = await import(root + 'guide/brain.js'), { projects } = await import(root + 'data/projects.js'), { jobs, skills } = await import(root + 'data/profile.js')
const names = { loralaiops: 'loralaiops', 'kaamlo-web': 'kaamlo web', 'kaamlo-android': 'kaamlo android', inkrush: 'inkrush', nafaflow: 'nafaflow', 'campus-connect': 'campus connect', 'fusion-trail': 'company website', privacyguard: 'privacyguard', 'request-stop': 'request stop' }
const asks = [...starters, '', 'hello', 'hi', 'thanks', 'bye', 'joke', 'xyzzy', 'weather today', 'contact', 'price', 'resume', 'linkedin', 'who are you', 'education', 'services', 'hosting', 'experience', 'skills', 'real time', 'payments', 'projects', 'best project', 'testing', 'mobile', 'database', 'where', 'map', 'music', 'sound', 'king', 'odin', 'bifrost', 'how are you', 'help', 'what can you do', 'who is zarrar', 'about zarrar', 'team', 'location', 'remote', 'frontend', 'backend', 'security', 'offline', 'tests', 'pakistan', 'bank', 'mongodb', 'php']
for (const w of ['csharp', 'dotnet', 'blazor', 'react', 'react native', 'expo', 'nextjs', 'typescript', 'tailwind', 'signalr', 'sql server', 'sqlite', 'cloudflare', 'aws', 's3', 'stripe', 'plaid', 'webrtc', 'docker', 'linux', 'windows', 'jira', 'bitbucket', 'git', 'python', 'fastapi', 'oracle', 'redis', 'redux', 'iis', 'nginx', 'vercel', 'postgres', 'postgresql', 'mysql', 'flutter', 'javascript', 'node']) asks.push(w, `does zarrar know ${w}`)
for (const p of projects) for (const k of ['', 'tech stack', 'database', 'screens', 'live link', 'role', 'tests', 'offline', ...p.layers.map((l) => l.name)]) asks.push(`${names[p.id]} ${k}`)
for (const g of skills) asks.push(g.name, `${g.name} skills`)
for (const j of jobs) asks.push(`job ${j.company}`)
const said = new Map()
for (const q of asks) { const { text } = answer(q, {}); if (!said.has(text)) said.set(text, q) }
for (let n = 0; n <= projects.length; n++) said.set(greet(projects.slice(0, n).map((p) => p.id)).text, 'greeting')
said.set(greet([...projects.map((p) => p.id), 'experience']).text, 'greeting')
const { sayings, asides, tales } = await import(root + 'data/sayings.js')
fs.writeFileSync(new URL('./lines.json', import.meta.url), JSON.stringify({ king: [...Object.values(sayings), ...asides], tale: Object.values(tales), raven: [...new Set(said.keys())] }, null, 1))
const all = [...said.keys()]; console.log(all.length, 'answers', all.join(' ').length, 'letters ≈', Math.round(all.join(' ').length / 14 / 60), 'minutes, longest', Math.max(...all.map((t) => t.length)))
const odd = new Set(all.concat(Object.values(sayings), asides, Object.values(tales)).join(' ').split(/\s+/).map((w) => w.replace(/^["(“]+|[,.;:!?)”"—…]+$/g, '')).filter((w) => /[A-Z].*[A-Z]|\d|[^A-Za-z'-]/.test(w))); console.log([...odd].join(' | '))
