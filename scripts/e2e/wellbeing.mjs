// Fair play & wellbeing e2e (local Supabase only): effort leaderboard + goal floor, breaks (streak protection,
// hidden from rankings, nudge refusal, squad goal), hide_rank, per-field privacy, mute/block, kind-only squads, isolation.
// Run: node scripts/e2e/wellbeing.mjs
import { execSync } from 'node:child_process'
import { check, client, done, JPEG, logWorkout, newMember, newSquad } from './lib.mjs'

const TZ = 'Asia/Kolkata'
const DAY = 86_400_000
const dayIST = (ago = 0) => new Date(Date.now() - ago * DAY).toLocaleDateString('en-CA', { timeZone: TZ })
/** A workout that ended `daysAgo` days ago (server derives the local date from ended_at). */
const ago = (daysAgo, minutes = 40) => {
  const ended = new Date(Date.now() - daysAgo * DAY - 60_000)
  return { started_at: new Date(ended.getTime() - minutes * 60_000).toISOString(), ended_at: ended.toISOString() }
}
/** Test-only setup through the local DB (back-dated breaks can't be created through the API, by design). */
const sql = (q) => execSync('docker exec -i supabase_db_repulse psql -U postgres -d postgres -v ON_ERROR_STOP=1 -q -t -A', { input: q, encoding: 'utf8' })
const pastBreak = (userId, fromAgo, toAgo) =>
  sql(`insert into public.wellbeing_pauses (user_id, starts_on, ends_on, reason) values ('${userId}', '${dayIST(fromAgo)}', '${dayIST(toAgo)}', 'sick');`)

async function rpc(c, fn, args) {
  const { data, error } = await c.rpc(fn, args)
  if (error) throw new Error(`${fn}: ${error.message}`)
  return data
}
async function rpcError(c, fn, args) {
  const { error } = await c.rpc(fn, args)
  return error?.message ?? null
}
async function steps(m, total, days = 7) {
  const rows = Array.from({ length: days }, (_, i) => ({ user_id: m.user.id, log_date: dayIST(i), steps: Math.round(total / days), source: 'manual' }))
  const { error } = await m.c.from('step_logs').upsert(rows)
  if (error) throw error
}

// ---------------------------------------------------------------------------
console.log('Setting up an isolated squad + members…')
const tag = Math.random().toString(36).slice(2, 6).toUpperCase()
const sq = await newSquad(`WELL ${tag}`)
const S = sq.squadId
const join = async (name, goals = {}, opts = {}) => {
  const m = await newMember(name, { squadId: opts.squadId ?? S, admin: opts.admin ?? sq })
  const { error } = await m.c.from('profiles').update({ rest_days: [], timezone: TZ, daily_step_goal: 10000, workout_days_per_week: 4, ...goals }).eq('id', m.user.id)
  if (error) throw error
  return m
}
const A = await join('Ava')                                                     // exactly on goal
const L = await join('Lou', { workout_days_per_week: 1, daily_step_goal: 1000 }) // tiny goals (gaming attempt)
const H = await join('Hal', { workout_days_per_week: 3 })                       // way over goal
const P = await join('Pia')                                                     // past break (streak protection)
const Q = await join('Quin')                                                    // takes a break through the API
const K = await join('Kit')                                                     // hides rank
const W = await join('Wren')                                                    // privacy
const V = await join('Vic')                                                     // squadmate viewer
const T = await join('Tess')                                                    // mutes / blocks U
const U = await join('Uma')
const other = await newSquad(`WELL OUT ${tag}`)
const O = await newMember('Ola', { squadId: other.squadId, admin: other })

const from = dayIST(6)
const to = dayIST(0)
const effort = async (m, f = from, t = to) => rpc(m.c, 'squad_leaderboard_effort', { p_squad: S, p_from: f, p_to: t })
const totals = async (m, f = from, t = to) => rpc(m.c, 'squad_leaderboard', { p_squad: S, p_from: f, p_to: t })
const row = (rows, m) => rows.find((r) => r.user_id === m.user.id)

