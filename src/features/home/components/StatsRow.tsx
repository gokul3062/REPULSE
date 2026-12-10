import { Ionicons } from '@expo/vector-icons'
import { View } from 'react-native'
import { Flame } from '@/components/motion/Flame'
import { Lottie } from '@/components/motion/Lottie'
import { BentoTile, Text } from '@/components/ui'
import { onTint, onTintChip, radius, space } from '@/theme'

const row = { flexGrow: 1, flexBasis: 0 } as const

/** Bento row: streak (tap → how streaks work) · active minutes · kcal this week. */
export function StatsRow({ streak, freezes, minutes, kcal, onStreakPress }: { streak: number; freezes: number; minutes: number; kcal: number; onStreakPress: () => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: space(2.5) }}>
      <BentoTile
        tint="lilac"
        style={row}
        value={streak}
        label="day streak"
        icon={streak > 0 ? <Lottie name="streak" size={28} /> : <Flame active={false} size={20} />}
        corner={
          freezes > 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: radius.pill, backgroundColor: onTintChip, paddingHorizontal: 5, paddingVertical: 1 }}>
              <Text style={{ fontSize: 10 }}>❄️</Text>
              <Text variant="label" tone="onTint" style={{ letterSpacing: 0 }}>{freezes}</Text>
            </View>
          ) : undefined
        }
        onPress={onStreakPress}
        accessibilityLabel={`${streak} day streak, ${freezes} freezes. How streaks work`}
      />
      <BentoTile tint="mint" style={row} value={minutes} label="active min" icon={<Ionicons name="time-outline" size={20} color={onTint} />} />
      <BentoTile tint="amber" style={row} value={kcal} label="kcal est." icon={<Ionicons name="flame-outline" size={20} color={onTint} />} />
    </View>
  )
}
