import { Ionicons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'
import { router } from 'expo-router'
import { Pressable, View } from 'react-native'
import { Text } from '@/components/ui'
import { useProgression } from '@/features/engagement/hooks'
import { useProfile } from '@/features/profile/hooks'
import { haptics } from '@/lib/haptics'
import { colors, hueAlpha, hues, radius, space } from '@/theme'

/** Beginners (said so in onboarding, or fewer than 5 workouts logged) – or always when `always` is set. */
export function useIsNewToGym() {
  const { data: profile } = useProfile()
  const { data: progression } = useProgression()
  return profile?.experience_level === 'beginner' || (progression ? progression.totals.workouts < 5 : false)
}

/** Entry into /start-here: a calm teal card ("New to the gym? Start here"). `compact` = one-line row. */
export function StartHereCard({ always = false, compact = false }: { always?: boolean; compact?: boolean }) {
  const isNew = useIsNewToGym()
  if (!always && !isNew) return null
  const open = () => {
    haptics.tap()
    router.push('/start-here')
  }
  if (compact) {
    return (
      <Pressable accessibilityRole="link" onPress={open} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(4), borderRadius: radius.lg, backgroundColor: pressed ? colors.surface2 : colors.surface, borderWidth: 1, borderColor: hueAlpha(hues.steps, 0.3) })}>
        <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: hueAlpha(hues.steps, 0.16) }}>
          <Ionicons name="school-outline" size={20} color={hues.steps} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="bodyStrong">New to the gym? Start here</Text>
          <Text variant="caption" tone="muted" numberOfLines={1}>First plan, six key moves, the basics.</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.faint} />
      </Pressable>
    )
  }
  return (
    <Pressable accessibilityRole="link" accessibilityLabel="New to the gym? Start here" onPress={open} style={({ pressed }) => ({ borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.surface, transform: [{ scale: pressed ? 0.985 : 1 }] })}>
      <LinearGradient colors={[hueAlpha(hues.steps, 0.26), hueAlpha(hues.squad, 0.06)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flexDirection: 'row', alignItems: 'center', gap: space(4), padding: space(5) }}>
        <View style={{ flex: 1, minWidth: 0, gap: space(1) }}>
          <Text variant="label" style={{ color: hues.steps }}>New to the gym?</Text>
          <Text variant="heading">Start here – your first weeks, sorted</Text>
          <Text variant="caption" tone="muted">A starter plan, six key moves with guided sets, and the basics that matter.</Text>
        </View>
        <View style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: hues.steps }}>
          <Ionicons name="arrow-forward" size={22} color={colors.accentText} />
        </View>
      </LinearGradient>
    </Pressable>
  )
}
