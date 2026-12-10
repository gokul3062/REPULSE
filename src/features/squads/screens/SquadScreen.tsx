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
import { colors, space } from '@/theme'
import { MemberList } from '../components/MemberList'
import { useLeaveSquad, useSquad, useSquadMembers, useSquadStreak } from '../hooks'

type Tab = 'overview' | 'feed' | 'chat' | 'ranks'
const TABS: Tab[] = ['overview', 'feed', 'chat', 'ranks']

export function SquadScreen() {
  const { squadId = '', tab: tabParam } = useLocalSearchParams<{ squadId: string; tab?: string }>()
  const { user } = useAuth()
  const [tab, setTab] = useState<Tab>(TABS.includes(tabParam as Tab) ? (tabParam as Tab) : 'overview')
  const { data: squad, isLoading } = useSquad(squadId)
  const { data: members } = useSquadMembers(squadId)
  const { data: streak } = useSquadStreak(squadId)
  const leave = useLeaveSquad(squadId)

  if (isLoading || !squad) return <Screen><Spinner /></Screen>
  const isAdmin = members?.some((m) => m.user_id === user?.id && m.role === 'admin') ?? false

  return (
    <Screen scroll={tab !== 'chat'}>
      <PageHeader eyebrow="Squad" title={squad.name} subtitle={`${members?.length ?? 0}/${squad.max_members} members · ${squad.weekly_workout_target} workouts & ${squad.weekly_step_target.toLocaleString()} steps / week`} />
      <Card accent style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
        <Ionicons name="flame" size={28} color={colors.accent} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="title">{streak ?? 0} day{streak === 1 ? '' : 's'}</Text>
          <Text variant="caption" tone="muted">Squad streak · someone checked in every day</Text>
        </View>
      </Card>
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
          {isAdmin && <InvitationManager squadId={squadId} squadName={squad.name} />}
          {isAdmin && <SquadSafetySettings squadId={squadId} />}
          {members && <MemberList squadId={squadId} members={members} canManage={isAdmin} />}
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
      {tab === 'ranks' && <SquadRanks squadId={squadId} squadName={squad.name} />}
    </Screen>
  )
}
