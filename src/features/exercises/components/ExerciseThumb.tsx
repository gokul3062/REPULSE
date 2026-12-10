import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { memo } from 'react'
import { View, type DimensionValue } from 'react-native'
import { colors, radius as R } from '@/theme'
import { coverImage } from '../images'

interface Props {
  ex: { id: string; muscle_group: string; photo_url?: string | null; images?: readonly string[] | null }
  /** Fixed square size (list rows); omit for a full-width 4:3 picture (grid cards). */
  size?: number
  width?: DimensionValue
  r?: number
}

/** Exercise picture (custom photo → first library frame) with a calm icon tile when there is none. */
export const ExerciseThumb = memo(function ExerciseThumb({ ex, size, width = '100%', r = R.md }: Props) {
  const uri = coverImage(ex)
  const box = size ? { width: size, height: size } : { width, aspectRatio: 4 / 3 }
  if (!uri) {
    return (
      <View style={[box, { borderRadius: r, backgroundColor: colors.accentDim, alignItems: 'center', justifyContent: 'center' }]}>
        <Ionicons name={ex.muscle_group === 'cardio' ? 'heart-outline' : 'barbell-outline'} size={size ? Math.round(size * 0.42) : 28} color={colors.accent} />
      </View>
    )
  }
  return (
    <Image
      source={{ uri }}
      recyclingKey={ex.id}
      cachePolicy="memory-disk"
      transition={120}
      contentFit="cover"
      accessibilityIgnoresInvertColors
      style={[box, { borderRadius: r, backgroundColor: colors.accentDim }]}
    />
  )
})
