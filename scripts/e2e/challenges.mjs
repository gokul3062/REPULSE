// Challenges & achievements e2e (local Supabase only): trophies (trigger + my_achievements), hidden badges, deleted
// workouts, monthly challenge maths, squad challenges (admin-only writes, member-only reads), comeback mode, isolation.
// Run: node scripts/e2e/challenges.mjs
import { check, client, done, logWorkout, newMember, newSquad } from './lib.mjs'

const TZ = 'Asia/Kolkata'
const DAY = 86_400_000
const dayIST = (off = 0) => new Date(Date.now() + off * DAY).toLocaleDateString('en-CA', { timeZone: TZ })
/** A workout that starts at `hm` (IST) on `ymd` and lasts `minutes` (the server clamps the end to now). */
const at = (ymd, hm = '12:00', minutes = 45) => {
  const s = new Date(`${ymd}T${hm}:00+05:30`)
  return { started_at: s.toISOString(), ended_at: new Date(s.getTime() + minutes * 60_000).toISOString() }
}
const weekday = (ymd) => new Date(`${ymd}T12:00:00+05:30`).getUTCDay() // 0 = Sunday … 6 = Saturday

async function rpc(c, fn, args) {
  const { data, error } = await c.rpc(fn, args)
  if (error) throw new Error(`${fn}: ${error.message}`)
  return data
}
async function rpcError(c, fn, args) {
  const { error } = await c.rpc(fn, args)
  return error?.message ?? null
}
const badges = async (m) => Object.fromEntries((await rpc(m.c, 'my_achievements')).map((a) => [a.key, a]))
/** Reads my rows straight from the table (no RPC), so this proves the trigger did the work. */
const rows = async (m) => Object.fromEntries(((await m.c.from('user_achievements').select('*').eq('user_id', m.user.id)).data ?? []).map((r) => [r.key, r]))
const earned = (r) => !!r?.earned_at

// ---------------------------------------------------------------------------
console.log('Setting up isolated squads + members…')
const tag = Math.random().toString(36).slice(2, 6).toUpperCase()
const sq = await newSquad(`CH ${tag}`)
const join = async (name, s = sq) => {
  const m = await newMember(name, { squadId: s.squadId, admin: s })
  const { error } = await m.c.from('profiles').update({ rest_days: [], timezone: TZ, daily_step_goal: 10000, workout_days_per_week: 4 }).eq('id', m.user.id)
  if (error) throw error
  return m
}
const [A, S, T, K, V, B, W, K2, K3] = await Promise.all(['Ana', 'Sam', 'Tia', 'Kai', 'Val', 'Bea', 'Wes', 'Kim', 'Kit'].map((n) => join(n)))
const sq2 = await newSquad(`CH SQ ${tag}`)
const [C1, C2] = await Promise.all(['Cy', 'Cora'].map((n) => join(n, sq2)))
const out = await newSquad(`CH OUT ${tag}`)
const O = await join('Oz', out)
const ex = Object.fromEntries(((await A.c.from('exercises').select('id, name').in('name', ['Bench Press', 'Deadlift'])).data ?? []).map((e) => [e.name, e.id]))
if (!ex['Bench Press'] || !ex['Deadlift']) throw new Error('Built-in exercises missing')

