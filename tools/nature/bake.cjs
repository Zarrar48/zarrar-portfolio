// node tools/nature/bake.cjs <folder of playwright-core> <folder of sharp> : writes public/clouds.webp, public/leaves.webp and public/pines.webp
// With a third word (clouds, leaves or boughs) it only makes that one.
const path = require('path'), { chromium } = require(process.argv[2]), sharp = require(process.argv[3])
const out = (f) => path.join(__dirname, '../../public', f)
;(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage()
  await p.goto('file:///' + path.join(__dirname, 'bake.html').replace(/\\/g, '/'))
  // Where nothing is, the colour of the nearest something stands, or edges would turn dark.
  const spread = async (raw, w, h) => {
    const near = await sharp(raw, { raw: { width: w, height: h, channels: 4 } }).blur(9).raw().toBuffer(), px = Buffer.from(raw)
    for (let i = 0; i < px.length; i += 4) if (px[i + 3] < 24) for (let k = 0; k < 3; k++) px[i + k] = near[i + 3] > 1 ? near[i + k] : 128
    return px
  }
  const t = Date.now(), all = (name) => !process.argv[4] || process.argv[4] === name
  if (all('clouds')) {
    const clouds = Buffer.from(await p.evaluate(() => window.clouds()), 'base64')
    await sharp(await spread(clouds, 2048, 512), { raw: { width: 2048, height: 512, channels: 4 } }).webp({ quality: 80, alphaQuality: 88, exact: true, effort: 6 }).toFile(out('clouds.webp'))
  }
  for (const [name, file] of [['leaves', 'leaves.webp'], ['boughs', 'pines.webp']]) if (all(name)) {
    const { data, info } = await sharp(Buffer.from(await p.evaluate((n) => window[n](), name), 'base64')).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    await sharp(await spread(data, info.width, info.height), { raw: { width: info.width, height: info.height, channels: 4 } }).webp({ quality: 82, alphaQuality: 90, exact: true, effort: 6 }).toFile(out(file))
  }
  console.log('done', Date.now() - t, 'ms')
  await b.close()
})()
