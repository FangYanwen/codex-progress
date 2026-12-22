import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export const panelTitle = '任务进度与速度'

// Desktop can remove the tab without delivering ui/resource-teardown. Only
// inspect this thread's saved tab list. A collapsed sidebar keeps its routes.
// This is an optional desktop format, not part of the MCP protocol.
export function desktopPanel(home: string, thread: string): boolean | undefined {
  let db: DatabaseSync | undefined
  try {
    db = new DatabaseSync(join(home, '.codex-global-state.sqlite'), { readOnly: true })
    const row = db.prepare("SELECT value FROM settings WHERE scope='atom' AND key=?")
      .get('thread-tab-routes-v1:' + thread)
    if (typeof row?.value !== 'string') return
    const { version, routes, topology } = JSON.parse(row.value)
    const ids = topology?.right?.tabIds
    if (version !== 1 || !Array.isArray(routes) || !Array.isArray(ids)) return
    const known = new Set<string>()
    let unnamed = false
    for (const tab of routes) {
      if (typeof tab?.tabId !== 'string' || typeof tab.kind !== 'string') return
      known.add(tab.tabId)
      if (tab.kind !== 'mcp-app') continue
      const title = topology.tabTitles?.[tab.tabId]
      if (title === panelTitle) return true
      if (!title) unnamed = true
    }
    // An untitled app or a tab still being mounted is not proof of closure.
    if (unnamed || ids.some(id => !known.has(id))) return
    return false
  } catch {
    // The host may not expose this store, or may be replacing its schema.
    return undefined
  } finally {
    db?.close()
  }
}
