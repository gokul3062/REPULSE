// E2E: workout templates, squad sharing, weekly plan and exercise instructions (LOCAL Supabase only).
// Usage: node scripts/e2e/plans.mjs   (after `npm run test:e2e` has created the founder account once)
import { check, done, founder, logWorkout, newMember, newSquad } from './lib.mjs'

const BUILT_INS = ['Push Day', 'Pull Day', 'Leg Day', 'Full Body Beginner', 'Upper Body', 'Lower Body', '20-min HIIT', 'Core Blast']

const f = await founder()
const alice = await newMember('Alice') // in IRON WOLVES with the founder
const bob = await newMember('Bob') // in IRON WOLVES too
const other = await newSquad(`PLANS ${Date.now()}`)
const outsider = await newMember('Olga', { squadId: other.squadId, admin: f }) // only in the new squad

const rows = (r) => r.data ?? []

// ---------- Built-ins ----------
for (const [who, u] of [['founder', f], ['new member', alice], ['other-squad member', outsider]]) {
  const r = await u.c.from('workout_templates').select('id, name').is('owner_id', null)
  const names = rows(r).map((t) => t.name)
  check(`${who} sees all 8 built-in templates`, BUILT_INS.every((n) => names.includes(n)), r.error?.message ?? names.join(', '))
}
const push = (await alice.c.from('workout_templates').select('id, est_minutes, template_exercises(position, target_sets, target_reps, exercises(name, instructions))').eq('name', 'Push Day').is('owner_id', null).single()).data
check('built-in exercises readable in order', push?.template_exercises?.length === 6 && [...push.template_exercises].sort((a, b) => a.position - b.position)[0].exercises.name === 'Bench Press', JSON.stringify(push?.template_exercises?.[0]))
check('built-in targets present (4×8 bench)', push?.template_exercises?.some((e) => e.exercises.name === 'Bench Press' && e.target_sets === 4 && e.target_reps === 8))
check('built-in exercises carry instructions', push?.template_exercises?.every((e) => (e.exercises.instructions ?? '').length > 20))
const missing = await alice.c.from('exercises').select('name').is('created_by', null).is('instructions', null)
check('all 51 built-in exercises have instructions', !missing.error && rows(missing).length === 0, missing.error?.message ?? rows(missing).map((e) => e.name).join(', '))

check('cannot edit a built-in template', rows(await alice.c.from('workout_templates').update({ name: 'Hacked' }).eq('id', push.id).select()).length === 0)
check('cannot delete a built-in template', rows(await alice.c.from('workout_templates').delete().eq('id', push.id).select()).length === 0)
check('cannot create a built-in (owner null)', !!(await alice.c.from('workout_templates').insert({ name: 'Fake built-in', owner_id: null }).select()).error)
check('cannot add exercises to a built-in', !!(await alice.c.from('template_exercises').insert({ template_id: push.id, exercise_id: (await alice.c.from('exercises').select('id').eq('name', 'Plank').single()).data.id, position: 99 })).error)

// ---------- Own templates are private ----------
const ex = Object.fromEntries(rows(await alice.c.from('exercises').select('id, name').in('name', ['Bench Press', 'Pull-up', 'Plank'])).map((e) => [e.name, e.id]))
const save = await alice.c.rpc('save_template', {
  payload: {
    name: 'Alice Upper',
    category: 'Strength',
    est_minutes: 40,
    exercises: [
      { exercise_id: ex['Bench Press'], target_sets: 5, target_reps: 5, target_weight_kg: 80, rest_sec: 150 },
      { exercise_id: ex['Pull-up'], target_sets: 3, target_reps: 10 },
    ],
  },
})
check('member creates own template via save_template', !save.error && !!save.data, save.error?.message)
const mine = save.data
const own = (await alice.c.from('workout_templates').select('owner_id, squad_id, template_exercises(position, target_weight_kg, rest_sec, exercise_id)').eq('id', mine).single()).data
check('own template stored with owner + exercises', own?.owner_id === alice.user.id && own?.squad_id === null && own?.template_exercises?.length === 2)
check('target weight + rest stored', own?.template_exercises?.some((e) => Number(e.target_weight_kg) === 80 && e.rest_sec === 150))
check('private template hidden from squadmate', rows(await bob.c.from('workout_templates').select('id').eq('id', mine)).length === 0)
check('private template exercises hidden from squadmate', rows(await bob.c.from('template_exercises').select('id').eq('template_id', mine)).length === 0)
check('private template hidden from founder', rows(await f.c.from('workout_templates').select('id').eq('id', mine)).length === 0)

