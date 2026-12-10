import Ionicons from '@expo/vector-icons/Ionicons'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Character, type CharacterGender, characterUrl, isCharacterUrl, parseCharacterUrl, randomSeed } from '@/components/avatar/Character'
import { Button, ErrorText, Segmented, Text } from '@/components/ui'
import { errorMessage } from '@/lib/errors'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'
import { useUpdateProfile } from '../hooks'

const GENDERS: { value: CharacterGender; label: string }[] = [
  { value: 'f', label: 'Woman' },
  { value: 'm', label: 'Man' },
  { value: 'n', label: 'Neutral' },
]
const freshSeeds = () => Array.from({ length: 6 }, randomSeed)

/**
 * Pick an illustrated character: choose how it should look (woman / man / neutral), then one of six looks;
 * "More looks" deals six new ones. Saved as `avatar_url = avatar:<g>:<seed>` – only the look, nothing else.
 */
export function CharacterPicker({ name, current, onDone }: { name: string; current?: string | null; onDone: () => void }) {
  const start = isCharacterUrl(current) ? parseCharacterUrl(current) : { gender: 'n' as CharacterGender, seed: name || 'athlete' }
  const [gender, setGender] = useState<CharacterGender>(start.gender)
  const [seeds, setSeeds] = useState(() => [start.seed, ...freshSeeds().slice(1)])
  const [seed, setSeed] = useState(start.seed)
  const update = useUpdateProfile()

  return (
    <View style={{ gap: space(4) }}>
      <View style={{ alignItems: 'center' }}>
        <Character spec={{ gender, seed }} size={112} animated ring />
      </View>
      <Segmented options={GENDERS} value={gender} onChange={setGender} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space(3) }}>
        {seeds.map((s) => {
          const on = s === seed
          return (
            <Pressable
              key={s}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel="Avatar look"
              onPress={() => {
                haptics.tap()
                setSeed(s)
              }}
              style={{ width: '31%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: radius.lg, borderWidth: 2, borderColor: on ? colors.accent : 'transparent', backgroundColor: colors.surface2 }}
            >
              <Character spec={{ gender, seed: s }} size={64} />
            </Pressable>
          )
        })}
      </View>
      <View style={{ flexDirection: 'row', gap: space(2) }}>
        <View style={{ flex: 1 }}>
          <Button
            variant="secondary"
            title="More looks"
            icon={<Ionicons name="shuffle" size={18} color={colors.text} />}
            onPress={() => {
              const next = freshSeeds()
              setSeeds(next)
              setSeed(next[0])
            }}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            title="Use this"
            loading={update.isPending}
            onPress={() => update.mutate({ avatar_url: characterUrl({ gender, seed }) }, { onSuccess: () => { haptics.success(); onDone() } })}
          />
        </View>
      </View>
      <ErrorText error={update.error ? errorMessage(update.error) : null} />
      <Text variant="caption" tone="faint" style={{ textAlign: 'center' }}>Only the look is saved. Your squad sees this avatar.</Text>
    </View>
  )
}
