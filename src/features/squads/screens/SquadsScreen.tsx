import { Ionicons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated'
import { ProgressRing } from '@/components/motion/SuccessRing'
import { PageHeader } from '@/components/layout/PageHeader'
import { Screen } from '@/components/layout/Screen'
import { Avatar, EmptyState, Skeleton, Text } from '@/components/ui'
import { useRankGap, useSendNudge, useSquadGoal, useSquadPulses } from '@/features/engagement/hooks'
import type { PulseMember } from '@/features/engagement/types'
import { JoinWithInvite } from '@/features/invitations/components/JoinWithInvite'
import { useProfile } from '@/features/profile/hooks'
import { errorMessage } from '@/lib/errors'
import { haptics } from '@/lib/haptics'
import { colors, fonts, hueAlpha, hues, radius, space } from '@/theme'
import { CreateSquadForm } from '../components/CreateSquadForm'
import { useMySquads } from '../hooks'

/** Squads get their own hue so they're recognisable at a glance (and the squad blue leads). */
const SQUAD_HUES = [hues.squad, hues.steps, hues.training, hues.missions, hues.rose, hues.level]

/** Overlapping animated characters – who's in the squad, trained ones ticked. */
function Faces({ members, max = 5 }: { members: PulseMember[]; max?: number }) {
  const shown = [...members].sort((a, b) => Number(b.trained_today) - Number(a.trained_today)).slice(0, max)
  const extra = members.length - shown.length
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      {shown.map((m, i) => (
        <View key={m.user_id} style={{ marginLeft: i ? -10 : 0, borderRadius: 18, borderWidth: 2, borderColor: m.trained_today ? hues.squad : colors.surface, opacity: m.trained_today ? 1 : 0.6 }}>
          <Avatar name={m.display_name} url={m.avatar_url} size={32} />
        </View>
      ))}
      {extra > 0 && (
        <View style={{ marginLeft: -10, width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface3, borderWidth: 2, borderColor: colors.surface }}>
          <Text variant="label" style={{ letterSpacing: 0 }}>+{extra}</Text>
        </View>
      )}
    </View>
  )
}

/** One segment per member: lit = trained today. */
function Segments({ members, hue }: { members: PulseMember[]; hue: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 3 }}>
      {members.map((m) => (
        <View key={m.user_id} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: m.trained_today ? hue : hueAlpha(hue, 0.14) }} />
      ))}
    </View>
  )
}

