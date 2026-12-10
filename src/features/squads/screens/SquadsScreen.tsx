import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { Pressable, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { PageHeader } from '@/components/layout/PageHeader'
import { Screen } from '@/components/layout/Screen'
import { Card, EmptyState, Spinner, Text } from '@/components/ui'
import { JoinWithInvite } from '@/features/invitations/components/JoinWithInvite'
import { useProfile } from '@/features/profile/hooks'
import { colors, fonts, onTint, radius, space, tints, type Tint } from '@/theme'
import { CreateSquadForm } from '../components/CreateSquadForm'
import { useMySquads } from '../hooks'

const SQUAD_TINTS: Tint[] = ['lilac', 'mint', 'amber', 'sky', 'coral']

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
          <Pressable accessibilityRole="button" onPress={() => open(squad.id)}>
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space(3.5) }}>
              {/* Each squad gets its own colour tile + monogram, so they're recognisable at a glance. */}
              <View style={{ width: 48, height: 48, borderRadius: radius.md, backgroundColor: tints[SQUAD_TINTS[i % SQUAD_TINTS.length]], alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontFamily: fonts.display, fontSize: 26, lineHeight: 28, color: onTint }}>{squad.name.trim().slice(0, 1).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="heading" numberOfLines={1}>{squad.name}</Text>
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
