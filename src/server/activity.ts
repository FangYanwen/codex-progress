import { activeJob, maxWaitMs, waitAfterMs, type Job, type Operation } from '../shared/activity'
import type { Task } from '../shared/types'

// These objects live only on a verified thread's in-memory transcript cursor.
// Never keep a command, path, patch, argument, result or event body in state.
type Fields = Record<string, unknown>
type Signal = { job: Job; saved?: boolean }
const fields = (v: unknown): Fields => v && typeof v === 'object' ? v as Fields : {}
const str = (v: unknown) => typeof v === 'string' ? v : ''
const style = /\.(?:css|less|scss|sass|styl|wxss|acss|qss|pcss|svelte\.css)$/i
const image = /\.(?:svg|webp|png|jpg|jpeg|avif|gif|ico)$/i
const fileJob = (path: string): Job =>
  style.test(path) ? 'design' : image.test(path) ? 'media'
    : /\.sql$/i.test(path) ? 'sql'
    : /(?:^|[\\/])(?:\.github[\\/]workflows[\\/][^\\/]+|\.gitlab-ci)\.ya?ml$/i.test(path) ? 'ci'
    : /(?:\.(?:jsonc?|toml|yaml|yml|ini|conf)|(?:^|[\\/])\.env(?:\.[\w-]+)?)$/i.test(path) ? 'config'
    : /\.(?:md|mdx|rst|txt|adoc)$/i.test(path) ? 'write'
    : /\.(?:js|ts|mjs|cjs|tsx|jsx|java|kt|py|go|vue|wxml|html|rs|swift|cs|c|cpp|php|rb)$/i.test(path) ? 'code' : 'save'

function edit(changes: unknown): Signal | undefined {
  const entries = Array.isArray(changes) ? changes : Object.values(fields(changes))
  if (entries.length && entries.every(e => {
    const f = fields(e)
    return /^(delete|remove)$/i.test(str(f.type ?? fields(f.kind).type ?? f.kind))
  })) return {job:'clean'}
  const paths = Array.isArray(changes) ? changes.map(x => str(fields(x).path)).filter(Boolean) : Object.keys(fields(changes))
  if (!paths.length) return
  const kinds = new Set(paths.map(fileJob))
  const job = kinds.size === 1 ? fileJob(paths[0]) : 'save'
  return { job, saved: true }
}

// Only the executable token and the entry script's basename convey intent.
// In particular, never classify the text passed to -c, -e or stdin.
function commandHead(raw: string) {
  let cmd = raw.trim().replace(/^(?:cd|set-location)\s+[^;&|]+(?:&&|;)\s*/i,'')
    .replace(/^(?:(?:\$\w+\s*=\s*)?\(\s*|\$\w+\s*=\s*)/, '')
  const invoked = /^&\s*/.test(cmd)
  cmd = cmd.replace(/^&\s*/, '')
  const first = /^(?:"([^"]+)"|'([^']+)'|([^\s;&|]+))(?=\s|$)/.exec(cmd)
  if (!first || (!invoked && !first[3] && !/[\\/]/.test(first[0]))) return cmd
  const exe = (first[1] ?? first[2] ?? first[3]).split(/[\\/]/).pop()!.replace(/\.(?:exe|cmd|bat)$/i,'')
  if (!/^[\w.-]+$/.test(exe)) return cmd
  return (exe + cmd.slice(first[0].length))
    .replace(/^git\s+(?:(?:-C|-c)\s+(?:"[^"]*"|'[^']*'|[^\s]+)\s+|--no-pager\s+)+/, 'git ')
    .replace(/^(yarn|npm|pnpm)\s+(?:(?:workspace|--workspace|-w|--filter|-F)\s+\S+\s+|--(?:workspace|filter)=\S+\s+)+/i, '$1 ')
    .replace(/^(?:npx|pnpm\s+(?:exec|dlx)|bunx)\s+(?:--yes\s+|-y\s+)?/i, '')
}

function entryJob(head: string): Job | undefined {
  const match = /^(?:node|python3?|ruby|deno\s+run|tsx|ts-node)\s+(?:(?:-B|-u|--no-warnings|--disable-warning=\S+)\s+)*(?:"([^"]+)"|'([^']+)'|([^\s'"]+))/i.exec(head)
  if (!match) return
  const entry = (match[1] ?? match[2] ?? match[3]).split(/[\\/]/).pop()!
  if (!/\.(?:[cm]?[jt]s|py|rb)$/i.test(entry)) return
  const tokens = entry.toLowerCase().split(/[_.-]/)
  if (tokens.some(v => /^(?:test|tests|spec|lint|typecheck|check|pytest|e2e)$/.test(v))) return 'test'
  if (tokens.some(v => /^(?:preview|screenshot|screen|browser|playwright)$/.test(v))) return 'preview'
  if (tokens.some(v => /^(?:build|compile|bundle|package|pack)$/.test(v))) return 'build'
  if (tokens.some(v => /^(?:analyse|analyze|analysis|statistics|stats|aggregate)$/.test(v))) return 'data'
  if (tokens.some(v => /^(?:benchmark|bench|profile|perf)$/.test(v))) return 'perf'
  if (tokens.some(v => /^(?:migrate|migration|backfill)$/.test(v))) return 'migrate'
  if (tokens.some(v => /^(?:chart|plot|charts)$/.test(v))) return 'charts'
}

