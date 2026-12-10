import type { Ionicons } from '@expo/vector-icons'

type IconName = keyof typeof Ionicons.glyphMap

/**
 * "Start here" content for people new to the gym. Written by us in plain words (general, widely accepted beginner
 * guidance – not medical advice). Exercise names match the built-in library (free-exercise-db).
 */

/** Six movement patterns that cover the whole body, each with an easier / machine alternative. */
export const KEY_MOVES: { pattern: string; why: string; name: string; alt: string }[] = [
  { pattern: 'Squat', why: 'Legs and glutes – the move behind every “sit down, stand up”.', name: 'Goblet Squat', alt: 'Leg Press' },
  { pattern: 'Hinge', why: 'Hamstrings, glutes and back – teaches you to lift with your hips.', name: 'Stiff-Legged Dumbbell Deadlift', alt: 'Band Good Morning' },
  { pattern: 'Push', why: 'Chest, front shoulders and triceps.', name: 'Dumbbell Bench Press', alt: 'Machine Bench Press' },
  { pattern: 'Pull', why: 'Back and biceps – balances all the pushing.', name: 'Lat Pulldown', alt: 'Dumbbell Row' },
  { pattern: 'Press', why: 'Shoulders and upper back, overhead.', name: 'Seated Dumbbell Press', alt: 'Machine Shoulder (Military) Press' },
  { pattern: 'Core', why: 'Keeps your trunk stable for everything else.', name: 'Plank', alt: 'Dead Bug' },
]

/** Gym basics – short, practical rules for the first months. */
export const BASICS: { icon: IconName; title: string; body: string }[] = [
  { icon: 'walk-outline', title: 'Warm up 5–10 minutes', body: 'Easy cardio, then one or two light sets of your first exercise before the real ones.' },
  { icon: 'repeat-outline', title: '2–3 sets of 8–12 reps', body: 'Plenty to build strength and muscle in your first months. Quality reps beat lots of them.' },
  { icon: 'barbell-outline', title: 'How heavy? Leave 2–3 in the tank', body: 'Pick a weight where you could do 2–3 more good reps at the end of a set. Log it as RIR in REPULSE.' },
  { icon: 'timer-outline', title: 'Rest 60–90 seconds', body: 'Between sets of the same exercise. Big lifts like squats can take up to 2 minutes.' },
  { icon: 'trending-up-outline', title: 'Add weight slowly', body: 'When every set hits 12 good reps, go up the smallest step next time and drop back to 8.' },
  { icon: 'bed-outline', title: 'Recover 48 hours per muscle', body: 'Train 2–3 days a week to start. The muscle map shows what’s still recovering.' },
  { icon: 'shield-checkmark-outline', title: 'Form before weight', body: 'Slow, controlled reps through a comfortable range. Sharp pain = stop. Machines are a great first step.' },
  { icon: 'people-outline', title: 'Gym etiquette', body: 'Wipe the bench after you, re-rack your weights, and share equipment between sets.' },
]

export const GLOSSARY: { term: string; meaning: string }[] = [
  { term: 'Rep', meaning: 'One full movement, e.g. one squat down and up.' },
  { term: 'Set', meaning: 'A group of reps done back to back, then a rest.' },
  { term: 'RIR', meaning: '“Reps in reserve” – how many more you could have done.' },
  { term: 'Compound', meaning: 'A move that works several joints and muscles at once.' },
  { term: 'Superset', meaning: 'Two exercises done back to back before resting.' },
  { term: 'PR', meaning: 'Personal record – your best ever for a lift.' },
]

/** The built-in starter plan shown in step 1. */
export const STARTER_PLAN = 'Full Body Beginner'
