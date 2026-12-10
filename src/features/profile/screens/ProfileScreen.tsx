import Ionicons from '@expo/vector-icons/Ionicons'
import { router } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { PageHeader } from '@/components/layout/PageHeader'
import { Screen } from '@/components/layout/Screen'
import { Avatar, Button, Card, ErrorText, Input, Spinner, Text } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { PushToggle } from '@/features/notifications/components/PushToggle'
import { SyncSetup } from '@/features/steps/components/SyncSetup'
import { errorMessage } from '@/lib/errors'
import { colors, space } from '@/theme'
import { useProfile, useUpdateProfile } from '../hooks'

export function ProfileScreen() {
  const { user, signOut } = useAuth()
  const { data: profile, isLoading } = useProfile()
  const update = useUpdateProfile()
  const [name, setName] = useState('')
  const [goal, setGoal] = useState('')

  // Re-seed the form when a fresh profile arrives (React's "adjust state during render" pattern).
  const [seededFrom, setSeededFrom] = useState<typeof profile>()
  if (profile && profile !== seededFrom) {
    setSeededFrom(profile)
    setName(profile.display_name)
    setGoal(profile.fitness_goal ?? '')
  }

  if (isLoading || !profile) return <Screen><Spinner /></Screen>

  return (
    <Screen>
      <PageHeader eyebrow="Profile" title="You" />
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
        <Avatar name={profile.display_name} url={profile.avatar_url} size={56} />
        <View style={{ flex: 1 }}>
          <Text variant="heading">{profile.display_name}</Text>
          <Text variant="caption" tone="muted">{user?.email}</Text>
          {profile.is_admin && <Text variant="label" tone="accent" style={{ marginTop: 4 }}>Admin</Text>}
        </View>
      </Card>
      <Card style={{ gap: space(4) }}>
        <Input label="Name" value={name} onChangeText={setName} />
        <Input label="Fitness goal" placeholder="e.g. Run a 10K" value={goal} onChangeText={setGoal} />
        <ErrorText error={update.error ? errorMessage(update.error) : null} />
        <Button title="Save" variant="secondary" loading={update.isPending} onPress={() => update.mutate({ display_name: name.trim(), fitness_goal: goal.trim() || null })} />
      </Card>
      <View style={{ flexDirection: 'row', gap: space(3) }}>
        <View style={{ flex: 1 }}>
          <Button variant="secondary" icon={<Ionicons name="stats-chart" size={16} color={colors.text} />} title="Progress" onPress={() => router.push('/progress')} />
        </View>
        <View style={{ flex: 1 }}>
          <Button variant="secondary" icon={<Ionicons name="scale-outline" size={16} color={colors.text} />} title="Body weight" onPress={() => router.push({ pathname: '/progress', params: { tab: 'body' } })} />
        </View>
      </View>
      <Button variant="secondary" icon={<Ionicons name="trophy-outline" size={16} color={colors.text} />} title="Personal records" onPress={() => router.push('/progress/records')} />
      <Button variant="secondary" title="Edit training profile" onPress={() => router.push('/onboarding')} />
      <PushToggle />
      <SyncSetup />
      <Button title="Sign out" variant="danger" onPress={signOut} />
    </Screen>
  )
}
