import type { PetId } from '../../shared/pets'

// Vite inlines the atlases in the single MCP resource. No fetches, external URLs or file permissions.
const atlases = import.meta.glob<string>('./art/*.webp', { eager: true, query: '?inline', import: 'default' })
export const artwork = (name: string) => atlases['./art/' + name + '.webp']
export const characterArt = (id: PetId, form: number) => artwork(id + (form || '')) || artwork(id)
export function tile(index: number, columns: number, rows: number) {
  return (
    ((index % columns) * 100) / (columns - 1) + '% ' + (Math.floor(index / columns) * 100) / (rows - 1) + '%'
  )
}
