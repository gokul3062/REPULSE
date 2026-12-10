import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated'
import { Button, EmptyState, ErrorText, Segmented, Skeleton, Text } from '@/components/ui'
import { Screen } from '@/components/layout/Screen'
import { useWorkoutSession } from '@/features/workouts/session/store'
import { errorMessage } from '@/lib/errors'
import { colors, radius, space } from '@/theme'
import { BackHeader } from '../components/BackHeader'
import { TemplateLibrary } from '../components/TemplateLibrary'
import { TemplatePickerSheet } from '../components/TemplatePickerSheet'
import { categoryIcon, templateMeta } from '../format'
import { usePlan, useSavePlanSettings, useSetPlanDay, useStartTemplate, useTemplates } from '../hooks'
import { WEEKDAYS, type Plan, type PlanMode, type WorkoutTemplate } from '../types'

type Tab = 'schedule' | 'routines'

/** /workout/plan – Schedule (fixed week or rotation) | Routines (template library). */
export function PlanScreen() {
  const [tab, setTab] = useState<Tab>('schedule')
  return (
    <Screen>
      <BackHeader eyebrow="Your plan" title="Training plan" />
      <Segmented options={[{ value: 'schedule', label: 'Schedule' }, { value: 'routines', label: 'Routines' }]} value={tab} onChange={setTab} />
      {tab === 'schedule' ? <Schedule /> : <TemplateLibrary initial="mine" />}
    </Screen>
  )
}

function Schedule() {
  const plan = usePlan()
  const templates = useTemplates()
  const saveSettings = useSavePlanSettings()

  if (plan.isLoading || templates.isLoading) return <>{[0, 1, 2, 3].map((i) => <Skeleton key={i} height={68} />)}</>
  if (!plan.data) return <ErrorText error={plan.error ? errorMessage(plan.error) : 'Could not load your plan.'} />

  const p = plan.data
  const byId = new Map((templates.data ?? []).map((t) => [t.id, t]))
  const setMode = (mode: PlanMode) => saveSettings.mutate({ ...p.settings, mode })

  return (
    <View style={{ gap: space(3) }}>
      <Text variant="label" tone="muted">How you train</Text>
      <Segmented
        options={[
          { value: 'fixed', label: 'Fixed week' },
          { value: 'rotation', label: 'Rotation' },
        ]}
        value={p.settings.mode}
        onChange={setMode}
      />
      <Text variant="caption" tone="muted">
        {p.settings.mode === 'fixed' ? 'A routine for each weekday. Rest days are part of the plan.' : 'Routines run in order (A → B → C …) whatever the weekday. Posting the next one moves the rotation on.'}
      </Text>
      <ErrorText error={saveSettings.error ? errorMessage(saveSettings.error) : null} />
      {p.settings.mode === 'fixed' ? <FixedWeek plan={p} byId={byId} /> : <Rotation plan={p} byId={byId} />}
    </View>
  )
}

function FixedWeek({ plan, byId }: { plan: Plan; byId: Map<string, WorkoutTemplate> }) {
  const setDay = useSetPlanDay()
  const active = useWorkoutSession()
  const { start, pending } = useStartTemplate()
  const [editing, setEditing] = useState<number | null>(null)

  return (
    <View style={{ gap: space(2) }}>
      {WEEKDAYS.map((name, weekday) => {
        const day = plan.days.find((d) => d.weekday === weekday)
        const t = day?.template_id ? byId.get(day.template_id) : undefined
        const isToday = weekday === plan.today
        const subtitle = t ? templateMeta(t) : day && day.template_id === null ? 'Rest day · Tap to plan something' : day ? 'Routine no longer available · Tap to change' : 'Nothing planned · Tap to plan something'
        return (
          <Animated.View key={name} entering={FadeInDown.delay(weekday * 30).springify()}>
            <Pressable
              onPress={() => setEditing(weekday)}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3), borderRadius: radius.lg, borderWidth: 1, borderColor: isToday ? colors.accentGlow : 'transparent', backgroundColor: pressed ? colors.surface2 : isToday ? colors.accentSurface : colors.surface })}
            >
              <View style={{ width: 44, alignItems: 'center' }}>
                <Text variant="label" tone={isToday ? 'accent' : 'muted'}>{name.slice(0, 3)}</Text>
                {isToday && <Text variant="caption" tone="accent">Today</Text>}
              </View>
              <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: t ? colors.accentDim : colors.surface2 }}>
                <Ionicons name={t ? categoryIcon(t.category) : 'bed-outline'} size={18} color={t ? colors.accent : colors.faint} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong" tone={t ? 'default' : 'muted'} numberOfLines={1}>{t ? t.name : day ? 'Rest day' : 'Free day'}</Text>
                <Text variant="caption" tone="faint" numberOfLines={1}>{subtitle}</Text>
              </View>
              {t && (
                // "Do Thursday’s workout today": starts it now, the plan itself is untouched.
                <Pressable
                  accessibilityLabel={`Do ${t.name} now`}
                  disabled={!!active || pending === t.id}
                  onPress={() => start(t)}
                  hitSlop={6}
                  style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: active ? colors.surface2 : colors.accent, opacity: pending === t.id ? 0.5 : 1 }}
                >
                  <Ionicons name="play" size={16} color={active ? colors.faint : colors.accentText} />
                </Pressable>
              )}
            </Pressable>
          </Animated.View>
        )
      })}
      <Text variant="caption" tone="faint">Tap ▶ to do any day’s routine today – your plan stays as it is.</Text>
      <ErrorText error={setDay.error ? errorMessage(setDay.error) : null} />
      <TemplatePickerSheet
        visible={editing !== null}
        title={editing !== null ? WEEKDAYS[editing] : ''}
        allowRest
        allowClear
        onClose={() => setEditing(null)}
        onPick={(t) => {
          if (editing === null) return
          setDay.mutate({ weekday: editing, templateId: t === undefined ? undefined : t === null ? null : t.id })
          setEditing(null)
        }}
      />
    </View>
  )
}