// Reorder via save_template (Pull-up first, add Plank)
const re = await alice.c.rpc('save_template', {
  payload: {
    id: mine,
    name: 'Alice Upper v2',
    category: 'Strength',
    exercises: [
      { exercise_id: ex['Pull-up'], target_sets: 3, target_reps: 10 },
      { exercise_id: ex['Bench Press'], target_sets: 5, target_reps: 5, target_weight_kg: 82.5 },
      { exercise_id: ex.Plank, target_sets: 3, target_duration_sec: 60 },
    ],
  },
})
const reordered = rows(await alice.c.from('template_exercises').select('position, exercise_id, target_weight_kg').eq('template_id', mine).order('position'))
check('owner edits + reorders template', !re.error && reordered.length === 3 && reordered[0].exercise_id === ex['Pull-up'] && Number(reordered[1].target_weight_kg) === 82.5, re.error?.message)

// ---------- Can't edit others' ----------
const hijack = await bob.c.rpc('save_template', { payload: { id: mine, name: 'Mine now', exercises: [] } })
check("cannot save_template over someone else's template", !!hijack.error)
check("cannot update someone else's template", rows(await bob.c.from('workout_templates').update({ name: 'x' }).eq('id', mine).select()).length === 0)
check("cannot delete someone else's template", rows(await bob.c.from('workout_templates').delete().eq('id', mine).select()).length === 0)
check("cannot add exercises to someone else's template", !!(await bob.c.from('template_exercises').insert({ template_id: mine, exercise_id: ex.Plank, position: 50 })).error)
check('cannot create a template owned by someone else', !!(await bob.c.from('workout_templates').insert({ name: 'Spoof', owner_id: alice.user.id }).select()).error)

// ---------- Squad sharing ----------
check('cannot share to a squad you are not in', !!(await alice.c.from('workout_templates').update({ squad_id: other.squadId }).eq('id', mine).select()).error)
const share = await alice.c.from('workout_templates').update({ squad_id: f.squadId }).eq('id', mine).select()
check('owner shares template with own squad', !share.error && rows(share).length === 1, share.error?.message)
check('squadmate sees shared template', rows(await bob.c.from('workout_templates').select('id').eq('id', mine)).length === 1)
check('squadmate sees shared template exercises', rows(await bob.c.from('template_exercises').select('id').eq('template_id', mine)).length === 3)
check('other squad cannot see shared template', rows(await outsider.c.from('workout_templates').select('id').eq('id', mine)).length === 0)
check('other squad cannot see shared template exercises', rows(await outsider.c.from('template_exercises').select('id').eq('template_id', mine)).length === 0)
check('squadmate still cannot edit shared template', rows(await bob.c.from('workout_templates').update({ name: 'x' }).eq('id', mine).select()).length === 0)
check('squadmate cannot remove exercises from shared template', rows(await bob.c.from('template_exercises').delete().eq('template_id', mine).select()).length === 0)

// Custom exercise inside a shared template becomes visible to squadmates only
const sled = (await alice.c.from('exercises').insert({ name: `Sled Drag ${Date.now()}`, muscle_group: 'legs', equipment: 'none', tracking: 'duration', created_by: alice.user.id }).select().single()).data
await alice.c.rpc('save_template', { payload: { id: mine, name: 'Alice Upper v2', category: 'Strength', squad_id: f.squadId, exercises: [{ exercise_id: ex['Pull-up'], target_sets: 3 }, { exercise_id: sled.id, target_sets: 2, target_duration_sec: 30 }] } })
check('squadmate can read custom exercise used in shared template', rows(await bob.c.from('exercises').select('id').eq('id', sled.id)).length === 1)
check('outsider cannot read that custom exercise', rows(await outsider.c.from('exercises').select('id').eq('id', sled.id)).length === 0)
const dup = await bob.c.rpc('save_template', { payload: { name: 'Copy of Alice Upper', exercises: [{ exercise_id: sled.id, target_sets: 2 }] } })
check('squadmate can duplicate a shared template into their own', !dup.error, dup.error?.message)
const outsiderCustom = await outsider.c.rpc('save_template', { payload: { name: 'Sneaky', exercises: [{ exercise_id: sled.id, target_sets: 1 }] } })
check("outsider cannot use someone else's private exercise", !!outsiderCustom.error)

