import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { version, type Health } from '../shared/types'
import type { Store } from './storage'

export function diagnose(s: Store, thread: string): Health {
  const state = s.read(thread)
  const info: Health = { version, platform: process.platform, database: s.healthy(), skill: false,
    hookAt: state.hooksAt, syncAt: state.task?.updatedAt }
  try {
    info.manifest = JSON.parse(readFileSync(join(__dirname, '../plugin.json'), 'utf8')).version
    info.skill = /^name: task-progress\s*$/m.test(readFileSync(join(__dirname, '../skills/task-progress/SKILL.md'), 'utf8'))
  } catch { /* Missing files are shown in diagnostics. */ }
  return info
}
