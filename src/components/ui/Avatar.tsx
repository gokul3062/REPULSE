import { Image } from 'expo-image'
import { Character, isCharacterUrl, parseCharacterUrl } from '@/components/avatar/Character'

/**
 * Avatar everywhere in the app: an uploaded photo (http/https), the person's chosen illustrated character
 * (`avatar:<m|f|n>:<seed>`), or – when nothing is set – a gender-neutral character seeded from their name.
 * `animated` is for the few hero spots (Home, profile, squad pulse); lists stay static.
 */
export function Avatar({ name, url, size = 40, animated = false, bare = false, sway = false }: { name: string; url?: string | null; size?: number; animated?: boolean; bare?: boolean; sway?: boolean }) {
  if (url && !isCharacterUrl(url)) return <Image source={{ uri: url }} style={{ width: size, height: size, borderRadius: size / 2 }} />
  const spec = isCharacterUrl(url) ? parseCharacterUrl(url) : { gender: 'n' as const, seed: name || 'athlete' }
  return <Character spec={spec} size={size} animated={animated} bare={bare} sway={sway} />
}
