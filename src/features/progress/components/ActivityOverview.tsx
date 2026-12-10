import { router } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { BarChart } from '@/components/charts'
import { AnimatedNumber, Button, Card, Segmented, Text } from '@/components/ui'
import { useUnits } from '@/features/workouts/units'
import { space } from '@/theme'
import { bucketize, fmtDay, fmtShort, pctChange, periodWindow, totals } from '../calc'
import type { ActivityRow, Period } from '../types'
import { compact, Delta, MiniStat, SectionHeader } from './bits'

const PERIODS: { value: Period; label: string }[] = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
]

/** Week / Month / Year: minutes chart, totals and change vs the previous period of the same length. */
export function ActivityOverview({ rows, today }: { rows: ActivityRow[]; today: string }) {
  const units = useUnits()
  const [period, setPeriod] = useState<Period>('week')
  const w = periodWindow(period, today)
  const cur = totals(rows, w.from, w.to)
  const prev = totals(rows, w.prevFrom, w.prevTo)
  const bars = bucketize(rows, w.buckets)
  const byKey = new Map(bars.map((b) => [b.key, b]))
  const prevLabel = period === 'week' ? 'vs previous 7 days' : period === 'month' ? 'vs previous 30 days' : 'vs the 52 weeks before'

  const volume = cur.volumeKg / units.toKg
  const distance = cur.distanceKm / units.toKm

  return (
    <View style={{ gap: space(3) }}>
      <SectionHeader title="Activity" caption={`${w.caption} · ${prevLabel}`} />
      <Segmented value={period} onChange={setPeriod} options={PERIODS} />
      <Card style={{ gap: space(3) }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <View>
            <Text variant="label" tone="accent">Active minutes</Text>
            <AnimatedNumber value={cur.minutes} variant="display" />
          </View>
          <View style={{ alignItems: 'flex-end', gap: 2 }}>
            <Delta pct={pctChange(cur.minutes, prev.minutes)} hasCurrent={cur.minutes > 0} />
            <Text variant="caption" tone="faint">{prev.minutes.toLocaleString()} min before</Text>
          </View>
        </View>
        <BarChart
          key={period}
          data={bars.map((b) => ({ key: b.key, value: b.minutes, label: b.label }))}
          height={150}
          highlightKey={period !== 'year' && (byKey.get(today)?.minutes ?? 0) > 0 ? today : undefined}
          formatValue={(v) => `${compact(v)}m`}
          formatTooltip={(d) => {
            const b = byKey.get(d.key)!
            const when = period === 'year' ? `Week of ${fmtShort(b.from)}` : fmtDay(b.from)
            return `${when} · ${b.minutes} min · ${b.workouts} ${b.workouts === 1 ? 'workout' : 'workouts'}`
          }}
        />
        {cur.workouts === 0 && (
          <View style={{ gap: space(2), alignItems: 'flex-start' }}>
            <Text tone="muted">No workouts in this window yet. Log one and watch the bars climb.</Text>
            <Button size="sm" variant="secondary" title="Start a workout" onPress={() => router.navigate('/workout')} />
          </View>
        )}
      </Card>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(3) }}>
        <MiniStat value={cur.workouts} label="Workouts" footer={<Delta pct={pctChange(cur.workouts, prev.workouts)} hasCurrent={cur.workouts > 0} />} />
        <MiniStat value={cur.kcal} label="kcal (estimate)" format={compact} footer={<Delta pct={pctChange(cur.kcal, prev.kcal)} hasCurrent={cur.kcal > 0} />} />
        <MiniStat value={volume} label={`${units.weightUnit} volume`} format={compact} footer={<Delta pct={pctChange(cur.volumeKg, prev.volumeKg)} hasCurrent={cur.volumeKg > 0} />} />
        <MiniStat
          value={Math.round(distance * 10)}
          label={`${units.distanceUnit} distance`}
          format={(n) => (n / 10).toLocaleString(undefined, { maximumFractionDigits: 1 })}
          footer={<Delta pct={pctChange(cur.distanceKm, prev.distanceKm)} hasCurrent={cur.distanceKm > 0} />}
        />
      </View>
    </View>
  )
}
