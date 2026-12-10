import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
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
import { MissionsCarousel } from '@/features/home/components/MissionsCarousel'
import { NudgeBanner } from '@/features/home/components/NudgeBanner'
import { RecoveryCard } from '@/features/home/components/RecoveryCard'
import { Reveal } from '@/features/home/components/Reveal'
import { SquadGoalCard } from '@/features/home/components/SquadGoalCard'
import { SquadPulse } from '@/features/home/components/SquadPulse'
import { StreakBanner } from '@/features/home/components/StreakBanner'
import { StreaksSheet } from '@/features/home/components/StreaksSheet'
import { Aurora } from '@/features/home/components/Aurora'
import { FreshMuscles } from '@/features/home/components/FreshMuscles'
import { StartHereCard } from '@/features/beginner/StartHereCard'
import { TodayCard } from '@/features/home/components/TodayCard'
import { WeekSummary } from '@/features/home/components/WeekSummary'
import { Section } from '@/features/home/components/Section'
import { useDayFlag } from '@/features/home/hooks'
import { useProfile } from '@/features/profile/hooks'
import { useAutoStepSync } from '@/features/steps/useAutoStepSync'
import { FeedList } from '@/features/workouts/components/FeedList'
import { useCheckedInToday, useMyWeek } from '@/features/workouts/hooks'
import { celebrate, STREAK_MILESTONES } from '@/lib/celebrate'
import { localDate } from '@/lib/dates'
import { space } from '@/theme'

/**
 * Home as a short story, not a dashboard (see docs/research/home-colour-patterns.md): greeting on a soft glow →
 * today's rings around my character with one action → my squad (stories row) → missions carousel → challenges →
 * a short squad-activity preview. Neutral chrome; colour only means something (coral week, teal steps,
 * green level, amber missions/streak, blue squad).
 * All queries start in parallel; the squad widgets wait only for the (long-cached) primary squad id.
 */
export function HomeScreen() {
  useEngagementSync()
  useAutoStepSync()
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
  // Breathing room under the greeting: ~15 % of the screen (minus the normal block gap) before the content starts.
  const { height } = useWindowDimensions()
  const headerGap = Math.max(space(4), Math.round(height * 0.15) - space(8))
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

  // Only one banner at a time: a streak that needs saving beats nudges, which beat the comeback card.
  const streakUrgent = !!streakStatus && (streakStatus.can_freeze || (streakStatus.streak > 0 && !trainedToday && !streakStatus.rest_today))
  const squadPending = squadLoading || (!!squad && (pulseLoading || goalLoading))

  return (
    <Screen backdrop={<Aurora />}>
      <View style={{ gap: space(8) }}>
        {/* 1 · Greeting on the glow, real space under it, then at most one urgent banner. */}
        <Reveal index={0}>
          <View style={{ marginTop: space(3), marginBottom: headerGap }}>
            <HomeHeader
              now={now}
              name={profile?.display_name ?? 'athlete'}
              avatarUrl={profile?.avatar_url}
              progression={progression}
              streak={streak}
              weekDone={week?.days.length ?? 0}
              weekGoal={profile?.workout_days_per_week ?? 4}
              rank={rank}
              squadId={squad?.id}
              squadName={squad?.name}
              onOpenStreak={() => setStreaksOpen(true)}
              onOpenLevel={() => setLevelOpen(true)}
            />
          </View>
        </Reveal>
        {streakUrgent ? <StreakBanner status={streakStatus} /> : nudges?.length ? <NudgeBanner nudges={nudges} trainedToday={trainedToday} /> : <ComebackCard />}

        {/* 2 · Today: one colourful card, one action; then the week at a glance. */}
        <View style={{ gap: space(3) }}>
          <TodayCard
            name={profile?.display_name ?? 'athlete'}
            avatarUrl={profile?.avatar_url}
            checkedIn={checkedIn}
            restToday={!!streakStatus?.rest_today}
            weekDone={week?.days.length ?? 0}
            weekGoal={profile?.workout_days_per_week ?? 4}
          />
          <Reveal index={1}>
            <WeekSummary weekDone={week?.days.length ?? 0} weekGoal={profile?.workout_days_per_week ?? 4} stepGoal={profile?.daily_step_goal ?? 10_000} missions={missions} />
          </Reveal>
        </View>

        {/* Beginners: the guided path into the gym. */}
        <StartHereCard />

        {/* What's fresh to train today – straight into the exercises for it. */}
        <Reveal index={2}>
          <FreshMuscles />
        </Reveal>

        {/* 3 · My squad, stories-style. */}
        {(squadPending || squad) && (
          <Reveal index={2}>
            <View style={{ gap: space(4) }}>
              <SquadPulse squadId={squad?.id} squadName={squad?.name} members={pulse} loading={squadPending} />
              <SquadGoalCard goal={goal} rank={rank} loading={squadPending} squadId={squad?.id} />
            </View>
          </Reveal>
        )}

        {/* 4 · Small daily wins – swipe. */}
        <Reveal index={3}>
          <MissionsCarousel missions={missions} loading={missionsLoading} day={today} squadId={squad?.id} />
        </Reveal>

        <RecoveryCard day={today} />

        <Section index={4} title="Challenges" action="Badges" onAction={() => router.push('/achievements')}>
          <MonthlyChallengesCard />
        </Section>

        {/* 5 · What everyone else did — a short preview, more on tap. */}
        <Section index={5} title="Squad activity">
          <FeedList preview={3} emptyHint="Nobody has posted yet today. Be the one who starts it." />
        </Section>
      </View>

      <LevelSheet visible={levelOpen} onClose={() => setLevelOpen(false)} progression={progression} name={profile?.display_name} avatarUrl={profile?.avatar_url} />
      <StreaksSheet visible={streaksOpen} onClose={() => setStreaksOpen(false)} status={streakStatus} streak={streak} />
    </Screen>
  )
}
