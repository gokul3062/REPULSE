import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { Pressable, View } from 'react-native'
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated'
import { Button, Text } from '@/components/ui'
import { useSpendStreakFreeze } from '@/features/engagement/hooks'
import type { StreakStatus } from '@/features/engagement/types'
import { celebrate } from '@/lib/celebrate'
import { errorMessage } from '@/lib/errors'
import { useNow } from '@/lib/useNow'
import { colors, hueAlpha, hues, radius, space } from '@/theme'

export const FIRE = colors.fire
export const ICE = colors.ice

/** Live hh:mm:ss to a moment (re-renders only itself via the shared clock). */
function Countdown({ to }: { to: string }) {
  const now = useNow()
  const left = Math.max(0, new Date(to).getTime() - now)
  const h = Math.floor(left / 3_600_000)
  const m = Math.floor((left % 3_600_000) / 60_000)
  const s = Math.floor((left % 60_000) / 1000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    <Text variant="caption" tone="muted" style={{ fontVariant: ['tabular-nums'] }} accessibilityLabel={`${h} hours ${m} minutes left today`}>
      <Text variant="captionStrong" style={{ color: hues.missions, fontVariant: ['tabular-nums'] }}>{pad(h)}:{pad(m)}:{pad(s)}</Text> left · any session counts
    </Text>
  )
}

/** Shown only when it matters: a broken streak a freeze can save, or a live streak not yet kept today. */
export function StreakBanner({ status }: { status?: StreakStatus }) {
  const freeze = useSpendStreakFreeze()
  if (!status) return null

  if (status.can_freeze) {
    return (
      <Animated.View entering={FadeInDown.duration(380)} exiting={FadeOut} style={{ borderRadius: radius.lg, borderWidth: 1, borderColor: colors.iceBorder, backgroundColor: colors.iceSurface, padding: space(4), gap: space(3) }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
          <Text style={{ fontSize: 30 }}>❄️</Text>
          <View style={{ flex: 1, gap: space(0.5) }}>
            <Text variant="heading">Save your {status.saveable_streak}-day streak</Text>
            <Text variant="caption" tone="muted">
              Yesterday slipped by. Spend 1 of your {status.freezes} {status.freezes === 1 ? 'freeze' : 'freezes'} and it’s like it never happened.
            </Text>
          </View>
        </View>
        <Button
          title="Use a streak freeze"
          variant="secondary"
          loading={freeze.isPending}
          icon={<Ionicons name="snow" size={16} color={ICE} />}
          onPress={() => freeze.mutate(undefined, { onSuccess: () => celebrate() })}
        />
        {freeze.error && <Text variant="caption" tone="danger">{errorMessage(freeze.error)}</Text>}
      </Animated.View>
    )
  }

  const atRisk = status.streak > 0 && !status.trained_today && !status.rest_today
  if (!atRisk) return null

  // One slim row: flame · "14-day streak at risk" + live countdown · round camera button.
  return (
    <Animated.View entering={FadeInDown.duration(380)} exiting={FadeOut}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Your ${status.streak}-day streak is at risk. Quick check-in`}
        onPress={() => router.navigate('/workout/quick')}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: space(2.5), paddingLeft: space(3), paddingRight: space(2.5), borderRadius: radius.pill, backgroundColor: pressed ? colors.surface2 : colors.surface })}
      >
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: hueAlpha(hues.missions, 0.14), alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="flame" size={18} color={hues.missions} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="captionStrong" numberOfLines={1}>{status.streak}-day streak at risk</Text>
          <Countdown to={status.day_ends_at} />
        </View>
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="camera" size={17} color={colors.accentText} />
        </View>
      </Pressable>
    </Animated.View>
  )
}