// ---------------------------------------------------------------------------
console.log('\n— Catalogue')
{
  const list = await rpc(A.c, 'my_achievements')
  const by = Object.fromEntries(list.map((a) => [a.key, a]))
  check('catalogue has 23 badges in sort order', list.length === 23 && list.every((a, i) => i === 0 || list[i - 1].sort <= a.sort), String(list.length))
  check('fresh member: nothing earned', list.every((a) => a.earned_at === null))
  check('workout counts 1/10/25/50/100/250/500', [1, 10, 25, 50, 100, 250, 500].every((n) => by[`workouts_${n}`]?.target === n))
  check('streak badges 7/30/100', [7, 30, 100].every((n) => by[`streak_${n}`]?.target === n))
  check('volume ladder Elephant → Space station (5t/20t/50t/100t/450t)',
    by.volume_5t?.name === 'Elephant' && by.volume_20t?.name === 'Bus' && by.volume_50t?.name === 'Jet' && by.volume_100t?.name === 'Blue whale' && by.volume_450t?.name === 'Space station' && by.volume_450t.target === 450000)
  check('weekend warrior, early bird, night owl, new year, comeback, squad player, first PR exist',
    ['weekend_warrior', 'early_bird', 'night_owl', 'new_year', 'comeback', 'squad_player', 'first_pr'].every((k) => by[k]))
  check('hidden badge is masked until earned', by.midnight?.name === '???' && by.midnight.icon === 'help' && by.midnight.hidden && by.midnight.progress === 0, JSON.stringify(by.midnight))
  const direct = await A.c.from('achievements').select('key, name').eq('key', 'midnight')
  check('hidden badge not readable from the catalogue table', !direct.error && direct.data.length === 0, JSON.stringify(direct.data))
  const pub = await A.c.from('achievements').select('key')
  check('visible catalogue readable (22 rows)', !pub.error && pub.data.length === 22, String(pub.data?.length))
}

// ---------------------------------------------------------------------------
console.log('\n— Awarding via the check-in trigger + deleted workouts')
let aFirst
{
  aFirst = await logWorkout(A.c, A.user.id)
  let r = await rows(A)
  check('first workout → "First rep" earned by the trigger (no RPC)', earned(r.workouts_1), JSON.stringify(r.workouts_1))
  check('progress stored for the next count badge (1/10 → 10%)', r.workouts_10?.progress === 10 && !earned(r.workouts_10))
  await rpc(A.c, 'delete_workout', { p_id: aFirst })
  r = await rows(A)
  check('deleting the only workout locks "First rep" again', !earned(r.workouts_1) && r.workouts_1.progress === 0, JSON.stringify(r.workouts_1))
  aFirst = await logWorkout(A.c, A.user.id)
  r = await rows(A)
  check('logging again re-earns it', earned(r.workouts_1))
}

// ---------------------------------------------------------------------------
console.log('\n— Streaks + weekend warrior')
const sIds = {}
{
  for (let d = -7; d <= -1; d++) sIds[d] = await logWorkout(S.c, S.user.id, at(dayIST(d)))
  let r = await rows(S)
  check('7 workout days in a row → "One-week wonder"', earned(r.streak_7) && r.streak_7.context.value === 7, JSON.stringify(r.streak_7))
  check('30-day streak shows progress 23%', r.streak_30.progress === 23 && !earned(r.streak_30), JSON.stringify(r.streak_30))
  await rpc(S.c, 'delete_workout', { p_id: sIds[-4] })
  r = await rows(S)
  check('deleting a day in the middle breaks the run (7 → 3)', !earned(r.streak_7) && r.streak_7.context.value === 3, JSON.stringify(r.streak_7))
  sIds[-4] = await logWorkout(S.c, S.user.id, at(dayIST(-4)))
  check('restoring the day restores the badge', earned((await rows(S)).streak_7))

  // last 4 complete weekends (Saturday + Sunday both before today)
  const sats = []
  for (let d = -2; sats.length < 4; d--) if (weekday(dayIST(d)) === 6) sats.push(d)
  for (const d of sats.slice(0, 3)) {
    await logWorkout(S.c, S.user.id, at(dayIST(d), '09:00'))
    await logWorkout(S.c, S.user.id, at(dayIST(d + 1), '09:00'))
  }
  r = await rows(S)
  check('3 full weekends → weekend warrior 75%', r.weekend_warrior.progress === 75 && !earned(r.weekend_warrior), JSON.stringify(r.weekend_warrior))
  await logWorkout(S.c, S.user.id, at(dayIST(sats[3]), '09:00'))
  r = await rows(S)
  check('Saturday alone does not complete a weekend', !earned(r.weekend_warrior))
  await logWorkout(S.c, S.user.id, at(dayIST(sats[3] + 1), '09:00'))
  r = await rows(S)
  check('4th full weekend → "Weekend warrior"', earned(r.weekend_warrior), JSON.stringify(r.weekend_warrior))
  check('10+ workouts → "Getting going"', earned(r.workouts_10), JSON.stringify(r.workouts_10))
}

