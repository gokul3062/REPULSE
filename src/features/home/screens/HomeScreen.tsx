import { router } from 'expo-router'
import { useEffect } from 'react'
import { Pressable, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { Screen } from '@/components/layout/Screen'
import { Flame } from '@/components/motion/Flame'
import { Lottie } from '@/components/motion/Lottie'
import { AnimatedNumber, Avatar, Card, EmptyState, PostSkeleton, Text } from '@/components/ui'
import { TodayHero } from '@/features/home/components/TodayHero'
import { useProfile } from '@/features/profile/hooks'
import { StepsCard } from '@/features/steps/components/StepsCard'
import { CheckinCard } from '@/features/workouts/components/CheckinCard'
import { useCheckedInToday, useFeed, useMyStreak, useMyWeek } from '@/features/workouts/hooks'
import { celebrate, STREAK_MILESTONES } from '@/lib/celebrate'
import { colors, space } from '@/theme'

function greeting(hour: number) {
  if (hour < 5) return 'Late night'
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export function HomeScreen() {
  const { data: profile } = useProfile()
  const { data: streak = 0 } = useMyStreak()
  const { data: checkedIn = false } = useCheckedInToday()
  const { data: week } = useMyWeek()
  const { data: feed, isLoading } = useFeed()
  const now = new Date()
  const firstName = profile?.display_name?.split(' ')[0] ?? 'athlete'

  useEffect(() => {
    if (streak && STREAK_MILESTONES.includes(streak)) celebrate()
  }, [streak])

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
        <View style={{ flex: 1 }}>
          <Text variant="label" tone="muted">{now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}</Text>
          <Text variant="display" style={{ fontSize: 36, lineHeight: 38 }}>
            {greeting(now.getHours())}, <Text variant="display" tone="accent" style={{ fontSize: 36, lineHeight: 38 }}>{firstName}</Text>
          </Text>
        </View>
        <Pressable accessibilityLabel="Profile" onPress={() => router.navigate('/profile')}>
          <Avatar name={profile?.display_name ?? 'R'} url={profile?.avatar_url} size={44} />
        </Pressable>
      </View>

      <TodayHero checkedIn={checkedIn} weekDays={week?.days ?? []} goal={profile?.workout_days_per_week ?? 4} restDays={profile?.rest_days ?? []} />

      <View style={{ flexDirection: 'row', gap: space(3) }}>
        <Card style={{ flex: 1, gap: space(1), padding: space(3.5) }}>
          {streak > 0 ? <Lottie name="streak" size={38} /> : <Flame active={false} size={24} />}
          <AnimatedNumber value={streak} />
          <Text variant="caption" tone="muted">day streak</Text>
        </Card>
        <Card style={{ flex: 1, gap: space(1), padding: space(3.5) }}>
          <View style={{ height: 38, justifyContent: 'center' }}>
            <Text variant="label" tone="accent">This week</Text>
          </View>
          <AnimatedNumber value={week?.minutes ?? 0} />
          <Text variant="caption" tone="muted">active minutes</Text>
        </Card>
        <Card style={{ flex: 1, gap: space(1), padding: space(3.5) }}>
          <View style={{ height: 38, justifyContent: 'center' }}>
            <Text variant="label" tone="accent">Burned</Text>
          </View>
          <AnimatedNumber value={week?.calories ?? 0} />
          <Text variant="caption" tone="muted">kcal est.</Text>
        </Card>
      </View>

      <StepsCard />

      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <Text variant="heading">Squad activity</Text>
        <Text variant="caption" tone="muted">Live</Text>
      </View>
      {isLoading && (
        <View style={{ gap: space(3) }}>
          <PostSkeleton />
          <PostSkeleton />
        </View>
      )}
      {feed?.length === 0 && (
        <Card style={{ borderStyle: 'dashed' }}>
          <Lottie name="empty" width={220} height={96} style={{ alignSelf: 'center', marginTop: space(4) }} />
          <EmptyState title="Quiet in here" hint="Nobody has posted yet today. Be the one who starts it." />
        </Card>
      )}
      {feed?.map((c, i) => (
        <Animated.View key={c.id} entering={FadeInDown.delay(Math.min(i, 5) * 60)}>
          <CheckinCard checkin={c} />
        </Animated.View>
      ))}
      <View style={{ height: space(2), backgroundColor: colors.bg }} />
    </Screen>
  )
}
