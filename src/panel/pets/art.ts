import type { PetId } from '../../shared/pets'
import festive from './art/festive.webp?inline'

// Exact same inline Vite modules as the canvas renderer. No network or file reads.
const files = import.meta.glob<string>('./art/office/*.webp', { eager:true, query:'?inline', import:'default' })
export const artwork = (name: string) => name === 'festive' ? festive : files['./art/office/' + name + '.webp']
export const avatar = (id: PetId) => artwork(id)
export const figure = (id: PetId) => artwork(id+'0')

export function tile(index: number, columns: number, rows: number) {
  return (
    ((index % columns) * 100) / (columns - 1) + '% ' + (Math.floor(index / columns) * 100) / (rows - 1) + '%'
  )
}