import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { Screen } from '@/components/layout/Screen'
import { ComebackCard, MonthlyChallengesCard } from '@/features/challenges'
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
import { Section } from '@/features/home/components/Section'
import { Shortcuts } from '@/features/home/components/Shortcuts'
import { useDayFlag } from '@/features/home/hooks'
import { useProfile } from '@/features/profile/hooks'
import { StepsCard } from '@/features/steps/components/StepsCard'
import { FeedList } from '@/features/workouts/components/FeedList'
import { useCheckedInToday, useMyWeek } from '@/features/workouts/hooks'
import { celebrate, STREAK_MILESTONES } from '@/lib/celebrate'
import { localDate } from '@/lib/dates'
import { space } from '@/theme'

/**
 * Home, in a few calm, well-spaced blocks that go from "now" to "more": today (status, plan, one action,
 * shortcuts) → daily missions → my squad → my week → challenges → a short squad-activity preview.
 * All queries start in parallel; the squad widgets wait only for the (long-cached) primary squad id.
 */
export function HomeScreen() {
  useEngagementSync()
  const { data: profile } = useProfile()
  const { data: checkedIn = false } = useCheckedInToday()
  const { data: week } = useMyWeek()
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
      <View style={{ gap: space(8) }}>
        {/* 1 · Today: who I am, anything urgent, the one thing to do, shortcuts. */}
        <View style={{ gap: space(4) }}>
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
          <ComebackCard />
          <TodayHero
            checkedIn={checkedIn}
            weekDays={week?.days ?? []}
            goal={profile?.workout_days_per_week ?? 4}
            restDays={profile?.rest_days ?? []}
            todayXp={progression?.today_xp ?? 0}
            restToday={!!streakStatus?.rest_today}
          />
          <Reveal index={1}>
            <Shortcuts />
          </Reveal>
        </View>

        {/* 2 · Small daily wins. */}
        <Section index={2}>
          <MissionsCard missions={missions} loading={missionsLoading} day={today} squadId={squad?.id} />
        </Section>

        {/* 3 · The squad. */}
        {(squadPending || squad) && (
          <Section index={3} title="Your squad" action="Open" onAction={squad ? () => router.navigate({ pathname: '/squads/[squadId]', params: { squadId: squad.id } }) : undefined}>
            <SquadPulse squadId={squad?.id} squadName={squad?.name} members={pulse} loading={squadPending} />
            <SquadGoalCard goal={goal} rank={rank} loading={squadPending} squadId={squad?.id} />
          </Section>
        )}

        {/* 4 · My numbers, then deeper progress on demand. */}
        <Section index={4} title="Your week" action="Progress" onAction={() => router.navigate('/progress')}>
          <StatsRow streak={streak} freezes={streakStatus?.freezes ?? 0} minutes={week?.minutes ?? 0} kcal={week?.calories ?? 0} onStreakPress={() => setStreaksOpen(true)} />
          <StepsCard />
          <RecoveryCard day={today} />
        </Section>

        <Section index={5} title="Challenges" action="Badges" onAction={() => router.push('/achievements')}>
          <MonthlyChallengesCard />
        </Section>

        {/* 5 · What everyone else did — a short preview, more on tap. */}
        <Section index={5} title="Squad activity">
          <FeedList preview={3} emptyHint="Nobody has posted yet today. Be the one who starts it." />
        </Section>
      </View>

      <LevelSheet visible={levelOpen} onClose={() => setLevelOpen(false)} progression={progression} />
      <StreaksSheet visible={streaksOpen} onClose={() => setStreaksOpen(false)} status={streakStatus} streak={streak} />
    </Screen>
  )
}
