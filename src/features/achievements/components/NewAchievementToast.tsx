import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useEffect } from 'react'
import { Pressable, View } from 'react-native'
import Animated, { FadeOutDown, SlideInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Text } from '@/components/ui'
import { colors, MAX_WIDTH, radius, space } from '@/theme'
import { useNewAchievementToast } from '../hooks'
import { TIER_COLORS } from '../types'
import { Medallion } from './Medallion'

const AUTO_HIDE_MS = 4000
/** Clears the bottom tab bar: its 60 px row plus the raised centre button (20 px) and a little air. */
const TAB_BAR_CLEARANCE = 60 + space(5) + space(2)

/**
 * App-level overlay: slides up above the tab bar when a badge was just earned that this device hasn't shown yet
 * (celebrate + haptic fire in useNewAchievementToast). Tap opens the cabinet; it hides itself after a few seconds.
 * Mount once near the root (inside the providers, above the navigator content).
 *
 * The card is a plain View holding two sibling Pressables (open / dismiss), so no button nests inside another
 * (react-native-web renders Pressables with accessibilityRole="button" as <button>).
 */
export function NewAchievementToast() {
  const insets = useSafeAreaInsets()
  const { achievement: a, remaining, dismiss } = useNewAchievementToast()
  const key = a ? `${a.key}@${a.earned_at}` : null

  useEffect(() => {
    if (!key) return
    const t = setTimeout(dismiss, AUTO_HIDE_MS)
    return () => clearTimeout(t)
  }, [key, dismiss])

  if (!a) return null
  const tint = TIER_COLORS[a.tier]
  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', bottom: Math.max(insets.bottom, space(2)) + TAB_BAR_CLEARANCE, left: space(3), right: space(3), alignItems: 'center', zIndex: 1000 }}
    >
      <Animated.View
        key={key}
        entering={SlideInDown.springify().damping(18)}
        exiting={FadeOutDown.duration(200)}
        style={{
          width: '100%',
          maxWidth: MAX_WIDTH,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space(2),
          paddingRight: space(3),
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: tint,
          backgroundColor: colors.bgElevated,
          shadowColor: colors.shadow,
          shadowOpacity: 0.4,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 8 },
          elevation: 8,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`New badge: ${a.name}. Open trophy cabinet`}
          onPress={() => {
            dismiss()
            router.push('/achievements')
          }}
          style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3), paddingRight: 0 }}
        >
          <Medallion icon={a.icon} tier={a.tier} earned size={52} />
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text variant="label" numberOfLines={1} style={{ color: tint }}>{remaining > 1 ? `New badge · ${remaining - 1} more` : 'New badge'}</Text>
            <Text variant="bodyStrong" numberOfLines={1}>{a.name}</Text>
            <Text variant="caption" tone="muted" numberOfLines={2}>{a.description}</Text>
          </View>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" hitSlop={12} onPress={dismiss}>
          <Ionicons name="close" size={18} color={colors.muted} />
        </Pressable>
      </Animated.View>
    </View>
  )
}
