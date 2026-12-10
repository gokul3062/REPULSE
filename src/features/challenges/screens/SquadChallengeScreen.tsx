import { Ionicons } from '@expo/vector-icons'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { Screen } from '@/components/layout/Screen'
import { Lottie } from '@/components/motion/Lottie'
import { Avatar, Button, Card, EmptyState, ErrorText, Skeleton, Text } from '@/components/ui'
import { ProgressBar } from '@/features/home/components/ProgressBar'
import { errorMessage } from '@/lib/errors'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'
import { TenMinuteButton } from '../components/TenMinuteButton'
import { metricAmount, metricUnit, shortDay, statusLine } from '../format'
import { useDeleteSquadChallenge, useSquadChallenge } from '../hooks'
import { METRIC_LABELS, type BoardRow, type SquadChallengeBoard } from '../types'

function BackButton() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      hitSlop={10}
      onPress={() => {
        haptics.tap()
        if (router.canGoBack()) router.back()
        else router.replace('/squads')
      }}
    >
      <Ionicons name="chevron-back" size={26} color={colors.text} />
    </Pressable>
  )
}

/** One member's contribution. No rank numbers: the board celebrates effort without putting anyone "last". */
function MemberRow({ r, b, index }: { r: BoardRow; b: SquadChallengeBoard; index: number }) {
  const perMember = b.scope === 'per_member'
  const share = perMember ? r.value / Math.max(1, b.target) : r.value / Math.max(1, b.total)
  return (
    <Animated.View
      entering={FadeInDown.delay(Math.min(index, 6) * 50).duration(320)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3), borderRadius: radius.md, backgroundColor: r.is_me ? colors.accentDim : colors.surface2 }}
    >
      <Avatar name={r.display_name} url={r.avatar_url} size={36} />
      <View style={{ flex: 1, minWidth: 0, gap: space(1.5) }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
          <Text variant="bodyStrong" numberOfLines={1} style={{ flex: 1, minWidth: 0 }}>{r.is_me ? 'You' : r.display_name}</Text>
          {r.done && <Ionicons name="checkmark-circle" size={16} color={colors.accent} />}
          <Text variant="captionStrong" tone={r.value > 0 ? 'default' : 'faint'} style={{ fontVariant: ['tabular-nums'] }}>
            {r.value > 0 ? `${metricAmount(b.metric, r.value)}${perMember ? `/${metricAmount(b.metric, b.target)}` : ''}` : 'Ready to start'}
          </Text>
        </View>
        <ProgressBar value={share} height={6} delay={200 + index * 40} color={r.done ? colors.accent : colors.accent2} />
      </View>
    </Animated.View>
  )
}

/** /challenges/[id] – a squad challenge's progress board. Squad members only (checked by the RPC). */
export function SquadChallengeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const q = useSquadChallenge(id)
  const b = q.data
  const remove = useDeleteSquadChallenge(b?.squad_id)
  const [confirm, setConfirm] = useState(false)

  if (q.isLoading) {
    return (
      <Screen>
        <BackButton />
        <Skeleton height={28} width="60%" />
        <Skeleton height={140} r={20} />
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} height={62} r={14} />
        ))}
      </Screen>
    )
  }
  if (q.error || !b) {
    return (
      <Screen>
        <BackButton />
        <EmptyState title="Challenge not found" hint="It may have been removed, or it belongs to a squad you’re not in." action={<Button variant="secondary" title="Back to squads" onPress={() => router.replace('/squads')} />} />
      </Screen>
    )
  }

  const perMember = b.scope === 'per_member'
  const reached = b.total >= b.goal
  const me = b.board.find((r) => r.is_me)
  const started = b.board.filter((r) => r.value > 0)
  const waiting = b.board.filter((r) => r.value === 0)
  const unit = metricUnit(b.metric, b.goal)
  const remaining = Math.max(0, b.goal - b.total)

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space(3) }}>
        <View style={{ paddingTop: space(1) }}>
          <BackButton />
        </View>
        <View style={{ flex: 1, gap: space(1) }}>
          <Text variant="label" tone="accent">
            {METRIC_LABELS[b.metric].label} · {perMember ? 'each member' : 'squad total'}
          </Text>
          <Text variant="title">{b.name}</Text>
          <Text tone="muted">
            {shortDay(b.starts_on)} – {shortDay(b.ends_on)} · {statusLine(b.status, b.days_left, b.starts_on, b.ends_on)}
          </Text>
        </View>
      </View>

      <Card accent={reached} style={{ gap: space(3) }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text variant="number" numberOfLines={1} adjustsFontSizeToFit>
              {metricAmount(b.metric, b.total)}
              <Text variant="heading" tone="muted"> / {metricAmount(b.metric, b.goal)} {unit}</Text>
            </Text>
            <Text variant="caption" tone="muted">
              {reached
                ? 'Goal reached. What a squad!'
                : b.status === 'ended'
                  ? `Finished at ${Math.round((100 * b.total) / Math.max(1, b.goal))}%. Every one of those counted.`
                  : perMember
                    ? `${b.members_done ?? 0} of ${b.members} members done · ${metricAmount(b.metric, b.target)} ${metricUnit(b.metric, b.target)} each`
                    : `${metricAmount(b.metric, remaining)} ${unit} to go, together`}
            </Text>
          </View>
          {reached && <Lottie name="trophy" size={64} loop={false} />}
        </View>
        <ProgressBar value={b.total / Math.max(1, b.goal)} height={12} />
        {me && b.status === 'active' && (
          <Text variant="captionStrong" tone={me.done ? 'accent' : 'default'}>
            {me.done
              ? 'You’ve hit your target. Cheer the others on!'
              : me.value > 0
                ? `You’ve added ${metricAmount(b.metric, me.value)} ${metricUnit(b.metric, me.value)}. Nice.`
                : 'Your first contribution is the hardest one. Even 10 minutes counts.'}
          </Text>
        )}
        {me && b.status === 'active' && !me.done && b.metric !== 'steps' && <TenMinuteButton size="sm" />}
      </Card>

      {b.description ? <Text tone="muted">{b.description}</Text> : null}

      <View style={{ gap: space(2) }}>
        <Text variant="label" tone="muted">Contributions</Text>
        {started.map((r, i) => (
          <MemberRow key={r.user_id} r={r} b={b} index={i} />
        ))}
        {started.length === 0 && <Text variant="caption" tone="muted">{b.status === 'upcoming' ? 'Starts soon. Get ready!' : 'Nobody has logged anything yet. Be the first!'}</Text>}
        {waiting.length > 0 && started.length > 0 && <Text variant="label" tone="faint" style={{ marginTop: space(2) }}>Yet to start</Text>}
        {started.length > 0 && waiting.map((r, i) => <MemberRow key={r.user_id} r={r} b={b} index={started.length + i} />)}
      </View>

      {b.can_manage && (
        <View style={{ gap: space(2), marginTop: space(4) }}>
          <ErrorText error={remove.error ? errorMessage(remove.error) : null} />
          <Button
            variant={confirm ? 'danger' : 'ghost'}
            title={confirm ? 'Tap again to remove this challenge' : 'Remove challenge'}
            loading={remove.isPending}
            onPress={async () => {
              if (!confirm) {
                setConfirm(true)
                return
              }
              await remove.mutateAsync(b.id)
              if (router.canGoBack()) router.back()
              else router.replace('/squads')
            }}
          />
        </View>
      )}
    </Screen>
  )
}
