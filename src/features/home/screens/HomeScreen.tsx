import { useEffect, useState } from 'react'
import { View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { Screen } from '@/components/layout/Screen'
import { Lottie } from '@/components/motion/Lottie'
import { Card, EmptyState, PostSkeleton, Text } from '@/components/ui'
import {
  useDailyMissions,
  useEngagementSync,
  usePrimarySquad,
  useProgression,
  useRankGap,
  useSquadGoal,
  useSquadPulse,
  useStreakStatus,
  useStreakWithFreezes,
  useUnreadNudges,
} from '@/features/engagement/hooks'
import { HomeHeader } from '@/features/home/components/HomeHeader'
import { LevelSheet } from '@/features/home/components/LevelSheet'
import { MissionsCard } from '@/features/home/components/MissionsCard'
import { NudgeBanner } from '@/features/home/components/NudgeBanner'
import { RecoveryCard } from '@/features/home/components/RecoveryCard'
import { Reveal } from '@/features/home/components/Reveal'
import { SquadGoalCard } from '@/features/home/components/SquadGoalCard'
import { SquadPulse } from '@/features/home/components/SquadPulse'
import { StatsRow } from '@/features/home/components/StatsRow'
import { StreakBanner } from '@/features/home/components/StreakBanner'
import { StreaksSheet } from '@/features/home/components/StreaksSheet'
import { TodayHero } from '@/features/home/components/TodayHero'
import { useDayFlag } from '@/features/home/hooks'
import { useProfile } from '@/features/profile/hooks'
import { StepsCard } from '@/features/steps/components/StepsCard'
import { CheckinCard } from '@/features/workouts/components/CheckinCard'
import { useCheckedInToday, useFeed, useMyWeek } from '@/features/workouts/hooks'
import { celebrate, STREAK_MILESTONES } from '@/lib/celebrate'
import { localDate } from '@/lib/dates'
import { space } from '@/theme'

/**
 * Home, ordered for a daily loop: who I am (level) → what's urgent (streak, nudges) → today's action →
 * today's missions → my squad (pulse, goal, rank) → my numbers → steps → squad feed.
 * All queries start in parallel; the squad widgets wait only for the (long-cached) primary squad id.
 */
export function HomeScreen() {
  useEngagementSync()
  const { data: profile } = useProfile()
  const { data: checkedIn = false } = useCheckedInToday()
  const { data: week } = useMyWeek()
  const { data: feed, isLoading } = useFeed()
  const { data: progression } = useProgression()
  const { data: streak = 0 } = useStreakWithFreezes()
  const { data: streakStatus } = useStreakStatus()
  const { data: missions, isLoading: missionsLoading } = useDailyMissions()
  const { data: nudges } = useUnreadNudges()
  const { data: squad, isLoading: squadLoading } = usePrimarySquad()
  const { data: pulse, isLoading: pulseLoading } = useSquadPulse(squad?.id)
  const { data: goal, isLoading: goalLoading } = useSquadGoal(squad?.id)
  const { data: rank } = useRankGap(squad?.id)

  const [levelOpen, setLevelOpen] = useState(false)
  const [streaksOpen, setStreaksOpen] = useState(false)

  const now = new Date()
  const today = streakStatus?.today ?? localDate(now)
  const trainedToday = checkedIn || !!streakStatus?.trained_today

  // Streak milestones (3, 7, 14, 30, 100 days) celebrate once per day, not on every visit.
  const [milestoneShown, markMilestone] = useDayFlag(`streak-milestone-${streak}`, today)
  useEffect(() => {
    if (streak && STREAK_MILESTONES.includes(streak) && milestoneShown === false) {
      celebrate()
      markMilestone()
    }
  }, [streak, milestoneShown, markMilestone])

  const squadPending = squadLoading || (!!squad && (pulseLoading || goalLoading))

  return (
    <Screen>
      <Reveal index={0}>
        <HomeHeader
          now={now}
          name={profile?.display_name ?? 'athlete'}
          avatarUrl={profile?.avatar_url}
          progression={progression}
          weekStreak={streakStatus?.week_streak ?? 0}
          hasNotifications={!!nudges?.length}
          onOpenLevel={() => setLevelOpen(true)}
        />
      </Reveal>

      <StreakBanner status={streakStatus} />
      <NudgeBanner nudges={nudges} trainedToday={trainedToday} />

      <TodayHero
        checkedIn={checkedIn}
        weekDays={week?.days ?? []}
        goal={profile?.workout_days_per_week ?? 4}
        restDays={profile?.rest_days ?? []}
        todayXp={progression?.today_xp ?? 0}
        restToday={!!streakStatus?.rest_today}
      />

      <Reveal index={1}>
        <MissionsCard missions={missions} loading={missionsLoading} day={today} squadId={squad?.id} />
      </Reveal>

      <Reveal index={2}>
        <SquadPulse squadId={squad?.id} squadName={squad?.name} members={pulse} loading={squadPending} />
      </Reveal>

      <Reveal index={3}>
        <SquadGoalCard goal={goal} rank={rank} loading={squadPending} />
      </Reveal>

      <Reveal index={4}>
        <StatsRow streak={streak} freezes={streakStatus?.freezes ?? 0} minutes={week?.minutes ?? 0} kcal={week?.calories ?? 0} onStreakPress={() => setStreaksOpen(true)} />
      </Reveal>

      <RecoveryCard day={today} />

      <Reveal index={5}>
        <StepsCard />
      </Reveal>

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
      <View style={{ height: space(2) }} />

      <LevelSheet visible={levelOpen} onClose={() => setLevelOpen(false)} progression={progression} />
      <StreaksSheet visible={streaksOpen} onClose={() => setStreaksOpen(false)} status={streakStatus} streak={streak} />
    </Screen>
  )
}
