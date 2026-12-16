import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve, basename } from 'node:path'
import { randomBytes, createHash } from 'node:crypto'
import { studioPreferences, isPet, type PetPreferences } from '../shared/pets'
import { defaults, type Release, type Settings, type Usage, emptyMetrics, type Readings, type Snapshot } from '../shared/types'

export interface State extends Snapshot {
  readings?: Readings
  hookUsage?: Usage
  hookRequests?: number
  turn?: string
  taskTurn?: string
  retiredTurns?: string[]
  replacedTasks?: string[]
  requestTurnAt?: number
  sequential?: boolean
  attempted?: boolean
  request?: { key: string; start: number }
  recentKeys?: string[]
  transcript?: string
  hooksAt?: number
  stopped?: boolean
}

const managedRoot = resolve(__dirname, '../../../../../..')
const cached = basename(resolve(__dirname, '../../../..')) === 'cache'
  && basename(resolve(__dirname, '../../../../..')) === 'plugins'
export const codexHome = cached ? managedRoot : resolve(process.env.CODEX_HOME || join(homedir(), '.codex'))
// Codex gives the bundled MCP service and its command hooks the same writable directory.
const dataPath = process.env.PLUGIN_DATA || join(codexHome, 'codex-progress')
const day = 86400000
const hash = (id: string) => createHash('sha256').update(id).digest('hex')
export const safeId = (id: unknown): id is string =>
  typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id)

export class Store {
  private db: DatabaseSync
  constructor() {
    mkdirSync(dataPath, { recursive: true, mode: 0o700 })
    this.db = new DatabaseSync(join(dataPath, 'progress.sqlite'))
    this.db.exec('PRAGMA busy_timeout=650; PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;')
    this.db.exec(
      'CREATE TABLE IF NOT EXISTS threads (id TEXT PRIMARY KEY, updated INTEGER NOT NULL, state TEXT NOT NULL);' +
      'CREATE TABLE IF NOT EXISTS panels (ticket TEXT PRIMARY KEY, thread TEXT NOT NULL, seen INTEGER NOT NULL, visible INTEGER NOT NULL);' +
      'CREATE INDEX IF NOT EXISTS panels_thread ON panels(thread,seen);' +
      'CREATE TABLE IF NOT EXISTS prefs (id INTEGER PRIMARY KEY, settings TEXT, release TEXT, checked INTEGER DEFAULT 0);' +
      'INSERT OR IGNORE INTO prefs(id) VALUES(1);' +
      'CREATE TABLE IF NOT EXISTS maintenance (id INTEGER PRIMARY KEY, last INTEGER NOT NULL);'
    )
    const now = Date.now()
    if (this.db.prepare('INSERT INTO maintenance VALUES(1,?) ON CONFLICT(id) DO UPDATE SET last=excluded.last WHERE last<?')
      .run(now, now - 3600000).changes) {
      this.purge()
      this.db.prepare('DELETE FROM panels WHERE seen<?').run(now - 86400000)
    }
  }
  close() { this.db.close() }

