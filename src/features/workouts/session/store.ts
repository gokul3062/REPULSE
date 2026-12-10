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
}

export interface SessionExercise {
  key: string
  exercise: Pick<Exercise, 'id' | 'name' | 'muscle_group' | 'tracking'>
  notes: string
  sets: SessionSet[]
}

export interface WorkoutSession {
  category: WorkoutCategory
  startedAt: string
  endedAt: string | null
  exercises: SessionExercise[]
  distance: string // whole-session distance for running/cycling/walking
  restEndsAt: number | null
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
const newSet = (prev?: SessionSet): SessionSet => ({ key: uid(), reps: prev?.reps ?? '', weight: prev?.weight ?? '', duration: prev?.duration ?? '', distance: prev?.distance ?? '', done: false })

export const session = {
  start: (category: WorkoutCategory) => save({ category, startedAt: new Date().toISOString(), endedAt: null, exercises: [], distance: '', restEndsAt: null }),
  discard: () => save(null),
  finish: () => update((s) => ({ ...s, endedAt: s.endedAt ?? new Date().toISOString(), restEndsAt: null })),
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
  startRest: (seconds: number) => update((s) => ({ ...s, restEndsAt: Date.now() + seconds * 1000 })),
  skipRest: () => update((s) => ({ ...s, restEndsAt: null })),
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
      volumeKg += (Number(x.reps) || 0) * (Number(x.weight) || 0) * toKg
    }
  }
  return { sets, volumeKg: Math.round(volumeKg), exercises: s.exercises.filter((e) => e.sets.some((x) => x.done)).length }
}
