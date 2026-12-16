import type { PetId } from '../../shared/pets'
import festive from './art/festive.webp?inline'

// Only the five room layers belong to the old office directory. Every character
// view, including placeholders and picker portraits, uses the current pose sheet.
const room = import.meta.glob<string>('./art/office/{day,night,oak,blue,leaf}.webp', { eager:true, query:'?inline', import:'default' })
const sheets = import.meta.glob<string>('./art/actions/*/poses.webp', { eager:true, query:'?inline', import:'default' })
export const artwork = (name: string) => name === 'festive' ? festive : room['./art/office/' + name + '.webp']
export const poseSheet = (id: PetId) => sheets['./art/actions/' + id + '/poses.webp']

// CSS clips the first pose. Do not briefly substitute an older costume while
// decoding, changing the selection, opening the picker or previewing a holiday.
export function portrait(id: PetId, closeUp = false) {
  const x = closeUp ? 24 : 0, y = closeUp ? 10 : 0
  const width = closeUp ? 144 : 192, height = closeUp ? 144 : 208
  const sheetHeight = id === 'deepseek' ? 2080 : 1872
  return {
    backgroundImage: 'url(' + poseSheet(id) + ')',
    backgroundSize: (2304 / width * 100) + '% ' + (sheetHeight / height * 100) + '%',
    backgroundPosition: (x / (2304 - width) * 100) + '% ' + (y / (sheetHeight - height) * 100) + '%',
    backgroundRepeat: 'no-repeat',
  }
}

export function tile(index: number, columns: number, rows: number) {
  return (
    ((index % columns) * 100) / (columns - 1) + '% ' + (Math.floor(index / columns) * 100) / (rows - 1) + '%'
  )
}
