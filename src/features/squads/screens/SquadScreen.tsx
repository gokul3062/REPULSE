import { Ionicons } from '@expo/vector-icons'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { PageHeader } from '@/components/layout/PageHeader'
import { Screen } from '@/components/layout/Screen'
import { Button, Card, Segmented, Spinner, Text } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { SquadChallengesSection } from '@/features/challenges'
import { ChatPanel } from '@/features/chat/components/ChatPanel'
import { InvitationManager } from '@/features/invitations/components/InvitationManager'
import { SquadRanks } from '@/features/leaderboard'
import { SquadSafetySettings } from '@/features/wellbeing'
import { FeedList } from '@/features/workouts/components/FeedList'
import { colors, radius, space } from '@/theme'
import { MemberList } from '../components/MemberList'
import { useLeaveSquad, useSquad, useSquadMembers, useSquadStreak } from '../hooks'

type Tab = 'overview' | 'feed' | 'chat' | 'ranks'
const TABS: Tab[] = ['overview', 'feed', 'chat', 'ranks']

const compactSteps = (n: number) => (n >= 1000 && n % 1000 === 0 ? `${n / 1000}k` : n.toLocaleString())

export function SquadScreen() {
  const { squadId = '', tab: tabParam } = useLocalSearchParams<{ squadId: string; tab?: string }>()
  const { user } = useAuth()
  const [tab, setTab] = useState<Tab>(TABS.includes(tabParam as Tab) ? (tabParam as Tab) : 'overview')
  const { data: squad, isLoading } = useSquad(squadId)
  const { data: members } = useSquadMembers(squadId)
  const { data: streak } = useSquadStreak(squadId)
  const leave = useLeaveSquad(squadId)
  const [inviteOpen, setInviteOpen] = useState(false)

  if (isLoading || !squad) return <Screen><Spinner /></Screen>
  const isAdmin = members?.some((m) => m.user_id === user?.id && m.role === 'admin') ?? false

  return (
    <Screen scroll={tab !== 'chat'}>
      <PageHeader
        eyebrow="Squad"
        title={squad.name}
        subtitle={`${members?.length ?? 0}/${squad.max_members} members · ${squad.weekly_workout_target} workouts & ${compactSteps(squad.weekly_step_target)} steps a week`}
        action={
          // Squad streak as a compact pill in the header instead of a full-width card: same info, half the height.
          <View
            accessible
            accessibilityLabel={`Squad streak: ${streak ?? 0} days in a row with someone checking in`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space(1), backgroundColor: colors.accentDim, borderRadius: radius.pill, paddingHorizontal: space(3), paddingVertical: space(1.5), marginTop: space(4) }}
          >
            <Ionicons name="flame" size={16} color={colors.accent} />
            <Text variant="captionStrong" tone="accent" numberOfLines={1}>{streak ?? 0}d streak</Text>
          </View>
        }
      />
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'overview', label: 'Overview' },
          { value: 'feed', label: 'Feed' },
          { value: 'chat', label: 'Chat' },
          { value: 'ranks', label: 'Ranks' },
        ]}
      />
      {tab === 'overview' && (
        <>
          {squad.description && <Text tone="muted">{squad.description}</Text>}
          {squad.rules && (
            <Card style={{ gap: space(2) }}>
              <Text variant="label" tone="muted">Squad rules</Text>
              <Text>{squad.rules}</Text>
            </Card>
          )}
          <SquadChallengesSection squadId={squadId} canManage={isAdmin} />
          {isAdmin &&
            (inviteOpen ? (
              <InvitationManager squadId={squadId} squadName={squad.name} />
            ) : (
              <Button variant="secondary" title="Invite people" icon={<Ionicons name="person-add-outline" size={18} color={colors.text} />} onPress={() => setInviteOpen(true)} />
            ))}
          {members && (
            <View style={{ gap: space(3) }}>
              <Text variant="heading">Members · {members.length}</Text>
              <MemberList squadId={squadId} members={members} canManage={isAdmin} />
            </View>
          )}
          {isAdmin && <SquadSafetySettings squadId={squadId} />}
          <Button
            variant="ghost"
            title="Leave squad"
            onPress={async () => {
              await leave.mutateAsync()
              router.replace('/squads')
            }}
          />
        </>
      )}
      {tab === 'feed' && <FeedList squadId={squadId} emptyTitle="No workouts yet" emptyHint="Nobody in this squad has posted a workout. Log one and set the pace." />}
      {tab === 'chat' && <ChatPanel squadId={squadId} />}
      {tab === 'ranks' && (
        <SquadRanks
          squadId={squadId}
          squadName={squad.name}
          onInvite={
            isAdmin
              ? () => {
                  setTab('overview')
                  setInviteOpen(true)
                }
              : undefined
          }
        />
      )}
    </Screen>
  )
}
