// E2E: Session pro — RIR / warm-up persistence, warm-ups out of volume + e1RM, RIR-aware e1RM,
// exercise_history (last time + bests), update_workout (owner only, 7-day limit, no date change), feel rating.
// Run: node scripts/e2e/session-pro.mjs   (local Supabase only; needs the founder account from `npm run test:e2e`)
import { check, client, done, logWorkout, newMember } from './lib.mjs'

const DAY = 86_400_000
const near = (a, b, eps = 0.05) => Math.abs(Number(a) - Number(b)) <= eps
const daysAgo = (n) => {
  const ended = new Date(Date.now() - n * DAY)
  return { started_at: new Date(ended.getTime() - 45 * 60_000).toISOString(), ended_at: ended.toISOString() }
}

const me = await newMember('Lifter')
const mate = await newMember('Spotter')

const ex = Object.fromEntries(((await me.c.from('exercises').select('id, name').in('name', ['Bench Press', 'Back Squat'])).data ?? []).map((e) => [e.name, e.id]))
check('exercise library has Bench Press + Back Squat', !!ex['Bench Press'] && !!ex['Back Squat'])

// ---------------------------------------------------------------- log with RIR, warm-ups and feel
// Warm-up 140 × 5 would be the best e1RM by far if it counted; it must not.
const w1 = await logWorkout(me.c, me.user.id, {
  ...daysAgo(2),
  feel: 3,
  exercises: [
    {
      exercise_id: ex['Bench Press'],
      sets: [
        { reps: 5, weight_kg: 140, is_warmup: true },
        { reps: 8, weight_kg: 60, rir: 2 },
        { reps: 8, weight_kg: 62.5, rir: 1.5 },
        { reps: 7, weight_kg: 62.5 },
      ],
    },
  ],
})
const row = (await me.c.from('workout_checkins').select('feel, total_volume_kg, total_sets, local_date, duration_min, calories_kcal').eq('id', w1).single()).data
check('feel rating stored on the workout (3 = great)', row?.feel === 3, JSON.stringify(row))
check('total_sets counts every set (4)', row?.total_sets === 4, JSON.stringify(row))
check('total volume excludes the warm-up (480 + 500 + 437.5 = 1417.5)', near(row?.total_volume_kg, 1417.5), String(row?.total_volume_kg))

const sets = (await me.c.from('workout_sets').select('set_number, reps, weight_kg, rir, is_warmup, workout_exercises!inner(checkin_id)').eq('workout_exercises.checkin_id', w1).order('set_number')).data ?? []
check('RIR persisted per set (null, 2, 1.5, null)', sets.length === 4 && sets[0].rir === null && Number(sets[1].rir) === 2 && Number(sets[2].rir) === 1.5 && sets[3].rir === null, JSON.stringify(sets.map((s) => s.rir)))
check('warm-up flag persisted (only set 1)', sets.map((s) => s.is_warmup).join() === 'true,false,false,false', JSON.stringify(sets.map((s) => s.is_warmup)))

const badFeel = await logWorkout(me.c, me.user.id, { feel: 7 }).then(() => null, (e) => e)
check('feel outside 1–3 is rejected', !!badFeel)
const badRir = await logWorkout(me.c, me.user.id, { exercises: [{ exercise_id: ex['Bench Press'], sets: [{ reps: 5, weight_kg: 50, rir: 0.3 }] }] }).then(() => null, (e) => e)
check('RIR must be in 0.5 steps', !!badRir)