  settings(): Settings {
    const row = this.db.prepare('SELECT settings FROM prefs WHERE id=1').get()
    // Only the MCP settings handler writes this row, after schema validation.
    // Keep the per-request hook process free of UI and validation libraries.
    try {
      const saved = row?.settings ? JSON.parse(String(row.settings)) : {}
      return { ...defaults, ...saved, pets:studioPreferences(saved.pets) }
    }
    catch { return { ...defaults } }
  }
  configure(patch: Partial<Settings>, petPatch?: Partial<PetPreferences>) {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const old = this.settings()
      const next = { ...old, ...patch }
      if (petPatch) next.pets = { ...old.pets, ...petPatch }
      // Retain keys that only v1.3 understands without sending them back to the UI.
      const raw = this.db.prepare('SELECT settings FROM prefs WHERE id=1').get()?.settings
      let previous: Record<string, unknown> = {}
      try { previous = JSON.parse(String(raw ?? '{}'))?.pets ?? {} } catch { /* replace invalid settings */ }
      this.db.prepare('UPDATE prefs SET settings=? WHERE id=1')
        .run(JSON.stringify({ ...next, pets:{...previous,...next.pets} }))
      if (next.days < old.days) this.purge()
      this.db.exec('COMMIT')
      return next
    } catch (e) { this.db.exec('ROLLBACK'); throw e }
  }
  private purge() {
    const limit = Date.now() - this.settings().days * day
    this.db.prepare('DELETE FROM threads WHERE updated<?').run(limit)
    // Active threads can still contain old samples.
    for (const row of this.db.prepare('SELECT id,state FROM threads').all()) {
      const id = String(row.id)
      const raw = row.state
      const next = JSON.stringify(this.read(id))
      if (raw && raw !== next) this.db.prepare('UPDATE threads SET state=? WHERE id=? AND state=?').run(next,id,raw)
    }
  }
  healthy() { return !!this.db.prepare('SELECT 1 FROM prefs WHERE id=1').get() }
  release(): Release | undefined {
    const raw = this.db.prepare('SELECT release FROM prefs WHERE id=1').get()?.release
    return raw ? JSON.parse(String(raw)) : undefined
  }
  reserveDaily() {
    const now = Date.now()
    return !!this.db.prepare("UPDATE prefs SET checked=? WHERE id=1 AND json_extract(settings,'$.daily')=1 AND checked<=?")
      .run(now, now-day).changes
  }
  saveRelease(release: Release) {
    this.db.prepare('UPDATE prefs SET release=?,checked=? WHERE id=1 AND checked<=?')
      .run(JSON.stringify(release),release.at,release.at)
  }
  read(thread: string, settings = this.settings()): State {
    const row = this.db.prepare('SELECT state FROM threads WHERE id=?').get(thread)
    const state: State = row ? JSON.parse(String(row.state)) : { revision: 0, metrics: emptyMetrics() }
    if (state.task?.assignedPet != null && !isPet(state.task.assignedPet)) delete state.task.assignedPet
    const cutoff = Date.now() - settings.days * day
    if (state.readings) {
      const r = state.readings
      if (r.answer && r.answer.at < cutoff) delete r.answer
      if (r.delay && r.delay.at < cutoff) delete r.delay
      if (r.bodies) r.bodies = r.bodies.filter(b => b.at >= cutoff)
      if (r.rejectedAt && r.rejectedAt < cutoff) { delete r.rejectedAt; delete r.rejectReason }
    }
    if (state.task && state.task.updatedAt < cutoff) {
      delete state.task
      delete state.overhead
      delete state.sequential
      delete state.replacedTasks
    }
    if (state.metrics.answer && state.metrics.answer.at < cutoff) delete state.metrics.answer
    state.metrics.history = state.metrics.history.filter(s => s.at >= cutoff)
    return state
  }

  // Read/modify/write is one transaction even when hooks and the MCP client run in separate processes.
  change(thread: string, mutate: (state: State) => void | false | 'counters'): State {
    if (!safeId(thread)) throw Error('会话标识无效')
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const state = this.read(thread)
      const write = mutate(state)
      // A retry or inspection may update numeric counters, never the task or its retention.
      if (write === 'counters') {
        this.db.prepare("UPDATE threads SET state=json_set(state,'$.overhead',json(?)) WHERE id=?")
          .run(JSON.stringify(state.overhead), thread)
      } else if (write !== false) {
        this.db.prepare('INSERT INTO threads VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET updated=excluded.updated,state=excluded.state')
          .run(thread, Date.now(), JSON.stringify(state))
      }
      this.db.exec('COMMIT')
      return state
    } catch (error) {
      this.db.exec('ROLLBACK')
      throw error
    }
  }
  issue(thread: string) {
    const ticket = randomBytes(32).toString('hex')
    this.db.prepare('INSERT INTO panels VALUES(?,?,?,0)').run(hash(ticket), thread, Date.now())
    return ticket
  }
  identify(ticket: string, hostThread?: string) {
    const row = this.db.prepare('SELECT thread FROM panels WHERE ticket=? AND seen>?').get(hash(ticket), Date.now()-86400000)
    if (!row || (hostThread && row.thread !== hostThread)) return
    return String(row.thread)
  }
  heartbeat(ticket: string, visible: boolean) {
    const now = Date.now()
    this.db.prepare('UPDATE panels SET seen=?, visible=? WHERE ticket=? AND (visible<>? OR seen<=?)')
      .run(now, Number(visible), hash(ticket), Number(visible), now-1500)
  }
  visible(thread: string, interval = this.settings().interval) {
    const lease = Math.max(4200, interval * 2000 + 1000)
    return !!this.db.prepare('SELECT 1 FROM panels WHERE thread=? AND visible=1 AND seen>=? LIMIT 1').get(thread, Date.now()-lease)
  }
}