// Match command heads only. Quoted material, scripts piped on stdin and
// arbitrary source text are not a description of what a command does.
function commandSignal(value: unknown, parsed: unknown): Signal | undefined {
  let line = str(value)
  if (Array.isArray(value)) {
    const exe = str(value[0]).split(/[\\/]/).pop()?.replace(/\.exe$/i, '') ?? ''
    const shell = /^(?:pwsh|powershell|bash|zsh|sh|cmd|fish)$/i.test(exe)
    const idx = shell ? value.findIndex(v => /^(?:-command|-c|-lc|\/c)$/i.test(str(v))) : -1
    line = idx >= 0 ? str(value[idx+1]) : [exe, ...value.slice(1,8).map(str)].join(' ')
  }
  if (line.length > 32768) return
  // A here-string can contain arbitrary lines, including pasted commands.
  if (/^\s*cat\s*<<-?\s*['"]?\w+/.test(line)) return
  const safe = line.split(/@['"]\r?\n|<<-?\s*['"]?\w+/, 1)[0]
  // Stop at the first multi-line quoted body. Do not treat its text as a
  // command, even if a nested line looks like a file edit.
  const lines: string[] = []
  for (const raw of safe.split(/\r?\n/, 80)) {
    if (/^\s*(?:#|\/\/)/.test(raw)) continue
    if (raw.includes('<#') || /['"]/.test(raw.replace(/\\.|"(?:[^"\\]|\\.)*"|'[^']*'/g, ''))) break
    lines.push(raw)
  }
  lines.reverse()
  for (const raw of lines) {
    const cmd = commandHead(raw)
    if (!cmd || /^(?:#|\/\/|\$|(?:set-location|cd|export|set(?!-)|echo|write-output|write-host)\b)/i.test(cmd)) continue
    const head = cmd.split(/[;&|]/,1)[0].slice(0,1024).trim()
    if (!head || /(?:^|\s)-(?:whatif|dry-run)\b|--dry-run\b|^test\s+-[a-z]\b/i.test(head)) continue
    const job = entryJob(head)
    if (job) return {job}
    if (/^(?:gh\s+(?:workflow|run)\s+(?:run|rerun|view|watch|list|cancel)|gitlab-runner|act\s+-j)\b/i.test(head)) return {job:'ci'}
    if (/^(?:journalctl|logcat|adb\s+logcat|docker\s+(?:compose\s+)?logs|kubectl\s+logs|(?:tail|Get-Content)\s+.*\.log\b)/i.test(head)) return {job:'logs'}
    if (/^(?:prisma\s+(?:migrate|db push)|alembic\s+(?:upgrade|downgrade)|knex\s+migrate|pg_dump|mysqldump|flyway\s+migrate)\b/i.test(head)) return {job:'migrate'}
    if (/^(?:codex\s+plugin\s+(?:add|remove|install|update)|winget\s+(?:upgrade|install)|brew\s+(?:install|upgrade))\b/i.test(head)) return {job:'install'}
    if (/^(?:miniprogram-ci|wechat-devtools|wx-devtools)\b/i.test(head)) return {job:'mini'}
    if (/^(?:node|npm|yarn|pnpm|bun|python3?|go|java|rustc|cargo)\s+(?:-v|--version|version)$/i.test(head) ||
        /^(?:npm|yarn|pnpm|bun)\s+(?:run\s+)?(?:dev|start|serve)(?:[:\s]|$)|^vite(?:\s+dev)?$/i.test(head)) return {job:'terminal'}
    if (/^(?:get-content|type|cat|head|tail|less|more|bat|sed\s+-n|\[io\.file\]::readall(?:text|lines))\b/i.test(head)) return {job:'read'}
    if (/^(?:rg|grep|git\s+grep|find|fd|select-string|get-childitem|ls|dir|where(?:\.exe)?|tree)\b/i.test(head)) return {job:'search'}
    if (/^(?:git\s+(?:diff|show)|gh\s+pr\s+(?:view|diff|review))\b/i.test(head)) return {job:'review'}
    if (/^(?:git|gh)\s+(?:log|status|commit|branch|merge|add|pull|push|fetch|checkout|restore|switch|pr|rebase|stash|tag|clone)\b/i.test(head)) return {job:'git'}
    if (/^(?:npm|pnpm|yarn|bun|pip3?|uv|cargo)\s+(?:ci|i|install|add|sync|update)\b/i.test(head)) return {job:'config'}
    if (/^(?:(?:npx|pnpm exec)\s+)?(?:playwright\s+(?:open|screenshot|show-report)|ego-browser\s+(?:nodejs|open|snapshot|screenshot|click|goto|navigate|eval|fill)|(?:chrome|msedge|firefox)(?:\.exe)?|(?:open|start-process)\s+https?:\/\/\w+)\b/i.test(head)) return {job:'preview'}
    if (/^(?:adb|xcrun\s+(?:simctl|devicectl))\b/i.test(head)) return {job:'mobile'}
    if (/^(?:(?:npx|npm|yarn|pnpm|bun|cargo|go|dotnet|mvn|python3?|node|gradlew?)\s+(?:run\s+|-m\s+|exec\s+)?)?(?:test|--test|jest|pytest|vitest|playwright\s+test|mocha|unittest|typecheck|lint|eslint|vue-tsc|tsc\s+--noEmit)\b/i.test(head)) return {job:'test'}
    if (/^(?:(?:npm|pnpm|yarn|bun|cargo|go|dotnet|vite|gradlew?|mvn|docker|npx\s+vite)\s+(?:run\s+)?)?(?:build|bundle|compile|package|assemble\w*|make|xcodebuild)\b/i.test(head)) return {job:'build'}
    if (/^(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?(?:release|publish)\b|^gh\s+release\s+(?:create|upload)\b/i.test(head)) return {job:'publish'}
    if (/^(?:(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?deploy|kubectl\s+(?:apply|rollout)|docker\s+compose\s+up|systemctl\s+restart)\b/i.test(head)) return {job:'deploy'}
    if (/^(?:curl|invoke-restmethod|invoke-webrequest|httpie|wget)\b/i.test(head)) return {job:'api'}
    if (/^(?:sqlite3?|mysql|psql|redis-cli|mongosh)\b/i.test(head)) return {job:'sql'}
    if (/^(?:ffmpeg|magick|convert|cwebp|inkscape)\b/i.test(head)) return {job:'media'}
    if (/^(?:set-content|add-content|out-file|copy-item|move-item|touch|cp|mv)\s/i.test(head)) {
      const target = /^(?:set-content|add-content|out-file|touch)\s+(?:(?:-literalpath|-path|-filepath)\s+)?(?:"([^"]+)"|'([^']+)'|([^\s'"]+))/i.exec(head)
      const path = target?.[1] ?? target?.[2] ?? target?.[3]
      return { job:path ? fileJob(path) : 'save', saved:true }
    }
    if (/^(?:remove-item|rm|unlink|del)\s/i.test(head)) return {job:'clean'}
    if (/^(?:gdb|lldb)\b/i.test(head)) return {job:'debug'}
    if (/^tsc(?:\s|$)/i.test(head)) return {job:/\s--noEmit\b/i.test(head)?'test':'build'}
    if (/^(?:lighthouse|hyperfine|perf)\b/i.test(head)) return {job:'perf'}
    // Do not scan into bodies of string literals in inlined scripts.
    if (/^(?:node|python3?|ruby|deno|bash|sh|pwsh)(?:\.exe)?\s/i.test(head)) break
  }
  if (Array.isArray(parsed)) {
    const type = str(fields(parsed.at(-1)).type).toLowerCase()
    if (type === 'read') return {job:'read'}
    if (type === 'search' || type === 'list_files') return {job:'search'}
  }
}

function mcpSignal(item: Fields): Signal | undefined {
  const invocation = fields(item.invocation)
  const tool = str(item.tool ?? invocation.tool).toLowerCase()
  const server = str(item.server ?? invocation.server).toLowerCase()
  if (/progress/.test(server) || /^(?:progress_|open_in_codex|codex_apps_)/.test(tool)) return
  const name = server + '_' + tool
  if (/figma|mastergo/.test(name)) {
    if (/export_(?:image|assets?|slices?)|download_(?:image|assets?)/.test(tool)) return {job:'slice'}
    if (/dsl|measure|inspect|specs?|get_(?:design|node|styles?)/.test(tool)) return {job:'spec'}
  }
  if (/apifox|swagger|openapi/.test(name) && /get_api|details?|schema|spec|definition|list_apis?|read_doc/.test(tool)) return {job:'contract'}
  if (/(?:browser|chrome|playwright|puppeteer|webkit)/.test(name) && /network|request_log|response_headers/.test(tool)) return {job:'network'}
  if (/^(?:read_logs?|get_logs?|list_logs?|tail_logs?|list_console_messages)$/.test(tool)) return {job:'logs'}
  if (/^(?:web_search|search_web|search_engine)$/.test(tool)) return {job:'web'}
  if (/(?:browser|chrome|playwright|puppeteer|webkit)/.test(name) && /navigate|screenshot|snapshot|click|preview|open|inspect|resize|evaluate/.test(tool)) return {job:'preview'}
  if (/figma|mastergo/.test(name) && /node|design|component|screenshot/.test(tool)) return {job:'design'}
  if (/^(?:read_file|read_text_file|get_file_contents|read_multiple_files)$/.test(tool)) return {job:'read'}
  if (/^(?:search_files|list_directory|search_code|find_files|grep)$/.test(tool)) return {job:'search'}
  if (/^(?:query|execute_sql|list_tables|describe_table|run_query)$/.test(tool)) return {job:'sql'}
  if (/^(?:write_file|edit_file|apply_patch|move_file)$/.test(tool)) return {job:'save',saved:true}
  if (/^(?:run_tests|test_run|execute_tests)$/.test(tool)) return {job:'test'}
  if (/^(?:send_request|http_request|fetch_url)$/.test(tool)) return {job:'api'}
}

export class ActivityTrace {
  private readonly running = new Map<string, {at:number; job:'wait'|'toolWait'; wrapper:boolean}>()
  private last?: Operation
  private started = 0

  // Some desktop versions only emit CommandExecution on completion.
  // Pair IDs without retaining inputs. A wrapper may include many non-shell
  // tools, so only a clear shell call warrants the "command" label.
  wire(prefix: string, at: number) {
    const kind = /"payload":\{"type":"((?:custom_tool|function)_call(?:_output)?)"/.exec(prefix)?.[1]
    const id = /"call_id":"([\w.:-]{1,160})"/.exec(prefix)?.[1]
    if (!kind || !id) return
    if (kind.endsWith('_output')) {
      const task = this.running.get(id)
      this.end(id)
      // A yielded execution is still outstanding. Match only the host's
      // leading status header, never content printed after "Output:".
      if (task?.wrapper) {
        const cell = /"output":"Script running with cell ID (\d{1,20})\\nWall time [\d.]+ seconds\\nOutput:/.exec(prefix)?.[1]
        if (cell && at - task.at < maxWaitMs) this.begin('@'+cell,task.at,task.job,true)
      }
      return
    }
    const name = /"name":"(\w+)"/.exec(prefix)?.[1]
    if (!name) return
    if (name === 'wait') {
      const cell = /"arguments":"\{[^}]{0,220}?\\"cell_id\\"\s*:\s*\\"(\d{1,20})\\"/.exec(prefix)?.[1]
      const pending = cell ? this.running.get('@'+cell) : undefined
      if (cell) this.end('@'+cell)
      this.begin(id, pending?.at ?? at, pending?.job ?? 'toolWait',true)
    } else if (name === 'exec') {
      const shell = /"input":"\s*(?:(?:const|let)\s+\w+\s*=\s*|text\(\s*)?(?:await\s+)?tools\.(?:exec_command|write_stdin)\s*\(/.test(prefix)
      this.begin(id,at,shell?'wait':'toolWait',true)
    } else if (/^(?:exec_command|shell_command|shell|write_stdin)$/.test(name)) this.begin(id,at)
  }
  begin(id: unknown, at: number, job: 'wait' | 'toolWait' = 'wait', wrapper = false) {
    const key = str(id)
    if (!key || key.length > 160 || !Number.isFinite(at)) return
    const prior = this.running.get(key)
    if (prior) {
      if (job === 'wait') prior.job = job
      return
    }
    if (this.running.size >= 16) this.running.delete(this.running.keys().next().value!)
    this.running.set(key, {at,job,wrapper})
  }
  end(id: unknown) {
    this.running.delete(str(id))
  }
  event(p: Fields, at: number) {
    if (!Number.isFinite(at)) return
    const raw = fields(p.item)
    const type = str(p.type)
    const item = type.startsWith('item_') ? raw : p
    const kind = str(item.type).replace(/_/g,'').toLowerCase()
    const id = item.id ?? item.call_id
    let start = Number.isSafeInteger(p.started_at_ms) && Number(p.started_at_ms) > 0 ? Number(p.started_at_ms) : at
    if (type === 'item_started' && item.status === 'declined') return
    if (type === 'item_started' && kind === 'mcptoolcall') {
      if (mcpSignal(item)) this.begin(id, start, 'toolWait')
      return
    }
    if (type === 'exec_command_begin' || (type === 'item_started' && kind === 'commandexecution')) {
      this.begin(id, start)
      return
    }
    if (type !== 'item_completed' && type !== 'exec_command_end' && type !== 'patch_apply_end') return
    const status = str(item.status).toLowerCase()
    const ok = status === 'completed' || status === 'success' || status === 'succeeded'
    const failed = status === 'failed' || status === 'error' || item.success === false
    let signal: Signal | undefined
    if (kind === 'commandexecution' || kind === 'execcommandend') {
      const began = this.running.get(str(id))
      this.end(id)
      if (status === 'declined' || status === 'cancelled' || status === 'interrupted') return
      if (began) start = began.at
      signal = commandSignal(item.command, item.parsed_cmd)
      if (failed || typeof item.exit_code === 'number' && item.exit_code !== 0) {
        // rg/grep return 1 for a successful search with no matches.
        if (signal?.job !== 'search' || item.exit_code !== 1) signal = {job:'debug'}
      } else if (item.exit_code !== 0 && (!ok || signal?.saved)) return
      // An opaque shell command supersedes a previous guess, not the step.
      if (!signal && this.last && at >= this.last.at) this.last = undefined
    } else if (kind === 'filechange' || kind === 'patchapplyend') {
      if (failed) signal = {job:'debug'}
      else if (ok || item.success === true) signal = edit(item.changes)
    } else if (kind === 'mcptoolcall') {
      const began = this.running.get(str(id))
      this.end(id)
      if (began) start = began.at
      signal = mcpSignal(item)
      if (signal && (failed || fields(item.result).isError || fields(item.result).is_error || item.error)) signal = {job:'debug'}
      else if (!ok) return
    } else if (kind === 'imageview') {
      const preview = /preview|screen.?shot|浏览器|预览|截图|截屏/i.test(str(item.path))
      signal = {job:preview ? 'preview' : 'media'}
    } else if (kind === 'websearch' || kind === 'websearchcall') signal = {job:'web'}
    else if (kind === 'browsertoolcall' || kind === 'browseraction') signal = {job:'preview'}
    if (!signal || (this.last && at < this.last.at)) return
    this.last = { ...signal, at }
    this.started = Math.min(start, at)
  }
  view(task: Task, now: number): Operation | null {
    if (task.endedAt || task.steps.filter(s => s.status === 'in_progress').length !== 1 ||
        task.steps.some(s => ['blocked','failed','interrupted'].includes(s.status))) return null
    const since = Math.max(task.startedAt,task.updatedAt)
    let wait: Operation | undefined
    for (const [id, {at,job}] of this.running) {
      if (at < since || now-at >= maxWaitMs) this.running.delete(id)
      else if (now-at >= waitAfterMs && (!wait || job === 'wait')) wait = {job, at}
    }
    const recent = this.started >= since && this.last && activeJob(this.last, now) ? this.last : null
    if (recent?.job === 'debug' && (!wait || recent.at >= wait.at)) return recent
    return wait ?? recent
  }
}
