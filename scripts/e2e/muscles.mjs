// e2e: muscle map (migration 20260115000000_muscles.sql) against LOCAL Supabase.
// Covers: built-in backfill, custom-exercise fallback, muscle_stats maths (sets / volume / window / last trained),
// recovery decay, soft-deleted workouts, isolation between members and anon access.
import { randomBytes } from 'node:crypto'
import { check, client, done, logWorkout, newMember } from './lib.mjs'

const HOUR = 3_600_000
const near = (a, b, tol = 0.051) => Math.abs(Number(a) - Number(b)) <= tol
const recoveryFor = (pairs) => Math.round(100 * (1 - Math.min(1, pairs.reduce((f, [w, h]) => f + w * Math.exp(-h / 24), 0) / 10)))

/** Logs a workout that ended `hoursAgo` hours ago with the given exercises. */
async function workout(c, userId, hoursAgo, exercises) {
  const ended = new Date(Date.now() - hoursAgo * HOUR)
  const started = new Date(ended.getTime() - 40 * 60_000)
  return logWorkout(c, userId, { started_at: started.toISOString(), ended_at: ended.toISOString(), exercises })
}
const sets = (n, reps, weight_kg) => Array.from({ length: n }, () => ({ reps, weight_kg }))
const byMuscle = (rows) => Object.fromEntries(rows.map((r) => [r.muscle, r]))

// ---------------------------------------------------------------- backfill
const a = await newMember('MuscleA')
const { data: builtins, error: bErr } = await a.c.from('exercises').select('id, name, muscle_group, primary_muscles, secondary_muscles').is('created_by', null)
check('built-in exercises readable with muscle columns', !bErr && builtins?.length === 51, bErr?.message ?? `${builtins?.length}`)
check('every built-in has primary muscles', builtins?.every((e) => e.primary_muscles.length > 0), builtins?.filter((e) => !e.primary_muscles.length).map((e) => e.name).join(', '))
const ex = Object.fromEntries((builtins ?? []).map((e) => [e.name, e]))
check('Bench Press → chest / front_delts + triceps', JSON.stringify(ex['Bench Press']?.primary_muscles) === '["chest"]' && JSON.stringify(ex['Bench Press']?.secondary_muscles) === '["front_delts","triceps"]')
check('Deadlift hits hamstrings, glutes, lower back', ['hamstrings', 'glutes', 'lower_back'].every((m) => ex['Deadlift']?.primary_muscles.includes(m)))
check('Lateral Raise → side delts', ex['Lateral Raise']?.primary_muscles.includes('side_delts'))

const bad = await a.c.from('exercises').insert({ name: `Bad ${randomBytes(3).toString('hex')}`, muscle_group: 'arms', created_by: a.user.id, primary_muscles: ['wings'] })
check('unknown muscle keys are rejected', !!bad.error)

const customName = `Zottman Curl ${randomBytes(3).toString('hex')}`
const { data: custom, error: cErr } = await a.c.from('exercises').insert({ name: customName, muscle_group: 'arms', created_by: a.user.id }).select('id, primary_muscles, secondary_muscles').single()
check('custom exercise falls back to its muscle_group mapping', !cErr && JSON.stringify(custom?.primary_muscles) === '["biceps","triceps"]' && JSON.stringify(custom?.secondary_muscles) === '["forearms"]', cErr?.message ?? JSON.stringify(custom))

// ---------------------------------------------------------------- empty state
const empty = await a.c.rpc('muscle_stats', { p_days: 28 })
check('fresh member gets all 18 muscles', !empty.error && empty.data?.length === 18, empty.error?.message ?? `${empty.data?.length}`)
check('fresh member: zero sets, fully recovered, never trained', empty.data?.every((r) => Number(r.sets) === 0 && r.recovery === 100 && r.last_trained === null && r.days_since === null))

// ---------------------------------------------------------------- data
await workout(a.c, a.user.id, 1, [{ exercise_id: ex['Bench Press'].id, sets: sets(3, 10, 100) }])
await workout(a.c, a.user.id, 30, [{ exercise_id: ex['Back Squat'].id, sets: sets(4, 5, 140) }])
await workout(a.c, a.user.id, 240, [{ exercise_id: ex['Leg Curl'].id, sets: sets(2, 12, 40) }])
await workout(a.c, a.user.id, 100, [{ exercise_id: custom.id, sets: sets(3, 10, 15) }])
const deletedId = await workout(a.c, a.user.id, 2, [{ exercise_id: ex['Barbell Curl'].id, sets: sets(5, 10, 30) }])
const del = await a.c.rpc('delete_workout', { p_id: deletedId })
check('soft-delete a workout', !del.error, del.error?.message)

const r28 = await a.c.rpc('muscle_stats', { p_days: 28 })
check('muscle_stats(28) works', !r28.error, r28.error?.message)
const s = byMuscle(r28.data ?? [])

