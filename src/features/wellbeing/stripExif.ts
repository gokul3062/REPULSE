import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import { Platform } from 'react-native'

const MAX_SIDE = 1600
const QUALITY = 0.85

/**
 * Re-encodes a photo so its metadata (EXIF: GPS location, device, timestamps) is gone before upload.
 * The longest side is capped at 1600 px and the result is a JPEG at quality 0.85. Returns a new uri
 * (a blob: url on web, a file:// uri on native).
 *
 * - Web: decodes into an <img>, draws onto a canvas and exports a JPEG. Canvas output never carries EXIF.
 *   Browsers apply the EXIF orientation when decoding, so the photo stays upright.
 * - Native: expo-image-manipulator decodes to a bitmap and writes a fresh JPEG without the source metadata.
 */
export async function stripExif(uri: string): Promise<string> {
  return Platform.OS === 'web' ? stripOnWeb(uri) : stripOnNative(uri)
}

function fit(width: number, height: number) {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height, 1))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

async function stripOnNative(uri: string): Promise<string> {
  const ctx = ImageManipulator.manipulate(uri)
  const original = await ctx.renderAsync()
  let image = original
  if (Math.max(original.width, original.height) > MAX_SIDE) {
    ctx.resize(fit(original.width, original.height))
    image = await ctx.renderAsync()
  }
  const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: QUALITY })
  return result.uri
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Couldn’t read that photo'))
    img.src = src
  })
}

async function stripOnWeb(uri: string): Promise<string> {
  const img = await loadImage(uri)
  const { width, height } = fit(img.naturalWidth || img.width, img.naturalHeight || img.height)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const g = canvas.getContext('2d')
  if (!g) throw new Error('Couldn’t process that photo')
  g.drawImage(img, 0, 0, width, height)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', QUALITY))
  if (!blob) throw new Error('Couldn’t process that photo')
  return URL.createObjectURL(blob)
}
