import { Ionicons } from '@expo/vector-icons'
import { Pressable, View } from 'react-native'
import Animated, { ZoomIn } from 'react-native-reanimated'
import { ProgressRing } from '@/components/motion/SuccessRing'
import { Text } from '@/components/ui'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'
import { formatDay, iconFor } from '../format'
import { TIER_COLORS, type Achievement, type Tier } from '../types'

interface MedallionProps {
  icon: string
  tier: Tier
  earned: boolean
  /** secret and not earned yet */
  secret?: boolean
  /** 0..1, shown as a ring around a locked badge */
  progress?: number
  size?: number
}

/** Round badge: lit in its tier colour when earned, grey with a progress ring when locked, "?" when secret. */
export function Medallion({ icon, tier, earned, secret, progress = 0, size = 64 }: MedallionProps) {
  const tint = TIER_COLORS[tier]
  const inner = size - 12
  const face = (
    <View
      style={{
        width: inner,
        height: inner,
        borderRadius: inner / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: earned ? `${tint}26` : colors.surface2,
        borderWidth: earned ? 2 : 1,
        borderColor: earned ? tint : colors.border,
        borderStyle: secret ? 'dashed' : 'solid',
      }}
    >
      {secret ? (
        <Text variant="heading" tone="faint" style={{ fontSize: inner * 0.34, lineHeight: inner * 0.42 }}>???</Text>
      ) : (
        <Ionicons name={iconFor(icon)} size={inner * 0.46} color={earned ? tint : colors.faint} />
      )}
    </View>
  )
  if (earned || secret || progress <= 0) {
    return <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>{face}</View>
  }
  return (
    <ProgressRing value={progress} size={size} stroke={4} color={tint}>
      {face}
    </ProgressRing>
  )
}

/** Grid tile for the trophy cabinet. */
export function BadgeTile({ a, width, isNew, onPress }: { a: Achievement; width: number; isNew?: boolean; onPress: () => void }) {
  const earned = !!a.earned_at
  const secret = a.hidden && !earned
  const caption = earned
    ? a.repeatable && (a.context.count ?? 0) > 1
      ? `× ${a.context.count}`
      : formatDay(a.earned_at!)
    : secret
      ? 'Secret'
      : a.progressive && a.progress > 0
        ? `${a.progress}%`
        : 'Locked'
  const size = Math.min(72, Math.max(56, width - space(8)))
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${a.name}. ${earned ? `Earned ${formatDay(a.earned_at!)}` : secret ? 'Secret badge' : `Locked, ${a.progress}%`}`}
      onPress={() => {
        haptics.tap()
        onPress()
      }}
      style={({ pressed }) => ({
        width,
        alignItems: 'center',
        gap: space(1.5),
        paddingVertical: space(3),
        paddingHorizontal: space(1),
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: isNew ? colors.accent : colors.border,
        backgroundColor: earned ? colors.surface : colors.bgElevated,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Medallion icon={a.icon} tier={a.tier} earned={earned} secret={secret} progress={a.progressive ? a.progress / 100 : 0} size={size} />
      <Text variant="captionStrong" numberOfLines={2} tone={earned ? 'default' : 'muted'} style={{ textAlign: 'center', fontSize: 12, lineHeight: 15, minHeight: 30 }}>
        {a.name}
      </Text>
      <Text variant="caption" tone={earned ? 'accent' : 'faint'} numberOfLines={1} style={{ fontSize: 11, lineHeight: 14, fontVariant: ['tabular-nums'] }}>
        {caption}
      </Text>
      {isNew && (
        <Animated.View entering={ZoomIn.springify()} style={{ position: 'absolute', top: space(1.5), right: space(1.5), borderRadius: radius.pill, backgroundColor: colors.accent, paddingHorizontal: space(1.5), paddingVertical: 1 }}>
          <Text variant="label" tone="onAccent" style={{ fontSize: 9, letterSpacing: 0.8 }}>New</Text>
        </Animated.View>
      )}
    </Pressable>
  )
}