function SquadCard({ squad, members, hue, index }: { squad: { id: string; name: string; description: string | null; weekly_workout_target: number }; members?: PulseMember[]; hue: string; index: number }) {
  const { data: goal } = useSquadGoal(squad.id)
  const { data: rank } = useRankGap(squad.id)
  const trained = members?.filter((m) => m.trained_today).length ?? 0
  const total = members?.length ?? 0
  const pct = goal?.workout_target ? Math.min(1, goal.workout_days / goal.workout_target) : 0
  return (
    <Animated.View entering={FadeInDown.delay(index * 70).duration(360)}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${squad.name}. ${trained} of ${total} trained today. Open`}
        onPress={() => {
          haptics.tap()
          router.push(`/squads/${squad.id}`)
        }}
        style={({ pressed }) => ({ borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.surface, transform: [{ scale: pressed ? 0.985 : 1 }] })}
      >
        <LinearGradient colors={[hueAlpha(hue, 0.18), 'rgba(0,0,0,0)']} start={{ x: 0, y: 0 }} end={{ x: 0.8, y: 0.8 }} style={{ padding: space(4.5), gap: space(4) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
            <ProgressRing value={pct} size={54} stroke={5} color={hue} trackColor={hueAlpha(hue, 0.16)}>
              <Text style={{ fontFamily: fonts.display, fontSize: 22, lineHeight: 24, color: hue }}>{squad.name.trim().slice(0, 1).toUpperCase()}</Text>
            </ProgressRing>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text variant="heading" numberOfLines={1}>{squad.name}</Text>
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {goal ? `Weekly goal ${Math.round(pct * 100)}% · ${goal.workout_days}/${goal.workout_target} workouts` : squad.description || `Target ${squad.weekly_workout_target} workouts / week`}
              </Text>
            </View>
            {rank && rank.total > 1 && (
              <View style={{ alignItems: 'center', paddingHorizontal: space(2.5), paddingVertical: space(1), borderRadius: radius.md, backgroundColor: hueAlpha(hue, 0.14) }}>
                <Text style={{ fontFamily: fonts.display, fontSize: 20, lineHeight: 22, color: hue }}>#{rank.rank}</Text>
                <Text variant="label" tone="muted" style={{ fontSize: 8, letterSpacing: 0.6 }}>of {rank.total}</Text>
              </View>
            )}
          </View>
          {members ? (
            <View style={{ gap: space(2.5) }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space(3) }}>
                <Faces members={members} />
                <Text variant="captionStrong" style={{ color: trained ? hue : colors.muted }}>{trained === total && total ? 'Everyone trained 🔥' : `${trained}/${total} today`}</Text>
              </View>
              <Segments members={members} hue={hue} />
            </View>
          ) : (
            <Skeleton height={44} r={radius.md} />
          )}
        </LinearGradient>
      </Pressable>
    </Animated.View>
  )
}

/** Today across all my squads: who showed up, and one tap to nudge everyone who hasn't (once a day each). */
function TodayAcross({ pulses }: { pulses: { squadId: string; members: PulseMember[] }[] }) {
  const nudge = useSendNudge()
  const [sent, setSent] = useState(0)
  const people = new Map<string, PulseMember & { squadId: string }>()
  for (const p of pulses) for (const m of p.members) if (!m.is_me && !people.has(m.user_id)) people.set(m.user_id, { ...m, squadId: p.squadId })
  const all = [...people.values()]
  const trained = all.filter((m) => m.trained_today)
  const todo = all.filter((m) => !m.trained_today && !m.nudged_by_me)
  if (!all.length) return null

  const nudgeAll = async () => {
    haptics.tap()
    let n = 0
    for (const m of todo) {
      try {
        await nudge.mutateAsync({ toUser: m.user_id, squadId: m.squadId })
        n++
      } catch {
        // already nudged today / not allowed – skip
      }
    }
    setSent(n)
    if (n) haptics.success()
  }

  return (
    <Animated.View entering={FadeIn.duration(400)} style={{ borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.surface }}>
      <LinearGradient colors={[hueAlpha(hues.squad, 0.24), hueAlpha(hues.steps, 0.08)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: space(5), gap: space(4) }}>
        <View style={{ gap: 2 }}>
          <Text variant="label" style={{ color: hues.squad }}>Today across your squads</Text>
          <Text variant="title" style={{ fontSize: 22, lineHeight: 28 }}>
            {trained.length} of {all.length} {all.length === 1 ? 'friend' : 'friends'} showed up
          </Text>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
          {all.slice(0, 12).map((m) => (
            <View key={m.user_id} style={{ alignItems: 'center', width: 44, gap: 4 }}>
              <View style={{ borderRadius: 22, borderWidth: 2, borderColor: m.trained_today ? hues.squad : 'transparent', opacity: m.trained_today ? 1 : 0.5 }}>
                <Avatar name={m.display_name} url={m.avatar_url} size={36} animated={m.trained_today} />
              </View>
              <Text variant="caption" tone={m.trained_today ? 'default' : 'faint'} numberOfLines={1} style={{ fontSize: 10 }}>{m.display_name.split(' ')[0]}</Text>
            </View>
          ))}
        </View>
        {todo.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Nudge ${todo.length} who haven't trained`}
            disabled={nudge.isPending}
            onPress={nudgeAll}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space(2), height: 44, borderRadius: radius.pill, backgroundColor: colors.accent, opacity: nudge.isPending ? 0.6 : pressed ? 0.85 : 1 })}
          >
            <Ionicons name="hand-right" size={16} color={colors.accentText} />
            <Text variant="bodyStrong" tone="onAccent">{nudge.isPending ? 'Sending…' : `Nudge the other ${todo.length}`}</Text>
          </Pressable>
        ) : (
          <Text variant="caption" tone="muted">{sent ? `Nudged ${sent} – a friendly “come train” 💪` : trained.length === all.length ? 'Everyone showed up today. That’s a squad.' : 'Everyone left has been nudged today.'}</Text>
        )}
        {nudge.error && <Text variant="caption" tone="danger">{errorMessage(nudge.error)}</Text>}
      </LinearGradient>
    </Animated.View>
  )
}

