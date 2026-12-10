// End-to-end backend test against LOCAL Supabase only (never hosted).
// Drives the real flows through RLS with real accounts: founder bootstrap, invites, onboarding,
// squads, workouts, feed visibility, chat, steps, leaderboard, streaks, soft delete.
// Usage: npx supabase db reset && node scripts/e2e-local.mjs
import { execSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const env = Object.fromEntries(
  execSync('npx supabase status -o env', { encoding: 'utf8' })
    .split('\n')
    .map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2]]),
)
const URL = env.API_URL
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(URL)) throw new Error('Refusing to run: not a local Supabase URL')
const KEY = env.PUBLISHABLE_KEY || env.ANON_KEY

let pass = 0
let fail = 0
const failures = []
function check(name, ok, detail = '') {
  if (ok) pass++
  else {
    fail++
    failures.push(`${name}${detail ? ` — ${detail}` : ''}`)
  }
  console.log(`${ok ? '✓' : '✗'} ${name}${!ok && detail ? `  (${detail})` : ''}`)
}
const client = () => createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } })
const pw = () => randomBytes(9).toString('base64url') + 'A1!'
const accounts = {}

async function signUp(name, inviteToken) {
  const c = client()
  const email = `${name.toLowerCase()}@repulse.test`
  const password = pw()
  const { data, error } = await c.auth.signUp({ email, password, options: { data: { display_name: name, ...(inviteToken ? { invite_token: inviteToken } : {}) } } })
  if (!error) accounts[name] = { email, password }
  return { c, user: data?.user, error }
}

