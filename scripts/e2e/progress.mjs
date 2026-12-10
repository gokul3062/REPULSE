// E2E: Progress & insights — streak_stats (rest-aware), personal_records (Epley), body_metrics (trigger + RLS).
// Run: node scripts/e2e/progress.mjs   (local Supabase only; needs the founder account from `npm run test:e2e`)
import { check, client, done, founder, logWorkout, newMember, newSquad } from './lib.mjs'

const TZ_OFFSET_MS = 5.5 * 3600_000 // members default to Asia/Kolkata
const DAY = 86_400_000
const todayIST = new Date(Date.now() + TZ_OFFSET_MS).toISOString().slice(0, 10)
const day = (offset) => new Date(Date.parse(`${todayIST}T00:00:00Z`) + offset * DAY).toISOString().slice(0, 10)
const weekday = (d) => (new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7 // 0 = Monday
const at = (d) => {
  const ended = new Date(`${d}T12:00:00+05:30`)
  return { started_at: new Date(ended.getTime() - 45 * 60_000).toISOString(), ended_at: ended.toISOString() }
}
const near = (a, b, eps = 0.05) => Math.abs(Number(a) - Number(b)) <= eps

const f = await founder()
const me = await newMember('Progress')
const mate = await newMember('Mate')
const other = await newSquad(`Outsiders ${Math.random().toString(36).slice(2, 7)}`)
const outsider = await newMember('Outsider', { squadId: other.squadId, admin: other })

const ex = Object.fromEntries(((await me.c.from('exercises').select('id, name').in('name', ['Bench Press', 'Deadlift'])).data ?? []).map((e) => [e.name, e.id]))
check('exercise library has Bench Press + Deadlift', !!ex['Bench Press'] && !!ex['Deadlift'])

// ---------------------------------------------------------------- streaks
// Yesterday is a planned rest day. Workouts: an old 6-day run (today-20 … today-15), then today-4 … today-2.
const restDay = weekday(day(-1))
const upd = await me.c.from('profiles').update({ rest_days: [restDay] }).eq('id', me.user.id)
check('member can set rest days', !upd.error, upd.error?.message)

for (let o = -20; o <= -15; o++) {
  await logWorkout(me.c, me.user.id, { ...at(day(o)), ...(o === -20 ? { exercises: [{ exercise_id: ex['Deadlift'], sets: [{ reps: 3, weight_kg: 140 }] }] } : {}) })
}
for (const o of [-4, -3, -2]) {
  await logWorkout(me.c, me.user.id, {
    ...at(day(o)),
    ...(o === -3 ? { exercises: [{ exercise_id: ex['Bench Press'], sets: [{ reps: 5, weight_kg: 100 }, { reps: 10, weight_kg: 80 }] }] } : {}),
  })
}
// A deleted workout (with a huge "PR") must not count anywhere.
const ghost = await logWorkout(me.c, me.user.id, { ...at(day(-5)), exercises: [{ exercise_id: ex['Bench Press'], sets: [{ reps: 5, weight_kg: 200 }] }] })
const del = await me.c.rpc('delete_workout', { p_id: ghost })
check('soft-delete a workout', !del.error, del.error?.message)

const stats1 = (await me.c.rpc('streak_stats', { p_user: me.user.id }).single()).data
console.log('  streak_stats before today:', stats1)
check('strict current = 0 (missed yesterday, nothing today yet)', stats1?.current === 0, JSON.stringify(stats1))
check('rest-aware current = 3 (yesterday was a planned rest day)', stats1?.rest_aware_current === 3, JSON.stringify(stats1))
check('longest = 6 (old run, includes a workout on a rest day)', stats1?.longest === 6, JSON.stringify(stats1))
check('total_days = 9 (deleted workout excluded)', stats1?.total_days === 9, JSON.stringify(stats1))
const legacy = (await me.c.rpc('current_streak', { p_user: me.user.id })).data
check('strict current matches legacy current_streak()', legacy === stats1?.current, `legacy=${legacy}`)

// ---------------------------------------------------------------- body metrics + profile trigger
const bm = me.c.from('body_metrics')
let r = await bm.insert({ user_id: me.user.id, measured_on: day(-10), weight_kg: 82.4, body_fat_pct: 18.5, note: 'start' })
check('insert body metric', !r.error, r.error?.message)
r = await bm.insert({ user_id: me.user.id, measured_on: day(-2), weight_kg: 81.0 })
check('insert second body metric', !r.error, r.error?.message)
const profWeight = async () => Number((await me.c.from('profiles').select('weight_kg').eq('id', me.user.id).single()).data?.weight_kg)
check('trigger: profile weight = latest entry (81.0)', (await profWeight()) === 81, String(await profWeight()))
r = await bm.insert({ user_id: me.user.id, measured_on: day(-30), weight_kg: 85.0 })
check('trigger: back-dated entry does not override latest', !r.error && (await profWeight()) === 81, String(await profWeight()))
r = await bm.update({ weight_kg: 80.6 }).eq('user_id', me.user.id).eq('measured_on', day(-2))
check('trigger: editing latest entry updates profile (80.6)', !r.error && (await profWeight()) === 80.6, String(await profWeight()))
r = await bm.insert({ user_id: me.user.id, measured_on: day(-2), weight_kg: 79 })
check('unique (user_id, measured_on)', r.error?.code === '23505', r.error?.code)
r = await bm.upsert({ user_id: me.user.id, measured_on: day(-2), weight_kg: 80.6, note: 'upserted' }, { onConflict: 'user_id,measured_on' })
check('upsert on (user_id, measured_on) works', !r.error, r.error?.message)
r = await bm.insert({ user_id: me.user.id, measured_on: day(-1), weight_kg: 5 })
check('weight bounds enforced', !!r.error)

// RLS: squadmate and outsider cannot read or write my body metrics.
const mateRead = await mate.c.from('body_metrics').select('id').eq('user_id', me.user.id)
check('RLS: squadmate cannot read my body metrics', !mateRead.error && mateRead.data.length === 0, JSON.stringify(mateRead.data))
const outRead = await outsider.c.from('body_metrics').select('id').eq('user_id', me.user.id)
check('RLS: outsider cannot read my body metrics', !outRead.error && outRead.data.length === 0)
const mateIns = await mate.c.from('body_metrics').insert({ user_id: me.user.id, measured_on: day(0), weight_kg: 150 })
check('RLS: squadmate cannot insert for me', !!mateIns.error)
await mate.c.from('body_metrics').update({ weight_kg: 150 }).eq('user_id', me.user.id)
await mate.c.from('body_metrics').delete().eq('user_id', me.user.id)
const mine = (await bm.select('measured_on, weight_kg').order('measured_on')).data ?? []
check('RLS: squadmate update/delete had no effect', mine.length === 3 && mine.every((m) => Number(m.weight_kg) !== 150), JSON.stringify(mine))
const anonRead = await client().from('body_metrics').select('id')
check('anon cannot read body metrics', !!anonRead.error || anonRead.data.length === 0)

r = await bm.delete().eq('user_id', me.user.id).eq('measured_on', day(-2))
check('trigger: deleting latest falls back to previous (82.4)', !r.error && (await profWeight()) === 82.4, String(await profWeight()))

// Calorie estimate uses the synced weight: Strength MET 5.0 × 82.4 kg × 0.75 h = 309.
const todayId = await logWorkout(me.c, me.user.id, { exercises: [{ exercise_id: ex['Bench Press'], sets: [{ reps: 1, weight_kg: 105 }] }] })
const todayRow = (await me.c.from('workout_checkins').select('calories_kcal, local_date').eq('id', todayId).single()).data
check('log_workout calories use synced body weight (309 kcal)', todayRow?.calories_kcal === 309, JSON.stringify(todayRow))

// ---------------------------------------------------------------- streaks after today
const stats2 = (await me.c.rpc('streak_stats', { p_user: me.user.id }).single()).data
console.log('  streak_stats after today:', stats2)
check('strict current = 1 after training today', stats2?.current === 1, JSON.stringify(stats2))
check('rest-aware current = 4 after training today', stats2?.rest_aware_current === 4, JSON.stringify(stats2))
check('longest stays 6, total_days = 10', stats2?.longest === 6 && stats2?.total_days === 10, JSON.stringify(stats2))
const mateStats = (await mate.c.rpc('streak_stats', { p_user: me.user.id }).single()).data
check('squadmate sees the same streak stats', JSON.stringify(mateStats) === JSON.stringify(stats2), JSON.stringify(mateStats))
const outStats = (await outsider.c.rpc('streak_stats', { p_user: me.user.id }).single()).data
check('outsider gets zeros', outStats?.current === 0 && outStats?.longest === 0 && outStats?.total_days === 0, JSON.stringify(outStats))
const anonStats = await client().rpc('streak_stats', { p_user: me.user.id })
check('anon cannot call streak_stats', !!anonStats.error)

// ---------------------------------------------------------------- personal records
const prs = (await me.c.rpc('personal_records', { p_user: me.user.id })).data ?? []
console.log('  personal_records:', prs.map((p) => `${p.exercise_name}: heavy ${p.heaviest_kg}x${p.heaviest_reps} (${p.heaviest_on}), 1RM ${p.best_1rm_kg} (${p.best_1rm_on}), vol ${p.best_volume_kg}, new=${p.is_new}`).join(' | '))
const bench = prs.find((p) => p.exercise_name === 'Bench Press')
const dl = prs.find((p) => p.exercise_name === 'Deadlift')
check('two exercises with records', prs.length === 2, String(prs.length))
check('bench heaviest = 105 kg × 1 today (deleted 200 kg ignored)', Number(bench?.heaviest_kg) === 105 && bench?.heaviest_reps === 1 && bench?.heaviest_on === day(0), JSON.stringify(bench))
check('bench best Epley 1RM = 100 × (1 + 5/30) = 116.7 from day -3', near(bench?.best_1rm_kg, 116.7) && bench?.best_1rm_on === day(-3), JSON.stringify(bench))
check('bench best set volume = 80 × 10 = 800', Number(bench?.best_volume_kg) === 800 && Number(bench?.best_volume_weight_kg) === 80 && bench?.best_volume_reps === 10, JSON.stringify(bench))
check('bench sets_logged = 3', bench?.sets_logged === 3, String(bench?.sets_logged))
check('bench is a new PR (last 7 days)', bench?.is_new === true && bench?.last_pr_on === day(0))
check('deadlift 1RM = 140 × 1.1 = 154, not new (20 days old)', near(dl?.best_1rm_kg, 154) && dl?.is_new === false, JSON.stringify(dl))
check('records carry muscle group', bench?.muscle_group === 'chest' && dl?.muscle_group === 'back')
const matePrs = (await mate.c.rpc('personal_records', { p_user: me.user.id })).data ?? []
check('squadmate can read my PRs', matePrs.length === 2)
const outPrs = await outsider.c.rpc('personal_records', { p_user: me.user.id })
check('outsider cannot read my PRs', !outPrs.error && outPrs.data.length === 0, JSON.stringify(outPrs.error ?? outPrs.data))
const anonPrs = await client().rpc('personal_records', { p_user: me.user.id })
check('anon cannot call personal_records', !!anonPrs.error)

// Brzycki: w × 36 / (37 − reps). Bench best = 100 × 36 / 32 = 112.5 (day -3); deadlift 140 × 36 / 34 = 148.2.
check('bench best Brzycki 1RM = 112.5 from day -3', near(bench?.best_brzycki_kg, 112.5) && bench?.best_brzycki_on === day(-3), JSON.stringify(bench))
check('deadlift best Brzycki 1RM = 148.2', near(dl?.best_brzycki_kg, 148.2), String(dl?.best_brzycki_kg))
const fn = (await me.c.rpc('e1rm_brzycki', { p_weight: 100, p_reps: 1 })).data
const fn37 = (await me.c.rpc('e1rm_brzycki', { p_weight: 100, p_reps: 37 })).data
check('Brzycki: 1 rep = the weight itself; invalid at 37+ reps', Number(fn) === 100 && fn37 === null, `${fn} / ${fn37}`)
const ep = (await me.c.rpc('e1rm_epley', { p_weight: 60, p_reps: 10 })).data
check('Epley helper: 60 × (1 + 10/30) = 80', near(ep, 80), String(ep))

const trend = (await me.c.rpc('e1rm_trend', { p_user: me.user.id, p_exercise: ex['Bench Press'] })).data ?? []
check('e1RM trend: one point per day, oldest first, deleted day excluded', trend.length === 2 && trend[0].local_date === day(-3) && trend[1].local_date === day(0), JSON.stringify(trend))
check('e1RM trend values (116.7 then 108.5)', near(trend[0]?.best_1rm_kg, 116.7) && near(trend[1]?.best_1rm_kg, 108.5), JSON.stringify(trend))
const outTrend = (await outsider.c.rpc('e1rm_trend', { p_user: me.user.id, p_exercise: ex['Bench Press'] })).data ?? []
check('outsider cannot read my e1RM trend', outTrend.length === 0)

// ---------------------------------------------------------------- custom measurements
const cat = await me.c.from('measurement_categories').insert({ user_id: me.user.id, name: 'Waist', unit: 'cm' }).select('id').single()
check('create measurement category', !cat.error, cat.error?.message)
const dupCat = await me.c.from('measurement_categories').insert({ user_id: me.user.id, name: 'waist', unit: 'cm' })
check('category names unique per member (case-insensitive)', dupCat.error?.code === '23505', dupCat.error?.code)
r = await me.c.from('measurements').insert([
  { user_id: me.user.id, category_id: cat.data?.id, measured_on: day(-7), value: 86.5 },
  { user_id: me.user.id, category_id: cat.data?.id, measured_on: day(0), value: 85 },
])
check('log measurements', !r.error, r.error?.message)
const mateMeas = await mate.c.from('measurements').select('id').eq('user_id', me.user.id)
const mateCats = await mate.c.from('measurement_categories').select('id').eq('user_id', me.user.id)
check('RLS: squadmate cannot read my measurements or categories', mateMeas.data?.length === 0 && mateCats.data?.length === 0)
const mateCat = await mate.c.from('measurement_categories').insert({ user_id: mate.user.id, name: 'Arm', unit: 'cm' }).select('id').single()
const hijack = await mate.c.from('measurements').insert({ user_id: mate.user.id, category_id: cat.data?.id, measured_on: day(0), value: 1 })
check('RLS: cannot log into someone else’s category', !mateCat.error && !!hijack.error, hijack.error?.message)

// goal weight on the profile
r = await me.c.from('profiles').update({ goal_weight_kg: 78 }).eq('id', me.user.id)
check('member can set a goal weight', !r.error, r.error?.message)

// ---------------------------------------------------------------- data the progress screens read directly
const stepsUp = await me.c.from('step_logs').upsert([
  { user_id: me.user.id, log_date: day(-1), steps: 12000, source: 'manual' },
  { user_id: me.user.id, log_date: day(-2), steps: 6000, source: 'manual' },
])
const steps = (await me.c.from('step_logs').select('log_date, steps').eq('user_id', me.user.id).gte('log_date', day(-29))).data ?? []
check('steps history readable for 30 days', !stepsUp.error && steps.length === 2, stepsUp.error?.message)
const range = (await me.c.from('workout_checkins').select('local_date, duration_min').eq('user_id', me.user.id).is('deleted_at', null).gte('local_date', day(-6)).lte('local_date', day(0))).data ?? []
check('activity range query excludes deleted workouts (4 in last 7 days)', range.length === 4, String(range.length))

// cleanup: the throwaway squad (members cascade)
await f.c.from('squads').delete().eq('id', other.squadId)
done()