function Rotation({ plan, byId }: { plan: Plan; byId: Map<string, WorkoutTemplate> }) {
  const save = useSavePlanSettings()
  const active = useWorkoutSession()
  const { start, pending } = useStartTemplate()
  const [adding, setAdding] = useState(false)
  const { rotation, rotation_next } = plan.settings
  const next = rotation.length ? rotation_next % rotation.length : 0

  const update = (patch: Partial<Plan['settings']>) => save.mutate({ ...plan.settings, ...patch })
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir
    if (j < 0 || j >= rotation.length) return
    const r = [...rotation]
    ;[r[i], r[j]] = [r[j], r[i]]
    update({ rotation: r, rotation_next: next === i ? j : next === j ? i : next })
  }
  const remove = (i: number) => update({ rotation: rotation.filter((_, k) => k !== i), rotation_next: i < next ? next - 1 : next })

  return (
    <View style={{ gap: space(2) }}>
      {rotation.length === 0 && <EmptyState title="No routines in your rotation" hint="Add routines in the order you want to do them – e.g. Push, Pull, Legs." />}
      {rotation.map((id, i) => {
        const t = byId.get(id)
        const isNext = i === next
        return (
          <Animated.View key={`${id}-${i}`} layout={LinearTransition}>
            <Pressable
              onPress={() => (t ? router.push(`/workout/templates/${t.id}`) : undefined)}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3), borderRadius: radius.lg, borderWidth: 1, borderColor: isNext ? colors.accentGlow : 'transparent', backgroundColor: pressed ? colors.surface2 : isNext ? colors.accentSurface : colors.surface })}
            >
              <Text variant="number" tone={isNext ? 'accent' : 'faint'} style={{ width: 28, textAlign: 'center' }}>{String.fromCharCode(65 + (i % 26))}</Text>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong" numberOfLines={1}>{t?.name ?? 'Unavailable routine'}</Text>
                <Text variant="caption" tone={isNext ? 'accent' : 'faint'} numberOfLines={1}>{isNext ? `Next up${t ? ` · ${templateMeta(t)}` : ''}` : t ? templateMeta(t) : 'Deleted or no longer shared'}</Text>
              </View>
              {!isNext && (
                <Pressable accessibilityLabel="Make next" onPress={() => update({ rotation_next: i })} hitSlop={6}>
                  <Ionicons name="flag-outline" size={18} color={colors.muted} />
                </Pressable>
              )}
              <Pressable accessibilityLabel="Move up" disabled={i === 0} onPress={() => move(i, -1)} hitSlop={6} style={{ opacity: i === 0 ? 0.3 : 1 }}>
                <Ionicons name="chevron-up" size={18} color={colors.text} />
              </Pressable>
              <Pressable accessibilityLabel="Move down" disabled={i === rotation.length - 1} onPress={() => move(i, 1)} hitSlop={6} style={{ opacity: i === rotation.length - 1 ? 0.3 : 1 }}>
                <Ionicons name="chevron-down" size={18} color={colors.text} />
              </Pressable>
              <Pressable accessibilityLabel="Remove" onPress={() => remove(i)} hitSlop={6}>
                <Ionicons name="close" size={18} color={colors.faint} />
              </Pressable>
            </Pressable>
          </Animated.View>
        )
      })}
      {rotation.length > 0 && byId.get(rotation[next]) && (
        <Button title={active ? 'Finish your current workout first' : `Start ${byId.get(rotation[next])!.name}`} disabled={!!active} loading={pending === rotation[next]} onPress={() => start(byId.get(rotation[next])!)} />
      )}
      <Button variant="secondary" title="+ Add routine" disabled={rotation.length >= 14} onPress={() => setAdding(true)} />
      <ErrorText error={save.error ? errorMessage(save.error) : null} />
      <TemplatePickerSheet
        visible={adding}
        title="Add to rotation"
        onClose={() => setAdding(false)}
        onPick={(t) => {
          if (t) update({ rotation: [...rotation, t.id] })
          setAdding(false)
        }}
      />
    </View>
  )
}
