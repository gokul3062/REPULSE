// Engagement layer e2e (local Supabase only): XP & levels, daily missions, streak freezes, nudges, squad pulse/goal, RLS.
// Run: node scripts/e2e/engagement.mjs
import { check, client, done, logWorkout, newMember, newSquad } from './lib.mjs'

const TZ = 'Asia/Kolkata'
const DAY = 86_400_000
const todayIST = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ })
const istHour = () => Number(new Date().toLocaleString('en-US', { timeZone: TZ, hour: 'numeric', hourCycle: 'h23' }))

/** A workout of `minutes` that ended `daysAgo` days ago (server derives the local date from ended_at). */
const ago = (daysAgo, minutes = 45) => {
  const ended = new Date(Date.now() - daysAgo * DAY - 60_000)
  return { started_at: new Date(ended.getTime() - minutes * 60_000).toISOString(), ended_at: ended.toISOString() }
}

async function rpc(c, fn, args) {
  const { data, error } = await c.rpc(fn, args)
  if (error) throw new Error(`${fn}: ${error.message}`)
  return data
}
async function rpcError(c, fn, args) {
  const { error } = await c.rpc(fn, args)
  return error?.message ?? null
}
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0)

// ---------------------------------------------------------------------------
console.log('Setting up an isolated squad + members…')
const tag = Math.random().toString(36).slice(2, 6).toUpperCase()
const sq = await newSquad(`ENG ${tag}`)
const S = sq.squadId
const join = async (name, opts = {}) => {
  const m = await newMember(name, { squadId: opts.squadId ?? S, admin: sq })
  // deterministic test conditions: no planned rest days, server-default timezone
  const { error } = await m.c.from('profiles').update({ rest_days: [], timezone: TZ, daily_step_goal: 10000, workout_days_per_week: 4 }).eq('id', m.user.id)
  if (error) throw error
  return m
}
const [M, B, C, N, F, G, R, X] = await Promise.all(['Mia', 'Ben', 'Cal', 'Noa', 'Fay', 'Gus', 'Rae', 'Xan'].map((n) => join(n)))
const other = await newSquad(`ENG OUT ${tag}`)
const O = await newMember('Oli', { squadId: other.squadId, admin: other })

// ---------------------------------------------------------------------------
console.log('\n— Level maths')
const lv = async (xp) => (await rpc(M.c, 'level_for_xp', { p_xp: xp }))[0]
{
  const l0 = await lv(0)
  check('0 XP → level 1 Rookie, 0/100', l0.level === 1 && l0.level_name === 'Rookie' && l0.xp_into_level === 0 && l0.xp_for_next === 100, JSON.stringify(l0))
  const l99 = await lv(99)
  check('99 XP → still level 1', l99.level === 1 && l99.xp_into_level === 99)
  const l100 = await lv(100)
  check('100 XP → level 2, needs 283 (100·2^1.5)', l100.level === 2 && l100.xp_into_level === 0 && l100.xp_for_next === 283, JSON.stringify(l100))
  const l383 = await lv(383)
  check('383 XP → level 3 Regular, needs 520', l383.level === 3 && l383.level_name === 'Regular' && l383.xp_for_next === 520, JSON.stringify(l383))
  const l1703 = await lv(1703)
  check('1703 XP → level 5 Grinder (cumulative 100+283+520+800)', l1703.level === 5 && l1703.level_name === 'Grinder' && l1703.level_floor === 1703, JSON.stringify(l1703))
  const l1702 = await lv(1702)
  check('1702 XP → level 4, 799/800', l1702.level === 4 && l1702.xp_into_level === 799 && l1702.xp_for_next === 800, JSON.stringify(l1702))
  let floor = 0
  for (let n = 1; n < 20; n++) floor += Math.round(100 * n ** 1.5)
  const l20 = await lv(floor)
  check('level 20 threshold matches Σ round(100·n^1.5) → Legend', l20.level === 20 && l20.level_name === 'Legend', `${floor} ${JSON.stringify(l20)}`)
  check('negative XP clamps to level 1', (await lv(-50)).level === 1)
}