// ---------------------------------------------------------------- e1RM: warm-ups excluded, RIR counted
// Best working set: 62.5 × (8 + 1.5) → 62.5 × (1 + 9.5/30) = 82.29; 60 × (8 + 2) = 80; 62.5 × 7 = 77.08.
const prs = (await me.c.rpc('personal_records', { p_user: me.user.id })).data ?? []
const bench = prs.find((p) => p.exercise_name === 'Bench Press')
check('PR heaviest ignores the 140 kg warm-up (62.5)', Number(bench?.heaviest_kg) === 62.5, JSON.stringify(bench))
check('PR best e1RM uses reps + RIR (62.5 × (1 + 9.5/30) = 82.3)', near(bench?.best_1rm_kg, 82.3), String(bench?.best_1rm_kg))
check('PR Brzycki uses reps + RIR (62.5 × 36 / 27.5 = 81.8)', near(bench?.best_brzycki_kg, 81.8), String(bench?.best_brzycki_kg))
check('PR sets_logged excludes warm-ups (3)', bench?.sets_logged === 3, String(bench?.sets_logged))
const trend = (await me.c.rpc('e1rm_trend', { p_user: me.user.id, p_exercise: ex['Bench Press'] })).data ?? []
check('e1RM trend excludes warm-ups and counts RIR (82.3)', trend.length === 1 && near(trend[0].best_1rm_kg, 82.3) && Number(trend[0].top_weight_kg) === 62.5, JSON.stringify(trend))
const rirFn = (await me.c.rpc('e1rm_epley_rir', { p_weight: 100, p_reps: 5, p_rir: 1 })).data
check('e1rm_epley_rir(100, 5, 1) = 120', near(rirFn, 120), String(rirFn))
const legacyFn = (await me.c.rpc('e1rm_epley', { p_weight: 60, p_reps: 10 })).data
check('legacy e1rm_epley signature still works (80)', near(legacyFn, 80), String(legacyFn))

// ---------------------------------------------------------------- exercise_history ("last time")
const hist = (await me.c.rpc('exercise_history', { p_exercise: ex['Bench Press'] }).single()).data
check('history: best e1RM 82.3 and best weight 62.5 (warm-up excluded)', near(hist?.best_e1rm_kg, 82.3) && Number(hist?.best_weight_kg) === 62.5, JSON.stringify(hist))
check('history: last sets in order with warm-up flag + RIR', hist?.last_sets?.length === 4 && hist.last_sets[0].is_warmup === true && Number(hist.last_sets[2].rir) === 1.5, JSON.stringify(hist?.last_sets))
const none = (await me.c.rpc('exercise_history', { p_exercise: ex['Back Squat'] }).single()).data
check('history: never-trained exercise has no last sets', none?.last_date === null && none?.last_sets?.length === 0 && none?.best_e1rm_kg === null, JSON.stringify(none))
const mateHist = (await mate.c.rpc('exercise_history', { p_exercise: ex['Bench Press'] }).single()).data
check('history is private: a squadmate sees only their own (none)', mateHist?.last_sets?.length === 0, JSON.stringify(mateHist))
const anonHist = await client().rpc('exercise_history', { p_exercise: ex['Bench Press'] })
check('anon cannot call exercise_history', !!anonHist.error)

// ---------------------------------------------------------------- update_workout
const setIds = (await me.c.from('workout_sets').select('id, set_number, workout_exercises!inner(checkin_id)').eq('workout_exercises.checkin_id', w1).order('set_number')).data ?? []
const before = row
let r = await me.c.rpc('update_workout', {
  p_id: w1,
  payload: {
    duration_min: 60,
    caption: '  Edited session  ',
    category: 'Functional',
    feel: 2,
    local_date: '2020-01-01',
    sets: [{ id: setIds[3].id, weight_kg: 65, reps: 8 }],
  },
})
check('owner can edit within 7 days', !r.error, r.error?.message)
const after = (await me.c.from('workout_checkins').select('caption, category, duration_min, calories_kcal, local_date, total_volume_kg, feel').eq('id', w1).single()).data
check('caption, category, duration and feel updated', after?.caption === 'Edited session' && after?.category === 'Functional' && after?.duration_min === 60 && after?.feel === 2, JSON.stringify(after))
check('local_date cannot be changed through update_workout', after?.local_date === before?.local_date, `${before?.local_date} → ${after?.local_date}`)
check('calories recomputed (Functional MET 6 × 70 kg × 1 h = 420)', after?.calories_kcal === 420, String(after?.calories_kcal))
check('volume recomputed without warm-up (480 + 500 + 520 = 1500)', near(after?.total_volume_kg, 1500), String(after?.total_volume_kg))
const edited = (await me.c.from('workout_sets').select('reps, weight_kg').eq('id', setIds[3].id).single()).data
check('set weight + reps updated', Number(edited?.weight_kg) === 65 && edited?.reps === 8, JSON.stringify(edited))
const prs2 = (await me.c.rpc('personal_records', { p_user: me.user.id })).data ?? []
check('edited set feeds PRs (65 × 8 → e1RM 82.3 stays best, heaviest 65)', Number(prs2.find((p) => p.exercise_name === 'Bench Press')?.heaviest_kg) === 65)

