import { build } from 'esbuild'
import { Resvg } from '@resvg/resvg-js'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const root = 'plugins/codex-progress'
const dist = root + '/dist'
await mkdir(dist, { recursive: true })
const read = path => readFile(path, 'utf8')
const [script, style, icon, dark] = await Promise.all([
  read('.panel-build/panel.js'), read('.panel-build/panel.css'),
  read(root + '/assets/icon.svg'), read(root + '/assets/icon-dark.svg'),
])
const dataUri = svg => 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')
const html = `<!doctype html><html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark"><title>任务进度与速度</title>
<link rel="icon" href="${dataUri(icon)}">
<link rel="icon" media="(prefers-color-scheme:dark)" href="${dataUri(dark)}">
<style>${style}</style></head><body><div id="app"></div>
<script>${script.replace(/<\/script/gi, '<\\/script')}</script></body></html>`
await writeFile(dist + '/panel.html', html)
const logo = new Resvg(icon, { fitTo: { mode: 'width', value: 256 } }).render().asPng()
await writeFile(root + '/assets/logo.png', logo)
await build({
  entryPoints: { server: 'src/server/index.ts', hooks: 'src/hooks/index.ts' },
  outdir: dist, bundle: true, platform: 'node', format: 'cjs', target: 'node22',
  outExtension: { '.js': '.cjs' }, logLevel: 'info',
  legalComments: 'eof', minify: true,
})