// ---------------------------------------------------------------------------
console.log('\n— XP rules')
{
  const p0 = await rpc(M.c, 'my_progression')
  check('fresh member: 0 XP, level 1', p0.xp === 0 && p0.level === 1 && p0.today_xp === 0 && p0.xp_for_next === 100, JSON.stringify(p0))

  await logWorkout(M.c, M.user.id, ago(0, 45))
  let p = await rpc(M.c, 'my_progression')
  check('1st workout (45 min) = 50 + 45 = 95 XP', p.breakdown.workouts === 95, JSON.stringify(p.breakdown))
  check('streak bonus day 1 = 10', p.breakdown.streak === 10)

  await logWorkout(M.c, M.user.id, ago(0, 150))
  p = await rpc(M.c, 'my_progression')
  check('2nd workout (150 min) caps minutes at 120 → +170', p.breakdown.workouts === 265, String(p.breakdown.workouts))
  check('streak bonus counts once per workout day', p.breakdown.streak === 10)

  // 3rd workout of the day earns nothing (also logged early in the day for the "before 9am" mission)
  const early = istHour() >= 7
    ? (() => { const s = new Date(`${todayIST()}T06:00:00+05:30`); return { started_at: s.toISOString(), ended_at: new Date(s.getTime() + 40 * 60_000).toISOString() } })()
    : ago(0, 30)
  await logWorkout(M.c, M.user.id, early)
  p = await rpc(M.c, 'my_progression')
  check('3rd workout same day adds no workout XP (max 2/day)', p.breakdown.workouts === 265, String(p.breakdown.workouts))

  const st = await M.c.from('step_logs').upsert({ user_id: M.user.id, log_date: todayIST(), steps: 10_000, source: 'manual' })
  if (st.error) throw st.error
  p = await rpc(M.c, 'my_progression')
  check('daily step goal hit = 30 XP', p.breakdown.steps === 30, String(p.breakdown.steps))

  // B and C each post workouts; M reacts to 11 of them (cap 10 reactions = 20 XP per day)
  const bIds = []
  for (let i = 0; i < 10; i++) bIds.push(await logWorkout(B.c, B.user.id, ago(0, 20)))
  const cId = await logWorkout(C.c, C.user.id, ago(0, 20))
  let r = await M.c.from('checkin_reactions').insert({ checkin_id: bIds[0], user_id: M.user.id, emoji: '🔥' })
  if (r.error) throw r.error
  p = await rpc(M.c, 'my_progression')
  check('each reaction given = 2 XP', p.breakdown.cheers === 2, String(p.breakdown.cheers))
  const ownId = (await M.c.from('workout_checkins').select('id').eq('user_id', M.user.id).limit(1).single()).data.id
  r = await M.c.from('checkin_reactions').insert({ checkin_id: ownId, user_id: M.user.id, emoji: '🔥' })
  p = await rpc(M.c, 'my_progression')
  check('reacting to your own workout earns nothing', p.breakdown.cheers === 2, String(p.breakdown.cheers))
  for (const id of [...bIds.slice(1), cId]) {
    r = await M.c.from('checkin_reactions').insert({ checkin_id: id, user_id: M.user.id, emoji: '💪' })
    if (r.error) throw r.error
  }
  p = await rpc(M.c, 'my_progression')
  check('reactions capped at 20 XP per day (11 given)', p.breakdown.cheers === 20, String(p.breakdown.cheers))

  for (let i = 0; i < 12; i++) {
    const msg = await M.c.from('messages').insert({ squad_id: S, user_id: M.user.id, body: `let’s go ${i}` })
    if (msg.error) throw msg.error
  }
  p = await rpc(M.c, 'my_progression')
  check('chat messages capped at 10 XP per day (12 sent)', p.breakdown.chat === 10, String(p.breakdown.chat))

  const claims = (await M.c.from('mission_claims').select('mission_key, xp')).data
  check('mission XP in breakdown equals recorded claims', p.breakdown.missions === claims.reduce((a, c) => a + c.xp, 0), `${p.breakdown.missions} vs ${JSON.stringify(claims)}`)
  check('total XP = sum of breakdown', p.xp === sum(p.breakdown), `${p.xp} vs ${sum(p.breakdown)}`)
  check('everything happened today → today_xp = xp', p.today_xp === p.xp, `${p.today_xp} vs ${p.xp}`)
  const L = await lv(p.xp)
  check('level fields agree with level_for_xp', p.level === L.level && p.level_name === L.level_name && p.xp_into_level === L.xp_into_level && p.xp_for_next === L.xp_for_next)
  check('lifetime totals count all 3 workouts', p.totals.workouts === 3 && p.totals.minutes >= 45 + 150, JSON.stringify(p.totals))

  // Multi-day streak bonus: 4 consecutive days → 10+20+30+40
  for (const d of [3, 2, 1, 0]) await logWorkout(N.c, N.user.id, ago(d, 30))
  const pn = await rpc(N.c, 'my_progression')
  check('4-day streak bonus = 10+20+30+40 = 100', pn.breakdown.streak === 100, String(pn.breakdown.streak))
  check('4 days × (50+30) workout XP = 320', pn.breakdown.workouts === 320, String(pn.breakdown.workouts))
  check('today_xp only counts today (80 + streak 40 + today’s missions)', pn.today_xp === 80 + 40 + (await N.c.from('mission_claims').select('xp').eq('local_date', todayIST())).data.reduce((a, c) => a + c.xp, 0), String(pn.today_xp))
  check('current_streak_with_freezes = 4', (await rpc(N.c, 'current_streak_with_freezes', { p_user: N.user.id })) === 4)

  // Deleted workouts never count
  const xId = await logWorkout(X.c, X.user.id, ago(0, 30))
  const before = await rpc(X.c, 'my_progression')
  check('X earns workout XP before deleting', before.breakdown.workouts === 80)
  await rpc(X.c, 'delete_workout', { p_id: xId })
  const after = await rpc(X.c, 'my_progression')
  check('deleted workout: workout + streak XP removed', after.breakdown.workouts === 0 && after.breakdown.streak === 0, JSON.stringify(after.breakdown))
  check('deleted workout: its mission XP is taken back too', after.breakdown.missions === 0 || !(await X.c.from('mission_claims').select('mission_key')).data.some((c) => ['workout', 'long_session', 'active_45', 'early_bird'].includes(c.mission_key)))
}

