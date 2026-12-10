import type { Ionicons } from '@expo/vector-icons'
import type { WorkoutCategory } from '@/features/workouts/types'

type IconName = keyof typeof Ionicons.glyphMap

export interface GuidedMove {
  name: string
  cue: string
  icon: IconName
}

export interface GuidedRoutine {
  id: string
  name: string
  tagline: string
  icon: IconName
  category: WorkoutCategory
  work: number // seconds per move
  rest: number // seconds between moves (0 = straight into the next one)
  moves: GuidedMove[]
}

/** No-gym routines (no database – these ship with the app). */
export const ROUTINES: GuidedRoutine[] = [
  {
    id: 'seven-minute',
    name: '7-Minute Workout',
    tagline: 'The classic high-intensity circuit. A chair and a wall is all you need.',
    icon: 'flash',
    category: 'HIIT',
    work: 30,
    rest: 10,
    moves: [
      { name: 'Jumping Jacks', cue: 'Jump feet wide while swinging arms overhead, then back together. Stay light on your toes.', icon: 'body' },
      { name: 'Wall Sit', cue: 'Back flat on the wall, slide down until knees are at 90°. Hold, weight in your heels.', icon: 'square-outline' },
      { name: 'Push-ups', cue: 'Hands under shoulders, body straight. Chest to just above the floor, push back up.', icon: 'arrow-down-circle-outline' },
      { name: 'Abdominal Crunch', cue: 'Knees bent, curl shoulders off the floor with your abs. Lower slowly.', icon: 'reload' },
      { name: 'Step-up onto Chair', cue: 'Step up with one foot, drive through the heel to stand tall, step down. Alternate legs.', icon: 'trending-up' },
      { name: 'Squats', cue: 'Feet shoulder width, sit back and down until thighs are parallel, stand tall.', icon: 'chevron-down-circle-outline' },
      { name: 'Triceps Dip on Chair', cue: 'Hands on the chair edge behind you, bend elbows to 90°, press back up.', icon: 'arrow-down' },
      { name: 'Plank', cue: 'Forearms under shoulders, straight line head to heels. Squeeze glutes and abs.', icon: 'remove-outline' },
      { name: 'High Knees', cue: 'Run on the spot driving knees to hip height. Pump your arms.', icon: 'walk' },
      { name: 'Lunges', cue: 'Step forward, lower both knees to 90°, push back. Alternate legs.', icon: 'footsteps' },
      { name: 'Push-up and Rotation', cue: 'Do a push-up, then rotate into a side plank with one arm up. Alternate sides.', icon: 'sync' },
      { name: 'Side Plank', cue: 'On one forearm, hips lifted in a straight line. Switch sides halfway.', icon: 'git-commit-outline' },
    ],
  },
  {
    id: 'morning-mobility',
    name: 'Morning Mobility',
    tagline: 'Wake up stiff joints and open the hips, spine and shoulders. No rest needed.',
    icon: 'sunny',
    category: 'Yoga',
    work: 40,
    rest: 0,
    moves: [
      { name: 'Cat-Cow', cue: 'On all fours, round your back to the ceiling, then let the belly drop and lift the chest. Move with your breath.', icon: 'swap-vertical' },
      { name: 'World’s Greatest Stretch', cue: 'Lunge forward, place both hands inside the front foot, rotate and reach the inside arm to the sky. Switch sides halfway.', icon: 'earth' },
      { name: 'Hip Circles', cue: 'Hands on hips, draw big slow circles. Reverse direction halfway.', icon: 'refresh-circle-outline' },
      { name: 'Thoracic Rotations', cue: 'On all fours, hand behind your head, rotate the elbow down then up to the ceiling. Switch sides halfway.', icon: 'sync-circle-outline' },
      { name: 'Deep Squat Hold', cue: 'Sink into a deep squat, heels down, elbows pushing knees out. Breathe and relax into it.', icon: 'arrow-down-circle-outline' },
      { name: 'Downward Dog to Cobra', cue: 'Flow from hips high to chest forward and up, then back. Slow and smooth.', icon: 'triangle-outline' },
      { name: 'Arm Circles', cue: 'Arms out to the side, small circles growing bigger. Reverse halfway.', icon: 'ellipse-outline' },
      { name: 'Inchworm', cue: 'Fold forward, walk hands out to a plank, then walk feet toward hands. Keep legs as straight as you can.', icon: 'resize' },
    ],
  },
  {
    id: 'core-burner',
    name: 'Core Burner',
    tagline: 'Six moves, 45 seconds each. Brace hard, breathe, repeat.',
    icon: 'flame',
    category: 'Functional',
    work: 45,
    rest: 15,
    moves: [
      { name: 'Plank', cue: 'Forearms under shoulders, body straight. Pull belly button in and don’t let hips sag.', icon: 'remove-outline' },
      { name: 'Dead Bug', cue: 'On your back, arms up, knees at 90°. Lower opposite arm and leg slowly, lower back pressed down.', icon: 'bug-outline' },
      { name: 'Bicycle Crunch', cue: 'Elbow to opposite knee while extending the other leg. Slow and controlled.', icon: 'bicycle' },
      { name: 'Side Plank', cue: 'Stack your feet, lift hips into a straight line. Switch sides halfway.', icon: 'git-commit-outline' },
      { name: 'Mountain Climbers', cue: 'From a high plank, drive knees to chest one after the other. Hips low, pace high.', icon: 'trending-up' },
      { name: 'Hollow Hold', cue: 'On your back, arms overhead, lift shoulders and legs a few inches. Lower back stays glued down.', icon: 'boat-outline' },
    ],
  },
]

