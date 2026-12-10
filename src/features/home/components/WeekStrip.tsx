import { Ionicons } from '@expo/vector-icons'
import { View } from 'react-native'
import Animated, { ZoomIn } from 'react-native-reanimated'
import { Text } from '@/components/ui'
import { localDate } from '@/lib/dates'
import { colors, hueAlpha, hues, space } from '@/theme'

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

/** Mon–Sun row: trained days filled, today ringed, planned rest days dimmed. */
export function WeekStrip({ trainedDays, restDays = [] }: { trainedDays: string[]; restDays?: number[] }) {
  const now = new Date()
  const monday = new Date(now)
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7))
  const today = localDate(now)

  return (
    <View style={{ flexDirection: 'row', gap: 2 }}>
      {LETTERS.map((letter, i) => {
        const d = new Date(monday)
        d.setDate(monday.getDate() + i)
        const key = localDate(d)
        const done = trainedDays.includes(key)
        const isToday = key === today
        const rest = restDays.includes(i)
        return (
          <View key={key} style={{ flex: 1, alignItems: 'center', gap: space(1.5) }}>
            <Text variant="label" tone={isToday ? 'default' : 'faint'}>{letter}</Text>
            <View style={{ width: '88%', maxWidth: 34, aspectRatio: 1, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? hueAlpha(hues.training, 0.18) : colors.surface2, borderWidth: !done && isToday ? 1 : 0, borderColor: colors.muted, opacity: rest && !done ? 0.5 : 1 }}>
              {done ? (
                <Animated.View entering={ZoomIn.springify().delay(i * 40)}>
                  <Ionicons name="checkmark" size={17} color={hues.training} />
                </Animated.View>
              ) : rest ? (
                <Ionicons name="moon-outline" size={13} color={colors.faint} />
              ) : (
                <Text variant="caption" tone="faint">{d.getDate()}</Text>
              )}
            </View>
          </View>
        )
      })}
    </View>
  )
}
