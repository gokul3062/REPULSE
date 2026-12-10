#!/usr/bin/env node
// Seeds a rich, realistic month of data so ONE login (the "Coach" test account) shows every screen populated:
// workouts with exercises/sets (→ PRs, muscle map, progress charts), body weight with a goal, steps, a weekly
// plan, squad reactions/comments/chat, and squadmates who trained today (→ squad pulse, nudges, rank gap).
//
// LOCAL ONLY. Run after `npm run test:e2e` (which creates the test accounts):   npm run seed:demo
// Login details are in .test-accounts.local.json (gitignored) under accounts.Coach.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { client, URL } from './e2e/lib.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(URL)) throw new Error(`Refusing to seed a non-local Supabase (${URL})`)

const accounts = JSON.parse(readFileSync(join(ROOT, '.test-accounts.local.json'), 'utf8')).accounts
const SQUADMATES = ['Alex', 'Rahul', 'Sarah', 'David', 'Chris', 'Mike']
const psql = (sql) => execFileSync('docker', ['exec', '-i', 'supabase_db_repulse', 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-tA'], { input: sql, encoding: 'utf8' })

// 1) Sign in as each person and upload their demo photos (storage paths must start with the owner's id).
const PHOTOS = ['push', 'pull', 'legs', 'run', 'hiit', 'yoga']
const people = {}
for (const name of ['Coach', ...SQUADMATES]) {
  const c = client()
  const { data, error } = await c.auth.signInWithPassword(accounts[name])
  if (error) throw new Error(`${name}: ${error.message}`)
  const paths = {}
  for (const p of PHOTOS) {
    const path = `${data.user.id}/seed-${p}.jpg`
    const up = await c.storage.from('checkin-photos').upload(path, readFileSync(join(ROOT, 'scripts/seed-assets', `${p}.jpg`)), { contentType: 'image/jpeg' })
    if (up.error && !/exists|duplicate/i.test(up.error.message)) throw new Error(`${name} upload: ${up.error.message}`)
    paths[p] = path
  }
  people[name] = { id: data.user.id, paths }
}
const coach = people.Coach

// 2) Deterministic pseudo-random so every run looks the same.
let seed = 7
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
const pick = (arr) => arr[Math.floor(rnd() * arr.length)]
const q = (s) => `'${String(s).replace(/'/g, "''")}'`

// Coach's month: Push / Pull / Legs / Run / HIIT / Mobility on a realistic 5-days-a-week rhythm, progressive loads.
const SESSIONS = {
  push: { cat: 'Strength', caption: 'Push day done. Bench is moving 💪', ex: [['Bench Press', 60, 8], ['Overhead Press', 35, 8], ['Incline Dumbbell Press', 22, 10], ['Lateral Raise', 8, 15], ['Tricep Pushdown', 25, 12], ['Dips', 0, 10]] },
  pull: { cat: 'Strength', caption: 'Back & biceps. Pull-ups feeling smooth', ex: [['Deadlift', 100, 5], ['Pull-up', 0, 8], ['Barbell Row', 55, 8], ['Face Pull', 20, 15], ['Barbell Curl', 25, 10]] },
  legs: { cat: 'Strength', caption: 'Leg day. Stairs are my enemy now', ex: [['Back Squat', 80, 6], ['Romanian Deadlift', 70, 8], ['Leg Press', 140, 10], ['Leg Curl', 35, 12], ['Calf Raise', 60, 15]] },
  run: { cat: 'Running', caption: 'Easy 5K before work', dist: 5.1 },
  hiit: { cat: 'HIIT', caption: '20 minutes, zero mercy', ex: [['Burpees', 0, 15], ['Kettlebell Swing', 16, 20], ['Jump Rope', 0, 60]] },
  yoga: { cat: 'Yoga', caption: 'Mobility to keep the joints happy', ex: [] },
}
const WEEK = { 1: 'push', 2: 'run', 3: 'pull', 5: 'legs', 6: 'hiit', 0: 'yoga' } // Thursday = rest
const today = new Date()
const iso = (d) => d.toISOString().slice(0, 10)

let sql = 'begin;\n'
// Clean slate for the demo people (keeps accounts, removes their old test activity), and tidy the squads list.
const ids = Object.values(people).map((p) => q(p.id)).join(',')
sql += `delete from public.workout_checkins where user_id in (${ids});\n`
sql += `delete from public.step_logs where user_id in (${ids});\n`
sql += `delete from public.body_metrics where user_id = ${q(coach.id)};\n`
sql += `delete from public.plan_days where user_id = ${q(coach.id)};\n`
sql += `delete from public.squads where name not in ('IRON WOLVES', 'NIGHT RUNNERS');\n`
sql += `delete from public.squad_members m using public.squads s where s.id = m.squad_id and s.name = 'IRON WOLVES' and m.user_id not in (${ids});\n`
sql += `update public.profiles set onboarded_at = coalesce(onboarded_at, now()), weight_kg = 82.4, goal_weight_kg = 78, workout_days_per_week = 5, daily_step_goal = 10000, rest_days = '{3}' where id = ${q(coach.id)};\n`

let w = 0
for (let back = 27; back >= 1; back--) {
  const d = new Date(today)
  d.setDate(d.getDate() - back)
  const kind = WEEK[d.getDay()]
  if (!kind || (back > 14 && rnd() < 0.2)) continue // a few early misses, a clean recent streak
  const s = SESSIONS[kind]
  const prog = (27 - back) / 27 // 0 → 1 across the month: loads go up
  const mins = kind === 'run' ? 28 : kind === 'hiit' ? 20 : kind === 'yoga' ? 25 : 45 + Math.round(rnd() * 15)
  const start = new Date(`${iso(d)}T${kind === 'run' ? '06:40' : '18:15'}:00+05:30`)
  const end = new Date(start.getTime() + mins * 60000)
  const kcal = Math.round(mins * (kind === 'run' ? 11 : kind === 'hiit' ? 12 : kind === 'yoga' ? 3.5 : 6.5))
  const cid = `c0ffee00-0000-4000-8000-${String(++w).padStart(12, '0')}`
  let sets = 0
  let volume = 0
  let exSql = ''
  ;(s.ex ?? []).forEach(([name, base, reps], i) => {
    const weid = `c0ffee00-0000-4000-9000-${String(w * 10 + i).padStart(12, '0')}`
    exSql += `insert into public.workout_exercises (id, checkin_id, exercise_id, position) select ${q(weid)}, ${q(cid)}, id, ${i} from public.exercises where name = ${q(name)} and created_by is null;\n`
    const n = name === 'Jump Rope' ? 3 : 4
    for (let k = 1; k <= n; k++) {
      const kg = base ? Math.round((base * (1 + 0.12 * prog) + (k === n ? 2.5 : 0)) / 2.5) * 2.5 : null
      const r = name === 'Jump Rope' ? null : Math.max(3, reps - (k > 2 ? 1 : 0))
      exSql += `insert into public.workout_sets (workout_exercise_id, set_number, reps, weight_kg, duration_sec) values (${q(weid)}, ${k}, ${r ?? 'null'}, ${kg ?? 'null'}, ${name === 'Jump Rope' ? 60 : 'null'});\n`
      sets++
      volume += (kg ?? 0) * (r ?? 0)
    }
  })
  sql += `insert into public.workout_checkins (id, user_id, photo_path, caption, category, duration_min, local_date, created_at, started_at, ended_at, calories_kcal, distance_km, total_volume_kg, total_sets) values (${q(cid)}, ${q(coach.id)}, ${q(coach.paths[kind])}, ${q(s.caption)}, ${q(s.cat)}, ${mins}, ${q(iso(d))}, ${q(end.toISOString())}, ${q(start.toISOString())}, ${q(end.toISOString())}, ${kcal}, ${s.dist ?? 'null'}, ${volume}, ${sets});\n`
  sql += exSql
  // Squadmates cheer and comment on most of Coach's sessions.
  for (const mate of SQUADMATES) if (rnd() < 0.55) sql += `insert into public.checkin_reactions (checkin_id, user_id, emoji) values (${q(cid)}, ${q(people[mate].id)}, ${q(pick(['🔥', '💪', '👏', '⚡']))}) on conflict do nothing;\n`
  if (rnd() < 0.5) sql += `insert into public.checkin_comments (checkin_id, user_id, body, created_at) values (${q(cid)}, ${q(people[pick(SQUADMATES)].id)}, ${q(pick(['Beast mode 🔥', 'Those numbers are climbing!', 'Saving this one for motivation', 'Same time tomorrow?', 'Form looked clean 👌']))}, ${q(new Date(end.getTime() + 3600e3).toISOString())});\n`
}

// Squadmates: a few sessions each over the last 10 days; four of them already trained today.
let m = 0
for (const [i, mate] of SQUADMATES.entries()) {
  for (let back = 10; back >= 0; back--) {
    const trainsToday = back === 0 && i < 4
    if (!trainsToday && (back === 0 || rnd() < 0.55)) continue
    const d = new Date(today)
    d.setDate(d.getDate() - back)
    const kind = pick(['push', 'pull', 'legs', 'run', 'hiit'])
    const mins = 30 + Math.round(rnd() * 30)
    const end = back === 0 ? new Date(today.getTime() - (i + 1) * 47 * 60000) : new Date(`${iso(d)}T19:${10 + i * 7}:00+05:30`)
    const cid = `c0ffee00-0000-4000-a000-${String(++m).padStart(12, '0')}`
    sql += `insert into public.workout_checkins (id, user_id, photo_path, caption, category, duration_min, local_date, created_at, started_at, ended_at, calories_kcal, total_sets) values (${q(cid)}, ${q(people[mate].id)}, ${q(people[mate].paths[kind])}, ${q(pick(['Done and dusted', 'Showed up. That counts.', 'New week, new numbers', 'Lunch-break session', 'Squad, your move 👀']))}, ${q(SESSIONS[kind].cat)}, ${mins}, ${q(iso(d))}, ${q(end.toISOString())}, ${q(new Date(end.getTime() - mins * 60000).toISOString())}, ${q(end.toISOString())}, ${mins * 7}, ${12 + Math.round(rnd() * 8)});\n`
    if (rnd() < 0.6) sql += `insert into public.checkin_reactions (checkin_id, user_id, emoji) values (${q(cid)}, ${q(coach.id)}, '🔥') on conflict do nothing;\n`
  }
}

// Steps for everyone (Coach + mates) over 30 days; body weight trending toward the goal.
for (const p of Object.values(people)) {
  for (let back = 29; back >= 1; back--) {
    const d = new Date(today)
    d.setDate(d.getDate() - back)
    sql += `insert into public.step_logs (user_id, log_date, steps, source) values (${q(p.id)}, ${q(iso(d))}, ${5200 + Math.round(rnd() * 8600)}, 'manual') on conflict (user_id, log_date) do update set steps = excluded.steps;\n`
  }
}
sql += `insert into public.step_logs (user_id, log_date, steps, source) values (${q(coach.id)}, ${q(iso(today))}, 6840, 'manual') on conflict (user_id, log_date) do update set steps = excluded.steps;\n`
for (const [back, kg] of [[28, 82.4], [25, 82.1], [21, 81.8], [18, 81.9], [14, 81.2], [11, 80.9], [7, 80.6], [4, 80.4], [1, 80.1]]) {
  const d = new Date(today)
  d.setDate(d.getDate() - back)
  sql += `insert into public.body_metrics (user_id, measured_on, weight_kg) values (${q(coach.id)}, ${q(iso(d))}, ${kg});\n`
}

// Weekly plan: Push Mon, Run Tue (free), Pull Wed, rest Thu, Legs Fri, HIIT Sat.
for (const [weekday, tpl] of [[0, 'Push Day'], [2, 'Pull Day'], [4, 'Leg Day'], [5, '20-min HIIT']]) { // 0 = Monday
  sql += `insert into public.plan_days (user_id, weekday, template_id) select ${q(coach.id)}, ${weekday}, id from public.workout_templates where owner_id is null and name = ${q(tpl)} on conflict (user_id, weekday) do update set template_id = excluded.template_id;\n`
}
sql += `insert into public.plan_settings (user_id, mode) values (${q(coach.id)}, 'fixed') on conflict (user_id) do update set mode = 'fixed';\n`

// Squad chat.
sql += `delete from public.messages m using public.squads s where s.id = m.squad_id and s.name = 'IRON WOLVES';\n`
const chat = [['Sarah', 'Who’s in for Saturday HIIT? 🔥'], ['Rahul', 'Count me in'], ['Coach', 'In. 7am at the park'], ['Alex', 'Coach hit a squat PR this week btw 👀'], ['David', 'Respect. My legs are still recovering from Monday'], ['Sarah', 'Squad goal is almost there, two more workouts each!']]
chat.forEach(([who, body], i) => {
  sql += `insert into public.messages (squad_id, user_id, body, created_at) select id, ${q(people[who].id)}, ${q(body)}, now() - interval '${(chat.length - i) * 37} minutes' from public.squads where name = 'IRON WOLVES';\n`
})
sql += 'commit;\n'

psql(sql)
const summary = psql(`select (select count(*) from workout_checkins where user_id = ${q(coach.id)} and deleted_at is null) as coach_workouts, (select count(*) from workout_sets s join workout_exercises e on e.id = s.workout_exercise_id join workout_checkins c on c.id = e.checkin_id where c.user_id = ${q(coach.id)}) as sets, (select count(*) from workout_checkins where local_date = current_date and deleted_at is null) as trained_today;`)
console.log(`Demo seeded. Coach workouts | sets | people trained today: ${summary.trim()}`)
console.log('Sign in as "Coach" — credentials in .test-accounts.local.json → accounts.Coach')
