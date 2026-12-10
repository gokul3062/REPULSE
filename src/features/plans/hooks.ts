import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useState } from 'react'
import { useAuth } from '@/features/auth/AuthProvider'
import { session } from '@/features/workouts/session/store'
import { useUnits } from '@/features/workouts/units'
import { advanceRotation, deleteTemplate, getPlan, getSuggestions, getTemplate, listTemplates, savePlanSettings, saveTemplate, setPlanDay, setTemplateSquad } from './api'
import type { PlanMode, PlanSettings, TemplateKind, TemplatePayload, WorkoutTemplate } from './types'

export const planKeys = {
  templates: ['templates'] as const,
  template: (id: string) => ['templates', id] as const,
  suggestions: (id: string) => ['template-suggestions', id] as const,
  plan: (userId?: string) => ['plan', userId] as const,
}

export const useTemplates = () => useQuery({ queryKey: planKeys.templates, queryFn: listTemplates, staleTime: 60_000 })

export function useTemplate(id: string) {
  const qc = useQueryClient()
  return useQuery({
    queryKey: planKeys.template(id),
    queryFn: () => getTemplate(id),
    enabled: !!id,
    // Instant render when we came from the list.
    placeholderData: () => qc.getQueryData<WorkoutTemplate[]>(planKeys.templates)?.find((t) => t.id === id),
  })
}

export function templateKind(t: Pick<WorkoutTemplate, 'owner_id'>, userId: string | undefined): TemplateKind {
  if (!t.owner_id) return 'builtin'
  return t.owner_id === userId ? 'mine' : 'squad'
}

/** Templates split into built-in / mine / shared-with-me-by-squadmates. */
export function useTemplateGroups() {
  const { user } = useAuth()
  const q = useTemplates()
  const all = q.data ?? []
  return {
    ...q,
    builtin: all.filter((t) => templateKind(t, user?.id) === 'builtin'),
    mine: all.filter((t) => templateKind(t, user?.id) === 'mine'),
    squad: all.filter((t) => templateKind(t, user?.id) === 'squad'),
  }
}

function useInvalidateTemplates() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: planKeys.templates })
    qc.invalidateQueries({ queryKey: ['plan'] })
  }
}

export function useSaveTemplate() {
  const invalidate = useInvalidateTemplates()
  return useMutation({ mutationFn: (p: TemplatePayload) => saveTemplate(p), onSuccess: invalidate })
}

export function useDeleteTemplate() {
  const invalidate = useInvalidateTemplates()
  return useMutation({ mutationFn: deleteTemplate, onSuccess: invalidate })
}

export function useShareTemplate(id: string) {
  const invalidate = useInvalidateTemplates()
  return useMutation({ mutationFn: (squadId: string | null) => setTemplateSquad(id, squadId), onSuccess: invalidate })
}

/** Turns any visible template into a new private copy that I own. */
export function useDuplicateTemplate() {
  const save = useSaveTemplate()
  return {
    ...save,
    duplicate: (t: WorkoutTemplate) =>
      save.mutateAsync({
        name: `${t.name} (copy)`.slice(0, 80),
        category: t.category,
        description: t.description,
        est_minutes: t.est_minutes,
        squad_id: null,
        exercises: t.exercises.map((e) => ({
          exercise_id: e.exercise_id,
          target_sets: e.target_sets,
          target_reps: e.target_reps,
          target_weight_kg: e.target_weight_kg,
          target_duration_sec: e.target_duration_sec,
          rest_sec: e.rest_sec,
          superset_group: e.superset_group,
          progression_kg: e.progression_kg,
          progression_pct: e.progression_pct,
          progression_requires_all_reps: e.progression_requires_all_reps,
        })),
      }),
  }
}

export const useTemplateSuggestions = (id: string) => useQuery({ queryKey: planKeys.suggestions(id), queryFn: () => getSuggestions(id), enabled: !!id })

/**
 * Starts a live session from a template: fetches today’s progression suggestions, pre-fills sets
 * (targets as placeholders, in the member’s unit) and opens the session screen.
 */