// ---------------------------------------------------------------------------
console.log('\n— Effort leaderboard')
{
  for (const d of [0, 1, 2, 3]) await logWorkout(A.c, A.user.id, ago(d))
  await steps(A, 70_000)
  await logWorkout(L.c, L.user.id, ago(0))
  await steps(L, 7_000)
  for (const d of [0, 1, 2, 3, 4, 5]) await logWorkout(H.c, H.user.id, ago(d))
  await steps(H, 210_000)

  const rows = await effort(V)
  const a = row(rows, A)
  check('on-goal member: 4/4 workout days = 100%', a?.workout_pct === 100 && a?.workout_days === 4 && Number(a?.workout_target) === 4, JSON.stringify(a))
  check('on-goal member: 70k / (10k × 7) steps = 100%', a?.steps_pct === 100 && Number(a?.step_target) === 70_000, JSON.stringify(a))
  check('combined score = mean of both = 100', a?.score === 100)
  const l = row(rows, L)
  check('goal floor: weekly goal 1 is scored as 3 → 1 day = 33%', l?.workout_goal === 3 && l?.workout_pct === 33, JSON.stringify(l))
  check('goal floor: 1,000 step goal is scored as 5,000/day → 7k = 20%', l?.step_goal === 5000 && l?.steps_pct === 20, JSON.stringify(l))
  check('gaming with a tiny goal doesn’t win (score 27, not 100)', l?.score === 27, String(l?.score))
  const h = row(rows, H)
  check('over-achiever capped at 150% per part', h?.workout_pct === 150 && h?.steps_pct === 150 && h?.score === 150, JSON.stringify(h))
  check('effort order: Hal (150) › Ava (100) › Lou', h?.effort_rank === 1 && a?.effort_rank === 2 && l?.effort_rank > a?.effort_rank, `${h?.effort_rank} ${a?.effort_rank} ${l?.effort_rank}`)
  check('raw totals ranks come along (Hal most steps)', h?.steps_rank === 1 && h?.workouts_rank === 1)
  check('ties share a rank (0% members)', new Set(rows.filter((r) => r.score === 0).map((r) => r.effort_rank)).size <= 1)
  check('is_me flags only the caller', rows.filter((r) => r.is_me).length === 1 && row(rows, V)?.is_me)

  const month = await effort(V, dayIST(29), to)
  const am = row(month, A)
  check('30-day range scales the workout target (goal × 30/7)', Number(am?.workout_target) === Math.round(4 * 30 / 7 * 10) / 10 && am?.workout_pct === Math.round(400 / (4 * 30 / 7)), JSON.stringify(am))
  check('invalid range refused', !!(await rpcError(V.c, 'squad_leaderboard_effort', { p_squad: S, p_from: to, p_to: from })))
}

// ---------------------------------------------------------------------------
console.log('\n— Breaks protect streaks')
{
  // Pia: trained 5, 4, 3 days ago, on a break 2..1 days ago, trains today → streak 4
  for (const d of [5, 4, 3]) await logWorkout(P.c, P.user.id, ago(d))
  let s = await rpc(P.c, 'streak_status')
  check('without a break, two missed days break the streak', s.streak === 0, JSON.stringify(s))
  pastBreak(P.user.id, 2, 1)
  s = await rpc(P.c, 'streak_status')
  check('break days bridge the streak like rest days (3)', s.streak === 3, JSON.stringify(s))
  check('a paused yesterday is not a "missed" day (nothing to freeze)', s.can_freeze === false && s.saveable_streak === 0)
  check('paused_today is false after the break ended', s.paused_today === false)
  await logWorkout(P.c, P.user.id, ago(0))
  check('current_streak_with_freezes = 4 after training today', (await rpc(P.c, 'current_streak_with_freezes', { p_user: P.user.id })) === 4)
  check('squadmate sees the same protected streak', (await rpc(V.c, 'current_streak_with_freezes', { p_user: P.user.id })) === 4)
  const st = (await P.c.rpc('streak_stats', { p_user: P.user.id }).single()).data
  check('streak_stats rest-aware current treats break days as rest (4)', st?.rest_aware_current === 4 && st?.current === 1, JSON.stringify(st))
  const eff = row(await effort(V), P)
  check('past break days shrink the effort targets (5 active days)', eff && Number(eff.step_target) === 50_000 && Number(eff.workout_target) === Math.round(4 * 5 / 7 * 10) / 10, JSON.stringify(eff))
}