// ---------------------------------------------------------------------------
console.log('\n— Time of day, New Year, hidden "Midnight grinder"')
{
  await logWorkout(T.c, T.user.id, at(dayIST(-6), '05:10', 30))
  let r = await rows(T)
  check('start at 05:10 → "Sunrise club"', earned(r.early_bird) && r.early_bird.context.on === dayIST(-6), JSON.stringify(r.early_bird))
  check('…but not "Night shift"', !earned(r.night_owl))
  await logWorkout(T.c, T.user.id, at(dayIST(-5), '21:50', 20))
  check('start at 21:50 is not "after 10pm"', !earned((await rows(T)).night_owl))
  await logWorkout(T.c, T.user.id, at(dayIST(-4), '22:30', 20))
  check('start at 22:30 → "Night shift"', earned((await rows(T)).night_owl))
  check('hidden badge still masked', (await badges(T)).midnight.name === '???')
  await logWorkout(T.c, T.user.id, at(dayIST(-3), '23:40', 40))
  const b = await badges(T)
  check('training through midnight → hidden "Midnight grinder" revealed', !!b.midnight.earned_at && b.midnight.name === 'Midnight grinder' && b.midnight.icon !== 'help', JSON.stringify(b.midnight))
  const vis = await T.c.from('achievements').select('key').eq('key', 'midnight')
  check('earned hidden badge becomes readable in the catalogue', vis.data?.length === 1)
  check('no New Year badge yet', !b.new_year.earned_at)
  const year = dayIST(0).slice(0, 4)
  await logWorkout(T.c, T.user.id, at(`${year}-01-01`, '10:00', 30))
  check('workout on 1 January → "Fresh calendar"', earned((await rows(T)).new_year))
}

// ---------------------------------------------------------------------------
console.log('\n— Comeback badge')
{
  await logWorkout(K.c, K.user.id, at(dayIST(-30)))
  await logWorkout(K.c, K.user.id, at(dayIST(-20)))
  check('10 days away is not a comeback', !earned((await rows(K)).comeback))
  const back = await logWorkout(K.c, K.user.id, at(dayIST(-1)))
  let r = await rows(K)
  check('19 days away → "Rebound"', earned(r.comeback) && r.comeback.context.longest_gap_days === 19, JSON.stringify(r.comeback))
  await rpc(K.c, 'delete_workout', { p_id: back })
  r = await rows(K)
  check('deleted comeback workout does not count', !earned(r.comeback))
}

// ---------------------------------------------------------------------------
console.log('\n— Volume ladder + personal records')
{
  const big = await logWorkout(V.c, V.user.id, { ...at(dayIST(-4)), exercises: [{ exercise_id: ex['Bench Press'], sets: [{ reps: 50, weight_kg: 100 }] }] })
  let r = await rows(V)
  check('5,000 kg lifted → "Elephant"', earned(r.volume_5t) && Number(r.volume_5t.context.value) === 5000, JSON.stringify(r.volume_5t))
  check('"Bus" at 25%', r.volume_20t.progress === 25 && !earned(r.volume_20t))
  check('one session per exercise is not a PR', !earned(r.first_pr))
  await logWorkout(V.c, V.user.id, { ...at(dayIST(-3)), exercises: [{ exercise_id: ex['Deadlift'], sets: [{ reps: 5, weight_kg: 100 }] }] })
  await logWorkout(V.c, V.user.id, { ...at(dayIST(-2)), exercises: [{ exercise_id: ex['Bench Press'], sets: [{ reps: 5, weight_kg: 120 }] }] })
  check('a lighter later session is not a PR', !earned((await rows(V)).first_pr))
  await logWorkout(V.c, V.user.id, { ...at(dayIST(-1)), exercises: [{ exercise_id: ex['Deadlift'], sets: [{ reps: 5, weight_kg: 110 }] }] })
  r = await rows(V)
  check('beating an earlier deadlift e1RM → "Record breaker" (count 1)', earned(r.first_pr) && r.first_pr.context.count === 1, JSON.stringify(r.first_pr))
  await rpc(V.c, 'delete_workout', { p_id: big })
  r = await rows(V)
  check('deleting the 5 t session drops the volume badge (500 + 600 + 550 kg left)', !earned(r.volume_5t) && Number(r.volume_5t.context.value) === 1650, JSON.stringify(r.volume_5t))
}