// 1×1 JPEG
const JPEG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64')
async function logWorkout(c, userId, extra = {}) {
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`
  const up = await c.storage.from('checkin-photos').upload(path, JPEG, { contentType: 'image/jpeg' })
  if (up.error) return { error: up.error }
  const ended = new Date()
  const started = new Date(ended.getTime() - 60 * 60_000)
  return c.rpc('log_workout', { payload: { photo_path: path, category: 'Strength', started_at: started.toISOString(), ended_at: ended.toISOString(), exercises: [], ...extra } })
}

const anon = client()
// ---------- Founder bootstrap ----------
check('platform not bootstrapped on fresh DB', (await anon.rpc('platform_bootstrapped')).data === false)
const f = await signUp('Coach')
check('founder can register without invite', !f.error, f.error?.message)
const founder = f.c
const fid = f.user.id
check('founder is platform admin', (await founder.from('profiles').select('is_admin').eq('id', fid).single()).data?.is_admin === true)
check('platform bootstrapped after founder', (await anon.rpc('platform_bootstrapped')).data === true)

// ---------- Invite-only registration ----------
check('signup without invite is rejected', !!(await signUp('Stranger')).error)
check('signup with bogus invite is rejected', !!(await signUp('Faker', 'deadbeef')).error)

// ---------- Squads ----------
const sq = await founder.from('squads').insert({ name: 'IRON WOLVES', created_by: fid, description: 'Sample squad', weekly_workout_target: 4 }).select().single()
check('founder creates squad (insert + returning)', !sq.error, sq.error?.message)
const squadId = sq.data?.id
const role = await founder.from('squad_members').select('role').eq('squad_id', squadId).eq('user_id', fid).single()
check('creator becomes squad admin', role.data?.role === 'admin')

const inv = await founder.rpc('create_invitation', { p_squad: squadId, p_expires_in_days: 7, p_max_uses: 20 })
check('admin creates invitation', !inv.error && !!inv.data?.token, inv.error?.message)
const token = inv.data?.token
const st = (await anon.rpc('invitation_status', { p_token: token })).data?.[0]
check('signed-out user sees valid invite with squad + inviter', st?.status === 'valid' && st?.squad_name === 'IRON WOLVES' && st?.inviter_name === 'Coach', JSON.stringify(st))

const members = {}
for (const n of ['Alex', 'Rahul', 'Sarah', 'David', 'Chris']) {
  const r = await signUp(n, token)
  check(`${n} registers through invite`, !r.error, r.error?.message)
  members[n] = r
}
const { c: alex, user: alexU } = members.Alex
const { c: rahul, user: rahulU } = members.Rahul
const { c: sarah } = members.Sarah
check('new member is in the squad', !!(await alex.from('squad_members').select('user_id').eq('squad_id', squadId).eq('user_id', alexU.id).maybeSingle()).data)
check('invited_by recorded', (await founder.from('squad_members').select('invited_by').eq('squad_id', squadId).eq('user_id', alexU.id).single()).data?.invited_by === fid)
check('use_count incremented to 5', (await founder.from('squad_invitations').select('use_count').eq('token', token).single()).data?.use_count === 5)
check('new member is NOT platform admin', (await alex.from('profiles').select('is_admin').eq('id', alexU.id).single()).data?.is_admin === false)

// Permissions
check('member cannot create invitations', !!(await alex.rpc('create_invitation', { p_squad: squadId })).error)
check('member cannot create squads', !!(await alex.from('squads').insert({ name: 'ROGUE', created_by: alexU.id })).error)
await alex.from('profiles').update({ is_admin: true }).eq('id', alexU.id)
check('member cannot make themselves admin', (await alex.from('profiles').select('is_admin').eq('id', alexU.id).single()).data?.is_admin === false)
check('member cannot read invitations', ((await alex.from('squad_invitations').select('id')).data ?? []).length === 0)

// Redeem again (already member) → no duplicate, no extra use
const again = await alex.rpc('redeem_invitation', { p_token: token })
check('re-redeeming as existing member is a no-op', again.data === squadId && (await founder.from('squad_invitations').select('use_count').eq('token', token).single()).data?.use_count === 5, again.error?.message)

// Revoked / used-up / expired
const rev = (await founder.rpc('create_invitation', { p_squad: squadId })).data
await founder.rpc('revoke_invitation', { p_invitation: rev.id })
check('revoked invite reports revoked', (await anon.rpc('invitation_status', { p_token: rev.token })).data?.[0]?.status === 'revoked')
check('cannot register with revoked invite', !!(await signUp('Revo', rev.token)).error)
const one = (await founder.rpc('create_invitation', { p_squad: squadId, p_max_uses: 1 })).data
check('single-use invite works once', !(await signUp('Mike', one.token)).error)
check('single-use invite rejected second time', !!(await signUp('Late', one.token)).error)
check('used-up invite reports used_up', (await anon.rpc('invitation_status', { p_token: one.token })).data?.[0]?.status === 'used_up')
const exp = (await founder.rpc('create_invitation', { p_squad: squadId, p_expires_in_days: 0 })).data
await new Promise((r) => setTimeout(r, 50))
check('expired invite reports expired', (await anon.rpc('invitation_status', { p_token: exp.token })).data?.[0]?.status === 'expired')

// ---------- Second squad for isolation ----------
const sq2 = (await founder.from('squads').insert({ name: 'NIGHT RUNNERS', created_by: fid }).select().single()).data
const inv2 = (await founder.rpc('create_invitation', { p_squad: sq2.id })).data
const nina = await signUp('Nina', inv2.token)
check('member of another squad registers', !nina.error, nina.error?.message)

// ---------- Onboarding / profile ----------
check('username available', (await alex.rpc('username_available', { p_username: 'iron_alex' })).data === true)
const ob = await alex.from('profiles').update({ username: 'iron_alex', activity_level: 'regular', experience_level: 'intermediate', preferred_workouts: ['Strength', 'Running'], workout_days_per_week: 5, preferred_time: 'morning', rest_days: [6], height_cm: 178, weight_kg: 80, daily_step_goal: 10000, units: 'metric', onboarded_at: new Date().toISOString() }).eq('id', alexU.id)
check('onboarding profile save', !ob.error, ob.error?.message)
check('username taken after save', (await rahul.rpc('username_available', { p_username: 'iron_alex' })).data === false)
const dup = await rahul.from('profiles').update({ username: 'iron_alex' }).eq('id', rahulU.id)
check('duplicate username rejected (23505)', dup.error?.code === '23505', dup.error?.code)
check('invalid username rejected', !!(await rahul.from('profiles').update({ username: 'Bad Name!' }).eq('id', rahulU.id)).error)

// ---------- Workouts ----------
const ex = await alex.from('exercises').select('id,name').in('name', ['Bench Press', 'Back Squat'])
check('exercise library readable (51 built-in)', ((await alex.from('exercises').select('id', { count: 'exact', head: true })).count ?? 0) >= 51)
const bench = ex.data.find((e) => e.name === 'Bench Press').id
const w = await logWorkout(alex, alexU.id, { exercises: [{ exercise_id: bench, sets: [{ reps: 10, weight_kg: 60 }, { reps: 8, weight_kg: 70 }] }] })
check('log_workout with sets succeeds', !w.error, w.error?.message)
const row = (await alex.from('workout_checkins').select('*').eq('id', w.data).single()).data
check('volume computed server-side (10×60 + 8×70 = 1160)', Number(row?.total_volume_kg) === 1160, row?.total_volume_kg)
check('set count computed (2)', row?.total_sets === 2)
check('calories = MET 5 × 80 kg × 1 h = 400', row?.calories_kcal === 400, row?.calories_kcal)
check('duration 60 min', row?.duration_min === 60, row?.duration_min)
check('sets stored', ((await alex.from('workout_sets').select('id')).data ?? []).length === 2)
const forged = await alex.rpc('log_workout', { payload: { photo_path: `${rahulU.id}/x.jpg`, category: 'Strength', exercises: [] } })
check("cannot log with someone else's photo path", !!forged.error)
check('cannot upload into another user folder', !!(await alex.storage.from('checkin-photos').upload(`${rahulU.id}/evil.jpg`, JPEG, { contentType: 'image/jpeg' })).error)

// Visibility
check('squadmate sees workout in feed', ((await sarah.from('workout_checkins').select('id').eq('id', w.data)).data ?? []).length === 1)
check('other squad cannot see workout', ((await nina.c.from('workout_checkins').select('id').eq('id', w.data)).data ?? []).length === 0)
check('squadmate can read sets', ((await sarah.from('workout_sets').select('id')).data ?? []).length === 2)
check('other squad cannot read sets', ((await nina.c.from('workout_sets').select('id')).data ?? []).length === 0)

// Custom exercise privacy
const cust = await rahul.from('exercises').insert({ name: 'Sled Push', muscle_group: 'legs', equipment: 'none', tracking: 'duration', created_by: rahulU.id }).select().single()
check('member creates custom exercise', !cust.error, cust.error?.message)
check('custom exercise private to creator', ((await sarah.from('exercises').select('id').eq('name', 'Sled Push')).data ?? []).length === 0)

// Streak + leaderboard
check('streak = 1 after today’s workout', (await alex.rpc('current_streak', { p_user: alexU.id })).data === 1)
const today = new Date().toISOString().slice(0, 10)
await alex.from('step_logs').upsert({ user_id: alexU.id, log_date: today, steps: 8421, source: 'manual' })
const lb = await sarah.rpc('squad_leaderboard', { p_squad: squadId, p_from: today, p_to: today })
const alexLb = lb.data?.find((r) => r.user_id === alexU.id)
check('leaderboard shows steps + workouts', Number(alexLb?.total_steps) === 8421 && Number(alexLb?.workouts) === 1, JSON.stringify(alexLb))
check('non-member gets empty leaderboard', ((await nina.c.rpc('squad_leaderboard', { p_squad: squadId, p_from: today, p_to: today })).data ?? []).length === 0)

// Soft delete
check('owner cannot edit workout date directly (anti-cheat)', ((await alex.from('workout_checkins').update({ local_date: '2020-01-01' }).eq('id', w.data).select()).data ?? []).length === 0)
check("cannot delete someone else's workout", !!(await rahul.rpc('delete_workout', { p_id: w.data })).error)
const del = await alex.rpc('delete_workout', { p_id: w.data })
check('owner soft-deletes workout', !del.error, del.error?.message)
check('deleted workout hidden from squad', ((await sarah.from('workout_checkins').select('id').eq('id', w.data)).data ?? []).length === 0)
check('streak drops to 0 after delete', (await alex.rpc('current_streak', { p_user: alexU.id })).data === 0)
const lb2 = (await sarah.rpc('squad_leaderboard', { p_squad: squadId, p_from: today, p_to: today })).data?.find((r) => r.user_id === alexU.id)
check('leaderboard excludes deleted workouts', Number(lb2?.workouts) === 0, JSON.stringify(lb2))

// Quick check-in path (no sets)
const q = await logWorkout(sarah, members.Sarah.user.id, { category: 'Running', distance_km: 5.2 })
check('quick check-in (no sets) succeeds', !q.error, q.error?.message)

// ---------- Squad screen queries (as the app runs them) ----------
const ml = await sarah.from('squad_members').select('user_id, role, joined_at, profiles!squad_members_user_id_fkey(display_name, avatar_url)').eq('squad_id', squadId)
check('member list query returns all 7 members with names', !ml.error && ml.data.length === 7 && ml.data.every((m) => m.profiles?.display_name), ml.error?.message)

// ---------- Chat ----------
const msg = await rahul.from('messages').insert({ squad_id: squadId, user_id: rahulU.id, body: 'Leg day tomorrow 6am?' }).select().single()
check('member posts chat message', !msg.error, msg.error?.message)
check('squadmate reads chat', ((await sarah.from('messages').select('id').eq('squad_id', squadId)).data ?? []).length === 1)
check('outsider cannot read chat', ((await nina.c.from('messages').select('id').eq('squad_id', squadId)).data ?? []).length === 0)
check('outsider cannot post to chat', !!(await nina.c.from('messages').insert({ squad_id: squadId, user_id: nina.user.id, body: 'hi' })).error)
check('cannot impersonate in chat', !!(await rahul.from('messages').insert({ squad_id: squadId, user_id: alexU.id, body: 'fake' })).error)

writeFileSync('.test-accounts.local.json', JSON.stringify({ note: 'LOCAL Supabase test accounts only. Gitignored.', url: URL, accounts }, null, 2))
console.log(`\n${pass} passed, ${fail} failed`)
if (fail) {
  console.log('\nFailures:\n- ' + failures.join('\n- '))
  process.exit(1)
}