// ---------------------------------------------------------------------------
console.log('\n— Taking a break (API)')
{
  check('break length must be 1–30 days', !!(await rpcError(Q.c, 'start_break', { p_days: 31 })))
  check('reason must be valid', !!(await rpcError(Q.c, 'start_break', { p_days: 3, p_reason: 'bored' })))
  const w = await rpc(Q.c, 'start_break', { p_days: 3, p_reason: 'injury', p_note: 'tweaked knee' })
  check('start a 3-day break', w.paused === true && w.pause.reason === 'injury' && w.pause.days_left === 3 && w.pause.starts_on === dayIST(0), JSON.stringify(w))
  check('changing it keeps one break (open-ended now)', (await rpc(Q.c, 'start_break', { p_days: null, p_reason: 'injury' })).pause.ends_on === null && (await Q.c.from('wellbeing_pauses').select('id')).data.length === 1)

  check('paused member left out of the totals board (for others)', !row(await totals(V), Q))
  check('…and for themselves (no rank gap while on a break)', !row(await totals(Q), Q))
  check('paused member left out of the effort board', !row(await effort(V), Q) && !row(await effort(Q), Q))
  const pulse = await rpc(V.c, 'squad_pulse', { p_squad: S })
  check('squad pulse shows paused = true (others false)', pulse.find((p) => p.user_id === Q.user.id)?.paused === true && pulse.find((p) => p.user_id === A.user.id)?.paused === false)
  check('squad pulse keeps its columns + paused', ['user_id', 'display_name', 'avatar_url', 'trained_today', 'nudged_by_me', 'is_me', 'paused'].every((k) => k in pulse[0]))
  const msg = await rpcError(V.c, 'send_nudge', { p_to: Q.user.id })
  check('nudging someone on a break is refused kindly', !!msg && /break/i.test(msg), msg)
  const g = await rpc(V.c, 'squad_week_goal', { p_squad: S })
  const all = (await V.c.from('squad_members').select('user_id').eq('squad_id', S)).data.length
  check('squad goal excludes members on a break', g.members === all - 1 && g.on_break === 1 && g.workout_target === 4 * (all - 1), JSON.stringify(g))

  check('RLS: squadmates can’t read my breaks', (await V.c.from('wellbeing_pauses').select('*').eq('user_id', Q.user.id)).data.length === 0)
  const ins = await V.c.from('wellbeing_pauses').insert({ user_id: V.user.id, starts_on: dayIST(10), ends_on: dayIST(1), reason: 'sick' })
  check('RLS: breaks can’t be inserted directly (no back-dating)', !!ins.error)

  const e = await rpc(Q.c, 'end_break')
  check('end break anytime: a break started today is removed', e.paused === false && (await Q.c.from('wellbeing_pauses').select('id')).data.length === 0)
  check('back on the boards after the break', !!row(await totals(V), Q) && !!row(await effort(V), Q))
  check('nudges work again', !(await rpcError(V.c, 'send_nudge', { p_to: Q.user.id })))
}