// ---------------------------------------------------------------------------
console.log('\n— Cheers + visibility')
{
  const cheer = (id, emoji = '🔥') => B.c.from('checkin_reactions').insert({ checkin_id: id, user_id: B.user.id, emoji })
  for (const d of [-1, -2, -3]) {
    const { error } = await cheer(sIds[d])
    if (error) throw error
  }
  await cheer(sIds[-1], '💪')
  const b = await badges(B)
  check('3 workouts cheered (one twice) → squad player 3/50 = 6%', Number(b.squad_player.value) === 3 && b.squad_player.progress === 6, JSON.stringify(b.squad_player))

  const mate = await B.c.from('user_achievements').select('key, earned_at, progress').eq('user_id', S.user.id)
  check('squadmate sees earned badges only', !mate.error && mate.data.length > 0 && mate.data.every((x) => x.earned_at), `${mate.data?.length}`)
  const outsider = await O.c.from('user_achievements').select('key').eq('user_id', S.user.id)
  check('outsider sees none of them', !outsider.error && outsider.data.length === 0)
  const ma = await rpc(B.c, 'member_achievements', { p_user: S.user.id })
  check('member_achievements(squadmate) lists earned badges, newest first', ma.length === mate.data.length && ma.some((x) => x.key === 'weekend_warrior'))
  check('member_achievements(outsider view) is empty', (await rpc(O.c, 'member_achievements', { p_user: S.user.id })).length === 0)
  const outCat = await O.c.from('achievements').select('key').eq('key', 'midnight')
  check('a hidden badge earned in another squad stays hidden', outCat.data?.length === 0)

  const ins = await A.c.from('user_achievements').insert({ user_id: A.user.id, key: 'workouts_500', earned_at: new Date().toISOString(), progress: 100 })
  check('members cannot award themselves badges', !!ins.error)
  await A.c.from('user_achievements').update({ earned_at: new Date().toISOString(), progress: 100 }).eq('user_id', A.user.id).eq('key', 'workouts_500')
  check('…or edit their progress', !earned((await rows(A)).workouts_500))
  check('evaluate_achievements is not callable by clients', !!(await rpcError(A.c, 'evaluate_achievements', { p_user: S.user.id })))
  check('anon cannot call my_achievements', !!(await rpcError(client(), 'my_achievements')))
}

