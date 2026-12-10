import { createAvatar } from '@dicebear/core'
import * as micah from '@dicebear/micah'
import { useEffect, useMemo, useState } from 'react'
import { View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated'
import { SvgXml } from 'react-native-svg'
import { characterPalette } from '@/theme'

/**
 * Illustrated character avatars, generated on-device with DiceBear (code MIT) using the "Micah" style by
 * Micah Lanier (art CC BY 4.0 – credited in README). A character is a look (woman / man / neutral) + a seed, stored in
 * `profiles.avatar_url` as `avatar:<f|m|n>:<seed>` so every screen that shows avatars picks it up with no schema change.
 * We add the life: a soft float, a blink every few seconds and (hero size) a little sway.
 */
export type CharacterGender = 'm' | 'f' | 'n'
export interface CharacterSpec {
  gender: CharacterGender
  seed: string
}

const PREFIX = 'avatar:'
export const isCharacterUrl = (url?: string | null): url is string => !!url && url.startsWith(PREFIX)
export const characterUrl = ({ gender, seed }: CharacterSpec) => `${PREFIX}${gender}:${seed}`
export function parseCharacterUrl(url: string): CharacterSpec {
  const [, g, ...rest] = url.split(':')
  const gender: CharacterGender = g === 'm' || g === 'f' ? g : 'n'
  return { gender, seed: rest.join(':') || 'repulse' }
}
export const randomSeed = () => Math.random().toString(36).slice(2, 8)

function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

type Opts = NonNullable<Parameters<typeof createAvatar<micah.Options>>[1]>
/** How each look differs: hair, brows (lashes), earrings and facial hair. Everything else is seeded. */
const LOOK: Record<CharacterGender, Pick<Opts, 'hair' | 'eyebrows' | 'earringsProbability' | 'facialHairProbability'>> = {
  f: { hair: ['full', 'pixie', 'dannyPhantom'], eyebrows: ['eyelashesUp', 'eyelashesDown'], earringsProbability: 55, facialHairProbability: 0 },
  m: { hair: ['fonze', 'mrT', 'dougFunny', 'mrClean', 'dannyPhantom', 'turban'], eyebrows: ['up', 'down'], earringsProbability: 0, facialHairProbability: 40 },
  n: { hair: ['pixie', 'dougFunny', 'dannyPhantom', 'fonze', 'full'], eyebrows: ['up', 'down'], earringsProbability: 15, facialHairProbability: 0 },
}
const hex = (c: string) => c.replace('#', '')
/** Independent, well-spread picks from one hash (murmur3 finaliser). */
function mix(h: number, salt: number) {
  let x = (h + Math.imul(salt, 0x9e3779b9)) >>> 0
  x ^= x >>> 16
  x = Math.imul(x, 0x85ebca6b)
  x ^= x >>> 13
  x = Math.imul(x, 0xc2b2ae35)
  x ^= x >>> 16
  return x >>> 0
}

function svgFor({ gender, seed }: CharacterSpec, closed: boolean, bare: boolean) {
  const h = hash(`${gender}:${seed}`)
  const opts: Opts = {
    seed: `${gender}-${seed}`,
    ...LOOK[gender],
    mouth: ['smile', 'laughing', 'smirk'],
    // Blink = the style's own happy closed eyes.
    eyes: closed ? ['smiling'] : ['eyes', 'round', 'eyesShadow'],
    glassesProbability: 12,
    // Pick skin + hair ourselves (spread by hash) so a squad row looks like different people.
    baseColor: [hex(characterPalette.skin[mix(h, 1) % characterPalette.skin.length])],
    hairColor: [hex(characterPalette.hair[mix(h, 2) % characterPalette.hair.length])],
    facialHairColor: [hex(characterPalette.hair[mix(h, 2) % characterPalette.hair.length])],
    eyebrowsColor: ['2B2120'],
    shirtColor: characterPalette.shirt.map(hex),
    radius: bare ? 0 : 50,
  }
  if (!bare) opts.backgroundColor = [hex(characterPalette.bg[mix(h, 3) % characterPalette.bg.length])]
  return createAvatar(micah, opts).toString()
}

/**
 * Character avatar. `animated` adds a soft float and a blink (use in the few hero places – Home, profile,
 * squad pulse); `sway` adds a gentle side-to-side for the big Home character. Lists stay static and cheap.
 * `bare` drops the round background so the character can stand inside a card.
 */
export function Character({ spec, size = 40, animated = false, ring = false, bare = false, sway = false }: { spec: CharacterSpec; size?: number; animated?: boolean; ring?: boolean; bare?: boolean; sway?: boolean }) {
  const { gender, seed } = spec
  const open = useMemo(() => svgFor({ gender, seed }, false, bare), [gender, seed, bare])
  const closed = useMemo(() => (animated ? svgFor({ gender, seed }, true, bare) : null), [gender, seed, bare, animated])
  const [blink, setBlink] = useState(false)
  const y = useSharedValue(0)
  const r = useSharedValue(0)

  useEffect(() => {
    if (!animated) return
    const seedHash = hash(seed)
    let close: ReturnType<typeof setTimeout> | undefined
    const id = setInterval(() => {
      setBlink(true)
      close = setTimeout(() => setBlink(false), 150)
    }, 2600 + (seedHash % 1800))
    const ease = Easing.inOut(Easing.sin)
    y.set(withDelay(seedHash % 600, withRepeat(withSequence(withTiming(-size * 0.035, { duration: 1500, easing: ease }), withTiming(0, { duration: 1500, easing: ease })), -1)))
    if (sway) r.set(withRepeat(withSequence(withTiming(-3, { duration: 2200, easing: ease }), withTiming(3, { duration: 2200, easing: ease })), -1, true))
    return () => {
      clearInterval(id)
      if (close) clearTimeout(close)
    }
  }, [animated, sway, seed, size, y, r])

  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }, { rotate: `${r.get()}deg` }] }))
  const border = ring ? { borderRadius: size / 2, borderWidth: 2, borderColor: 'rgba(255,255,255,0.12)' } : null

  if (!animated) {
    return (
      <View style={[{ width: size, height: size }, border]}>
        <SvgXml xml={open} width={size} height={size} />
      </View>
    )
  }
  return (
    <View style={[{ width: size, height: size }, border]}>
      <Animated.View style={motion}>
        <SvgXml xml={blink && closed ? closed : open} width={size} height={size} />
      </Animated.View>
    </View>
  )
}
