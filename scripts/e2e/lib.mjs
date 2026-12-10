// Shared helpers for per-module e2e tests against LOCAL Supabase (never hosted).
// Prerequisite: `npm run test:e2e` has run once (creates the founder "Coach" + squad IRON WOLVES and
// writes .test-accounts.local.json in the main repo root).
import { execSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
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

const ACCOUNTS = `${ROOT}/.test-accounts.local.json`
const E2E_ADMIN = 'e2e-admin@repulse.test'
const psql = (sql, opts = {}) =>
  execSync(`docker exec -i supabase_db_repulse psql -U postgres -d postgres -q -At -v ON_ERROR_STOP=1`, { input: sql, encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'], ...opts }).trim()

/**
 * Signed-in client for the e2e admin: a platform admin used only by tests, so test squads, members and posts never
 * show up for the demo account (Coach). Created once (through a real invite) and remembered in .test-accounts.local.json.
 * `squadId` is this run's throwaway E2E squad.
 */
export async function founder() {
  if (!existsSync(ACCOUNTS)) throw new Error('Run `npm run test:e2e` first to create the founder account')
  const file = JSON.parse(readFileSync(ACCOUNTS, 'utf8'))
  if (!file.accounts['E2E Admin']) file.accounts['E2E Admin'] = await createE2eAdmin(file.accounts.Coach)
  const { email, password } = file.accounts['E2E Admin']
  writeFileSync(ACCOUNTS, JSON.stringify(file, null, 2) + '\n')
  const c = client()
  const { data, error } = await c.auth.signInWithPassword({ email, password })
  if (error) throw error
  return { c, user: data.user, squadId: await labSquad(c, data.user.id) }
}

async function createE2eAdmin(coach) {
  // Bootstrap through Coach once: a private squad + single-use invite, then Coach leaves and the new account is made platform admin.
  const c = client()
  const { error: e1 } = await c.auth.signInWithPassword({ email: coach.email, password: coach.password })
  if (e1) throw e1
  const me = (await c.auth.getUser()).data.user
  const sq = await c.from('squads').insert({ name: 'E2E HOME', created_by: me.id }).select('id').single()
  if (sq.error) throw sq.error
  const inv = await c.rpc('create_invitation', { p_squad: sq.data.id, p_expires_in_days: 1, p_max_uses: 1 })
  if (inv.error) throw inv.error
  const password = randomBytes(12).toString('base64url') + 'A1!'
  const { error } = await client().auth.signUp({ email: E2E_ADMIN, password, options: { data: { display_name: 'Test Admin', invite_token: inv.data.token } } })
  if (error) throw error
  psql(`update public.profiles set is_admin = true where id = (select id from auth.users where email = '${E2E_ADMIN}');
        delete from public.squad_members where squad_id = '${sq.data.id}' and user_id = '${me.id}';`)
  return { email: E2E_ADMIN, password }
}

let lab = null
/** One throwaway squad per test run (owned by the founder) — keeps test users and posts out of the demo squads. */
function labSquad(c, userId) {
  lab ??= (async () => {
    pruneTestData()
    const { data, error } = await c.from('squads').insert({ name: `E2E ${randomBytes(2).toString('hex').toUpperCase()}`, created_by: userId }).select('id').single()
    if (error) throw error
    return data.id
  })()
  return lab
}

const E2E_EMAIL = `'-[0-9a-f]{8}@repulse\\.test$'`
/**
 * Clears what earlier runs left behind (anything older than 30 min, so parallel runs are safe):
 * throwaway members are removed from the demo squads, and squads whose only members are the founder
 * and throwaway users are deleted. Seeded demo accounts (alex@, sarah@ …) never match the pattern.
 */
function pruneTestData() {
  const sql = `
    delete from public.squad_members m using public.squads s, auth.users u
      where s.id = m.squad_id and s.name in ('IRON WOLVES', 'NIGHT RUNNERS') and u.id = m.user_id
        and u.email ~ ${E2E_EMAIL} and u.created_at < now() - interval '30 minutes';
    delete from public.squads s
      where s.name not in ('IRON WOLVES', 'NIGHT RUNNERS', 'E2E HOME') and s.created_at < now() - interval '30 minutes'
        and not exists (select 1 from public.squad_members m join auth.users u on u.id = m.user_id
                        where m.squad_id = s.id and u.email not in ('coach@repulse.test', '${E2E_ADMIN}') and u.email !~ ${E2E_EMAIL})
        and s.name <> 'E2E HOME';`
  psql(sql)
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