// ---------------------------------------------------------------------------
console.log('\n— Daily missions')
{
  const m1 = await rpc(M.c, 'daily_missions', {})
  const m2 = await rpc(M.c, 'daily_missions', { p_date: todayIST() })
  check('3 missions per day', m1.length === 3, JSON.stringify(m1))
  check('one training, one steps, one social mission', ['workout', 'early_bird', 'long_session', 'active_45', 'rest_walk'].includes(m1[0].key) && ['step_goal', 'beat_steps'].includes(m1[1].key) && ['cheer', 'message'].includes(m1[2].key), m1.map((m) => m.key).join(','))
  check('deterministic for the same user + date', JSON.stringify(m1.map((m) => m.key)) === JSON.stringify(m2.map((m) => m.key)))
  check('each mission has progress/target/done/xp', m1.every((m) => m.target > 0 && m.xp > 0 && m.progress <= m.target && typeof m.done === 'boolean' && m.title))
  check('M completed all three today', m1.every((m) => m.done), JSON.stringify(m1))
  const claims = (await M.c.from('mission_claims').select('mission_key, xp').eq('local_date', todayIST())).data
  const bonus = claims.find((c) => c.mission_key === '__all')
  check('all three done → +50 XP bonus recorded once', bonus?.xp === 50 && claims.length === 4, JSON.stringify(claims))
  const p = await rpc(M.c, 'my_progression')
  check('mission XP (3 missions + 50 bonus) is part of progression', p.breakdown.missions === m1.reduce((a, m) => a + m.xp, 0) + 50, String(p.breakdown.missions))

  const fresh = await rpc(R.c, 'daily_missions', {})
  check('fresh member: nothing done, no claims', fresh.every((m) => !m.done) && (await R.c.from('mission_claims').select('*')).data.length === 0)
  const keysByUserDiffer = []
  for (const u of [B, C, N, F, G]) keysByUserDiffer.push((await rpc(u.c, 'daily_missions', {})).map((m) => m.key).join())
  check('missions rotate across members (pool, not a fixed list)', new Set([...keysByUserDiffer, m1.map((m) => m.key).join()]).size > 1)
  const tomorrow = new Date(Date.now() + DAY).toLocaleDateString('en-CA', { timeZone: TZ })
  check('future dates are rejected', !!(await rpcError(M.c, 'daily_missions', { p_date: tomorrow })))
  const yesterday = new Date(Date.now() - DAY).toLocaleDateString('en-CA', { timeZone: TZ })
  const y1 = await rpc(M.c, 'daily_missions', { p_date: yesterday })
  const y2 = await rpc(M.c, 'daily_missions', { p_date: yesterday })
  check('past day (within 7) is deterministic too', y1.length === 3 && JSON.stringify(y1) === JSON.stringify(y2))
}