// ---------------------------------------------------------------------------
console.log('\n— Hide my rank')
{
  await logWorkout(K.c, K.user.id, ago(0))
  const u = await K.c.from('profiles').update({ hide_rank: true }).eq('id', K.user.id)
  check('member can hide their rank', !u.error, u.error?.message)
  const others = await effort(V)
  const hidden = others.filter((r) => r.hidden)
  check('others see one "Hidden" row', hidden.length === 1 && hidden[0].display_name === 'Hidden' && hidden[0].user_id === null, JSON.stringify(hidden))
  check('hidden row has no numbers and no position', hidden[0].score === null && hidden[0].steps === null && hidden[0].workout_days === null && hidden[0].effort_rank === null && hidden[0].steps_rank === null)
  check('hidden rows sort last', others[others.length - 1].hidden === true)
  const mine = row(await effort(K), K)
  check('they still see their own position privately', !!mine && mine.hidden === false && mine.effort_rank >= 1 && mine.workout_days === 1, JSON.stringify(mine))
  check('totals board: hidden for others, visible to self', !row(await totals(V), K) && !!row(await totals(K), K))
  const g = await rpc(V.c, 'squad_week_goal', { p_squad: S })
  const all = (await V.c.from('squad_members').select('user_id').eq('squad_id', S)).data.length
  check('hidden members still count toward the squad goal', g.members === all, JSON.stringify(g))
}

// ---------------------------------------------------------------------------
console.log('\n— Per-field privacy')
{
  const me = await rpc(W.c, 'my_wellbeing')
  check('defaults: weight + measurements private, photos + PRs squad', me.privacy.weight === 'private' && me.privacy.measurements === 'private' && me.privacy.photos === 'squad' && me.privacy.prs === 'squad', JSON.stringify(me.privacy))

  await W.c.from('body_metrics').insert({ user_id: W.user.id, measured_on: dayIST(1), weight_kg: 70 })
  const cat = (await W.c.from('measurement_categories').insert({ user_id: W.user.id, name: 'Waist', unit: 'cm' }).select('id').single()).data
  await W.c.from('measurements').insert({ user_id: W.user.id, category_id: cat.id, measured_on: dayIST(1), value: 80 })
  const ex = (await W.c.from('exercises').select('id').eq('name', 'Bench Press').single()).data
  await logWorkout(W.c, W.user.id, { ...ago(1), exercises: [{ exercise_id: ex.id, sets: [{ reps: 5, weight_kg: 60 }] }] })
  const photo = (await W.c.from('workout_checkins').select('photo_path').eq('user_id', W.user.id).limit(1).single()).data.photo_path

  const weightRows = async (m) => (await m.c.from('body_metrics').select('id').eq('user_id', W.user.id)).data?.length ?? 0
  const measRows = async (m) => (await m.c.from('measurements').select('id').eq('user_id', W.user.id)).data?.length ?? 0
  const catRows = async (m) => (await m.c.from('measurement_categories').select('id').eq('user_id', W.user.id)).data?.length ?? 0
  const prRows = async (m) => (await rpc(m.c, 'personal_records', { p_user: W.user.id })).length
  const trendRows = async (m) => (await rpc(m.c, 'e1rm_trend', { p_user: W.user.id, p_exercise: ex.id })).length
  const canSign = async (m) => !!(await m.c.storage.from('checkin-photos').createSignedUrl(photo, 60)).data?.signedUrl

  check('private weight: squadmate sees none, owner sees it', (await weightRows(V)) === 0 && (await weightRows(W)) === 1)
  check('private measurements: squadmate sees none (values + categories)', (await measRows(V)) === 0 && (await catRows(V)) === 0)
  check('PRs shared by default (squadmate sees them)', (await prRows(V)) === 1 && (await trendRows(V)) === 1)
  check('photos shared by default (squadmate can open)', await canSign(V))

  let r = await W.c.from('profiles').update({ privacy: { weight: 'squad', measurements: 'squad', photos: 'private', prs: 'private' } }).eq('id', W.user.id)
  check('member updates their privacy', !r.error, r.error?.message)
  check('weight shared → squadmate reads it', (await weightRows(V)) === 1)
  check('measurements shared → squadmate reads values + categories', (await measRows(V)) === 1 && (await catRows(V)) === 1)
  check('…but an outsider still sees nothing', (await weightRows(O)) === 0 && (await measRows(O)) === 0)
  check('PRs private → squadmate gets no rows (owner still does)', (await prRows(V)) === 0 && (await trendRows(V)) === 0 && (await prRows(W)) === 1)
  check('photos private → squadmate can’t open them (owner can)', !(await canSign(V)) && (await canSign(W)))
  check('squadmates still can’t write my weight', !!(await V.c.from('body_metrics').insert({ user_id: W.user.id, measured_on: dayIST(0), weight_kg: 99 })).error)

  r = await W.c.from('profiles').update({ privacy: { weight: 'public' } }).eq('id', W.user.id)
  check('invalid privacy level rejected', !!r.error)
  r = await W.c.from('profiles').update({ privacy: { location: 'squad' } }).eq('id', W.user.id)
  check('unknown privacy field rejected', !!r.error)
  r = await V.c.from('profiles').update({ privacy: { weight: 'squad' } }).eq('id', W.user.id).select('id')
  check('can’t change someone else’s privacy', (r.data ?? []).length === 0)
}

