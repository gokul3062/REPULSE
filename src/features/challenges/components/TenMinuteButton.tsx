import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import type { StyleProp, ViewStyle } from 'react-native'
import { Button } from '@/components/ui'
import { colors } from '@/theme'

/** Prefill for the quick check-in: a short "Other" session that still counts for the streak like any workout. */
export const TEN_MINUTE_PRESET = { category: 'Other', minutes: '10', caption: '10 minutes counts' } as const

/** "10 minutes counts": opens the quick check-in pre-filled for a tiny workout on a low-energy day. */
export function TenMinuteButton({ variant = 'secondary', size = 'md', title = '10 minutes counts', style }: { variant?: 'primary' | 'secondary' | 'ghost'; size?: 'md' | 'sm'; title?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <Button
      variant={variant}
      size={size}
      title={title}
      style={style}
      icon={<Ionicons name="timer-outline" size={size === 'sm' ? 16 : 18} color={variant === 'primary' ? colors.accentText : colors.text} />}
      onPress={() => router.push({ pathname: '/workout/quick', params: TEN_MINUTE_PRESET })}
    />
  )
}