// Duplicate a built-in into mine
const builtInEx = [...push.template_exercises].sort((a, b) => a.position - b.position)
const pushEx = rows(await alice.c.from('template_exercises').select('exercise_id, target_sets, target_reps').eq('template_id', push.id).order('position'))
const copy = await alice.c.rpc('save_template', { payload: { name: 'Push Day (copy)', category: 'Strength', est_minutes: push.est_minutes, exercises: pushEx } })
check('duplicate built-in into my templates', !copy.error && rows(await alice.c.from('template_exercises').select('id').eq('template_id', copy.data)).length === builtInEx.length, copy.error?.message)

// ---------- Plan days ----------
const p1 = await alice.c.from('plan_days').upsert({ user_id: alice.user.id, weekday: 0, template_id: push.id })
check('assign built-in to Monday', !p1.error, p1.error?.message)
const p2 = await alice.c.from('plan_days').upsert({ user_id: alice.user.id, weekday: 2, template_id: mine })
check('assign own template to Wednesday', !p2.error, p2.error?.message)
const p3 = await alice.c.from('plan_days').upsert({ user_id: alice.user.id, weekday: 0, template_id: copy.data })
check('reassign Monday (upsert on user+weekday)', !p3.error && rows(await alice.c.from('plan_days').select('template_id').eq('weekday', 0))[0]?.template_id === copy.data, p3.error?.message)
check('owner reads own plan (2 days)', rows(await alice.c.from('plan_days').select('weekday')).length === 2)
check("squadmate cannot read someone's plan", rows(await bob.c.from('plan_days').select('weekday').eq('user_id', alice.user.id)).length === 0)
check("cannot write someone else's plan", !!(await bob.c.from('plan_days').insert({ user_id: alice.user.id, weekday: 3, template_id: push.id })).error)
check('weekday out of range rejected', !!(await alice.c.from('plan_days').upsert({ user_id: alice.user.id, weekday: 7, template_id: push.id })).error)
const bobPrivate = (await bob.c.rpc('save_template', { payload: { name: 'Bob secret', exercises: [] } })).data
check("cannot plan with a template you can't see", !!(await alice.c.from('plan_days').insert({ user_id: alice.user.id, weekday: 4, template_id: bobPrivate })).error)
const p4 = await bob.c.from('plan_days').upsert({ user_id: bob.user.id, weekday: 0, template_id: mine })
check('squadmate can plan with a shared template', !p4.error, p4.error?.message)
check("Bob's Monday is independent of Alice's", rows(await bob.c.from('plan_days').select('template_id').eq('weekday', 0))[0]?.template_id === mine)
const clear = await alice.c.from('plan_days').delete().eq('weekday', 2).select()
check('clear a plan day', !clear.error && rows(clear).length === 1, clear.error?.message)

// Deleting a template removes plan days that use it
const delCopy = await alice.c.from('workout_templates').delete().eq('id', copy.data).select()
check('owner deletes own template', !delCopy.error && rows(delCopy).length === 1, delCopy.error?.message)
check('plan day removed with its template', rows(await alice.c.from('plan_days').select('weekday').eq('weekday', 0)).length === 0)

// Unshare
await alice.c.from('workout_templates').update({ squad_id: null }).eq('id', mine)
check('unshared template hidden from squadmate again', rows(await bob.c.from('workout_templates').select('id').eq('id', mine)).length === 0)

// ---------- Rest days ----------
const rest = await alice.c.from('plan_days').upsert({ user_id: alice.user.id, weekday: 6, template_id: null })
check('Sunday as an explicit rest day (null template)', !rest.error && rows(await alice.c.from('plan_days').select('template_id').eq('weekday', 6))[0]?.template_id === null, rest.error?.message)

// ---------- Rotation mode ----------
const routineB = (await alice.c.rpc('save_template', { payload: { name: 'Routine B', exercises: [] } })).data
const ps = await alice.c.from('plan_settings').upsert({ user_id: alice.user.id, mode: 'rotation', rotation: [mine, routineB], rotation_next: 0 })
check('save rotation settings', !ps.error, ps.error?.message)
check("squadmate cannot read someone's plan settings", rows(await bob.c.from('plan_settings').select('user_id').eq('user_id', alice.user.id)).length === 0)
const wrongAdvance = await alice.c.rpc('advance_rotation', { p_template: routineB })
check('rotation does not advance for a routine that was not due', !wrongAdvance.error && (await alice.c.from('plan_settings').select('rotation_next').single()).data?.rotation_next === 0, wrongAdvance.error?.message)
await alice.c.rpc('advance_rotation', { p_template: mine })
check('rotation advances A → B', (await alice.c.from('plan_settings').select('rotation_next').single()).data?.rotation_next === 1)
await alice.c.rpc('advance_rotation', { p_template: routineB })
check('rotation wraps B → A', (await alice.c.from('plan_settings').select('rotation_next').single()).data?.rotation_next === 0)