// ---------------------------------------------------------------------------
console.log('\n— Mute & block')
{
  const uPost = await logWorkout(U.c, U.user.id, ago(1))
  const tPost = await logWorkout(T.c, T.user.id, ago(1)) // T hasn't trained today, so she can be nudged
  const feedIds = async (m) => (await rpc(m.c, 'feed_page', { p_squad: S, p_limit: 50 })).map((x) => x.id)
  const comment = await U.c.from('checkin_comments').insert({ checkin_id: tPost, user_id: U.user.id, body: 'nice one' })
  check('U comments on T’s workout', !comment.error, comment.error?.message)
  check('before muting, T sees U’s post', (await feedIds(T)).includes(uPost))

  await rpc(T.c, 'set_block', { p_user: U.user.id, p_kind: 'mute' })
  check('mute hides their posts from my feed', !(await feedIds(T)).includes(uPost))
  check('mute hides their comments from me', (await T.c.from('checkin_comments').select('id').eq('checkin_id', tPost)).data.length === 0)
  const tRow = (await rpc(T.c, 'feed_page', { p_squad: S, p_limit: 50 })).find((x) => x.id === tPost)
  check('comment_count excludes muted people', tRow?.comment_count === 0, JSON.stringify(tRow?.comment_count))
  check('others still see U’s post + comment', (await feedIds(V)).includes(uPost) && (await V.c.from('checkin_comments').select('id').eq('checkin_id', tPost)).data.length === 1)
  check('mute alone still allows their reactions', !(await U.c.from('checkin_reactions').insert({ checkin_id: tPost, user_id: U.user.id, emoji: '🔥' })).error)
  check('the muted person isn’t told (can still nudge)', !(await rpcError(U.c, 'send_nudge', { p_to: T.user.id })))

  await rpc(T.c, 'set_block', { p_user: U.user.id, p_kind: 'block' })
  check('block takes back their reactions on my posts', (await T.c.from('checkin_reactions').select('user_id').eq('checkin_id', tPost).eq('user_id', U.user.id)).data.length === 0)
  check('blocked: can’t react to my workouts', !!(await U.c.from('checkin_reactions').insert({ checkin_id: tPost, user_id: U.user.id, emoji: '💪' })).error)
  check('blocked: can’t comment on my workouts', !!(await U.c.from('checkin_comments').insert({ checkin_id: tPost, user_id: U.user.id, body: 'hey' })).error)
  const nm = await rpcError(U.c, 'send_nudge', { p_to: T.user.id, p_squad: S })
  check('blocked: can’t nudge me', !!nm && !/already/i.test(nm), nm)
  check('blocked person’s earlier nudge is hidden from me', (await rpc(T.c, 'unread_nudges')).every((n) => n.from_user !== U.user.id))
  check('I can still react to their posts (block is one-way)', !(await T.c.from('checkin_reactions').insert({ checkin_id: uPost, user_id: T.user.id, emoji: '👏' })).error)
  const list = await rpc(T.c, 'my_blocks')
  check('my_blocks lists them with a name', list.length === 1 && list[0].user_id === U.user.id && list[0].kind === 'block' && list[0].display_name === 'Uma', JSON.stringify(list))
  check('RLS: others can’t see my blocks', (await U.c.from('user_blocks').select('*')).data.length === 0)
  check('RLS: blocks can’t be inserted directly', !!(await V.c.from('user_blocks').insert({ blocker: V.user.id, blocked: U.user.id, kind: 'mute' })).error)
  check('can’t block yourself', !!(await rpcError(T.c, 'set_block', { p_user: T.user.id, p_kind: 'block' })))
  check('kind must be mute or block', !!(await rpcError(T.c, 'set_block', { p_user: U.user.id, p_kind: 'ban' })))

  await rpc(T.c, 'remove_block', { p_user: U.user.id })
  check('unblock: reactions allowed again', !(await U.c.from('checkin_reactions').insert({ checkin_id: tPost, user_id: U.user.id, emoji: '💪' })).error)
  check('unblock: their posts are back in my feed', (await feedIds(T)).includes(uPost))
}

