import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve, basename } from 'node:path'
import { randomBytes, createHash } from 'node:crypto'
import { emptyMetrics, type Readings, type Snapshot } from '../shared/types'

export interface State extends Snapshot {
  readings?: Readings
  turn?: string
  taskTurn?: string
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
const retention = 30 * 86400000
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
      'CREATE TABLE IF NOT EXISTS maintenance (id INTEGER PRIMARY KEY, last INTEGER NOT NULL);'
    )
    const now = Date.now()
    if (this.db.prepare('INSERT INTO maintenance VALUES(1,?) ON CONFLICT(id) DO UPDATE SET last=excluded.last WHERE last<?')
      .run(now, now - 3600000).changes) {
      this.db.prepare('DELETE FROM threads WHERE updated<?').run(now - retention)
      this.db.prepare('DELETE FROM panels WHERE seen<?').run(now - 86400000)
    }
  }
  close() { this.db.close() }

  read(thread: string): State {
    const row = this.db.prepare('SELECT state FROM threads WHERE id=?').get(thread)
    const state: State = row ? JSON.parse(String(row.state)) : { revision: 0, metrics: emptyMetrics() }
    const cutoff = Date.now() - retention
    if (state.task && state.task.updatedAt < cutoff) delete state.task
    if (state.metrics.answer && state.metrics.answer.at < cutoff) delete state.metrics.answer
    state.metrics.history = state.metrics.history.filter(s => s.at >= cutoff)
    return state
  }

  // Read/modify/write is one transaction even when hooks and the MCP client run in separate processes.
  change(thread: string, mutate: (state: State) => void | false): State {
    if (!safeId(thread)) throw Error('会话标识无效')
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const state = this.read(thread)
      // A duplicate sync returns false without rewriting the row or extending retention.
      if (mutate(state) !== false) {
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
    this.db.prepare('UPDATE panels SET seen=?, visible=? WHERE ticket=?').run(Date.now(), Number(visible), hash(ticket))
  }
  visible(thread: string) {
    return !!this.db.prepare('SELECT 1 FROM panels WHERE thread=? AND visible=1 AND seen>=? LIMIT 1').get(thread, Date.now()-4200)
  }
}
