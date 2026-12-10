import { useState } from 'react'
import { View } from 'react-native'
import { Avatar, Button, Card, EmptyState, ErrorText, Skeleton, Text } from '@/components/ui'
import { errorMessage } from '@/lib/errors'
import { colors, space } from '@/theme'
import { useWeeklyChampions } from '../hooks'

function weekLabel(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

function Champion({ icon, name, avatar, value }: { icon: string; name: string | null; avatar: string | null; value: string }) {
  if (!name) {
    return (
      <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
        <Text style={{ fontSize: 16 }}>{icon}</Text>
        <Text variant="caption" tone="faint">No champion</Text>
      </View>
    )
  }
  return (
    <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
      <Avatar name={name} url={avatar} size={28} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="captionStrong" numberOfLines={1}>{icon} {name}</Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>{value}</Text>
      </View>
    </View>
  )
}

/** Weekly champions (steps + workouts) for the last 8 finished weeks. Hidden-rank members and breaks are respected. */
export function HallOfFame({ squadId }: { squadId: string }) {
  const { data, isLoading, error } = useWeeklyChampions(squadId)
  const [all, setAll] = useState(false)

  if (isLoading) {
    return (
      <Card style={{ gap: space(3) }}>
        {[0, 1, 2].map((i) => <Skeleton key={i} height={36} />)}
      </Card>
    )
  }
  if (error) return <ErrorText error={errorMessage(error)} />
  const weeks = (data ?? []).filter((w) => w.steps_user_id || w.workouts_user_id)
  if (!weeks.length) {
    return (
      <Card style={{ padding: 0 }}>
        <EmptyState title="No champions yet" hint="Each finished week crowns a steps champion and a workouts champion." />
      </Card>
    )
  }

  // Progressive disclosure: the last 3 weeks, the rest one tap away.
  const shown = all ? weeks : weeks.slice(0, 3)
  return (
    <View style={{ gap: space(2) }}>
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        {shown.map((w, i) => (
          <View key={w.week_start} style={{ padding: space(3.5), gap: space(2), borderTopWidth: i ? 1 : 0, borderColor: colors.border }}>
            <Text variant="label" tone={i === 0 ? 'accent' : 'muted'}>{i === 0 ? 'Last week' : `Week of ${weekLabel(w.week_start)}`}</Text>
            <View style={{ flexDirection: 'row', gap: space(3) }}>
              <Champion icon="👟" name={w.steps_name} avatar={w.steps_avatar} value={`${(w.steps ?? 0).toLocaleString()} steps`} />
              <Champion icon="🏋️" name={w.workouts_name} avatar={w.workouts_avatar} value={`${w.workout_days ?? 0} workout day${w.workout_days === 1 ? '' : 's'}`} />
            </View>
          </View>
        ))}
      </Card>
      {weeks.length > 3 && <Button size="sm" variant="ghost" title={all ? 'Show less' : `See all ${weeks.length} weeks`} onPress={() => setAll((v) => !v)} />}
    </View>
  )
}