// ---------------------------------------------------------------------------
console.log('\n— Streak freezes')
{
  // F: 7-day streak from 8 days ago to 2 days ago, missed yesterday, hasn't trained today
  for (let d = 8; d >= 2; d--) await logWorkout(F.c, F.user.id, ago(d, 20))
  let s = await rpc(F.c, 'streak_status')
  check('missed yesterday → streak 0', s.streak === 0 && (await rpc(F.c, 'current_streak_with_freezes', { p_user: F.user.id })) === 0, JSON.stringify(s))
  check('7-day streak earned 1 freeze', s.freezes === 1 && s.freezes_earned === 1)
  check('freeze can save the 7-day streak', s.can_freeze === true && s.saveable_streak === 7)
  check('day_ends_at is the next local midnight', new Date(s.day_ends_at).getTime() > Date.now() && new Date(s.day_ends_at).getTime() - Date.now() <= DAY)
  const restored = await rpc(F.c, 'use_streak_freeze')
  check('using a freeze restores the streak to 7', restored === 7, String(restored))
  s = await rpc(F.c, 'streak_status')
  check('freeze spent: 0 banked, streak 7, nothing more to save', s.freezes === 0 && s.streak === 7 && s.can_freeze === false, JSON.stringify(s))
  check('original current_streak is unchanged (still 0)', (await rpc(F.c, 'current_streak', { p_user: F.user.id })) === 0)
  check('second freeze for the same day is refused', !!(await rpcError(F.c, 'use_streak_freeze')))
  check('frozen day visible to its owner', (await F.c.from('streak_freezes').select('*')).data.length === 1)
  check('RLS: others can’t see my freezes', (await M.c.from('streak_freezes').select('*').eq('user_id', F.user.id)).data.length === 0)
  const ins = await F.c.from('streak_freezes').insert({ user_id: F.user.id, used_on: '2026-01-01' })
  check('RLS: freezes can’t be inserted directly', !!ins.error)
  check('squadmate can read my freeze-aware streak', (await rpc(M.c, 'current_streak_with_freezes', { p_user: F.user.id })) === 7)
  check('non-squadmate gets 0', (await rpc(O.c, 'current_streak_with_freezes', { p_user: F.user.id })) === 0)

  // G: 21 straight days → earned 3, banked max 2; yesterday trained → nothing to freeze
  for (let d = 21; d >= 1; d--) await logWorkout(G.c, G.user.id, ago(d, 20))
  s = await rpc(G.c, 'streak_status')
  check('21-day streak: earned 3 freezes, banked max 2', s.freezes_earned === 3 && s.freezes === 2, JSON.stringify(s))
  check('streak alive (trained yesterday) → streak 21, at risk until trained', s.streak === 21 && !s.trained_today && !s.can_freeze)
  check('no missed day → use_streak_freeze refused', !!(await rpcError(G.c, 'use_streak_freeze')))
  check('week streak counts consecutive weeks hitting 4 days', s.week_streak >= 2 && s.week_goal === 4, JSON.stringify(s))

  // Planned rest day bridges the streak
  const yIso = new Date(Date.now() - DAY).toLocaleDateString('en-CA', { timeZone: TZ })
  const yRest = (new Date(`${yIso}T12:00:00Z`).getUTCDay() + 6) % 7
  await N.c.from('profiles').update({ rest_days: [yRest] }).eq('id', N.user.id)
  await rpc(N.c, 'delete_workout', { p_id: (await N.c.from('workout_checkins').select('id').eq('user_id', N.user.id).eq('local_date', yIso).single()).data.id })
  check('planned rest day keeps the streak (3 workout days)', (await rpc(N.c, 'current_streak_with_freezes', { p_user: N.user.id })) === 3)
  await N.c.from('profiles').update({ rest_days: [] }).eq('id', N.user.id)
  check('…and without the rest day the gap breaks it', (await rpc(N.c, 'current_streak_with_freezes', { p_user: N.user.id })) === 1)
}

