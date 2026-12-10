import { useState } from 'react'
import { View } from 'react-native'
import { Button, Card, ErrorText, Skeleton, Text } from '@/components/ui'
import { errorMessage } from '@/lib/errors'
import { space } from '@/theme'
import { nextDay, shortDate } from '../format'
import { useEndBreak, useWellbeing } from '../hooks'
import { PAUSE_REASONS } from '../types'
import { TakeABreakSheet } from './TakeABreakSheet'

/** Break status + actions: "Take a break" when active, or the running break with "End break" / "Change". */
export function BreakCard() {
  const { data, isLoading } = useWellbeing()
  const end = useEndBreak()
  const [open, setOpen] = useState(false)

  if (isLoading || !data) {
    return (
      <Card style={{ gap: space(2) }}>
        <Skeleton width="50%" height={18} />
        <Skeleton width="90%" height={12} />
      </Card>
    )
  }

  const pause = data.pause
  const reason = pause ? PAUSE_REASONS.find((r) => r.value === pause.reason) : null

  return (
    <Card accent={!!pause} style={{ gap: space(3) }}>
      {pause ? (
        <>
          <View style={{ gap: space(1) }}>
            <Text variant="heading">You’re on a break 🌿</Text>
            <Text tone="muted">
              {reason ? `${reason.emoji} ${reason.label}. ` : ''}
              {pause.ends_on ? `Back on ${shortDate(nextDay(pause.ends_on))}` : 'No end date. Come back whenever you’re ready'}
              {pause.days_left != null ? ` (${pause.days_left} day${pause.days_left === 1 ? '' : 's'} left).` : '.'}
            </Text>
            {pause.note ? <Text variant="caption" tone="faint">“{pause.note}”</Text> : null}
            <Text variant="caption" tone="muted">Your streak is safe and you’re out of the rankings until you’re back.</Text>
          </View>
          <ErrorText error={end.error ? errorMessage(end.error) : null} />
          <View style={{ flexDirection: 'row', gap: space(2) }}>
            <Button title="I’m back" style={{ flex: 1 }} loading={end.isPending} onPress={() => end.mutate()} />
            <Button title="Change" variant="secondary" style={{ flex: 1 }} onPress={() => setOpen(true)} />
          </View>
        </>
      ) : (
        <>
          <View style={{ gap: space(1) }}>
            <Text variant="heading">Take a break</Text>
            <Text tone="muted">Sick, injured or just need time? Pause guilt-free. Your streak stays safe and nobody will nudge you.</Text>
          </View>
          <Button title="Take a break" variant="secondary" onPress={() => setOpen(true)} />
        </>
      )}
      {open && <TakeABreakSheet visible onClose={() => setOpen(false)} current={pause} />}
    </Card>
  )
}
