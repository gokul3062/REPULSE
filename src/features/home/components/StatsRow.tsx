import { Pressable, View } from 'react-native'
import { Flame } from '@/components/motion/Flame'
import { Lottie } from '@/components/motion/Lottie'
import { AnimatedNumber, Text } from '@/components/ui'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'
import { ICE } from './StreakBanner'

const tile = { flex: 1, minWidth: 0, gap: space(1), padding: space(3), backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border } as const

/** Streak (tap → how streaks work) · minutes · kcal this week. */
export function StatsRow({ streak, freezes, minutes, kcal, onStreakPress }: { streak: number; freezes: number; minutes: number; kcal: number; onStreakPress: () => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: space(2.5) }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${streak} day streak, ${freezes} freezes. How streaks work`}
        onPress={() => {
          haptics.tap()
          onStreakPress()
        }}
        style={tile}
      >
        <View style={{ height: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          {streak > 0 ? <Lottie name="streak" size={34} /> : <Flame active={false} size={20} />}
          {freezes > 0 && (
            <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: radius.pill, backgroundColor: 'rgba(127,211,255,0.12)', paddingHorizontal: 5, paddingVertical: 1 }}>
              <Text style={{ fontSize: 10 }}>❄️</Text>
              <Text variant="label" style={{ color: ICE, letterSpacing: 0 }}>{freezes}</Text>
            </View>
          )}
        </View>
        <AnimatedNumber value={streak} style={{ fontSize: 30, lineHeight: 32 }} />
        <Text variant="caption" tone="muted" numberOfLines={1}>day streak</Text>
      </Pressable>
      <View style={tile}>
        <View style={{ height: 34, justifyContent: 'center' }}>
          <Text variant="label" tone="accent" numberOfLines={1}>This week</Text>
        </View>
        <AnimatedNumber value={minutes} style={{ fontSize: 30, lineHeight: 32 }} />
        <Text variant="caption" tone="muted" numberOfLines={1}>active min</Text>
      </View>
      <View style={tile}>
        <View style={{ height: 34, justifyContent: 'center' }}>
          <Text variant="label" tone="accent" numberOfLines={1}>Burned</Text>
        </View>
        <AnimatedNumber value={kcal} style={{ fontSize: 30, lineHeight: 32 }} />
        <Text variant="caption" tone="muted" numberOfLines={1}>kcal est.</Text>
      </View>
    </View>
  )
}
