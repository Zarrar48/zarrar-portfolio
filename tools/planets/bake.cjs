// node tools/planets/bake.cjs <world,world|all> [draft]
// Draws the planets once, at full detail, into public/planets. Needs the dev
// server, playwright-core and sharp (paths in PLAYWRIGHT and SHARP).
const { chromium } = require(process.env.PLAYWRIGHT ?? 'playwright-core')
const sharp = require(process.env.SHARP ?? 'sharp')
const fs = require('fs')
const all = ['sky', 'loralaiops', 'kaamlo-web', 'kaamlo-android', 'inkrush', 'nafaflow', 'campus-connect', 'fusion-trail']
const names = !process.argv[2] || process.argv[2] === 'all' ? all : process.argv[2].split(',')
const out = `${__dirname}/../../public/planets`
const F = process.argv[3] === 'draft' ? 384 : 768
const L = 288
const flat = { inkrush: 'ek', nafaflow: 'k', 'campus-connect': 'ek', 'kaamlo-android': 'k' }

;(async () => {
  fs.mkdirSync(out, { recursive: true })
  const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] })
  const one = async (id) => {
    const t = Date.now()
    const p = await b.newPage()
    p.on('console', (m) => m.type() === 'error' && console.log(id, m.text().slice(0, 600)))
    p.on('pageerror', (e) => console.log(id, String(e).slice(0, 900)))
    await p.goto(process.env.PAGE ?? 'http://localhost:5178/tools/planets/bake.html')
    await p.waitForFunction('window.ready', null, { timeout: 8000 })
    // Six faces of one part, side by side in two rows of three.
    const sheet = async (part, f) => {
      const tiles = []
      for (let i = 0; i < 6; i++) tiles.push(await sharp(Buffer.from(await p.evaluate((a) => window.draw(...a), [id, i, part, F]), 'base64')).removeAlpha().raw().toBuffer())
      return sharp({ create: { width: f * 3, height: f * 2, channels: 3, background: '#000' } }).composite(tiles.map((input, i) => ({ input, raw: { width: f, height: f, channels: 3 }, left: (i % 3) * f, top: i < 3 ? 0 : f }))).png().toBuffer()
    }
    const colour = await sheet(0, F)
    const parts = id === 'sky' ? [] : [await sheet(1, F), flat[id]?.includes('e') ? null : await sheet(2, F), flat[id]?.includes('k') ? null : await sheet(3, F), await sheet(4, F)]
    const sizes = []
    for (const [name, f, q] of [['', F, 80], ['-s', L, 74]]) {
      const small = (buffer, w) => sharp(buffer).resize(w * 3, w * 2, { kernel: 'lanczos3' }).toBuffer()
      const save = async (img, file, quality) => { const r = await img.webp({ quality, effort: 5, smartSubsample: true }).toFile(`${out}/${file}`); sizes.push(`${file} ${(r.size / 1024).toFixed(0)}`) }
      await save(sharp(await small(colour, f)), `${id}${name}.webp`, id === 'sky' ? q + 6 : q)
      if (!parts.length) continue
      // Height and lights at full size; clouds and roughness at half.
      const half = f / 2
      const put = [{ input: await small(parts[0], f), left: 0, top: 0 }]
      if (parts[1]) put.push({ input: await small(parts[1], f), left: 0, top: f * 2 })
      if (parts[2]) put.push({ input: await small(parts[2], half), left: 0, top: f * 4 })
      put.push({ input: await small(parts[3], half), left: half * 3, top: f * 4 })
      await save(sharp(await sharp({ create: { width: f * 3, height: f * 5, channels: 3, background: '#000' } }).composite(put).png().toBuffer()).grayscale(), `${id}-map${name}.webp`, id === 'kaamlo-web' ? q - 16 : q + 2)
    }
    await p.close()
    console.log(id, ((Date.now() - t) / 1000).toFixed(1) + 's', sizes.join(', '))
  }
  for (let i = 0; i < names.length; i += 3) await Promise.all(names.slice(i, i + 3).map((id) => one(id).catch((e) => console.log(id, String(e).slice(0, 500)))))
  await b.close()
})().catch((e) => { console.log(String(e).slice(0, 800)); process.exit(1) })