function ActionTile({ icon, title, hint, hue, open, onPress }: { icon: keyof typeof Ionicons.glyphMap; title: string; hint: string; hue: string; open: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={() => {
        haptics.tap()
        onPress()
      }}
      style={({ pressed }) => ({ flex: 1, minWidth: 0, gap: space(2.5), padding: space(4), borderRadius: radius.lg, backgroundColor: open ? hueAlpha(hue, 0.12) : pressed ? colors.surface2 : colors.surface, borderWidth: 1, borderColor: open ? hueAlpha(hue, 0.4) : 'transparent' })}
    >
      <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: hueAlpha(hue, 0.16) }}>
        <Ionicons name={icon} size={18} color={hue} />
      </View>
      <View style={{ gap: 2 }}>
        <Text variant="bodyStrong" numberOfLines={1}>{title}</Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>{hint}</Text>
      </View>
    </Pressable>
  )
}

/**
 * Squads: today across all my squads (who showed up + nudge the rest), then one live card per squad – weekly-goal
 * ring, my rank, members' animated faces and a segment per member lit when they trained. Join / create are two
 * compact action tiles that expand in place.
 */
export function SquadsScreen() {
  const { data: squads, isLoading } = useMySquads()
  const { data: profile } = useProfile()
  const [panel, setPanel] = useState<'join' | 'create' | null>(null)
  const pulses = useSquadPulses((squads ?? []).map((s) => s.id))
  const open = (id: string) => router.push(`/squads/${id}`)
  const ready = pulses.flatMap((q, i) => (q.data && squads?.[i] ? [{ squadId: squads[i].id, members: q.data }] : []))

  return (
    <Screen>
      <PageHeader eyebrow="Squads" title="Your people" subtitle="Your progress, together." />
      {isLoading && (
        <View style={{ gap: space(3) }}>
          <Skeleton height={190} r={radius.xl} />
          <Skeleton height={150} r={radius.xl} />
        </View>
      )}
      {squads?.length === 0 && <EmptyState title="No squad yet" hint={profile?.is_admin ? 'Create your first squad below.' : 'Ask a friend for an invite link.'} />}

      {ready.length > 0 && <TodayAcross pulses={ready} />}

      {squads?.map((squad, i) => (
        <SquadCard key={squad.id} squad={squad} members={pulses[i]?.data} hue={SQUAD_HUES[i % SQUAD_HUES.length]} index={i} />
      ))}

      <View style={{ gap: space(3), marginTop: space(2) }}>
        <View style={{ flexDirection: 'row', gap: space(3) }}>
          <ActionTile icon="link" title="Join a squad" hint="Paste an invite link" hue={hues.steps} open={panel === 'join'} onPress={() => setPanel((p) => (p === 'join' ? null : 'join'))} />
          {profile?.is_admin && <ActionTile icon="add" title="New squad" hint="Start your own crew" hue={hues.training} open={panel === 'create'} onPress={() => setPanel((p) => (p === 'create' ? null : 'create'))} />}
        </View>
        {panel === 'join' && (
          <Animated.View entering={FadeIn.duration(200)}>
            <JoinWithInvite onJoined={open} />
          </Animated.View>
        )}
        {panel === 'create' && profile?.is_admin && (
          <Animated.View entering={FadeIn.duration(200)}>
            <CreateSquadForm onCreated={open} initiallyOpen />
          </Animated.View>
        )}
      </View>
    </Screen>
  )
}
