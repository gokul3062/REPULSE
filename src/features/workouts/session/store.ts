import AsyncStorage from '@react-native-async-storage/async-storage'
import { useSyncExternalStore } from 'react'
import type { Exercise, WorkoutCategory } from '../types'

/** In-progress workout. Persisted so a reload / app switch never loses a session (like Hevy). */
export interface SessionSet {
  key: string
  reps: string
  weight: string // in the user's unit (kg or lb)
  duration: string // seconds
  distance: string // km or mi
  done: boolean
  /** Reps in reserve ('' = skipped). */
  rir?: string
  /** Warm-up sets are logged but never count towards volume, PRs or e1RM. */
  warmup?: boolean
  /** Inline set timer (timed sets): epoch ms while running. */
  timerStartedAt?: number | null
  /** Template targets shown as placeholders (and used if the set is ticked with empty cells). */
  target?: { reps?: string; weight?: string; duration?: string }
}

export interface SessionExercise {
  key: string
  exercise: Pick<Exercise, 'id' | 'name' | 'muscle_group' | 'tracking'> & { equipment?: string }
  notes: string
  sets: SessionSet[]
  /** Rest after a set (template value); defaults to 90 s. */
  restSec?: number
  /** Consecutive exercises with the same group form a superset (alternate sets, rest after the last one). */
  superset?: number | null
}

export interface WorkoutSession {
  category: WorkoutCategory
  startedAt: string
  endedAt: string | null
  exercises: SessionExercise[]
  distance: string // whole-session distance for running/cycling/walking
  restEndsAt: number | null
  /** Length of the current rest (seconds) for the progress line. */
  restTotalSec?: number | null
  /** Remaining rest (ms) while paused; restEndsAt is null then. */
  restPausedMs?: number | null
  /** Set when the session was started from a template (rotation advance, "Save as template" naming). */
  templateId?: string | null
  templateName?: string | null
}

/** What startFromTemplate needs (kept structural so the plans feature can pass its templates directly). */
export interface SessionTemplateInput {
  id: string
  name: string
  category: WorkoutCategory
  exercises: {
    exercise: SessionExercise['exercise']
    target_sets: number
    target_reps: number | null
    target_weight_kg: number | null
    target_duration_sec: number | null
    rest_sec: number
    superset_group: number | null
    /** Progression suggestion for today (kg); falls back to target_weight_kg. */
    suggested_weight_kg?: number | null
  }[]
}

/** What startRepeat needs: a past workout's exercises with its numbers (already in the member's unit). */
export interface SessionRepeatInput {
  category: WorkoutCategory
  exercises: {
    exercise: SessionExercise['exercise']
    sets: { reps?: string; weight?: string; duration?: string; rir?: string; warmup?: boolean }[]
  }[]
}

const KEY = 'repulse:active-workout'
let state: WorkoutSession | null = null
let hydrated = false
const listeners = new Set<() => void>()

const uid = () => Math.random().toString(36).slice(2, 10)
const emit = () => listeners.forEach((l) => l())

function save(next: WorkoutSession | null) {
  state = next
  emit()
  if (next) AsyncStorage.setItem(KEY, JSON.stringify(next))
  else AsyncStorage.removeItem(KEY)
}

export async function hydrateSession() {
  if (hydrated) return
  hydrated = true
  const raw = await AsyncStorage.getItem(KEY)
  if (raw && !state) {
    state = JSON.parse(raw)
    emit()
  }
}

const update = (fn: (s: WorkoutSession) => WorkoutSession) => state && save(fn(state))
const newSet = (prev?: SessionSet): SessionSet => ({ key: uid(), reps: prev?.reps ?? '', weight: prev?.weight ?? '', duration: prev?.duration ?? '', distance: prev?.distance ?? '', done: false, rir: '', warmup: false, target: prev?.target })
const noRest = { restEndsAt: null, restTotalSec: null, restPausedMs: null }

const str = (n: number | null | undefined) => (n == null ? undefined : String(n))

