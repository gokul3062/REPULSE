// e2e: exercise library (migration 20260118000000_exercise_library.sql) against LOCAL Supabase.
// Covers: library size + shape, valid muscles, enriched built-ins (no duplicates), anon access, members reading,
// logging a library exercise (PRs, muscle stats, history), custom exercises (private), custom photo storage RLS
// (own folder, squad-shared template), and that re-running the migration changes nothing.
import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { applyMigration, check, client, done, founder, JPEG, logWorkout, newMember } from './lib.mjs'

const MIGRATION = fileURLToPath(new URL('../../supabase/migrations/20260118000000_exercise_library.sql', import.meta.url))
const MUSCLES = new Set(['chest', 'front_delts', 'side_delts', 'rear_delts', 'biceps', 'triceps', 'forearms', 'abs', 'obliques', 'lats', 'upper_back', 'traps', 'lower_back', 'glutes', 'quads', 'hamstrings', 'adductors', 'calves'])
const EQUIPMENT = new Set(['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'kettlebell', 'band', 'none', 'ez_bar', 'medicine_ball', 'exercise_ball', 'foam_roll', 'other'])
const COLS = 'id, name, muscle_group, equipment, tracking, created_by, level, category, images, steps, instructions, primary_muscles, secondary_muscles, source, source_id, photo_path'
const rand = () => randomBytes(3).toString('hex')

/** Every row a client can see, paged past PostgREST's 1000-row cap (like the app does). */
async function all(c, cols = COLS) {
  const out = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await c.from('exercises').select(cols).order('name').order('id').range(from, from + 999)
    if (error) throw error
    out.push(...data)
    if (data.length < 1000) return out
  }
}

// ---------------------------------------------------------------- migration applied (idempotent)
applyMigration(MIGRATION)
const f = await founder()
const a = await newMember('LibA')
const b = await newMember('LibB')

// ---------------------------------------------------------------- library shape
const lib = await all(a.c)
const builtins = lib.filter((e) => e.created_by === null)
const sourced = builtins.filter((e) => e.source === 'free-exercise-db')
check('≥ 880 library exercises from free-exercise-db', sourced.length >= 880, `${sourced.length}`)
check('built-ins = 51 originals + library rows', builtins.length >= 880 + 3, `${builtins.length}`)
check('member reads library past the 1000-row page', lib.length === new Set(lib.map((e) => e.id)).size && lib.length >= builtins.length)
const head = await a.c.from('exercises').select('id', { count: 'exact', head: true }).is('created_by', null)
check('exact count matches paged read', head.count === builtins.length, `${head.count} vs ${builtins.length}`)

const names = builtins.map((e) => e.name.toLowerCase())
check('no duplicate names among built-ins', new Set(names).size === names.length)
check('source_id unique', new Set(sourced.map((e) => e.source_id)).size === sourced.length)
const badMuscles = builtins.filter((e) => !e.primary_muscles.length || ![...e.primary_muscles, ...e.secondary_muscles].every((m) => MUSCLES.has(m)))
check('every built-in has valid primary/secondary muscles', badMuscles.length === 0, badMuscles.slice(0, 5).map((e) => e.name).join(', '))
check('no muscle is both primary and secondary', builtins.every((e) => e.secondary_muscles.every((m) => !e.primary_muscles.includes(m))))
check('equipment within the allowed set', builtins.every((e) => EQUIPMENT.has(e.equipment)))
check('library rows have level + category', sourced.every((e) => ['beginner', 'intermediate', 'expert'].includes(e.level) && !!e.category))
check('every library row has numbered steps', sourced.every((e) => e.steps.length > 0), sourced.filter((e) => !e.steps.length).map((e) => e.name).join(', '))
check('legacy instructions stay ≤ 600 chars', builtins.every((e) => (e.instructions ?? '').length <= 600))
check('≥ 870 library rows have two image frames', sourced.filter((e) => e.images.length === 2).length >= 870)
check('image paths are relative (no host baked in)', sourced.every((e) => e.images.every((p) => !p.includes('://') && p.endsWith('.jpg'))))
check('stretches are tracked by time', sourced.filter((e) => e.category === 'stretching').every((e) => e.tracking === 'duration'))

const byName = Object.fromEntries(builtins.map((e) => [e.name, e]))
const bench = byName['Bench Press']
check('Bench Press enriched in place (images + steps + source_id)', bench?.source_id === 'Barbell_Bench_Press_-_Medium_Grip' && bench.images.length === 2 && bench.steps.length > 0, JSON.stringify(bench?.source_id))
check('Bench Press keeps its curated muscles', JSON.stringify(bench?.primary_muscles) === '["chest"]' && JSON.stringify(bench?.secondary_muscles) === '["front_delts","triceps"]')
check('Back Squat / Pull-up enriched too', byName['Back Squat']?.images.length === 2 && byName['Pull-up']?.images.length === 2)
check('aliased source name is not duplicated', !byName['Barbell Bench Press - Medium Grip'] && !byName['Pullups'])
check('original built-ins still present (Kettlebell Swing, Outdoor Run)', !!byName['Kettlebell Swing'] && !!byName['Outdoor Run'])
check('shoulders split into delt heads (Side Lateral Raise → side delts)', byName['Lateral Raise']?.primary_muscles.includes('side_delts'))
check('abdominals → abs, quadriceps → quads', byName['3/4 Sit-Up']?.primary_muscles.includes('abs') && byName['Barbell Full Squat']?.primary_muscles.includes('quads'))

// ---------------------------------------------------------------- anon
const anon = client()
const anonRead = await anon.from('exercises').select('id').limit(5)
check('anon cannot read the library', !!anonRead.error || anonRead.data.length === 0, JSON.stringify(anonRead.error ?? anonRead.data))

// ---------------------------------------------------------------- logging a library exercise
const squat = byName['Barbell Full Squat']
const fly = byName['Dumbbell Flyes'] ?? byName['Incline Dumbbell Flyes']
await logWorkout(a.c, a.user.id, { exercises: [{ exercise_id: squat.id, sets: [{ reps: 5, weight_kg: 100 }, { reps: 5, weight_kg: 105 }, { reps: 5, weight_kg: 105 }] }] })
const prs = (await a.c.rpc('personal_records', { p_user: a.user.id })).data ?? []
const pr = prs.find((p) => p.exercise_id === squat.id)
check('PRs credit a library exercise (heaviest 105 kg)', Number(pr?.heaviest_kg) === 105, JSON.stringify(pr))
const hist = (await a.c.rpc('exercise_history', { p_exercise: squat.id }).maybeSingle()).data
check('exercise_history returns last sets + best weight', Number(hist?.best_weight_kg) === 105 && hist?.last_sets?.length === 3, JSON.stringify(hist))
const stats = Object.fromEntries(((await a.c.rpc('muscle_stats', { p_days: 7 })).data ?? []).map((r) => [r.muscle, r]))
check('muscle stats credit the library exercise (quads 3 sets)', Math.abs(Number(stats.quads?.sets) - 3) < 0.01, JSON.stringify(stats.quads))
const me = await a.c.rpc('muscle_exercises', { p_muscle: 'quads', p_days: 7 })
check('muscle_exercises lists it first for quads', !me.error && me.data?.[0]?.id === squat.id, me.error?.message ?? me.data?.[0]?.name)
check('a second library exercise is loggable too', !!fly && !!(await logWorkout(a.c, a.user.id, { exercises: [{ exercise_id: fly.id, sets: [{ reps: 12, weight_kg: 14 }] }] })))

// ---------------------------------------------------------------- custom exercises (private)
const cname = `Landmine Press ${rand()}`
const photo = `${a.user.id}/${Date.now()}-${rand()}.jpg`
const up = await a.c.storage.from('exercise-photos').upload(photo, JPEG, { contentType: 'image/jpeg' })
check('member uploads a photo to own folder', !up.error, up.error?.message)
const custom = await a.c.from('exercises').insert({ name: cname, muscle_group: 'shoulders', equipment: 'other', tracking: 'weight_reps', created_by: a.user.id, photo_path: photo }).select('id, primary_muscles, photo_path').single()
check('member creates a custom exercise with photo', !custom.error && custom.data.photo_path === photo, custom.error?.message)
check('custom exercise gets default muscles from its body part', JSON.stringify(custom.data?.primary_muscles) === '["front_delts","side_delts"]')
const aSees = (await all(a.c, 'id')).some((e) => e.id === custom.data?.id)
const bSees = (await all(b.c, 'id')).some((e) => e.id === custom.data?.id)
check('custom exercise visible to its creator in the library', aSees)
check('custom exercise hidden from a squadmate', !bSees)
const aSigned = await a.c.storage.from('exercise-photos').createSignedUrl(photo, 60)
check('creator can open the photo', !aSigned.error && !!aSigned.data?.signedUrl, aSigned.error?.message)
const bDown = await b.c.storage.from('exercise-photos').download(photo)
check('squadmate cannot open a private exercise photo', !!bDown.error)
const anonDown = await anon.storage.from('exercise-photos').download(photo)
check('anon cannot open exercise photos', !!anonDown.error)

const bUp = await b.c.storage.from('exercise-photos').upload(`${a.user.id}/evil-${rand()}.jpg`, JPEG, { contentType: 'image/jpeg' })
check("cannot upload into someone else's folder", !!bUp.error)
const steal = await b.c.from('exercises').insert({ name: `Steal ${rand()}`, muscle_group: 'arms', created_by: b.user.id, photo_path: photo }).select('id')
check("cannot point a custom exercise at someone else's photo", !!steal.error)
const fakeLib = await b.c.from('exercises').insert({ name: `Fake ${rand()}`, muscle_group: 'arms', created_by: b.user.id, source: 'free-exercise-db', source_id: `fake-${rand()}` }).select('id')
check('custom exercises cannot pose as library rows', !!fakeLib.error)
const fakeBuiltin = await b.c.from('exercises').insert({ name: `Builtin ${rand()}`, muscle_group: 'arms', created_by: null }).select('id')
check('members cannot create built-ins', !!fakeBuiltin.error)
const editLib = await b.c.from('exercises').update({ name: 'Hacked' }).eq('id', bench.id).select('id')
check('members cannot edit library rows', !!editLib.error || editLib.data.length === 0)
const bDel = await b.c.storage.from('exercise-photos').remove([photo])
const stillThere = await a.c.storage.from('exercise-photos').download(photo)
check("cannot delete someone else's photo", !stillThere.error, JSON.stringify(bDel.error ?? bDel.data))
const dup = await a.c.from('exercises').insert({ name: cname, muscle_group: 'shoulders', created_by: a.user.id }).select('id')
check('duplicate custom name rejected for the same member', !!dup.error)

// Shared with the squad through a template → squadmates can see the exercise and its photo.
const tpl = await a.c.rpc('save_template', { payload: { name: `Lib ${rand()}`, category: 'Strength', est_minutes: 30, exercises: [{ exercise_id: custom.data.id, target_sets: 3, target_reps: 8 }] } })
check('custom exercise used in a template', !tpl.error, tpl.error?.message)
const share = await a.c.from('workout_templates').update({ squad_id: f.squadId }).eq('id', tpl.data).select('id')
check('template shared with the squad', !share.error && share.data.length === 1, share.error?.message)
const bRow = await b.c.from('exercises').select('id, photo_path').eq('id', custom.data.id)
check('squadmate now sees the shared custom exercise', bRow.data?.length === 1)
const bDown2 = await b.c.storage.from('exercise-photos').download(photo)
check('…and its photo', !bDown2.error, bDown2.error?.message)
const outsider = await newMember('LibOut', { squadId: (await f.c.from('squads').insert({ name: `E2E LIB ${rand()}`, created_by: f.user.id }).select('id').single()).data.id, admin: f })
const oDown = await outsider.c.storage.from('exercise-photos').download(photo)
check('another squad still cannot open the photo', !!oDown.error)

// Custom exercise logs like any other.
await logWorkout(a.c, a.user.id, { exercises: [{ exercise_id: custom.data.id, sets: [{ reps: 8, weight_kg: 40 }] }] })
const prs2 = (await a.c.rpc('personal_records', { p_user: a.user.id })).data ?? []
check('custom exercise appears in PRs', Number(prs2.find((p) => p.exercise_id === custom.data.id)?.heaviest_kg) === 40)

// ---------------------------------------------------------------- re-run is a no-op
const before = (await a.c.from('exercises').select('id', { count: 'exact', head: true })).count
const benchBefore = JSON.stringify(bench)
applyMigration(MIGRATION)
const after = (await a.c.from('exercises').select('id', { count: 'exact', head: true })).count
const benchAfter = (await a.c.from('exercises').select(COLS).eq('id', bench.id).single()).data
check('re-running the migration keeps the row count', before === after, `${before} → ${after}`)
check('re-running keeps built-in ids and data', JSON.stringify(benchAfter) === benchBefore)
check('custom exercise survives a re-run', (await a.c.from('exercises').select('id').eq('id', custom.data.id)).data?.length === 1)

done()