check('chest: 3 primary sets', near(s.chest?.sets, 3), s.chest?.sets)
check('chest: volume 3 × 10 × 100 = 3000', near(s.chest?.volume, 3000), s.chest?.volume)
check('front delts: secondary counts half (1.5 sets, 1500 kg)', near(s.front_delts?.sets, 1.5) && near(s.front_delts?.volume, 1500), `${s.front_delts?.sets} / ${s.front_delts?.volume}`)
check('quads: 4 sets, 2800 kg', near(s.quads?.sets, 4) && near(s.quads?.volume, 2800), `${s.quads?.sets} / ${s.quads?.volume}`)
check('hamstrings: squat secondary (2) + leg curl (2) = 4 sets', near(s.hamstrings?.sets, 4) && near(s.hamstrings?.volume, 1400 + 960), `${s.hamstrings?.sets} / ${s.hamstrings?.volume}`)
check('biceps: custom exercise counted, deleted workout ignored', near(s.biceps?.sets, 3) && near(s.biceps?.volume, 450), `${s.biceps?.sets} / ${s.biceps?.volume}`)
check('forearms: only the custom secondary (deleted curls ignored)', near(s.forearms?.sets, 1.5), s.forearms?.sets)
check('lats untouched: 0 sets, never trained', Number(s.lats?.sets) === 0 && s.lats?.last_trained === null && s.lats?.recovery === 100)
check('chest last trained today (or yesterday across midnight)', [0, 1].includes(s.chest?.days_since), s.chest?.days_since)
check('calves last trained ~10 days ago', [9, 10, 11].includes(s.calves?.days_since), s.calves?.days_since)

// recovery decay
const tol = (got, want) => Math.abs(got - want) <= 1
check('chest recovery = 100·(1 − 3e^(−1/24)/10)', tol(s.chest?.recovery, recoveryFor([[3, 1]])), `${s.chest?.recovery} vs ${recoveryFor([[3, 1]])}`)
check('front delts recovery uses half-weight sets', tol(s.front_delts?.recovery, recoveryFor([[1.5, 1]])), `${s.front_delts?.recovery} vs ${recoveryFor([[1.5, 1]])}`)
check('quads 30 h later have mostly recovered', tol(s.quads?.recovery, recoveryFor([[4, 30]])), `${s.quads?.recovery} vs ${recoveryFor([[4, 30]])}`)
check('more recent work = less recovered (chest < quads)', s.chest?.recovery < s.quads?.recovery)
check('hamstrings: only the 30 h-old squat fatigues (leg curl is >72 h)', tol(s.hamstrings?.recovery, recoveryFor([[2, 30]])), `${s.hamstrings?.recovery}`)
check('biceps 100 h ago = fully recovered', s.biceps?.recovery === 100, s.biceps?.recovery)

// window
const r7 = byMuscle((await a.c.rpc('muscle_stats', { p_days: 7 })).data ?? [])
check('7-day window drops the 10-day-old leg curl', near(r7.hamstrings?.sets, 2), r7.hamstrings?.sets)
check('7-day window: calves 0 sets but last trained still known', Number(r7.calves?.sets) === 0 && r7.calves?.last_trained !== null)
const rDefault = await a.c.rpc('muscle_stats')
check('p_days defaults to 28', near(byMuscle(rDefault.data ?? []).hamstrings?.sets, 4))

// top exercises per muscle
const top = await a.c.rpc('muscle_exercises', { p_muscle: 'biceps', p_days: 28 })
check('muscle_exercises: my most-used exercise first', !top.error && top.data?.[0]?.id === custom.id && near(top.data[0].my_sets, 3), top.error?.message ?? JSON.stringify(top.data?.[0]))
check('muscle_exercises: lists built-in primary movers', top.data?.some((r) => r.name === 'Barbell Curl' && r.is_primary))
const chestTop = await a.c.rpc('muscle_exercises', { p_muscle: 'chest' })
check('muscle_exercises(chest) → Bench Press first with 3 sets', chestTop.data?.[0]?.name === 'Bench Press' && near(chestTop.data[0].my_sets, 3), JSON.stringify(chestTop.data?.[0]))

// ---------------------------------------------------------------- isolation
const b = await newMember('MuscleB')
await workout(b.c, b.user.id, 0.5, [{ exercise_id: ex['Lat Pulldown'].id, sets: sets(5, 10, 60) }])
const bs = byMuscle((await b.c.rpc('muscle_stats', { p_days: 28 })).data ?? [])
check("B sees only B's work (lats 5, chest 0)", near(bs.lats?.sets, 5) && Number(bs.chest?.sets) === 0, `${bs.lats?.sets} / ${bs.chest?.sets}`)
const after = byMuscle((await a.c.rpc('muscle_stats', { p_days: 28 })).data ?? [])
check("A's stats ignore B's workout", Number(after.lats?.sets) === 0 && near(after.chest?.sets, 3))
const bTop = await b.c.rpc('muscle_exercises', { p_muscle: 'biceps' })
check("B can't see A's custom exercise", !bTop.error && !bTop.data?.some((r) => r.id === custom.id))
check("B's my_sets never include A's sets", bTop.data?.every((r) => r.id === ex['Lat Pulldown'].id ? near(r.my_sets, 2.5) : Number(r.my_sets) === 0), JSON.stringify(bTop.data?.slice(0, 3)))

const anon = await client().rpc('muscle_stats', { p_days: 28 })
check('anon cannot call muscle_stats', !!anon.error)
const internal = await a.c.rpc('member_muscle_sets', { p_user: b.user.id })
check("members can't call the internal per-user helper", !!internal.error)

done()
