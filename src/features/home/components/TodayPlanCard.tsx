import Ionicons from '@expo/vector-icons/Ionicons'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import { Platform, Pressable, View } from 'react-native'
import { Button, Card, Skeleton, Text } from '@/components/ui'
import { useStartTemplate, useTodayPlan } from '@/features/plans/hooks'
import { colors, radius, space } from '@/theme'

function tap() {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {})
}

/** "Today: Pull Day · 5 exercises [Start]" from the weekly plan, or a nudge to build one. */
export function TodayPlanCard({ trainedToday, restToday = false }: { trainedToday: boolean; restToday?: boolean }) {
  const today = useTodayPlan()
  const { start, pending } = useStartTemplate()

  if (today.isLoading) return <Skeleton height={84} r={radius.lg} />

  const t = today.template
  const isRest = today.isRest || (!t && restToday)
  const icon: keyof typeof Ionicons.glyphMap = t ? 'barbell' : isRest ? 'moon' : 'calendar-outline'
  const title = t ? t.name : isRest ? 'Rest day' : 'No plan for today'
  const sub = t
    ? `${t.exercises.length} exercises${t.est_minutes ? ` · ~${t.est_minutes} min` : ''}`
    : isRest
      ? 'Recover well. Steps still count.'
      : 'Build your week in two taps.'

  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: radius.md,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: t ? colors.accent : colors.surface2,
        }}
      >
        <Ionicons name={icon} size={22} color={t ? colors.accentText : colors.muted} />
      </View>
      <Pressable
        style={{ flex: 1, minWidth: 0 }}
        accessibilityRole="button"
        accessibilityLabel={`${today.label}: ${title}. Open plan`}
        onPress={() => {
          tap()
          router.push('/workout/plan')
        }}
      >
        <Text variant="label" tone="muted">{today.label}</Text>
        <Text variant="heading" numberOfLines={1}>{title}</Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>{sub}</Text>
      </Pressable>
      {t && !trainedToday ? (
        <Button size="sm" title="Start" loading={pending === t.id} onPress={() => start(t)} />
      ) : (
        <Button size="sm" variant="secondary" title={t || isRest ? 'Plan' : 'Set up'} onPress={() => router.push('/workout/plan')} />
      )}
    </Card>
  )
}

const LINKS: { label: string; icon: keyof typeof Ionicons.glyphMap; href: '/progress' | '/workout/templates' | '/workout/guided' | '/muscles' }[] = [
  { label: 'Progress', icon: 'stats-chart', href: '/progress' },
  { label: 'Muscles', icon: 'body-outline', href: '/muscles' },
  { label: 'Templates', icon: 'albums-outline', href: '/workout/templates' },
  { label: 'Guided', icon: 'timer-outline', href: '/workout/guided' },
]

/** Four one-tap shortcuts into the deeper modules. */
export function QuickLinks() {
  return (
    <View style={{ flexDirection: 'row', gap: space(2) }}>
      {LINKS.map((l) => (
        <Pressable
          key={l.href}
          accessibilityRole="link"
          accessibilityLabel={l.label}
          onPress={() => {
            tap()
            router.push(l.href)
          }}
          style={({ pressed }) => ({
            flex: 1,
            minWidth: 0,
            alignItems: 'center',
            gap: space(1),
            paddingVertical: space(3),
            borderRadius: radius.lg,
            backgroundColor: pressed ? colors.surface2 : colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
          })}
        >
          <Ionicons name={l.icon} size={20} color={colors.accent} />
          <Text variant="caption" numberOfLines={1}>{l.label}</Text>
        </Pressable>
      ))}
    </View>
  )
}
