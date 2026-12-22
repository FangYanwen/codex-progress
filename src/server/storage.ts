import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve, basename } from 'node:path'
import { randomBytes, createHash } from 'node:crypto'
import { studioPreferences, isPet, type PetPreferences } from '../shared/pets'
import { defaults, launchWindowMs, type Release, type Settings, type Usage, emptyMetrics, type Readings, type Snapshot } from '../shared/types'
import { desktopPanel } from './panelTab'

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
const visibilityLease = (interval: number) => Math.max(4200, interval * 2000 + 1000)
const hash = (id: string) => createHash('sha256').update(id).digest('hex')
export const safeId = (id: unknown): id is string =>
  typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id)

export class Store {
  private db: DatabaseSync
  constructor() {
    mkdirSync(dataPath, { recursive: true, mode: 0o700 })
    this.db = new DatabaseSync(join(dataPath, 'progress.sqlite'))
    this.db.exec('PRAGMA busy_timeout=650')
    try {
      this.db.exec('PRAGMA journal_mode=WAL')
    } catch (error) {
      // Two cold starts can race to promote a shared lock. SQLite skips its
      // busy handler in that case. Wait for the other writer before retrying.
      if ((error as {errcode?: number}).errcode !== 5) throw error
      this.db.exec('BEGIN IMMEDIATE; COMMIT; PRAGMA journal_mode=WAL')
    }
    this.db.exec('PRAGMA synchronous=NORMAL')
    this.db.exec(
      'CREATE TABLE IF NOT EXISTS threads (id TEXT PRIMARY KEY, updated INTEGER NOT NULL, state TEXT NOT NULL);' +
      'CREATE TABLE IF NOT EXISTS panels (ticket TEXT PRIMARY KEY, thread TEXT NOT NULL, seen INTEGER NOT NULL, visible INTEGER NOT NULL);' +
      'CREATE INDEX IF NOT EXISTS panels_thread ON panels(thread,seen);' +
      'CREATE TABLE IF NOT EXISTS prefs (id INTEGER PRIMARY KEY, settings TEXT, release TEXT, checked INTEGER DEFAULT 0);' +
      'INSERT OR IGNORE INTO prefs(id) VALUES(1);' +
      'CREATE TABLE IF NOT EXISTS maintenance (id INTEGER PRIMARY KEY, last INTEGER NOT NULL);'
    )
    const now = Date.now()
    // A null ticket reserves the one automatic open before the model calls progress_open.
    // Import previous releases' live tickets once, without changing tasks or preferences.
    if (!this.db.prepare("SELECT 1 FROM sqlite_schema WHERE name='panel_bindings'").get()) {
      this.transaction(() => {
        this.db.exec(`CREATE TABLE IF NOT EXISTS panel_bindings (
          thread TEXT PRIMARY KEY, ticket TEXT, instance TEXT, pending TEXT, updated INTEGER NOT NULL)`)
        this.db.prepare(`INSERT OR IGNORE INTO panel_bindings(thread,ticket,updated)
          SELECT thread,ticket,seen FROM panels WHERE seen>?
          ORDER BY visible DESC, seen DESC, rowid DESC`).run(now-day)
      })
    }
    if (this.db.prepare('INSERT INTO maintenance VALUES(1,?) ON CONFLICT(id) DO UPDATE SET last=excluded.last WHERE last<?')
      .run(now, now - 3600000).changes) {
      this.purge()
      this.db.prepare('DELETE FROM panels WHERE seen<?').run(now - day)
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
    return this.transaction(() => {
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
      return next
    })
  }
  private purge() {
    const limit = Date.now() - this.settings().days * day
    this.db.prepare('DELETE FROM threads WHERE updated<?').run(limit)
    this.db.prepare(`DELETE FROM panel_bindings WHERE updated<? AND thread NOT IN (SELECT id FROM threads)
      AND NOT EXISTS (SELECT 1 FROM panels WHERE panels.ticket=panel_bindings.ticket AND seen>=?)`).run(limit,limit)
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

  private transaction<T>(run: () => T): T {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const result = run()
      this.db.exec('COMMIT')
      return result
    } catch (error) {
      this.db.exec('ROLLBACK')
      throw error
    }
  }
  // Read/modify/write is one transaction even when hooks and the MCP client run in separate processes.
  change(thread: string, mutate: (state: State) => void | false | 'counters'): State {
    if (!safeId(thread)) throw Error('会话标识无效')
    return this.transaction(() => {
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
      return state
    })
  }
  panelKnown(thread: string) {
    const binding = this.db.prepare('SELECT instance,pending,updated FROM panel_bindings WHERE thread=?').get(thread)
    // Protect the interval between the one-shot grant and the first view read.
    // A connected view can be closed immediately. Never age out a hidden view.
    if (binding && (binding.instance === null || binding.pending !== null) &&
        Date.now() - Number(binding.updated) < 7500) return true
    return desktopPanel(codexHome, thread) ?? !!binding
  }
  // Both reservation and ticket issuance run inside change(), never between transactions.
  reservePanel(thread: string) {
    if (this.panelKnown(thread)) return false
    // The previous tab is gone. Retire its identity atomically with the new
    // reservation so a late heartbeat or close cannot claim the new view.
    this.db.prepare(`INSERT INTO panel_bindings(thread,updated) VALUES(?,?)
      ON CONFLICT(thread) DO UPDATE SET ticket=NULL,instance=NULL,pending=NULL,updated=excluded.updated`)
      .run(thread, Date.now())
    return true
  }
  issue(thread: string) {
    const ticket = randomBytes(32).toString('hex')
    const key = hash(ticket), now = Date.now()
    this.db.prepare('INSERT INTO panels VALUES(?,?,?,0)').run(key, thread, now)
    // Keep servicing the current panel until the new view actually connects.
    this.db.prepare(`INSERT INTO panel_bindings(thread,ticket,updated) VALUES(?,?,?)
      ON CONFLICT(thread) DO UPDATE SET ticket=coalesce(ticket,excluded.ticket),
      pending=CASE WHEN ticket IS NOT NULL THEN excluded.ticket END, updated=excluded.updated`).run(thread,key,now)
    return ticket
  }
  // Inline history must never start a poller or reopen a previously shown tab.
  // Reserve the current ticket until the first fullscreen read consumes it.
  claimInline(thread: string, ticket: string) {
    if (desktopPanel(codexHome,thread) === true) return false
    const now = Date.now()
    return !!this.db.prepare(`UPDATE panel_bindings SET pending=ticket,updated=?
      WHERE thread=? AND ticket=? AND instance IS NULL AND pending IS NULL AND updated>=?
      AND EXISTS (SELECT 1 FROM threads t WHERE t.id=panel_bindings.thread
        AND json_extract(t.state,'$.task.startedAt')<=panel_bindings.updated
        AND json_extract(t.state,'$.task.endedAt') IS NULL
        AND (json_extract(t.state,'$.turn') IS NULL OR json_extract(t.state,'$.turn')=json_extract(t.state,'$.taskTurn'))
        AND json_extract(t.state,'$.stopped') IS NOT 1)`)
      .run(now,thread,hash(ticket),now-launchWindowMs).changes
  }
  identify(ticket: string, hostThread?: string) {
    const row = this.db.prepare('SELECT thread FROM panels WHERE ticket=? AND seen>?').get(hash(ticket), Date.now()-day)
    if (!row || (hostThread && row.thread !== hostThread)) return
    return String(row.thread)
  }
  panelEvent(thread: string, ticket: string, instance: string, event: 'read'|'show'|'hide'|'close') {
    const key = hash(ticket)
    return this.transaction(() => {
      const now = Date.now()
      const owner = this.db.prepare(`SELECT b.ticket,b.instance,b.pending,p.visible,p.seen
        FROM panel_bindings b LEFT JOIN panels p ON p.ticket=b.ticket
        JOIN panels t ON t.thread=b.thread AND t.ticket=? AND t.seen>?
        WHERE b.thread=?`).get(key, now-day, thread)
      if (!owner) return false
      const same = owner.ticket === key && (owner.instance === null || owner.instance === instance)
      if (!same) {
        // A refreshed tool result in the same iframe keeps its instance id.
        // Only the current ticket or the latest manual open can claim a view.
        if (owner.ticket !== key && owner.pending !== key) return false
        if (event === 'hide' || event === 'show') return false
        const sameView = instance && owner.instance === instance
        if (event === 'close' || (!sameView && owner.visible &&
          Number(owner.seen) >= now-visibilityLease(this.settings().interval))) {
          if (owner.pending === key) {
            this.db.prepare('UPDATE panel_bindings SET pending=NULL WHERE thread=?').run(thread)
            this.db.prepare('DELETE FROM panels WHERE ticket=?').run(key)
          }
          return false
        }
      }
      if (event === 'close') {
        // A manual reopen can already have a ticket while the previous view shuts down.
        const next = owner.pending === key ? null : owner.pending
        this.db.prepare('DELETE FROM panels WHERE thread=? AND (ticket IS NOT ? OR seen<=?)').run(thread,next,now-day)
        if (this.db.prepare('SELECT 1 FROM panels WHERE thread=?').get(thread))
          this.db.prepare('UPDATE panel_bindings SET ticket=pending,pending=NULL,instance=NULL,updated=? WHERE thread=?')
            .run(now,thread)
        else this.db.prepare('DELETE FROM panel_bindings WHERE thread=?').run(thread)
        return true
      }
      if (!same || owner.instance === null) {
        this.db.prepare(`UPDATE panel_bindings SET ticket=?,instance=?,updated=?,
          pending=CASE WHEN pending<>? THEN pending END WHERE thread=?`).run(key,instance,now,key,thread)
      }
      const visible = event !== 'hide'
      this.db.prepare('UPDATE panels SET seen=?,visible=? WHERE ticket=? AND (visible<>? OR seen<=?)')
        .run(now,Number(visible),key,Number(visible),now-1500)
      return true
    })
  }
  visible(thread: string, interval = this.settings().interval) {
    return !!this.db.prepare(`SELECT 1 FROM panel_bindings b JOIN panels p ON p.ticket=b.ticket
      WHERE b.thread=? AND p.visible=1 AND p.seen>=?`).get(thread, Date.now()-visibilityLease(interval))
  }
}