// ---------------------------------------------------------------------------
console.log('\n— Monthly challenges')
{
  const [y, m] = dayIST(0).split('-').map(Number)
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const monthStart = `${dayIST(0).slice(0, 8)}01`
  const wTarget = (goal) => Math.max(2, Math.round((goal * days) / 7 * 0.8))
  const mTarget = (goal) => Math.max(2, Math.round((goal * days) / 7 * 0.8 * 40 / 60)) * 60

  const mc = await rpc(W.c, 'monthly_challenges')
  check('3 challenges in slots 1–3', mc.length === 3 && mc.map((c) => c.slot).join() === '1,2,3', JSON.stringify(mc.map((c) => c.key)))
  check('slot keys come from their pools', ['workouts', 'active_minutes'].includes(mc[0].key) && ['weigh_in', 'step_days'].includes(mc[1].key) && ['cheer', 'comment'].includes(mc[2].key), mc.map((c) => c.key).join())
  check('no lifting history → no volume challenge', mc[1].key !== 'volume')
  const again = await rpc(W.c, 'monthly_challenges')
  check('deterministic for the month', again.map((c) => c.key).join() === mc.map((c) => c.key).join())
  check('month bounds', mc[0].month_start === monthStart && mc[0].days_left >= 0 && mc[0].days_left < days)
  const t1 = mc[0].key === 'workouts' ? wTarget(4) : mTarget(4)
  check(`training target adapts to weekly goal 4 (${t1})`, Number(mc[0].target) === t1, `${mc[0].key} ${mc[0].target}`)
  check('slot 2 target maths', Number(mc[1].target) === (mc[1].key === 'weigh_in' ? 8 : Math.max(4, Math.round(days * 0.4))), `${mc[1].key} ${mc[1].target}`)
  const prevFrom = new Date(Date.UTC(y, m - 1, 1) - 30 * DAY).toISOString().slice(0, 10)
  const prevTo = new Date(Date.UTC(y, m - 1, 1) - DAY).toISOString().slice(0, 10)
  const mates = await W.c.from('workout_checkins').select('id', { count: 'exact', head: true }).neq('user_id', W.user.id).gte('local_date', prevFrom).lte('local_date', prevTo)
  const n = mates.count ?? 0
  const t3 = mc[2].key === 'cheer' ? Math.min(30, Math.max(5, Math.round((n * 0.5) / 5) * 5)) : Math.min(10, Math.max(3, Math.round(n * 0.15)))
  check(`social target scales with squad activity (${n} squad workouts last month → ${t3})`, Number(mc[2].target) === t3, `${mc[2].key} ${mc[2].target}`)

  // progress: one of everything
  const wIds = [await logWorkout(W.c, W.user.id, at(dayIST(0), '00:01', 45))]
  await W.c.from('body_metrics').insert({ user_id: W.user.id, measured_on: dayIST(0), weight_kg: 72 })
  await W.c.from('step_logs').upsert({ user_id: W.user.id, log_date: dayIST(0), steps: 10_000, source: 'manual' })
  const aToday = await logWorkout(A.c, A.user.id, at(dayIST(0), '00:01', 20))
  await W.c.from('checkin_reactions').insert({ checkin_id: aToday, user_id: W.user.id, emoji: '🔥' })
  const cm = await W.c.from('checkin_comments').insert({ checkin_id: aToday, user_id: W.user.id, body: 'Strong work!' })
  if (cm.error) throw cm.error
  const expected = { workouts: 1, active_minutes: 45, weigh_in: 1, step_days: 1, cheer: 1, comment: 1 }
  let p = await rpc(W.c, 'monthly_challenges')
  check('progress counts this month’s activity', p.every((c) => Number(c.progress) === expected[c.key] && !c.done), JSON.stringify(p.map((c) => [c.key, c.progress])))
  if (p[0].key === 'workouts') {
    wIds.push(await logWorkout(W.c, W.user.id, at(dayIST(0), '00:02', 10)))
    wIds.push(await logWorkout(W.c, W.user.id, at(dayIST(0), '00:03', 10)))
    p = await rpc(W.c, 'monthly_challenges')
    check('workouts count at most 2 per day', Number(p[0].progress) === 2, String(p[0].progress))
  } else {
    wIds.push(await logWorkout(W.c, W.user.id, at(dayIST(0), '00:02', 15)))
    p = await rpc(W.c, 'monthly_challenges')
    check('active minutes add up', Number(p[0].progress) === 60, String(p[0].progress))
  }
  await W.c.from('profiles').update({ workout_days_per_week: 2 }).eq('id', W.user.id)
  p = await rpc(W.c, 'monthly_challenges')
  check('lower weekly goal → lower training target', Number(p[0].target) === (p[0].key === 'workouts' ? wTarget(2) : mTarget(2)) && Number(p[0].target) < Number(mc[0].target), `${p[0].target}`)
  const before = Number(p[0].progress)
  for (const id of wIds) await rpc(W.c, 'delete_workout', { p_id: id })
  p = await rpc(W.c, 'monthly_challenges')
  check('deleted workouts stop counting', before > 0 && Number(p[0].progress) === 0, `${before} → ${p[0].progress}`)
  check('anon cannot read monthly challenges', !!(await rpcError(client(), 'monthly_challenges')))
}

