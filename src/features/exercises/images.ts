/**
 * Exercise pictures from free-exercise-db (github.com/yuhonas/free-exercise-db, Unlicense / public domain),
 * served by the jsDelivr CDN and pinned to one upstream commit so the files can never change under us.
 * The ONLY place the image host lives — the database stores paths relative to the dataset's exercises/ folder.
 */
export const EXERCISE_IMAGE_BASE = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@1932bd844ae839ec2d9bcdc95be43f49636ee0d4/exercises/'

export const exerciseImageUrl = (path: string) => EXERCISE_IMAGE_BASE + path.split('/').map(encodeURIComponent).join('/')

/** The best picture for a card: a custom photo, else the first library frame, else null (icon fallback). */
export function coverImage(ex: { photo_url?: string | null; images?: readonly string[] | null }): string | null {
  if (ex.photo_url) return ex.photo_url
  const first = ex.images?.find((p) => !/\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(p))
  return first ? (/^https?:\/\//.test(first) ? first : exerciseImageUrl(first)) : null
}

/** All frames for the detail screen (custom photo = one frame). */
export function frameUrls(ex: { photo_url?: string | null; images?: readonly string[] | null }): string[] {
  return stillFrameUrls(ex)
}

/** A library entry can also be a guide clip (e.g. a licensed 3D loop): any http(s) or relative path ending in a video extension. */
const VIDEO_RE = /\.(mp4|webm|mov|m4v)(\?.*)?$/i
const absolute = (p: string) => (/^https?:\/\//.test(p) ? p : exerciseImageUrl(p))

/** The guide clip, if the exercise has one (first video entry in `images`). Drop a clip URL in and the guide plays it. */
export function exerciseVideoUrl(ex: { images?: readonly string[] | null }): string | null {
  const v = ex.images?.find((p) => VIDEO_RE.test(p))
  return v ? absolute(v) : null
}

/** Still frames only (videos excluded) – what the frame-motion fallback animates. */
export function stillFrameUrls(ex: { photo_url?: string | null; images?: readonly string[] | null }): string[] {
  if (ex.photo_url) return [ex.photo_url]
  return (ex.images ?? []).filter((p) => !VIDEO_RE.test(p)).map(absolute)
}