// ---------------------------------------------------------------------------
console.log('\n— Kind-only squads')
{
  const ks = await newSquad(`KIND ${tag}`)
  const KA = await join('Kai', {}, { squadId: ks.squadId, admin: ks })
  const KB = await join('Kim', {}, { squadId: ks.squadId, admin: ks })
  const post = await logWorkout(KB.c, KB.user.id, ago(0))
  check('normal squad: any emoji is fine', !(await KA.c.from('checkin_reactions').insert({ checkin_id: post, user_id: KA.user.id, emoji: '😤' })).error)
  await KA.c.from('checkin_reactions').delete().eq('checkin_id', post).eq('user_id', KA.user.id)

  const nonAdmin = await KA.c.from('squads').update({ kind_mode: true }).eq('id', ks.squadId).select('id')
  check('only squad admins can switch kind mode', (nonAdmin.data ?? []).length === 0)
  const admin = await ks.c.from('squads').update({ kind_mode: true, no_body_photos: true }).eq('id', ks.squadId).select('kind_mode, no_body_photos').single()
  check('admin turns on kind mode + no-body-photos notice', admin.data?.kind_mode === true && admin.data?.no_body_photos === true, admin.error?.message)

  check('kind mode: non-positive emoji refused', !!(await KA.c.from('checkin_reactions').insert({ checkin_id: post, user_id: KA.user.id, emoji: '😤' })).error)
  check('kind mode: arbitrary emoji refused', !!(await KA.c.from('checkin_reactions').insert({ checkin_id: post, user_id: KA.user.id, emoji: '💩' })).error)
  check('kind mode: positive emoji allowed', !(await KA.c.from('checkin_reactions').insert({ checkin_id: post, user_id: KA.user.id, emoji: '🔥' })).error)
  const set = await rpc(KA.c, 'kind_reactions')
  check('allowed set is exposed for the picker', Array.isArray(set) && set.includes('🔥') && !set.includes('😤'))
  check('kind mode doesn’t leak into other squads', !(await V.c.from('checkin_reactions').insert({ checkin_id: (await logWorkout(A.c, A.user.id, ago(2))), user_id: V.user.id, emoji: '😤' })).error)
}

