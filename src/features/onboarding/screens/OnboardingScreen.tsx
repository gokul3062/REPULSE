import { router } from 'expo-router'
import { useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import Animated, { SlideInLeft, SlideInRight, SlideOutLeft, SlideOutRight } from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ParticleField } from '@/components/motion/ParticleField'
import { Button, ErrorText, Spinner } from '@/components/ui'
import { useProfile, useUpdateProfile } from '@/features/profile/hooks'
import { celebrate } from '@/lib/celebrate'
import { errorMessage } from '@/lib/errors'
import { colors, MAX_WIDTH, space } from '@/theme'
import { ProgressHeader } from '../components/ProgressHeader'
import { StepActivity } from '../steps/StepActivity'
import { StepBasics, USERNAME_RE, useUsernameCheck } from '../steps/StepBasics'
import { StepBody } from '../steps/StepBody'
import { StepDone } from '../steps/StepDone'
import { StepGoal } from '../steps/StepGoal'
import { StepIntro } from '../steps/StepIntro'
import { StepPrivacy } from '../steps/StepPrivacy'
import { StepSchedule } from '../steps/StepSchedule'
import { StepSteps } from '../steps/StepSteps'
import { StepWorkouts } from '../steps/StepWorkouts'
import { draftToProfile, profileToDraft, useOnboardingDraft, type OnboardingDraft } from '../useOnboardingDraft'

const STEPS = ['intro', 'basics', 'goal', 'activity', 'workouts', 'schedule', 'body', 'steps', 'privacy', 'done'] as const
type StepId = (typeof STEPS)[number]

/** Steps with text fields stay top-anchored so the keyboard never covers them; choice steps sit centred for focus. */
const TYPING_STEPS: readonly StepId[] = ['basics', 'body', 'privacy']
/** Everything except identity (name/username) and the final privacy confirmation can be skipped. */
const SKIPPABLE: readonly StepId[] = ['goal', 'activity', 'workouts', 'schedule', 'body', 'steps']

/** Multi-step onboarding (§5A). Nothing is saved until the final step; health permissions are never requested here. */
export function OnboardingScreen() {
  const { data: profile, isLoading } = useProfile()
  if (isLoading || !profile) return <Spinner />
  // Returning members (editing from Profile) skip the welcome step and see their saved answers.
  return <Flow initial={profileToDraft(profile)} startAt={profile.onboarded_at ? 1 : 0} />
}

function Flow({ initial, startAt }: { initial: Partial<OnboardingDraft>; startAt: number }) {
  const api = useOnboardingDraft(initial)
  const { draft } = api
  const update = useUpdateProfile()
  const usernameCheck = useUsernameCheck(draft.username)
  const [index, setIndex] = useState(startAt)
  const [direction, setDirection] = useState<1 | -1>(1)
  const step: StepId = STEPS[index]

  const canContinue: Record<StepId, boolean> = {
    intro: true,
    basics: draft.displayName.trim().length > 1 && USERNAME_RE.test(draft.username) && usernameCheck.data === true,
    goal: !!draft.goal,
    activity: !!draft.activityLevel && !!draft.experienceLevel,
    workouts: draft.workouts.length > 0,
    schedule: !!draft.preferredTime,
    body: true,
    steps: true,
    privacy: draft.timezone.trim().length > 0,
    done: true,
  }

  const go = (delta: 1 | -1) => {
    setDirection(delta)
    setIndex((i) => Math.max(0, Math.min(STEPS.length - 1, i + delta)))
  }

  async function finishLater() {
    await update.mutateAsync(draftToProfile(draft))
    router.replace('/')
  }

  async function next() {
    if (step === 'privacy') {
      await update.mutateAsync(draftToProfile(draft))
      celebrate()
      go(1)
      return
    }
    if (step === 'done') {
      router.replace('/')
      return
    }
    go(1)
  }

  const label = step === 'intro' ? "Let's go" : step === 'privacy' ? 'Finish setup' : step === 'done' ? 'Enter REPULSE' : step === 'body' ? 'Continue (optional)' : 'Continue'

  return (
    <View style={styles.root}>
      <ParticleField />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.column}>
          {step !== 'intro' && step !== 'done' && <ProgressHeader step={index - 1} total={STEPS.length - 2} onBack={() => go(-1)} onSkip={SKIPPABLE.includes(step) ? () => go(1) : undefined} />}
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: TYPING_STEPS.includes(step) ? 'flex-start' : 'center', paddingVertical: space(6) }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <Animated.View key={step} entering={direction === 1 ? SlideInRight.duration(280) : SlideInLeft.duration(280)} exiting={direction === 1 ? SlideOutLeft.duration(200) : SlideOutRight.duration(200)}>
              {step === 'intro' && <StepIntro name={draft.displayName} />}
              {step === 'basics' && <StepBasics {...api} />}
              {step === 'goal' && <StepGoal {...api} />}
              {step === 'activity' && <StepActivity {...api} />}
              {step === 'workouts' && <StepWorkouts {...api} />}
              {step === 'schedule' && <StepSchedule {...api} />}
              {step === 'body' && <StepBody {...api} />}
              {step === 'steps' && <StepSteps {...api} />}
              {step === 'privacy' && <StepPrivacy {...api} />}
              {step === 'done' && <StepDone draft={draft} />}
            </Animated.View>
          </ScrollView>
          <View style={{ gap: space(2), paddingTop: space(2), paddingBottom: space(4) }}>
            <ErrorText error={update.error ? errorMessage(update.error) : null} />
            <Button title={label} disabled={!canContinue[step]} loading={update.isPending && step !== 'intro'} onPress={next} />
            {step === 'intro' && <Button variant="ghost" title="Set up later" loading={update.isPending} onPress={finishLater} />}
          </View>
        </View>
      </SafeAreaView>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, overflow: 'hidden' },
  column: { flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: space(5), paddingTop: space(3) },
})
