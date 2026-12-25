import { createServer } from 'vite'
import react from '@vitejs/plugin-react'
import marks from './marks.js'

// Writes the painted page into index.html when the site is built, so it can be read
// (by people on slow phones, and by search engines) before any script has arrived.
export default function still() {
  return {
    name: 'still',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      async handler(html, { bundle }) {
        const server = await createServer({ configFile: false, cacheDir: 'node_modules/.vite-still', plugins: [react(), marks()], appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] } })
        try {
          const { page, gate } = await server.ssrLoadModule('/src/still.jsx')
          const engine = Object.values(bundle ?? {}).find((f) => f.type === 'chunk' && f.name === 'engine')?.fileName
          const fonts = Object.values(bundle ?? {}).filter((f) => /latin-\d+-normal.*\.woff2$/.test(f.fileName)).map((f) => `<link rel="preload" as="font" type="font/woff2" crossorigin href="/${f.fileName}" />`).join('')
          return html
            .replace('<!--early-->', fonts + (engine ? `<script>if (document.documentElement.dataset.view === '3d') document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'modulepreload', href: '/${engine}' }))</script>` : ''))
            .replace('<div id="root"></div>', () => `<div id="root">${page()}</div>\n    <template id="gate"><div class="still">${gate()}</div></template>\n    <script>if (document.documentElement.dataset.view === '3d') document.getElementById('root').replaceChildren(document.getElementById('gate').content)</script>`)
        } finally { await server.close() }
      },
    },
  }
}