r = await mate.c.rpc('update_workout', { p_id: w1, payload: { caption: 'hacked' } })
check('a squadmate cannot edit my workout', !!r.error)
const anonUpd = await client().rpc('update_workout', { p_id: w1, payload: { caption: 'anon' } })
check('anon cannot call update_workout', !!anonUpd.error)
const stillMine = (await me.c.from('workout_checkins').select('caption').eq('id', w1).single()).data
check('caption unchanged after rejected edits', stillMine?.caption === 'Edited session', stillMine?.caption)

const other = await logWorkout(mate.c, mate.user.id, { exercises: [{ exercise_id: ex['Back Squat'], sets: [{ reps: 5, weight_kg: 100 }] }] })
const otherSet = (await mate.c.from('workout_sets').select('id, workout_exercises!inner(checkin_id)').eq('workout_exercises.checkin_id', other).single()).data
r = await me.c.rpc('update_workout', { p_id: w1, payload: { sets: [{ id: otherSet.id, weight_kg: 1 }] } })
check('cannot edit a set from someone else’s workout via my workout id', !!r.error)
const otherAfter = (await mate.c.from('workout_sets').select('weight_kg').eq('id', otherSet.id).single()).data
check('other member’s set untouched', Number(otherAfter?.weight_kg) === 100, JSON.stringify(otherAfter))

r = await me.c.rpc('update_workout', { p_id: w1, payload: { duration_min: 0 } })
check('duration must be 1–600 minutes', !!r.error)
r = await me.c.rpc('update_workout', { p_id: w1, payload: { category: 'Napping' } })
check('category must be a known type', !!r.error)

const old = await logWorkout(me.c, me.user.id, { ...daysAgo(8), exercises: [{ exercise_id: ex['Back Squat'], sets: [{ reps: 5, weight_kg: 100 }] }] })
r = await me.c.rpc('update_workout', { p_id: old, payload: { caption: 'too late' } })
check('workouts older than 7 days cannot be edited', !!r.error && /7 days/.test(r.error.message), r.error?.message)

const gone = await logWorkout(me.c, me.user.id, {})
await me.c.rpc('delete_workout', { p_id: gone })
r = await me.c.rpc('update_workout', { p_id: gone, payload: { caption: 'ghost' } })
check('deleted workouts cannot be edited', !!r.error)

// ---------------------------------------------------------------- feel rating after posting
r = await me.c.rpc('set_workout_feel', { p_id: old, p_feel: 1 })
const oldFeel = (await me.c.from('workout_checkins').select('feel').eq('id', old).single()).data
check('owner can rate a workout afterwards (1 = rough)', !r.error && oldFeel?.feel === 1, r.error?.message)
r = await mate.c.rpc('set_workout_feel', { p_id: old, p_feel: 3 })
check('a squadmate cannot rate my workout', !!r.error)
r = await me.c.rpc('set_workout_feel', { p_id: old, p_feel: 4 })
check('rating must be 1–3', !!r.error)
const mateSees = (await mate.c.from('workout_checkins').select('feel').eq('id', w1).single()).data
check('squadmates can read the rating', mateSees?.feel === 2, JSON.stringify(mateSees))

done()
