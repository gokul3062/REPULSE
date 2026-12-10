import { Ionicons } from '@expo/vector-icons'
import { useEffect } from 'react'
import { Pressable, View } from 'react-native'
import Animated, { SlideInDown, SlideOutDown } from 'react-native-reanimated'
import { Text } from '@/components/ui'
import { haptics } from '@/lib/haptics'
import { useNow } from '@/lib/useNow'
import { colors, radius, space } from '@/theme'
import { formatDuration } from '../calories'
import { session } from '../session/store'

/** Floating rest countdown shown after a set is ticked off. */
export function RestTimer({ endsAt }: { endsAt: number }) {
  const left = Math.ceil((endsAt - useNow()) / 1000)
  useEffect(() => {
    if (left > 0) return
    haptics.success()
    session.skipRest()
  }, [left])

  return (
    <Animated.View entering={SlideInDown.springify()} exiting={SlideOutDown} style={{ position: 'absolute', left: space(4), right: space(4), bottom: space(4), flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3), borderRadius: radius.lg, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.accent }}>
      <Ionicons name="timer-outline" size={22} color={colors.accent} />
      <View style={{ flex: 1 }}>
        <Text variant="label" tone="muted">Rest</Text>
        <Text variant="heading" style={{ fontVariant: ['tabular-nums'] }}>{formatDuration(Math.max(0, left))}</Text>
      </View>
      <Pressable onPress={() => session.startRest(Math.max(0, left) + 15)} hitSlop={8}><Text tone="accent" variant="bodyStrong">+15s</Text></Pressable>
      <Pressable onPress={session.skipRest} hitSlop={8} style={{ marginLeft: space(2) }}><Text tone="muted" variant="bodyStrong">Skip</Text></Pressable>
    </Animated.View>
  )
}
