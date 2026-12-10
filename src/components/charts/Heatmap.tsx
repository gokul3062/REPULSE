import { Pressable, StyleSheet, View } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'
import { Text } from '@/components/ui'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'

/** Five shades: empty → full accent. */
export const HEAT_COLORS = [colors.surface2, 'rgba(183, 243, 74, 0.28)', 'rgba(183, 243, 74, 0.5)', 'rgba(183, 243, 74, 0.75)', colors.accent] as const

/** Default thresholds (minutes): 1–19, 20–39, 40–59, 60+. */
export const DEFAULT_LEVELS = [1, 20, 40, 60] as const

export function heatLevel(value: number, levels: readonly number[] = DEFAULT_LEVELS) {
  let lvl = 0
  levels.forEach((t, i) => {
    if (value >= t) lvl = i + 1
  })
  return lvl
}

const pad = (n: number) => String(n).padStart(2, '0')
const key = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

interface MonthProps {
  year: number
  /** 0 = January */
  month: number
  /** YYYY-MM-DD → value (e.g. minutes trained). */
  values: Record<string, number>
  /** YYYY-MM-DD of today: ringed; later days are faded. */
  today?: string
  /** Weekdays to dim (0 = Monday … 6 = Sunday), e.g. planned rest days. */
  dimWeekdays?: number[]
  levels?: readonly number[]
  onPressDay?: (date: string, value: number) => void
  selected?: string | null
}

/** Month calendar heatmap (Monday-first), GitHub-style shading by value. */
export function Heatmap({ year, month, values, today, dimWeekdays = [], levels = DEFAULT_LEVELS, onPressDay, selected }: MonthProps) {
  const first = new Date(year, month, 1)
  const lead = (first.getDay() + 6) % 7
  const days = new Date(year, month + 1, 0).getDate()
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  while (cells.length % 7) cells.push(null)
  const weeks = Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7))

  return (
    <View style={{ gap: space(1.5) }}>
      <View style={styles.row}>
        {WEEKDAYS.map((l, i) => (
          <Text key={i} variant="label" tone={dimWeekdays.includes(i) ? 'faint' : 'muted'} style={styles.head}>{l}</Text>
        ))}
      </View>
      {weeks.map((week, w) => (
        <View key={w} style={styles.row}>
          {week.map((d, i) => {
            if (d == null) return <View key={i} style={styles.cellWrap} />
            const k = key(year, month, d)
            const v = values[k] ?? 0
            const lvl = heatLevel(v, levels)
            const future = !!today && k > today
            const isToday = k === today
            const rest = dimWeekdays.includes(i) && v === 0
            return (
              <View key={k} style={styles.cellWrap}>
                <Animated.View entering={FadeIn.delay(Math.min((w * 7 + i) * 10, 360))} style={{ flex: 1 }}>
                  <Pressable
                    accessibilityLabel={`${k}: ${v}`}
                    disabled={!onPressDay || future}
                    onPress={() => {
                      haptics.tap()
                      onPressDay?.(k, v)
                    }}
                    style={[
                      styles.cell,
                      { backgroundColor: HEAT_COLORS[lvl], opacity: future ? 0.3 : rest ? 0.45 : 1 },
                      rest && styles.rest,
                      isToday && styles.today,
                      selected === k && styles.selected,
                    ]}
                  >
                    <Text variant="caption" tone={lvl >= 3 ? 'onAccent' : lvl ? 'default' : 'faint'} style={{ fontSize: 11 }}>{d}</Text>
                  </Pressable>
                </Animated.View>
              </View>
            )
          })}
        </View>
      ))}
    </View>
  )
}

/** Less ▢▢▢▢▢ More legend. */
export function HeatLegend({ extra }: { extra?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(1.5) }}>
      <Text variant="caption" tone="faint">Less</Text>
      {HEAT_COLORS.map((c) => (
        <View key={c} style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: c }} />
      ))}
      <Text variant="caption" tone="faint">More</Text>
      {extra && <Text variant="caption" tone="faint" style={{ marginLeft: 'auto' }}>{extra}</Text>}
    </View>
  )
}

interface YearProps {
  /** YYYY-MM-DD of the last day shown (usually today). */
  end: string
  values: Record<string, number>
  weeks?: number
  levels?: readonly number[]
}

/** GitHub-style year grid: columns are weeks (Monday-first), rows are weekdays. */
export function YearHeatmap({ end, values, weeks = 53, levels = DEFAULT_LEVELS }: YearProps) {
  const [y, m, d] = end.split('-').map(Number)
  const last = new Date(y, m - 1, d)
  const lastMonday = new Date(y, m - 1, d - ((last.getDay() + 6) % 7))
  const columns = Array.from({ length: weeks }, (_, w) => {
    const monday = new Date(lastMonday.getFullYear(), lastMonday.getMonth(), lastMonday.getDate() - (weeks - 1 - w) * 7)
    return Array.from({ length: 7 }, (_, i) => {
      const day = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)
      return { k: key(day.getFullYear(), day.getMonth(), day.getDate()), month: day.getMonth(), date: day.getDate() }
    })
  })

  return (
    <View style={{ gap: space(1) }}>
      <View style={{ flexDirection: 'row', gap: 2 }}>
        {columns.map((col, w) => (
          <View key={w} style={{ flex: 1, gap: 2 }}>
            {col.map((c) => {
              const v = values[c.k] ?? 0
              const future = c.k > end
              return <View key={c.k} style={{ aspectRatio: 1, borderRadius: 2, backgroundColor: future ? 'transparent' : HEAT_COLORS[heatLevel(v, levels)] }} />
            })}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 2 }}>
        {columns.map((col, w) => {
          const firstOfMonth = col.find((c) => c.date === 1)
          return (
            <View key={w} style={{ flex: 1, overflow: 'visible' }}>
              {firstOfMonth && (
                <Text variant="caption" tone="faint" numberOfLines={1} style={{ fontSize: 10, width: 30 }}>
                  {new Date(2000, firstOfMonth.month, 1).toLocaleDateString(undefined, { month: 'short' })}
                </Text>
              )}
            </View>
          )
        })}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space(1.5) },
  head: { flex: 1, textAlign: 'center' },
  cellWrap: { flex: 1, aspectRatio: 1 },
  cell: { flex: 1, borderRadius: radius.sm - 2, alignItems: 'center', justifyContent: 'center' },
  rest: { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.faint },
  today: { borderWidth: 2, borderColor: colors.accent2 },
  selected: { borderWidth: 2, borderColor: colors.text },
})