// ---------------------------------------------------------------------------
console.log('\n— Squad pulse + nudges')
{
  const pulse = await rpc(M.c, 'squad_pulse', { p_squad: S })
  check('pulse lists every member (8 + founder), me first', pulse.length === 9 && pulse[0].is_me && pulse[0].user_id === M.user.id, String(pulse.length))
  check('trained today: M yes, R not yet', pulse.find((p) => p.user_id === M.user.id).trained_today && !pulse.find((p) => p.user_id === R.user.id).trained_today)
  check('outsider sees an empty pulse', (await rpc(O.c, 'squad_pulse', { p_squad: S })).length === 0)

  check('B nudges R', !(await rpcError(B.c, 'send_nudge', { p_to: R.user.id })))
  check('max 1 per pair per day', !!(await rpcError(B.c, 'send_nudge', { p_to: R.user.id })))
  check('C nudges R', !(await rpcError(C.c, 'send_nudge', { p_to: R.user.id, p_squad: S })))
  check('N nudges R', !(await rpcError(N.c, 'send_nudge', { p_to: R.user.id })))
  check('recipient cap: 3 nudges per day, the 4th is refused', !!(await rpcError(F.c, 'send_nudge', { p_to: R.user.id })))
  check('can’t nudge yourself', !!(await rpcError(M.c, 'send_nudge', { p_to: M.user.id })))
  check('can’t nudge someone who already trained today', !!(await rpcError(B.c, 'send_nudge', { p_to: M.user.id })))
  check('only squadmates can nudge', !!(await rpcError(O.c, 'send_nudge', { p_to: X.user.id })))
  check('nudging through a squad you’re not in is refused', !!(await rpcError(B.c, 'send_nudge', { p_to: X.user.id, p_squad: other.squadId })))
  const direct = await B.c.from('nudges').insert({ from_user: B.user.id, to_user: X.user.id, squad_id: S, nudge_date: todayIST() })
  check('RLS: nudges can’t be inserted directly', !!direct.error)

  const bp = await rpc(B.c, 'squad_pulse', { p_squad: S })
  check('pulse shows who I already nudged', bp.find((p) => p.user_id === R.user.id).nudged_by_me && !bp.find((p) => p.user_id === X.user.id).nudged_by_me)

  const unread = await rpc(R.c, 'unread_nudges')
  check('recipient sees 3 unread nudges with names', unread.length === 3 && unread.every((n) => n.display_name && n.squad_id === S), JSON.stringify(unread.map((n) => n.display_name)))
  check('RLS: sender sees only own sent nudges', (await B.c.from('nudges').select('*')).data.length === 1)
  check('RLS: bystander sees no nudges', (await F.c.from('nudges').select('*')).data.length === 0)
  check('RLS: outsider sees no nudges', (await O.c.from('nudges').select('*')).data.length === 0)
  check('someone else can’t dismiss my nudges', (await rpc(B.c, 'dismiss_nudges', { p_ids: unread.map((n) => n.id) })) === 0)
  check('dismiss one', (await rpc(R.c, 'dismiss_nudges', { p_ids: [unread[0].id] })) === 1 && (await rpc(R.c, 'unread_nudges')).length === 2)
  check('dismiss all', (await rpc(R.c, 'dismiss_nudges', {})) === 2 && (await rpc(R.c, 'unread_nudges')).length === 0)
}

// ---------------------------------------------------------------------------
console.log('\n— Squad weekly goal')
{
  const g = await rpc(M.c, 'squad_week_goal', { p_squad: S })
  check('members counted (8 + founder)', g.members === 9, JSON.stringify(g))
  check('workout target = weekly_workout_target × members', g.workout_target === 4 * 9)
  check('step target = weekly_step_target × members', Number(g.step_target) === 50000 * 9)
  check('workout days this week ≥ members who trained today (M, B, C, N)', g.workout_days >= 4)
  check('squad steps include M’s 10,000', Number(g.steps) >= 10000)
  check('outsider can’t read the squad goal', !!(await rpcError(O.c, 'squad_week_goal', { p_squad: S })))
}

// ---------------------------------------------------------------------------
console.log('\n— Access control')
{
  const anon = client()
  check('anon can’t call my_progression', !!(await rpcError(anon, 'my_progression')))
  check('anon can’t call daily_missions', !!(await rpcError(anon, 'daily_missions', {})))
  check('anon can’t send nudges', !!(await rpcError(anon, 'send_nudge', { p_to: R.user.id })))
  check('internal helpers are not exposed (_streak_walk)', !!(await rpcError(M.c, '_streak_walk', { p_user: F.user.id, p_until: todayIST() })))
  check('internal helpers are not exposed (_sync_missions)', !!(await rpcError(M.c, '_sync_missions', { p_user: F.user.id, p_date: todayIST() })))
  check('RLS: others’ mission claims are hidden', (await R.c.from('mission_claims').select('*').eq('user_id', M.user.id)).data.length === 0)
  const mc = await M.c.from('mission_claims').insert({ user_id: M.user.id, local_date: todayIST(), mission_key: 'hack', xp: 500 })
  check('RLS: mission claims can’t be inserted directly', !!mc.error)
  check('recovery_insight runs (null when nothing is due)', (await M.c.rpc('recovery_insight')).error === null)
}

done()
