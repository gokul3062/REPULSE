// Shared helpers for per-module e2e tests against LOCAL Supabase (never hosted).
// Prerequisite: `npm run test:e2e` has run once (creates the founder "Coach" + squad IRON WOLVES and
// writes .test-accounts.local.json in the main repo root).
import { execSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const ROOT = '/Users/gokularasann/work-out-ap'
const env = Object.fromEntries(
  execSync('npx supabase status -o env', { encoding: 'utf8', cwd: ROOT })
    .split('\n')
    .map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2]]),
)
export const URL = env.API_URL
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(URL)) throw new Error('Refusing to run: not a local Supabase URL')
export const KEY = env.PUBLISHABLE_KEY || env.ANON_KEY

export const client = () => createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } })

let pass = 0
let fail = 0
const failures = []
export function check(name, ok, detail = '') {
  if (ok) pass++
  else {
    fail++
    failures.push(`${name}${detail ? ` — ${detail}` : ''}`)
  }
  console.log(`${ok ? '✓' : '✗'} ${name}${!ok && detail ? `  (${detail})` : ''}`)
}
export function done() {
  console.log(`\n${pass} passed, ${fail} failed`)
  if (fail) {
    console.log('\nFailures:\n- ' + failures.join('\n- '))
    process.exit(1)
  }
}

/** Signed-in client for the founder (platform admin, admin of IRON WOLVES). */
export async function founder() {
  const file = `${ROOT}/.test-accounts.local.json`
  if (!existsSync(file)) throw new Error('Run `npm run test:e2e` first to create the founder account')
  const { email, password } = JSON.parse(readFileSync(file, 'utf8')).accounts.Coach
  const c = client()
  const { data, error } = await c.auth.signInWithPassword({ email, password })
  if (error) throw error
  const squad = (await c.from('squads').select('id').eq('name', 'IRON WOLVES').single()).data
  return { c, user: data.user, squadId: squad.id }
}

/** Creates a brand-new member through a real invitation (unique email each run). */
export async function newMember(name, { squadId, admin } = {}) {
  const f = admin ?? (await founder())
  const inv = await f.c.rpc('create_invitation', { p_squad: squadId ?? f.squadId, p_expires_in_days: 1, p_max_uses: 1 })
  if (inv.error) throw inv.error
  const c = client()
  const email = `${name.toLowerCase()}-${randomBytes(4).toString('hex')}@repulse.test`
  const { data, error } = await c.auth.signUp({ email, password: randomBytes(9).toString('base64url') + 'A1!', options: { data: { display_name: name, invite_token: inv.data.token } } })
  if (error) throw error
  return { c, user: data.user }
}

/** Creates a squad owned by the founder and returns its id. */
export async function newSquad(name) {
  const f = await founder()
  const { data, error } = await f.c.from('squads').insert({ name, created_by: f.user.id }).select('id').single()
  if (error) throw error
  return { ...f, squadId: data.id }
}

// 1×1 JPEG for photo uploads
export const JPEG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64')

/** Logs a workout through the real RPC (uploads a photo first). Returns the checkin id. */
export async function logWorkout(c, userId, extra = {}) {
  const path = `${userId}/${Date.now()}-${randomBytes(3).toString('hex')}.jpg`
  const up = await c.storage.from('checkin-photos').upload(path, JPEG, { contentType: 'image/jpeg' })
  if (up.error) throw up.error
  const ended = new Date()
  const started = new Date(ended.getTime() - 45 * 60_000)
  const { data, error } = await c.rpc('log_workout', { payload: { photo_path: path, category: 'Strength', started_at: started.toISOString(), ended_at: ended.toISOString(), exercises: [], ...extra } })
  if (error) throw error
  return data
}

/** Applies a SQL migration file to the local DB without a reset, then reloads the API schema cache. */
export function applyMigration(absPath) {
  execSync(`docker exec -i supabase_db_repulse psql -U postgres -d postgres -v ON_ERROR_STOP=1 -q < "${absPath}"`, { stdio: 'inherit', shell: '/bin/zsh' })
  execSync(`docker exec -i supabase_db_repulse psql -U postgres -d postgres -q -c "notify pgrst, 'reload schema'"`, { stdio: 'inherit' })
}
