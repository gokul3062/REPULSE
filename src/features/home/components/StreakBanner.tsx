import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { View } from 'react-native'
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated'
import { Flame } from '@/components/motion/Flame'
import { Button, Text } from '@/components/ui'
import { useSpendStreakFreeze } from '@/features/engagement/hooks'
import type { StreakStatus } from '@/features/engagement/types'
import { celebrate } from '@/lib/celebrate'
import { errorMessage } from '@/lib/errors'
import { useNow } from '@/lib/useNow'
import { colors, radius, space } from '@/theme'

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
    <Text variant="number" style={{ color: FIRE, fontSize: 30, lineHeight: 32, fontVariant: ['tabular-nums'] }} accessibilityLabel={`${h} hours ${m} minutes left today`}>
      {pad(h)}:{pad(m)}:{pad(s)}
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

  return (
    <Animated.View entering={FadeInDown.duration(380)} exiting={FadeOut} style={{ borderRadius: radius.lg, borderWidth: 1, borderColor: colors.fireBorder, backgroundColor: colors.fireSurface, padding: space(4), gap: space(3) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
        <Flame active size={24} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="label" style={{ color: FIRE }}>Streak at risk</Text>
          <Text variant="heading" numberOfLines={2}>Keep your {status.streak}-day streak alive</Text>
        </View>
        {status.freezes > 0 && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, borderRadius: radius.pill, backgroundColor: colors.iceDim, paddingHorizontal: space(2), paddingVertical: space(1) }}>
            <Text style={{ fontSize: 12 }}>❄️</Text>
            <Text variant="captionStrong" style={{ color: ICE }}>{status.freezes}</Text>
          </View>
        )}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), flexWrap: 'wrap' }}>
        <View style={{ flexGrow: 1 }}>
          <Countdown to={status.day_ends_at} />
          <Text variant="caption" tone="muted">left today · any session counts</Text>
        </View>
        <Button
          title="Quick check-in"
          size="sm"
          icon={<Ionicons name="camera" size={16} color={colors.accentText} />}
          onPress={() => router.navigate('/workout/quick')}
          style={{ flexGrow: 1 }}
        />
      </View>
    </Animated.View>
  )
}
