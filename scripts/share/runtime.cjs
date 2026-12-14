'use strict'

// Only copy the packaged marketplace and its nine runtime files. Never copy a Codex profile.
const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const marketFile = '.agents/plugins/marketplace.json'
const pluginDir = 'plugins/codex-progress'
const payloadRoot = path.basename(__dirname) === 'share' && path.basename(path.dirname(__dirname)) === 'scripts'
  ? path.resolve(__dirname, '../..') : __dirname
const files = ['plugin.json','mcp.json','assets/icon.svg','assets/icon-dark.svg','assets/logo.png',
  'hooks/hooks.json','dist/server.cjs','dist/hooks.cjs','dist/panel.html','skills/task-progress/SKILL.md']
const paths = [marketFile, ...files.map(f => pluginDir + '/' + f)]
const marker = '.codex-progress-share.json'
const sha = data => createHash('sha256').update(data).digest('hex')

// Finder-launched programs may not inherit the interactive shell's PATH.
// The native path is determined on the recipient's computer, never on the packaging host.
function macConfig(filename, data, node) {
  if (!['mcp.json','hooks/hooks.json'].includes(filename)) return data
  const config = JSON.parse(data.toString('utf8'))
  if (filename === 'mcp.json') config.mcpServers.progress.command = node
  else {
    const command = "'" + node.replace(/'/g, "'\\''") + "'"
    for (const list of Object.values(config.hooks)) {
      for (const group of list) for (const hook of group.hooks) {
        if (!hook.command.startsWith('node ')) throw Error('无法识别 Hooks 命令。')
        hook.command = command + hook.command.slice(4)
      }
    }
  }
  return Buffer.from(JSON.stringify(config, null, 2) + '\n')
}

function checkRoot(root) {
  const stat = fs.lstatSync(root, {throwIfNoEntry: false})
  if (!stat) return false
  const stamp = path.join(root, marker)
  if (!stat.isDirectory() || !fs.existsSync(stamp) || !fs.lstatSync(stamp).isFile()) {
    throw Error('目录由其他程序使用，已保留 ' + root)
  }
  const record = JSON.parse(fs.readFileSync(stamp,'utf8'))
  if (record.format !== 1) throw Error('本地分发目录版本未知，已保留。')
  for (const rel of paths) {
    let current = root
    const parts = rel.split('/')
    for (const [i, name] of parts.entries()) {
      current = path.join(current, name)
      const s = fs.lstatSync(current, {throwIfNoEntry:false})
      if (!s) break
      if (i < parts.length-1 ? !s.isDirectory() : !s.isFile() || sha(fs.readFileSync(current)) !== record.hashes[rel]) {
        throw Error('检测到本地文件有改动，请先备份并检查 ' + current)
      }
    }
  }
  return true
}

function prepare(root) {
  checkRoot(root)
  const contents = new Map()
  for (const rel of paths) {
    const bytes = fs.readFileSync(path.join(payloadRoot, rel))
    contents.set(rel, process.platform === 'darwin' && rel.startsWith(pluginDir + '/')
      ? macConfig(rel.slice(pluginDir.length+1), bytes, process.execPath) : bytes)
  }
  const hashes = Object.fromEntries([...contents].map(([rel, bytes]) => [rel, sha(bytes)]))
  fs.mkdirSync(root, {recursive:true, mode:0o700})
  for (const [rel,bytes] of contents) {
    const dest = path.join(root, rel)
    fs.mkdirSync(path.dirname(dest), {recursive:true, mode:0o700})
    fs.writeFileSync(dest, bytes)
  }
  fs.writeFileSync(path.join(root, marker), JSON.stringify({format:1,hashes}))
}

function clean(root) {
  if (!checkRoot(root)) return
  const dirs = new Set()
  for (const rel of paths) {
    const file = path.join(root, rel)
    if (fs.existsSync(file)) fs.unlinkSync(file)
    for (let d = path.dirname(file); d !== root; d = path.dirname(d)) dirs.add(d)
  }
  fs.unlinkSync(path.join(root,marker))
  for (const dir of [...dirs].sort((a,b) => b.length-a.length).concat(root)) {
    if (fs.existsSync(dir) && !fs.readdirSync(dir).length) fs.rmdirSync(dir)
  }
}

module.exports = {files, marketFile, pluginDir, payloadRoot, sha, prepare, checkRoot, clean, macConfig}
