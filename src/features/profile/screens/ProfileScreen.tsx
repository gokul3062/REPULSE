import Ionicons from '@expo/vector-icons/Ionicons'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'
import { PageHeader } from '@/components/layout/PageHeader'
import { Screen } from '@/components/layout/Screen'
import { BentoTile, Button, Card, ErrorText, Input, Spinner, Text } from '@/components/ui'
import { AchievementsStrip } from '@/features/achievements'
import { useAuth } from '@/features/auth/AuthProvider'
import { useProgression, useStreakWithFreezes } from '@/features/engagement/hooks'
import { LevelAvatar } from '@/features/home/components/LevelAvatar'
import { LevelSheet } from '@/features/home/components/LevelSheet'
import { PushToggle } from '@/features/notifications/components/PushToggle'
import { AutoStepsCard } from '@/features/steps/components/AutoStepsCard'
import { SyncSetup } from '@/features/steps/components/SyncSetup'
import { errorMessage } from '@/lib/errors'
import { haptics } from '@/lib/haptics'
import { colors, onTint, space } from '@/theme'
import { CharacterPicker } from '../components/CharacterPicker'
import { useProfile, useUpdateProfile } from '../hooks'

type IconName = keyof typeof Ionicons.glyphMap

const compact = (n: number) => (n >= 10_000 ? `${(n / 1000).toFixed(n >= 100_000 ? 0 : 1)}k` : n.toLocaleString())

/** Grouped settings row: icon chip, label, optional hint, chevron. */
function Row({ icon, label, hint, onPress, first, open }: { icon: IconName; label: string; hint?: string; onPress: () => void; first?: boolean; open?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={open == null ? undefined : { expanded: open }}
      onPress={() => {
        haptics.tap()
        onPress()
      }}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: space(3.5), paddingHorizontal: space(4), borderTopWidth: first ? 0 : 1, borderColor: colors.border, backgroundColor: pressed ? colors.pressed : 'transparent' })}
    >
      <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: colors.accentDim, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={18} color={colors.accent} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="bodyStrong" numberOfLines={1}>{label}</Text>
        {hint && <Text variant="caption" tone="muted" numberOfLines={1}>{hint}</Text>}
      </View>
      <Ionicons name={open ? 'chevron-up' : open === false ? 'chevron-down' : 'chevron-forward'} size={18} color={colors.faint} />
    </Pressable>
  )
}

/**
 * Profile: a centred identity block (level ring, name, level line), a 2×2 bento of lifetime stats, the trophy shelf,
 * then settings as one grouped list. Editing name/goal is folded into the list (progressive disclosure).
 */
export function ProfileScreen() {
  const { user, signOut } = useAuth()
  const { data: profile, isLoading } = useProfile()
  const { data: progression } = useProgression()
  const { data: streak = 0 } = useStreakWithFreezes()
  const update = useUpdateProfile()
  const [name, setName] = useState('')
  const [goal, setGoal] = useState('')
  const [editing, setEditing] = useState(false)
  const [picking, setPicking] = useState(false)
  const [levelOpen, setLevelOpen] = useState(false)

  // Re-seed the form when a fresh profile arrives (React's "adjust state during render" pattern).
  const [seededFrom, setSeededFrom] = useState<typeof profile>()
  if (profile && profile !== seededFrom) {
    setSeededFrom(profile)
    setName(profile.display_name)
    setGoal(profile.fitness_goal ?? '')
  }

  if (isLoading || !profile) return <Screen><Spinner /></Screen>
  const totals = progression?.totals

  return (
    <Screen>
      <PageHeader eyebrow="Profile" title="You" />

      <View style={{ alignItems: 'center', gap: space(3) }}>
        <LevelAvatar name={profile.display_name} url={profile.avatar_url} progression={progression} onPress={() => setLevelOpen(true)} size={104} animated />
        <View style={{ alignItems: 'center', gap: 2, marginTop: space(1), maxWidth: '100%' }}>
          <Text variant="title" numberOfLines={1}>{profile.display_name}</Text>
          <Text variant="caption" tone="muted" numberOfLines={1}>{user?.email}</Text>
          {progression && (
            <Text variant="captionStrong" tone="muted" numberOfLines={1} style={{ marginTop: space(1) }}>
              {progression.level_name} · {(progression.xp_for_next - progression.xp_into_level).toLocaleString()} XP to level {progression.level + 1}
            </Text>
          )}
          {profile.is_admin && <Text variant="label" tone="muted" style={{ marginTop: space(1) }}>Admin</Text>}
        </View>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(3) }}>
        <BentoTile tint="peach" value={totals?.workouts ?? 0} label="Workouts" icon={<Ionicons name="barbell-outline" size={18} color={onTint} />} />
        <BentoTile tint="amber" value={streak} label="Day streak" icon={<Ionicons name="flame-outline" size={18} color={onTint} />} />
        <BentoTile tint="mint" value={totals?.minutes ?? 0} format={compact} label="Active minutes" icon={<Ionicons name="time-outline" size={18} color={onTint} />} />
        <BentoTile tint="sky" value={progression?.xp ?? 0} format={compact} label="Total XP" icon={<Ionicons name="sparkles-outline" size={18} color={onTint} />} />
      </View>

      <AchievementsStrip />

      <View style={{ gap: space(2) }}>
        <Text variant="label" tone="muted">Settings</Text>
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <Row first icon="happy-outline" label="Your avatar" hint="Pick a character your squad sees" open={picking} onPress={() => setPicking((v) => !v)} />
          {picking && (
            <Animated.View entering={FadeIn.duration(200)} style={{ paddingHorizontal: space(4), paddingBottom: space(4) }}>
              <CharacterPicker name={profile.display_name} current={profile.avatar_url} onDone={() => setPicking(false)} />
            </Animated.View>
          )}
          <Row icon="person-outline" label="Edit profile" hint={profile.fitness_goal ? `Goal: ${profile.fitness_goal}` : 'Name and fitness goal'} open={editing} onPress={() => setEditing((v) => !v)} />
          {editing && (
            <Animated.View entering={FadeIn.duration(200)} style={{ gap: space(4), paddingHorizontal: space(4), paddingBottom: space(4) }}>
              <Input label="Name" value={name} onChangeText={setName} />
              <Input label="Fitness goal" placeholder="e.g. Run a 10K" value={goal} onChangeText={setGoal} />
              <ErrorText error={update.error ? errorMessage(update.error) : null} />
              <Button
                title="Save"
                loading={update.isPending}
                onPress={() => update.mutate({ display_name: name.trim(), fitness_goal: goal.trim() || null }, { onSuccess: () => setEditing(false) })}
              />
            </Animated.View>
          )}
          <Row icon="options-outline" label="Training profile" hint="Goals, schedule, rest days" onPress={() => router.push('/onboarding')} />
          <Row icon="shield-checkmark-outline" label="Privacy & wellbeing" hint="What your squad sees, take a break" onPress={() => router.push('/settings/privacy')} />
        </Card>
      </View>

      <PushToggle />
      <AutoStepsCard />
      <SyncSetup />
      <Button variant="ghost" icon={<Ionicons name="log-out-outline" size={18} color={colors.danger} />} onPress={signOut}>
        <Text variant="bodyStrong" tone="danger">Sign out</Text>
      </Button>
      <LevelSheet visible={levelOpen} onClose={() => setLevelOpen(false)} progression={progression} name={profile?.display_name} avatarUrl={profile?.avatar_url} />
    </Screen>
  )
}