// ---------------------------------------------------------------------------
console.log('\n— Squad challenges')
{
  const S2 = sq2.squadId
  const today = dayIST(0)
  const base = { squad_id: S2, name: 'December dash', metric: 'workouts', scope: 'per_member', target: 2, starts_on: today, ends_on: dayIST(6) }
  const mk = await sq2.c.from('squad_challenges').insert({ ...base, created_by: sq2.user.id }).select('id').single()
  check('squad admin creates a challenge', !mk.error && !!mk.data?.id, mk.error?.message)
  const id = mk.data.id
  const memberIns = await C1.c.from('squad_challenges').insert({ ...base, created_by: C1.user.id })
  check('plain member cannot create one', !!memberIns.error)
  const spoof = await sq2.c.from('squad_challenges').insert({ ...base, created_by: C1.user.id })
  check('admin cannot create one in someone else’s name', !!spoof.error)
  const otherIns = await O.c.from('squad_challenges').insert({ ...base, created_by: O.user.id })
  check('outsider cannot create one in the squad', !!otherIns.error)
  await C1.c.from('squad_challenges').update({ target: 1 }).eq('id', id)
  await C1.c.from('squad_challenges').delete().eq('id', id)
  const still = await C1.c.from('squad_challenges').select('id, target').eq('id', id)
  check('members read it but cannot edit or delete it', still.data?.length === 1 && still.data[0].target === 2, JSON.stringify(still.data))
  check('outsider cannot read it', ((await O.c.from('squad_challenges').select('id').eq('id', id)).data ?? []).length === 0)
  check('outsider cannot read its board', !!(await rpcError(O.c, 'squad_challenge_progress', { p_challenge: id })))
  check('outsider cannot list the squad’s challenges', !!(await rpcError(O.c, 'squad_challenge_list', { p_squad: S2 })))
  const bad = await sq2.c.from('squad_challenges').insert({ ...base, created_by: sq2.user.id, starts_on: today, ends_on: dayIST(-1) })
  check('end before start is rejected', !!bad.error)
  const long = await sq2.c.from('squad_challenges').insert({ ...base, created_by: sq2.user.id, ends_on: dayIST(120) })
  check('challenges longer than ~3 months are rejected', !!long.error)

  await logWorkout(C2.c, C2.user.id, at(dayIST(-1)))           // before the window
  const c1a = await logWorkout(C1.c, C1.user.id, at(today, '00:01', 20))
  await logWorkout(C1.c, C1.user.id, at(today, '00:02', 20))
  await logWorkout(C1.c, C1.user.id, at(today, '00:03', 20))  // 3rd today: capped
  await logWorkout(C2.c, C2.user.id, at(today, '00:01', 20))
  let board = await rpc(C1.c, 'squad_challenge_progress', { p_challenge: id })
  const val = (u) => board.board.find((r) => r.user_id === u.user.id)
  check('board lists every member', board.board.length === board.members && board.members >= 3, `${board.members}`)
  check('C1: 2 workouts (3 logged today, capped at 2/day) → done', val(C1)?.value === 2 && val(C1).done === true, JSON.stringify(val(C1)))
  check('C2: 1 in the window (yesterday ignored) → not done', val(C2)?.value === 1 && val(C2).done === false, JSON.stringify(val(C2)))
  check('board sorted by contribution and marks me', board.board[0].value >= board.board[board.board.length - 1].value && val(C1).is_me)
  check('total = sum of contributions, goal = target × members', board.total === board.board.reduce((a, r) => a + r.value, 0) && board.goal === 2 * board.members)
  check('status active, members only see can_manage=false', board.status === 'active' && board.can_manage === false)
  check('admin sees can_manage=true', (await rpc(sq2.c, 'squad_challenge_progress', { p_challenge: id })).can_manage === true)
  await rpc(C1.c, 'delete_workout', { p_id: c1a })
  await rpc(C1.c, 'delete_workout', { p_id: (await C1.c.from('workout_checkins').select('id').eq('user_id', C1.user.id).is('deleted_at', null).limit(1).single()).data.id })
  board = await rpc(C1.c, 'squad_challenge_progress', { p_challenge: id })
  check('deleted workouts leave the board', val(C1)?.value === 1, JSON.stringify(val(C1)))

  const steps = await sq2.c.from('squad_challenges').insert({ ...base, created_by: sq2.user.id, name: 'Step it up', metric: 'steps', scope: 'squad_total', target: 20000 }).select('id').single()
  await C1.c.from('step_logs').upsert({ user_id: C1.user.id, log_date: today, steps: 8000, source: 'manual' })
  await C2.c.from('step_logs').upsert({ user_id: C2.user.id, log_date: today, steps: 5000, source: 'manual' })
  board = await rpc(C2.c, 'squad_challenge_progress', { p_challenge: steps.data.id })
  check('steps, squad total: contributions + shared goal', val(C1)?.value === 8000 && val(C2)?.value === 5000 && board.goal === 20000 && board.total >= 13000 && board.members_done === null, JSON.stringify({ t: board.total, g: board.goal }))
  const later = await sq2.c.from('squad_challenges').insert({ ...base, created_by: sq2.user.id, name: 'Next week', starts_on: dayIST(3), ends_on: dayIST(9) }).select('id').single()
  const list = await rpc(C1.c, 'squad_challenge_list', { p_squad: S2 })
  const li = Object.fromEntries(list.map((c) => [c.id, c]))
  check('list: all three with status', li[id]?.status === 'active' && li[steps.data.id]?.status === 'active' && li[later.data.id]?.status === 'upcoming', JSON.stringify(list.map((c) => c.status)))
  check('list: my contribution + summary', li[id].my_value === 1 && li[id].goal === 2 * li[id].members && li[steps.data.id].my_value === 8000)
  check('list: active before upcoming', list.findIndex((c) => c.id === later.data.id) > list.findIndex((c) => c.id === id))
  const del = await sq2.c.from('squad_challenges').delete().eq('id', later.data.id).select('id')
  check('admin can delete', del.data?.length === 1)
}