// ---------------------------------------------------------------------------
console.log('\n— Hall of fame (weekly champions)')
{
  const cs = await newSquad(`HALL ${tag}`)
  const C1 = await join('Cora', {}, { squadId: cs.squadId, admin: cs })
  const C2 = await join('Cy', {}, { squadId: cs.squadId, admin: cs })
  // last completed Mon–Sun week in IST
  const todayUtc = new Date(`${dayIST(0)}T00:00:00Z`)
  const mondayAgo = (todayUtc.getUTCDay() + 6) % 7 // days since this Monday
  const lastWeek = Array.from({ length: 7 }, (_, i) => mondayAgo + 7 - i) // "days ago" for Mon…Sun of last week
  const weekStart = dayIST(lastWeek[0])
  const at = (daysAgo) => {
    const ended = new Date(`${dayIST(daysAgo)}T12:00:00+05:30`)
    return { started_at: new Date(ended.getTime() - 40 * 60_000).toISOString(), ended_at: ended.toISOString() }
  }
  for (const d of lastWeek) await logWorkout(C1.c, C1.user.id, at(d)) // 7 workout days
  for (const d of lastWeek.slice(0, 2)) await logWorkout(C2.c, C2.user.id, at(d))
  let r = await C1.c.from('step_logs').upsert(lastWeek.map((d) => ({ user_id: C1.user.id, log_date: dayIST(d), steps: 100_000, source: 'manual' })))
  if (r.error) throw r.error
  r = await C2.c.from('step_logs').upsert(lastWeek.map((d) => ({ user_id: C2.user.id, log_date: dayIST(d), steps: 190_000, source: 'manual' })))
  if (r.error) throw r.error

  const champs = async (m, weeks) => rpc(m.c, 'squad_weekly_champions', { p_squad: cs.squadId, ...(weeks ? { p_weeks: weeks } : {}) })
  let rows = await champs(C1)
  check('8 completed weeks by default, newest first', rows.length === 8 && rows[0].week_start === weekStart && rows[0].week_end === dayIST(lastWeek[6]) && rows[1].week_start < rows[0].week_start, JSON.stringify(rows[0]))
  check('steps champion = Cy (1.33M steps)', rows[0].steps_user_id === C2.user.id && Number(rows[0].steps) === 1_330_000 && rows[0].steps_name === 'Cy', JSON.stringify(rows[0]))
  check('workouts champion = Cora (7 days)', rows[0].workouts_user_id === C1.user.id && rows[0].workout_days === 7, JSON.stringify(rows[0]))
  check('p_weeks limits the history', (await champs(C1, 3)).length === 3)
  check('the current (unfinished) week is not included', rows.every((x) => x.week_end < dayIST(0)))

  await C2.c.from('profiles').update({ hide_rank: true }).eq('id', C2.user.id)
  rows = await champs(C1)
  check('hide_rank: hidden member never shown as champion', rows[0].steps_user_id !== C2.user.id && rows.every((x) => x.steps_user_id !== C2.user.id && x.workouts_user_id !== C2.user.id), JSON.stringify(rows[0]))
  check('…next best takes the steps title (Cora)', rows[0].steps_user_id === C1.user.id, JSON.stringify(rows[0]))
  await C2.c.from('profiles').update({ hide_rank: false }).eq('id', C2.user.id)

  pastBreak(C1.user.id, lastWeek[3], lastWeek[3])
  rows = await champs(C2)
  check('a member on a break that week sits it out', rows[0].workouts_user_id !== C1.user.id && rows[0].steps_user_id === C2.user.id, JSON.stringify(rows[0]))
  check('outsider gets no champions', (await rpc(O.c, 'squad_weekly_champions', { p_squad: cs.squadId })).length === 0)
}

// ---------------------------------------------------------------------------
console.log('\n— Isolation & access')
{
  check('outsider gets an empty effort board', (await effort(O)).length === 0)
  check('outsider gets an empty totals board', (await totals(O)).length === 0)
  check('outsider can’t read PRs of a squad member', (await rpc(O.c, 'personal_records', { p_user: A.user.id })).length === 0)
  const anon = client()
  check('anon can’t start a break', !!(await rpcError(anon, 'start_break', { p_days: 1 })))
  check('anon can’t read the effort board', !!(await rpcError(anon, 'squad_leaderboard_effort', { p_squad: S, p_from: from, p_to: to })))
  check('anon can’t block', !!(await rpcError(anon, 'set_block', { p_user: A.user.id, p_kind: 'mute' })))
  check('internal helper _paused_on is not exposed', !!(await rpcError(A.c, '_paused_on', { p_user: Q.user.id, p_date: to })))
  check('internal helper _privacy_level is not exposed', !!(await rpcError(A.c, '_privacy_level', { p_user: W.user.id, p_field: 'weight' })))
  const up = await O.c.storage.from('checkin-photos').upload(`${O.user.id}/w-${tag}.jpg`, JPEG, { contentType: 'image/jpeg' })
  check('outsider can still upload to their own folder', !up.error, up.error?.message)
}

done()