// ---------- Supersets + progression ----------
const ohp = (await alice.c.from('exercises').select('id').eq('name', 'Overhead Press').single()).data.id
const curl = (await alice.c.from('exercises').select('id').eq('name', 'Dumbbell Curl').single()).data.id
const prog = await alice.c.rpc('save_template', {
  payload: {
    name: 'Progression test',
    exercises: [
      { exercise_id: ex['Bench Press'], target_sets: 2, target_reps: 5, target_weight_kg: 60, progression_kg: 2.5, progression_requires_all_reps: true },
      { exercise_id: ohp, target_sets: 2, target_reps: 5, target_weight_kg: 30, progression_kg: 2.5, progression_requires_all_reps: true },
      { exercise_id: curl, target_sets: 2, target_reps: 10, progression_pct: 10, superset_group: 1 },
      { exercise_id: ex['Pull-up'], target_sets: 2, target_reps: 8, superset_group: 1 },
    ],
  },
})
check('save template with superset + progression rules', !prog.error, prog.error?.message)
const ss = rows(await alice.c.from('template_exercises').select('position, superset_group, progression_pct').eq('template_id', prog.data).order('position'))
check('superset group stored on consecutive rows', ss[2]?.superset_group === 1 && ss[3]?.superset_group === 1 && ss[0]?.superset_group === null)
const sug0 = rows(await alice.c.rpc('template_suggestions', { p_template: prog.data }))
check('no history → suggestion is the target weight', Number(sug0[0]?.suggested_weight_kg) === 60 && Number(sug0[1]?.suggested_weight_kg) === 30, JSON.stringify(sug0[0]))

const daysAgo = (d) => new Date(Date.now() - d * 86_400_000)
const lastWeek = { started_at: new Date(daysAgo(8).getTime() - 3_600_000).toISOString(), ended_at: daysAgo(8).toISOString() }
await logWorkout(alice.c, alice.user.id, {
  ...lastWeek,
  exercises: [
    { exercise_id: ex['Bench Press'], sets: [{ reps: 5, weight_kg: 80 }, { reps: 5, weight_kg: 80 }] },
    { exercise_id: ohp, sets: [{ reps: 5, weight_kg: 40 }, { reps: 3, weight_kg: 40 }] },
    { exercise_id: curl, sets: [{ reps: 10, weight_kg: 12 }] },
  ],
})
const sug1 = rows(await alice.c.rpc('template_suggestions', { p_template: prog.data }))
check('all reps hit last week → +2.5 kg (80 → 82.5)', Number(sug1[0]?.suggested_weight_kg) === 82.5 && sug1[0]?.all_reps_hit === true, JSON.stringify(sug1[0]))
check('missed reps → repeat the weight (40)', Number(sug1[1]?.suggested_weight_kg) === 40 && sug1[1]?.all_reps_hit === false, JSON.stringify(sug1[1]))
check('+10% rule rounds to 0.25 kg (12 → 13.25)', Number(sug1[2]?.suggested_weight_kg) === 13.25, JSON.stringify(sug1[2]))
check('bodyweight exercise without history → no suggestion', sug1[3]?.suggested_weight_kg === null, JSON.stringify(sug1[3]))
check("squadmate's suggestions ignore Alice's history", Number(rows(await bob.c.rpc('template_suggestions', { p_template: push.id }))[0]?.suggested_weight_kg ?? 0) === 0)

await logWorkout(alice.c, alice.user.id, { exercises: [{ exercise_id: ex['Bench Press'], sets: [{ reps: 5, weight_kg: 82.5 }, { reps: 5, weight_kg: 82.5 }] }] })
const sug2 = rows(await alice.c.rpc('template_suggestions', { p_template: prog.data }))
check('already progressed this week → keep 82.5', Number(sug2[0]?.suggested_weight_kg) === 82.5, JSON.stringify(sug2[0]))

// save_template validation
check('save_template rejects blank name', !!(await alice.c.rpc('save_template', { payload: { name: '  ', exercises: [] } })).error)
check('save_template rejects unknown category', !!(await alice.c.rpc('save_template', { payload: { name: 'X', category: 'Bogus', exercises: [] } })).error)

done()
