import { petIds } from '../../../shared/pets'
import { artwork, poseSheet } from '../art'

async function picture(url) {
  const image = new Image()
  image.src = url
  await image.decode()
  return image
}

// An HTMLImageElement can trigger another full-sheet decode mid-stride when
// the first off-screen pose comes into view. Decode the embedded WebP before
// the director starts a hand-off. Older hosts can use the same sheet via Image.
async function decodeSheet(url) {
  const prefix = 'data:image/webp;base64,'
  if (url.startsWith(prefix) && typeof createImageBitmap === 'function' &&
      typeof Uint8Array.fromBase64 === 'function') {
    try {
      const bytes = Uint8Array.fromBase64(url.slice(prefix.length))
      return await createImageBitmap(new Blob([bytes], { type: 'image/webp' }))
    } catch {
      // Some hosts expose createImageBitmap but reject WebP blobs.
    }
  }
  return picture(url)
}

export async function loadActor(index) {
  const id = petIds[index]
  const poses = await decodeSheet(poseSheet(id))
  const width = poses.naturalWidth ?? poses.width
  const height = poses.naturalHeight ?? poses.height
  if (width !== 2304 || height !== (id === 'deepseek' ? 2080 : 1872)) {
    poses.close?.()
    throw Error('动作图集尺寸不匹配')
  }
  return { poses, dispose: () => poses.close?.() }
}

export async function loadRoom() {
  const map = new Map()
  await Promise.all(['day','night','oak','blue','leaf'].map(async key => {
    map.set(key, await picture(artwork(key)))
  }))
  return map
}
