'use strict'

// Works from a source checkout and from a release ZIP. Requires only Node and the Codex CLI.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const { createInterface } = require('node:readline/promises')

const home = path.resolve(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'))
const market = 'local-task-monitor'
const plugin = 'codex-progress@' + market
const {files, marketFile, pluginDir, payloadRoot, sha, prepare, checkRoot, clean} = require('./runtime.cjs')
const root = path.join(home, 'progress-share')
const source = path.join(root, pluginDir)
const manifest = path.join(payloadRoot, marketFile)
function findCli() {
  // Avoid interpolating paths into a shell. Resolve both the standalone CLI and its npm launcher.
  for (const raw of (process.env.PATH || '').split(path.delimiter)) {
    const dir = raw.replace(/^"|"$/g, '')
    if (!path.isAbsolute(dir)) continue
    const binary = path.join(dir, process.platform === 'win32' ? 'codex.exe' : 'codex')
    if (fs.existsSync(binary) && fs.statSync(binary).isFile()) return [binary]
    const npmCli = path.join(dir, 'node_modules', '@openai', 'codex', 'bin', 'codex.js')
    if (process.platform === 'win32' && fs.existsSync(npmCli)) return [process.execPath, npmCli]
  }
  throw Error('没有找到 Codex CLI。请先安装官方 CLI，重新打开终端，确认 codex --version 可用。')
}

let command
function codex(...args) {
  command ??= findCli()
  let text
  try {
    text = execFileSync(command[0], [...command.slice(1), 'plugin', ...args, '--json'], {
      cwd: home, encoding: 'utf8', windowsHide: true, stdio: ['ignore','pipe','pipe'],
      maxBuffer: 16 * 1024 * 1024, timeout: 60000,
    })
  } catch (error) {
    const line = String(error.stderr || '').trim().split(/\r?\n/).pop()
    throw Error('Codex CLI 执行失败。请确认 codex plugin --help 可用。\n' + (line || error.code || ''))
  }
  return JSON.parse(text)
}

function canonical(folder) {
  const full = path.toNamespacedPath(fs.existsSync(folder) ? fs.realpathSync.native(folder) : path.resolve(folder))
  return process.platform === 'win32' ? full.toLowerCase() : full
}

function registered() {
  const markets = codex('marketplace', 'list').marketplaces
  if (!Array.isArray(markets)) throw Error('无法读取插件市场列表。')
  const item = markets.find(m => m.name === market)
  if (!item) return false
  if (!item.root || canonical(item.root) !== canonical(root)) {
    throw Error('本机已有同名市场，未修改。请在原目录中更新或先从原目录卸载。\n' + (item.root || ''))
  }
  return true
}

function installed() {
  const items = codex('list', '--marketplace', market).installed
  if (!Array.isArray(items)) throw Error('无法确认已安装的插件。')
  return items
}

function verifyPackage() {
  const [major, minor] = process.versions.node.split('.').map(Number)
  if (major < 22 || (major === 22 && minor < 13) || !require('node:module').isBuiltin('node:sqlite')) {
    throw Error('需要支持 node:sqlite 的 Node.js 22.13 或更新版本。')
  }
  if (!fs.existsSync(manifest) || files.some(f => !fs.existsSync(path.join(payloadRoot, pluginDir, f)))) {
    throw Error('插件目录不完整。请先完整解压 ZIP，保留 .agents 和 plugins 目录。')
  }
  const pkg = JSON.parse(fs.readFileSync(manifest,'utf8'))
  if (pkg.name !== market || pkg.plugins?.length !== 1 ||
      pkg.plugins[0].source?.path !== './plugins/codex-progress' || pkg.plugins[0].name !== 'codex-progress') {
    throw Error('本地市场清单不匹配。')
  }
}

function install() {
  verifyPackage()
  const known = registered()
  prepare(root)
  if (!known && codex('marketplace','add',root).marketplaceName !== market) {
    throw Error('注册本地市场失败。')
  }
  const info = codex('add',plugin)
  if (info.pluginId !== plugin || !info.installedPath) throw Error('安装结果异常，请检查 Codex 插件列表。')
  for (const file of files) {
    if (sha(fs.readFileSync(path.join(source,file))) !== sha(fs.readFileSync(path.join(info.installedPath,file)))) {
      throw Error('安装校验失败 ' + file)
    }
  }
  const item = installed().find(p => p.pluginId === plugin)
  if (!item?.enabled) throw Error('插件未启用，请检查本机插件设置。')
  console.log('已安装任务进度与速度 ' + item.version + '。更新或卸载可再次解压原始发行包。')
  console.log('插件自带 task-progress Skill。可在新对话中说「用任务进度与速度跟踪这个任务」。')
  console.log('下一步请在 Codex 设置 → Hooks 审阅本插件，再新建本地对话。')
}

function uninstall() {
  const known = registered()
  if (!checkRoot(root) && known) throw Error('本地市场不属于此安装包，已保留。')
  if (known) {
    if (installed().some(p => p.pluginId === plugin)) codex('remove',plugin)
    const left = installed()
    if (left.some(p => p.pluginId === plugin)) throw Error('插件仍在安装列表，请检查 Codex 设置。')
    if (left.length) throw Error('该市场仍有其他插件。已保留市场和本地文件。')
    codex('marketplace','remove',market)
  }
  clean(root)
  console.log('已卸载本插件，其他配置保持不变。')
}

async function main() {
  let mode = process.argv[2]
  if (mode === 'menu' || mode === 'confirm-remove') {
    const input = createInterface({input:process.stdin,output:process.stdout})
    try {
      if (mode === 'menu') {
        console.log('任务进度与速度 · 本地安装\n安装只影响当前用户，插件数据留在本机。')
        mode = (await input.question('安装或更新独立插件？输入 Y 确认  ')).trim().toLowerCase() === 'y' ? 'install' : null
      } else {
        mode = (await input.question('卸载本插件？输入 Y 确认  ')).trim().toLowerCase() === 'y' ? 'uninstall' : null
      }
    } finally { input.close() }
    if (!mode) {console.log('已取消。'); return}
  }
  if (!['install','manual','uninstall'].includes(mode)) throw Error('用法  node setup.cjs menu | install | manual | uninstall')
  command = findCli()
  fs.mkdirSync(home, {recursive:true,mode:0o700})
  if (mode === 'uninstall') uninstall()
  else install()
}

main().catch(error => { console.error('操作未完成。' + error.message); process.exitCode = 1 })
