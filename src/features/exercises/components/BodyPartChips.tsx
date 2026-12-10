import { ScrollView } from 'react-native'
import { Chip } from '@/components/ui'
import { space } from '@/theme'
import { BODY_PARTS, type ExerciseFilter } from '../types'

/** One horizontal row of body-part chips (All · Mine · Chest · Back …). `bleed` = page padding to scroll edge to edge. */
export function BodyPartChips({ value, onChange, showMine, bleed = 0 }: { value: ExerciseFilter['part']; onChange: (v: ExerciseFilter['part']) => void; showMine?: boolean; bleed?: number }) {
  const parts: { value: ExerciseFilter['part']; label: string }[] = [{ value: null, label: 'All' }, ...(showMine ? [{ value: 'mine' as const, label: 'Mine' }] : []), ...BODY_PARTS]
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ flexGrow: 0, marginHorizontal: -bleed }}
      contentContainerStyle={{ gap: space(2), paddingHorizontal: bleed }}
    >
      {parts.map((p) => (
        <Chip key={p.value ?? 'all'} label={p.label} selected={value === p.value} onPress={() => onChange(value === p.value && p.value !== null ? null : p.value)} />
      ))}
    </ScrollView>
  )
}