export const session = {
  start: (category: WorkoutCategory) => save({ category, startedAt: new Date().toISOString(), endedAt: null, exercises: [], distance: '', restEndsAt: null }),
  /** Pre-fills the template's exercises with N empty sets whose targets show as placeholders. `toKg` converts kg → the user's unit. */
  startFromTemplate: (template: SessionTemplateInput, toKg = 1) => {
    const weight = (kg: number | null | undefined) => (kg == null ? undefined : String(Math.round((kg / toKg) * 4) / 4))
    save({
      category: template.category,
      startedAt: new Date().toISOString(),
      endedAt: null,
      distance: '',
      restEndsAt: null,
      templateId: template.id,
      templateName: template.name,
      exercises: template.exercises.map((e) => {
        const target = { reps: str(e.target_reps), weight: weight(e.suggested_weight_kg ?? e.target_weight_kg), duration: str(e.target_duration_sec) }
        return {
          key: uid(),
          exercise: e.exercise,
          notes: '',
          restSec: e.rest_sec,
          superset: e.superset_group,
          sets: Array.from({ length: Math.max(1, e.target_sets) }, () => ({ key: uid(), reps: '', weight: '', duration: '', distance: '', done: false, target })),
        }
      }),
    })
  },
  /** "Repeat this workout": same exercises, last numbers as placeholders. */
  startRepeat: (input: SessionRepeatInput) =>
    save({
      category: input.category,
      startedAt: new Date().toISOString(),
      endedAt: null,
      distance: '',
      ...noRest,
      exercises: input.exercises.map((e) => ({
        key: uid(),
        exercise: e.exercise,
        notes: '',
        sets: (e.sets.length ? e.sets : [{}]).map((x) => ({
          key: uid(),
          reps: '',
          weight: '',
          duration: '',
          distance: '',
          done: false,
          rir: x.rir ?? '',
          warmup: !!x.warmup,
          target: { reps: x.reps, weight: x.weight, duration: x.duration },
        })),
      })),
    }),
  discard: () => save(null),
  finish: () => update((s) => ({ ...s, endedAt: s.endedAt ?? new Date().toISOString(), ...noRest })),
  resume: () => update((s) => ({ ...s, endedAt: null })),
  setDistance: (distance: string) => update((s) => ({ ...s, distance })),
  addExercise: (exercise: SessionExercise['exercise']) =>
    update((s) => ({ ...s, exercises: [...s.exercises, { key: uid(), exercise, notes: '', sets: [newSet()] }] })),
  removeExercise: (key: string) => update((s) => ({ ...s, exercises: s.exercises.filter((e) => e.key !== key) })),
  addSet: (exKey: string) =>
    update((s) => ({ ...s, exercises: s.exercises.map((e) => (e.key === exKey ? { ...e, sets: [...e.sets, newSet(e.sets.at(-1))] } : e)) })),
  removeSet: (exKey: string, setKey: string) =>
    update((s) => ({ ...s, exercises: s.exercises.map((e) => (e.key === exKey ? { ...e, sets: e.sets.filter((x) => x.key !== setKey) } : e)) })),
  updateSet: (exKey: string, setKey: string, patch: Partial<SessionSet>) =>
    update((s) => ({
      ...s,
      exercises: s.exercises.map((e) => (e.key === exKey ? { ...e, sets: e.sets.map((x) => (x.key === setKey ? { ...x, ...patch } : x)) } : e)),
    })),
  startRest: (seconds: number) => update((s) => ({ ...s, restEndsAt: Date.now() + seconds * 1000, restTotalSec: seconds, restPausedMs: null })),
  /** −15 s / +15 s. Works while paused too; the total grows with it so the progress line stays honest. */
  adjustRest: (deltaSec: number) =>
    update((s) => {
      const total = Math.max(1, (s.restTotalSec ?? 90) + Math.max(0, deltaSec))
      if (s.restPausedMs != null) return { ...s, restPausedMs: Math.max(0, s.restPausedMs + deltaSec * 1000), restTotalSec: total }
      if (s.restEndsAt == null) return s
      return { ...s, restEndsAt: Math.max(Date.now(), s.restEndsAt + deltaSec * 1000), restTotalSec: total }
    }),
  pauseRest: () => update((s) => (s.restEndsAt == null ? s : { ...s, restPausedMs: Math.max(0, s.restEndsAt - Date.now()), restEndsAt: null })),
  resumeRest: () => update((s) => (s.restPausedMs == null ? s : { ...s, restEndsAt: Date.now() + s.restPausedMs, restPausedMs: null })),
  skipRest: () => update((s) => ({ ...s, ...noRest })),
}

export function useWorkoutSession(): WorkoutSession | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
    () => state,
  )
}

/** Totals for the summary / live header. Weight is converted to kg using the unit factor. */
export function sessionTotals(s: WorkoutSession, toKg: number) {
  let sets = 0
  let volumeKg = 0
  for (const e of s.exercises) {
    for (const x of e.sets) {
      if (!x.done) continue
      sets++
      if (x.warmup) continue
      volumeKg += (Number(x.reps) || 0) * (Number(x.weight) || 0) * toKg
    }
  }
  return { sets, volumeKg: Math.round(volumeKg), exercises: s.exercises.filter((e) => e.sets.some((x) => x.done)).length }
}
