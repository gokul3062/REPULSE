import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { Pressable, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { PageHeader } from '@/components/layout/PageHeader'
import { Screen } from '@/components/layout/Screen'
import { Card, EmptyState, Spinner, Text } from '@/components/ui'
import { JoinWithInvite } from '@/features/invitations/components/JoinWithInvite'
import { useProfile } from '@/features/profile/hooks'
import { colors, space } from '@/theme'
import { CreateSquadForm } from '../components/CreateSquadForm'
import { useMySquads } from '../hooks'

export function SquadsScreen() {
  const { data: squads, isLoading } = useMySquads()
  const { data: profile } = useProfile()
  const open = (id: string) => router.push(`/squads/${id}`)

  return (
    <Screen>
      <PageHeader eyebrow="Squads" title="Your people" subtitle="Your progress, together." />
      {isLoading && <Spinner />}
      {squads?.length === 0 && (
        <EmptyState title="No squad yet" hint={profile?.is_admin ? 'Create your first squad below.' : 'Ask a friend for an invite link.'} />
      )}
      {squads?.map((squad, i) => (
        <Animated.View key={squad.id} entering={FadeInDown.delay(i * 60)}>
          <Pressable onPress={() => open(squad.id)}>
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: colors.accentDim, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="people" size={22} color={colors.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="heading">{squad.name}</Text>
                <Text variant="caption" tone="muted" numberOfLines={1}>{squad.description || `Target ${squad.weekly_workout_target} workouts / week`}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.faint} />
            </Card>
          </Pressable>
        </Animated.View>
      ))}
      <JoinWithInvite onJoined={open} />
      {profile?.is_admin && <CreateSquadForm onCreated={open} />}
    </Screen>
  )
}
