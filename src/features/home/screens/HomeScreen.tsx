import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useEffect } from 'react'
import { View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { Screen } from '@/components/layout/Screen'
import { Avatar, Button, Card, EmptyState, Spinner, StatTile, Text } from '@/components/ui'
import { useProfile } from '@/features/profile/hooks'
import { StepsCard } from '@/features/steps/components/StepsCard'
import { CheckinCard } from '@/features/workouts/components/CheckinCard'
import { useCheckedInToday, useFeed, useMyStreak } from '@/features/workouts/hooks'
import { celebrate, STREAK_MILESTONES } from '@/lib/celebrate'
import { colors, space } from '@/theme'

export function HomeScreen() {
  const { data: profile } = useProfile()
  const { data: streak } = useMyStreak()
  const { data: checkedIn } = useCheckedInToday()
  const { data: feed, isLoading } = useFeed()
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })

  useEffect(() => {
    if (streak && STREAK_MILESTONES.includes(streak)) celebrate()
  }, [streak])

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
        <View style={{ flex: 1 }}>
          <Text variant="label" tone="accent">{today}</Text>
          <Text variant="title">Hey {profile?.display_name ?? 'athlete'}</Text>
        </View>
        <Avatar name={profile?.display_name ?? 'R'} url={profile?.avatar_url} size={44} />
      </View>

      <Animated.View entering={FadeInDown.duration(400)}>
        <Card accent style={{ gap: space(3) }}>
          <Text variant="label" tone="accent">Today</Text>
          <Text variant="heading">{checkedIn ? 'Workout logged. Your squad sees you. ✅' : "You haven't checked in yet."}</Text>
          {!checkedIn && (
            <Button title="CHECK IN YOUR WORKOUT" icon={<Ionicons name="camera" size={18} color={colors.accentText} />} onPress={() => router.navigate('/workout')} />
          )}
        </Card>
      </Animated.View>

      <View style={{ flexDirection: 'row', gap: space(3) }}>
        <StatTile icon={<Ionicons name="flame" size={22} color={colors.accent} />} value={streak ?? 0} label="day streak" />
        <StatTile icon={<Ionicons name="barbell" size={22} color={colors.accent} />} value={checkedIn ? '1' : '0'} label="workouts today" />
      </View>

      <StepsCard />

      <Text variant="heading">Squad activity</Text>
      {isLoading && <Spinner />}
      {feed?.length === 0 && <EmptyState title="No workouts yet" hint="Be the first to check in today." />}
      {feed?.map((c, i) => (
        <Animated.View key={c.id} entering={FadeInDown.delay(Math.min(i, 5) * 60)}>
          <CheckinCard checkin={c} />
        </Animated.View>
      ))}
    </Screen>
  )
}
