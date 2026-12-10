import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'

/** Resize + JPEG-compress a captured photo (free-tier storage is small). Returns a new uri. */
export async function compressPhoto(uri: string, maxWidth = 1080): Promise<string> {
  const ref = await ImageManipulator.manipulate(uri).resize({ width: maxWidth }).renderAsync()
  const result = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 0.72 })
  return result.uri
}

/** Read a local (file:// or data:/blob:) uri into bytes for upload. */
export async function uriToArrayBuffer(uri: string): Promise<ArrayBuffer> {
  const res = await fetch(uri)
  return res.arrayBuffer()
}
