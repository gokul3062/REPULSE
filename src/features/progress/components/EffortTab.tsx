import { Ionicons } from '@expo/vector-icons'
import { View } from 'react-native'
import { BarChart, HeatLegend, YearHeatmap } from '@/components/charts'
import { Card, ErrorText, Text } from '@/components/ui'
import { useProfile } from '@/features/profile/hooks'
import { errorMessage } from '@/lib/errors'
import { accentAlpha, colors, space } from '@/theme'
import { addDays, fmtDay, fmtShort, minutesByDay, parseDate } from '../calc'
import { useStepHistory } from '../hooks'
import type { ActivityRow } from '../types'
import { CardSkeleton, compact, MiniStat, SectionHeader } from './bits'

export function EffortTab({ rows, today }: { rows: ActivityRow[]; today: string }) {
  return (
    <View style={{ gap: space(4) }}>
      <StepsHistory today={today} />
      <YearActivity rows={rows} today={today} />
    </View>
  )
}

/** Last 30 days of steps against the daily goal. */
function StepsHistory({ today }: { today: string }) {
  const { data: profile } = useProfile()
  const goal = profile?.daily_step_goal ?? 10_000
  const from = addDays(today, -29)
  const { data: logs = [], isLoading, error } = useStepHistory(from, today)
  const byDay = new Map(logs.map((l) => [l.log_date, l.steps]))
  const bars = Array.from({ length: 30 }, (_, i) => {
    const d = addDays(from, i)
    return { key: d, value: byDay.get(d) ?? 0, label: (29 - i) % 7 === 0 ? String(parseDate(d).getDate()) : '' }
  })
  const logged = logs.filter((l) => l.steps > 0)
  const avg = logged.length ? Math.round(logged.reduce((a, l) => a + l.steps, 0) / logged.length) : 0
  const best = logged.reduce<(typeof logs)[number] | null>((b, l) => (!b || l.steps > b.steps ? l : b), null)
  const hit = logged.filter((l) => l.steps >= goal).length

  return (
    <View style={{ gap: space(3) }}>
      <SectionHeader title="Steps" caption={`Last 30 days · goal ${goal.toLocaleString()} a day`} />
      <ErrorText error={error ? errorMessage(error) : null} />
      {isLoading ? (
        <CardSkeleton height={150} />
      ) : (
        <Card style={{ gap: space(3) }}>
          <BarChart
            data={bars}
            height={150}
            goal={goal}
            goalLabel={`Goal ${compact(goal)}`}
            highlightKey={today}
            colorFor={(d) => (d.key === today ? colors.accent : d.value >= goal ? accentAlpha(0.45) : colors.surface3)}
            formatValue={compact}
            formatTooltip={(d) => `${fmtDay(d.key)} · ${d.value ? `${d.value.toLocaleString()} steps` : 'no steps logged'}`}
          />
          {logged.length === 0 && <Text tone="muted">No steps logged yet. Add today’s steps on Home, or set up the iPhone Shortcut to sync them automatically.</Text>}
        </Card>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(3) }}>
        <MiniStat value={avg} label="Avg per logged day" icon={<Ionicons name="footsteps-outline" size={18} color={colors.accent} />} />
        <MiniStat
          value={best?.steps ?? 0}
          label={best ? `Best · ${fmtShort(best.log_date)}` : 'Best day'}
          icon={<Ionicons name="ribbon-outline" size={18} color={colors.accent} />}
          accent={!!best && best.steps >= goal}
        />
        <MiniStat value={hit} label={`Days at goal (of ${logged.length})`} icon={<Ionicons name="checkmark-done-outline" size={18} color={colors.accent} />} />
      </View>
    </View>
  )
}

/** GitHub-style year of training, shaded by minutes. */
function YearActivity({ rows, today }: { rows: ActivityRow[]; today: string }) {
  const values = minutesByDay(rows)
  const from = addDays(today, -364)
  const days = Object.keys(values).filter((k) => k >= from && k <= today)
  return (
    <View style={{ gap: space(3) }}>
      <SectionHeader title="Your year" caption={`${days.length} training days in the last 12 months`} />
      <Card style={{ gap: space(3) }}>
        <YearHeatmap end={today} values={values} />
        <HeatLegend extra="Shaded by minutes" />
      </Card>
    </View>
  )
}
