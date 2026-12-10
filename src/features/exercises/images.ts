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
  const first = ex.images?.[0]
  return first ? exerciseImageUrl(first) : null
}

/** All frames for the detail screen (custom photo = one frame). */
export function frameUrls(ex: { photo_url?: string | null; images?: readonly string[] | null }): string[] {
  if (ex.photo_url) return [ex.photo_url]
  return (ex.images ?? []).map(exerciseImageUrl)
}