export function useStartTemplate() {
  const units = useUnits()
  const qc = useQueryClient()
  const [pending, setPending] = useState<string | null>(null)

  async function start(t: WorkoutTemplate) {
    setPending(t.id)
    try {
      const suggestions = await qc.fetchQuery({ queryKey: planKeys.suggestions(t.id), queryFn: () => getSuggestions(t.id), staleTime: 0 }).catch(() => [])
      const byRow = new Map(suggestions.map((s) => [s.template_exercise_id, s.suggested_weight_kg]))
      session.startFromTemplate(
        {
          id: t.id,
          name: t.name,
          category: t.category,
          exercises: t.exercises.map((e) => ({
            exercise: { id: e.exercise.id, name: e.exercise.name, muscle_group: e.exercise.muscle_group, tracking: e.exercise.tracking },
            target_sets: e.target_sets,
            target_reps: e.target_reps,
            target_weight_kg: e.target_weight_kg,
            target_duration_sec: e.target_duration_sec,
            rest_sec: e.rest_sec,
            superset_group: e.superset_group,
            suggested_weight_kg: byRow.get(e.id) ?? null,
          })),
        },
        units.toKg,
      )
      router.push('/workout/session')
    } finally {
      setPending(null)
    }
  }

  return { start, pending }
}

// ---------------------------------------------------------------- weekly plan

export function usePlan() {
  const { user } = useAuth()
  return useQuery({ queryKey: planKeys.plan(user?.id), queryFn: getPlan, enabled: !!user })
}

export function useSetPlanDay() {
  const { user } = useAuth()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ weekday, templateId }: { weekday: number; templateId: string | null | undefined }) => setPlanDay(user!.id, weekday, templateId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['plan'] }),
  })
}

export function useSavePlanSettings() {
  const { user } = useAuth()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (s: PlanSettings) => savePlanSettings(user!.id, s),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['plan'] }),
  })
}

/** Call after posting a workout: moves a rotation on when the posted template was the one due. */
export function useAdvanceRotation() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: advanceRotation, onSuccess: () => qc.invalidateQueries({ queryKey: ['plan'] }) })
}

export interface TodayPlan {
  isLoading: boolean
  mode: PlanMode
  /** The routine due today (fixed week) or next in the rotation; null when nothing is due. */
  template: WorkoutTemplate | null
  /** True when today is an explicit rest day (fixed week). */
  isRest: boolean
  /** Nothing planned at all for today. */
  isUnplanned: boolean
  /** "Today’s plan" or "Next in rotation" – ready-made eyebrow text. */
  label: string
}

/**
 * Today’s planned routine – the one-line read for Home / Workout heroes:
 *   const today = useTodayPlan(); today.template && <Button title={`Start ${today.template.name}`} … />
 * Pair with useStartTemplate().start(today.template) to launch it.
 */
export function useTodayPlan(): TodayPlan {
  const plan = usePlan()
  const templates = useTemplates()
  const byId = new Map((templates.data ?? []).map((t) => [t.id, t]))
  const p = plan.data
  const isLoading = plan.isLoading || templates.isLoading
  if (!p) return { isLoading, mode: 'fixed', template: null, isRest: false, isUnplanned: true, label: 'Today’s plan' }

  if (p.settings.mode === 'rotation') {
    const visible = p.settings.rotation.filter((id) => byId.has(id))
    const due = p.settings.rotation.length ? p.settings.rotation[p.settings.rotation_next % p.settings.rotation.length] : undefined
    const template = (due && byId.get(due)) || (visible[0] ? byId.get(visible[0])! : null)
    return { isLoading, mode: 'rotation', template, isRest: false, isUnplanned: !template, label: 'Next in rotation' }
  }

  const day = p.days.find((d) => d.weekday === p.today)
  const template = day?.template_id ? (byId.get(day.template_id) ?? null) : null
  return { isLoading, mode: 'fixed', template, isRest: !!day && day.template_id === null, isUnplanned: !day || (!!day.template_id && !template), label: 'Today’s plan' }
}