// ---------------------------------------------------------------------------
console.log('\n— Comeback mode')
{
  for (let d = -25; d <= -20; d++) await logWorkout(K2.c, K2.user.id, at(dayIST(d)))
  const cs = await rpc(K2.c, 'comeback_status')
  check('streak 0, best 6 → comeback card applies', cs.applicable === true && cs.streak === 0 && cs.longest === 6, JSON.stringify(cs))
  check('days away + restart target', cs.days_away === 20 && cs.restart_target === 3 && cs.week_goal === 4)
  const scores = cs.weeks.map((w) => Math.min(1, w.days / cs.week_goal)).sort((a, b) => b - a).slice(0, 4)
  const pct = Math.round((100 * scores.reduce((a, b) => a + b, 0)) / 4)
  check(`best 4 of last 6 weeks = ${pct}%`, cs.weeks.length === 6 && cs.consistency_pct === pct && pct > 0, JSON.stringify(cs.weeks))
  await logWorkout(K2.c, K2.user.id, at(dayIST(0), '00:01', 10))
  const after = await rpc(K2.c, 'comeback_status')
  check('training today ends comeback mode', after.applicable === false && after.streak === 1 && after.week_days >= 1)
  for (let d = -12; d <= -10; d++) await logWorkout(K3.c, K3.user.id, at(dayIST(d)))
  const short = await rpc(K3.c, 'comeback_status')
  check('best streak under 5 → no comeback card', short.applicable === false && short.longest === 3)
  check('anon cannot read comeback status', !!(await rpcError(client(), 'comeback_status')))
}

done()
