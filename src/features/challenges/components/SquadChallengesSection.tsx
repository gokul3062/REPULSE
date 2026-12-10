import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Button, Card, Skeleton, Text } from '@/components/ui'
import { ProgressBar } from '@/features/home/components/ProgressBar'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'
import { metricAmount, metricUnit, statusLine } from '../format'
import { useSquadChallenges } from '../hooks'
import { METRIC_LABELS, type SquadChallengeSummary } from '../types'
import { CreateChallengeSheet } from './CreateChallengeSheet'

function ChallengeRow({ c }: { c: SquadChallengeSummary }) {
  const ended = c.status === 'ended'
  const reached = c.total >= c.goal
  const mine = c.scope === 'per_member' ? `You: ${metricAmount(c.metric, c.my_value)}/${metricAmount(c.metric, c.target)}` : `You added ${metricAmount(c.metric, c.my_value)}`
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${c.name}. ${statusLine(c.status, c.days_left, c.starts_on, c.ends_on)}. ${c.total} of ${c.goal} ${metricUnit(c.metric, c.goal)}`}
      onPress={() => {
        haptics.tap()
        router.push({ pathname: '/challenges/[id]', params: { id: c.id } })
      }}
      style={({ pressed }) => ({ gap: space(2), padding: space(3), borderRadius: radius.md, borderWidth: 1, borderColor: 'transparent', backgroundColor: colors.surface2, opacity: pressed ? 0.85 : ended ? 0.75 : 1 })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
        <Ionicons name={METRIC_LABELS[c.metric].icon} size={15} color={reached ? colors.accent : colors.muted} />
        <Text variant="bodyStrong" numberOfLines={1} style={{ flex: 1, minWidth: 0 }}>{c.name}</Text>
        <Text variant="caption" tone={c.status === 'active' ? 'accent' : 'faint'} numberOfLines={1}>{statusLine(c.status, c.days_left, c.starts_on, c.ends_on)}</Text>
      </View>
      <ProgressBar value={c.total / Math.max(1, c.goal)} height={8} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space(2) }}>
        <Text variant="caption" tone="muted" numberOfLines={1} style={{ flexShrink: 1, fontVariant: ['tabular-nums'] }}>
          {metricAmount(c.metric, c.total)} / {metricAmount(c.metric, c.goal)} {metricUnit(c.metric, c.goal)}
        </Text>
        <Text variant="caption" tone={c.scope === 'per_member' && c.my_value >= c.target ? 'accent' : 'muted'} numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>
          {mine}
        </Text>
      </View>
    </Pressable>
  )
}

/** Squad screen section: the squad's time-boxed challenges (active first) and, for admins, a "New" action. */
export function SquadChallengesSection({ squadId, canManage = false }: { squadId: string; canManage?: boolean }) {
  const { data, isLoading, error, refetch } = useSquadChallenges(squadId)
  const [creating, setCreating] = useState(false)
  const live = data?.filter((c) => c.status !== 'ended') ?? []
  const past = data?.filter((c) => c.status === 'ended').slice(0, 3) ?? []

  return (
    <Card style={{ gap: space(3) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
        <Ionicons name="flag" size={16} color={colors.accent} />
        <Text variant="heading" style={{ flex: 1 }}>Squad challenges</Text>
        {canManage && <Button size="sm" variant="secondary" title="New" icon={<Ionicons name="add" size={16} color={colors.text} />} onPress={() => setCreating(true)} />}
      </View>

      {isLoading ? (
        <Skeleton height={86} r={radius.md} />
      ) : error ? (
        <Pressable onPress={() => refetch()}>
          <Text variant="caption" tone="muted">Couldn’t load challenges. Tap to retry.</Text>
        </Pressable>
      ) : live.length === 0 && past.length === 0 ? (
        <View style={{ gap: space(2) }}>
          <Text variant="caption" tone="muted">
            {canManage ? 'Give the squad something to chase together: a week of workouts, minutes or steps.' : 'No challenges yet. Your squad admin can start one.'}
          </Text>
          {canManage && <Button size="sm" title="Start the first challenge" onPress={() => setCreating(true)} />}
        </View>
      ) : (
        <View style={{ gap: space(2) }}>
          {live.map((c) => (
            <ChallengeRow key={c.id} c={c} />
          ))}
          {live.length === 0 && <Text variant="caption" tone="muted">Nothing running right now.</Text>}
          {past.length > 0 && (
            <>
              <Text variant="label" tone="faint" style={{ marginTop: space(1) }}>Finished</Text>
              {past.map((c) => (
                <ChallengeRow key={c.id} c={c} />
              ))}
            </>
          )}
        </View>
      )}

      {canManage && (
        <CreateChallengeSheet
          squadId={squadId}
          visible={creating}
          onClose={() => setCreating(false)}
          onCreated={(id) => router.push({ pathname: '/challenges/[id]', params: { id } })}
        />
      )}
    </Card>
  )
}