export type Phase = 'prep' | 'work' | 'rest'

export interface Step {
  phase: Phase
  seconds: number
  title: string
  cue?: string
  icon: IconName
  /** "Move 3 / 12", "Round 2 / 8", "Minute 4 / 10" */
  counter?: string
}

export type TimerMode = 'tabata' | 'hiit' | 'emom' | 'amrap' | 'custom'

export interface Program {
  id: string
  title: string
  category: WorkoutCategory
  steps: Step[]
  /** AMRAP: show a round counter. */
  countRounds?: boolean
}

const PREP: Omit<Step, 'title' | 'cue' | 'icon'> = { phase: 'prep', seconds: 10 }

export function routineProgram(r: GuidedRoutine): Program {
  const steps: Step[] = [{ ...PREP, title: 'Get ready', cue: `First up: ${r.moves[0].name}`, icon: 'hourglass-outline' }]
  r.moves.forEach((m, i) => {
    steps.push({ phase: 'work', seconds: r.work, title: m.name, cue: m.cue, icon: m.icon, counter: `Move ${i + 1} / ${r.moves.length}` })
    if (r.rest > 0 && i < r.moves.length - 1) steps.push({ phase: 'rest', seconds: r.rest, title: 'Rest', cue: 'Shake it out and breathe.', icon: 'pause-circle-outline', counter: `Move ${i + 1} / ${r.moves.length}` })
  })
  return { id: r.id, title: r.name, category: r.category, steps }
}

export interface TimerConfig {
  work: number
  rest: number
  rounds: number
  minutes: number
}

export const TIMER_MODES: { mode: TimerMode; name: string; blurb: string; icon: IconName; defaults: TimerConfig; edit: (keyof TimerConfig)[] }[] = [
  { mode: 'tabata', name: 'Tabata', blurb: '20 s all-out, 10 s rest × 8 rounds. Four brutal minutes.', icon: 'flash', defaults: { work: 20, rest: 10, rounds: 8, minutes: 0 }, edit: [] },
  { mode: 'hiit', name: 'HIIT', blurb: 'Work / rest intervals for any exercise.', icon: 'pulse', defaults: { work: 40, rest: 20, rounds: 10, minutes: 0 }, edit: ['work', 'rest', 'rounds'] },
  { mode: 'emom', name: 'EMOM', blurb: 'Every minute on the minute: do the reps, rest for what’s left.', icon: 'stopwatch-outline', defaults: { work: 60, rest: 0, rounds: 0, minutes: 10 }, edit: ['minutes'] },
  { mode: 'amrap', name: 'AMRAP', blurb: 'As many rounds as possible before the clock runs out. Tap +1 each round.', icon: 'infinite', defaults: { work: 0, rest: 0, rounds: 0, minutes: 12 }, edit: ['minutes'] },
  { mode: 'custom', name: 'Custom', blurb: 'Your own intervals.', icon: 'options-outline', defaults: { work: 30, rest: 30, rounds: 5, minutes: 0 }, edit: ['work', 'rest', 'rounds'] },
]

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(Number.isFinite(n) ? n : lo)))

export function timerProgram(mode: TimerMode, raw: Partial<TimerConfig>): Program {
  const def = TIMER_MODES.find((m) => m.mode === mode) ?? TIMER_MODES[0]
  const c = {
    work: clamp(raw.work ?? def.defaults.work, 5, 600),
    rest: clamp(raw.rest ?? def.defaults.rest, 0, 600),
    rounds: clamp(raw.rounds ?? def.defaults.rounds, 1, 50),
    minutes: clamp(raw.minutes ?? def.defaults.minutes, 1, 60),
  }
  const steps: Step[] = [{ ...PREP, title: 'Get ready', cue: def.blurb, icon: 'hourglass-outline' }]
  const category: WorkoutCategory = 'HIIT'

  if (mode === 'emom') {
    for (let i = 1; i <= c.minutes; i++) steps.push({ phase: 'work', seconds: 60, title: `Minute ${i}`, cue: 'Do your reps, rest for the rest of the minute.', icon: 'stopwatch-outline', counter: `Minute ${i} / ${c.minutes}` })
    return { id: 'emom', title: `EMOM ${c.minutes}′`, category, steps }
  }
  if (mode === 'amrap') {
    steps.push({ phase: 'work', seconds: c.minutes * 60, title: 'AMRAP', cue: 'Keep moving. Tap +1 every time you finish a round.', icon: 'infinite' })
    return { id: 'amrap', title: `AMRAP ${c.minutes}′`, category, steps, countRounds: true }
  }
  const work = mode === 'tabata' ? 20 : c.work
  const rest = mode === 'tabata' ? 10 : c.rest
  const rounds = mode === 'tabata' ? 8 : c.rounds
  for (let i = 1; i <= rounds; i++) {
    steps.push({ phase: 'work', seconds: work, title: 'Work', cue: 'Go hard!', icon: 'flash', counter: `Round ${i} / ${rounds}` })
    if (rest > 0 && i < rounds) steps.push({ phase: 'rest', seconds: rest, title: 'Rest', cue: 'Breathe. Next round is coming.', icon: 'pause-circle-outline', counter: `Round ${i} / ${rounds}` })
  }
  return { id: mode, title: `${def.name} ${work}/${rest} × ${rounds}`, category, steps }
}

export const totalSeconds = (p: Program) => p.steps.reduce((a, s) => a + s.seconds, 0)
