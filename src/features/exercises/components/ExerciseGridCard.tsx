import { memo } from 'react'
import { Pressable, View } from 'react-native'
import { Text } from '@/components/ui'
import { colors, radius, space, type } from '@/theme'
import { equipmentLabel, LEVEL_LABELS, type LibraryExercise } from '../types'
import { ExerciseThumb } from './ExerciseThumb'

/** Small caption under an exercise name: "Dumbbell · Beginner" / "Barbell · Custom". */
export function exerciseCaption(e: Pick<LibraryExercise, 'level' | 'equipment' | 'created_by'>) {
  const second = e.created_by ? 'Custom' : e.level ? LEVEL_LABELS[e.level] : null
  return [equipmentLabel(e.equipment), second].filter(Boolean).join(' · ')
}

/** Grid card: 4:3 picture, name (≤ 2 lines, fixed height so rows line up), small caption. One pressable only. */
export const ExerciseGridCard = memo(function ExerciseGridCard({ item, onPress }: { item: LibraryExercise; onPress: (e: LibraryExercise) => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${exerciseCaption(item)}`}
      onPress={() => onPress(item)}
      style={({ pressed }) => ({ minWidth: 0, gap: space(2), padding: space(2), borderRadius: radius.lg, backgroundColor: pressed ? colors.surface2 : colors.surface })}
    >
      <ExerciseThumb ex={item} />
      <View style={{ paddingHorizontal: space(1), paddingBottom: space(1), gap: 2 }}>
        <Text variant="bodyStrong" numberOfLines={2} style={{ minHeight: type.bodyStrong.lineHeight * 2 }}>{item.name}</Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>{exerciseCaption(item)}</Text>
      </View>
    </Pressable>
  )
})
