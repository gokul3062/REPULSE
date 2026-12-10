import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { HeatLegend, Heatmap } from '@/components/charts'
import { Flame } from '@/components/motion/Flame'
import { Lottie } from '@/components/motion/Lottie'
import { AnimatedNumber, Card, ErrorText, Skeleton, Text } from '@/components/ui'
import { errorMessage } from '@/lib/errors'
import { colors, space } from '@/theme'
import { fmtDay, fmtMonth, minutesByDay, parseDate } from '../calc'
import { useStreakStats } from '../hooks'
import type { ActivityRow } from '../types'
import { SectionHeader } from './bits'

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Rest-aware streak hero + month calendar heatmap. */
export function StreakSection({ rows, today, restDays }: { rows: ActivityRow[]; today: string; restDays: number[] }) {
  const { data: stats, isLoading, error } = useStreakStats()
  const streak = stats?.rest_aware_current ?? 0
  const protectedByRest = !!stats && stats.rest_aware_current > stats.current

  return (
    <View style={{ gap: space(3) }}>
      <SectionHeader title="Streaks" caption={restDays.length ? `Planned rest: ${restDays.map((d) => DAY_NAMES[d]).join(', ')} – they never break a streak` : 'Plan rest days in your profile so they don’t break your streak'} />
      <ErrorText error={error ? errorMessage(error) : null} />
      <Card accent={streak > 0} style={{ gap: space(4) }}>
        {isLoading ? (
          <View style={{ gap: space(2) }}>
            <Skeleton width={120} height={44} />
            <Skeleton width="60%" height={12} />
          </View>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
            {streak > 0 ? <Lottie name="streak" size={72} /> : <Flame active={false} size={40} />}
            <View style={{ flex: 1, minWidth: 0 }}>
              <AnimatedNumber value={streak} variant="hero" tone={streak > 0 ? 'accent' : 'muted'} />
              <Text variant="bodyStrong">day streak</Text>
              <Text variant="caption" tone="muted">
                {streak === 0 ? 'No active streak. Train today to light it up.' : protectedByRest ? 'Your planned rest day kept it alive.' : 'Keep showing up for your squad.'}
              </Text>
            </View>
          </View>
        )}
        <View style={{ flexDirection: 'row', gap: space(2) }}>
          <Pill label="Longest" value={stats?.longest ?? 0} />
          <Pill label="Training days" value={stats?.total_days ?? 0} />
          <Pill label="Without rest days" value={stats?.current ?? 0} />
        </View>
      </Card>
      <StreakCalendar rows={rows} today={today} restDays={restDays} />
    </View>
  )
}

function Pill({ label, value }: { label: string; value: number }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface2, borderRadius: 12, padding: space(2.5), gap: 2 }}>
      <AnimatedNumber value={value} variant="heading" />
      <Text variant="caption" tone="muted" numberOfLines={1}>{label}</Text>
    </View>
  )
}

function StreakCalendar({ rows, today, restDays }: { rows: ActivityRow[]; today: string; restDays: number[] }) {
  const t = parseDate(today)
  const [cursor, setCursor] = useState({ y: t.getFullYear(), m: t.getMonth() })
  const [selected, setSelected] = useState<string | null>(null)
  const values = minutesByDay(rows)
  const first = rows[0]?.local_date
  const atCurrent = cursor.y === t.getFullYear() && cursor.m === t.getMonth()
  const firstDate = first ? parseDate(first) : t
  const atFirst = cursor.y < firstDate.getFullYear() || (cursor.y === firstDate.getFullYear() && cursor.m <= firstDate.getMonth())

  const prefix = `${cursor.y}-${String(cursor.m + 1).padStart(2, '0')}`
  const monthDays = Object.keys(values).filter((k) => k.startsWith(prefix))
  const monthMinutes = monthDays.reduce((a, k) => a + values[k], 0)
  const move = (n: number) => {
    setSelected(null)
    setCursor((c) => {
      const d = new Date(c.y, c.m + n, 1)
      return { y: d.getFullYear(), m: d.getMonth() }
    })
  }
  const selectedWorkouts = selected ? rows.filter((r) => r.local_date === selected).length : 0

  return (
    <Card style={{ gap: space(3) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Pressable accessibilityLabel="Previous month" disabled={atFirst} onPress={() => move(-1)} hitSlop={10} style={{ opacity: atFirst ? 0.3 : 1 }}>
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text variant="heading">{fmtMonth(cursor.y, cursor.m)}</Text>
          <Text variant="caption" tone="muted">{monthDays.length} {monthDays.length === 1 ? 'day' : 'days'} trained · {monthMinutes.toLocaleString()} min</Text>
        </View>
        <Pressable accessibilityLabel="Next month" disabled={atCurrent} onPress={() => move(1)} hitSlop={10} style={{ opacity: atCurrent ? 0.3 : 1 }}>
          <Ionicons name="chevron-forward" size={22} color={colors.text} />
        </Pressable>
      </View>
      <Heatmap
        key={prefix}
        year={cursor.y}
        month={cursor.m}
        values={values}
        today={today}
        dimWeekdays={restDays}
        selected={selected}
        onPressDay={(d) => setSelected((s) => (s === d ? null : d))}
      />
      {selected ? (
        <Text variant="captionStrong">
          {fmtDay(selected)} · {values[selected] ? `${values[selected]} min · ${selectedWorkouts} ${selectedWorkouts === 1 ? 'workout' : 'workouts'}` : restDays.includes((parseDate(selected).getDay() + 6) % 7) ? 'Planned rest day' : 'No workout'}
        </Text>
      ) : (
        <HeatLegend extra={restDays.length ? 'Dashed = rest day' : undefined} />
      )}
    </Card>
  )
}
