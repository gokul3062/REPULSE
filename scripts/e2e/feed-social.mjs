// E2E: feed social layer (reactions, comments, comment likes, reports, paginated feed, workout detail).
// Run: node scripts/e2e/feed-social.mjs   (LOCAL Supabase only; needs migration 20260105000000_feed_social.sql)
import { randomBytes, randomUUID } from 'node:crypto'
import { check, client, done, founder, logWorkout, newMember, newSquad } from './lib.mjs'

const tag = randomBytes(2).toString('hex').toUpperCase()
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const failed = (res) => !!res.error

// --- Setup: squad A (alice, bob) and squad B (carol, an outsider to A) -------------------------------
const f = await founder()
const A = await newSquad(`FEED A ${tag}`)
const B = await newSquad(`FEED B ${tag}`)
const alice = await newMember('Alice', { squadId: A.squadId, admin: f })
const bob = await newMember('Bob', { squadId: A.squadId, admin: f })
const carol = await newMember('Carol', { squadId: B.squadId, admin: f })

const bench = (await alice.c.from('exercises').select('id').eq('name', 'Bench Press').is('created_by', null).single()).data
const custom = (await alice.c.from('exercises').insert({ name: `Secret Press ${tag}`, muscle_group: 'chest', equipment: 'none', tracking: 'weight_reps', created_by: alice.user.id }).select('id').single()).data
const W = await logWorkout(alice.c, alice.user.id, {
  exercises: [
    { exercise_id: bench.id, sets: [{ reps: 8, weight_kg: 60 }, { reps: 6, weight_kg: 70 }] },
    { exercise_id: custom.id, sets: [{ reps: 10, weight_kg: 20 }] },
  ],
})
check('setup: alice logged a workout', !!W)

// --- Reactions ---------------------------------------------------------------------------------------
check('reactions: squadmate adds 🔥', !failed(await bob.c.from('checkin_reactions').insert({ checkin_id: W, user_id: bob.user.id, emoji: '🔥' })))
check('reactions: squadmate adds a second emoji 💪', !failed(await bob.c.from('checkin_reactions').insert({ checkin_id: W, user_id: bob.user.id, emoji: '💪' })))
check('reactions: owner reacts to own workout', !failed(await alice.c.from('checkin_reactions').insert({ checkin_id: W, user_id: alice.user.id, emoji: '🔥' })))
check('reactions: duplicate is ignored with upsert', !failed(await bob.c.from('checkin_reactions').upsert({ checkin_id: W, user_id: bob.user.id, emoji: '🔥' }, { ignoreDuplicates: true })))
check('reactions: cannot react as someone else', failed(await bob.c.from('checkin_reactions').insert({ checkin_id: W, user_id: alice.user.id, emoji: '👏' })))
check('reactions: outsider cannot react', failed(await carol.c.from('checkin_reactions').insert({ checkin_id: W, user_id: carol.user.id, emoji: '🔥' })))
const carolReads = await carol.c.from('checkin_reactions').select('*').eq('checkin_id', W)
check('reactions: outsider reads nothing', !carolReads.error && carolReads.data.length === 0, JSON.stringify(carolReads))
const bobReads = await bob.c.from('checkin_reactions').select('emoji, user_id, profiles(display_name)').eq('checkin_id', W)
check('reactions: squadmate sees who reacted', bobReads.data?.length === 3 && bobReads.data.some((r) => r.profiles?.display_name === 'Alice'), JSON.stringify(bobReads))
await bob.c.from('checkin_reactions').delete().eq('checkin_id', W).eq('user_id', alice.user.id)
const aliceStill = await alice.c.from('checkin_reactions').select('emoji').eq('checkin_id', W).eq('user_id', alice.user.id)
check('reactions: cannot remove someone else’s reaction', aliceStill.data?.length === 1)
const upd = await bob.c.from('checkin_reactions').update({ emoji: '🏆' }).eq('checkin_id', W).eq('user_id', bob.user.id).select()
check('reactions: cannot rewrite a reaction', failed(upd) || upd.data.length === 0)
check('reactions: remove own', !failed(await bob.c.from('checkin_reactions').delete().eq('checkin_id', W).eq('user_id', bob.user.id).eq('emoji', '💪')))

// --- Comments ----------------------------------------------------------------------------------------
// Realtime: bob listens for new comments on W; carol (outsider) listens too and must get nothing.
const heard = { bob: [], carol: [] }
const subscribe = (who, c) =>
  new Promise((resolve) => {
    const ch = c
      .channel(`e2e-comments-${who}-${tag}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'checkin_comments', filter: `checkin_id=eq.${W}` }, (p) => heard[who].push(p.new))
      .subscribe((status) => status === 'SUBSCRIBED' && resolve(ch))
    setTimeout(() => resolve(ch), 8000)
  })
const chBob = await subscribe('bob', bob.c)
const chCarol = await subscribe('carol', carol.c)
await sleep(1000)

const c1 = await bob.c.from('checkin_comments').insert({ checkin_id: W, user_id: bob.user.id, body: 'Beast mode' }).select('id').single()
check('comments: squadmate posts', !failed(c1), c1.error?.message)
const c2 = await alice.c.from('checkin_comments').insert({ checkin_id: W, user_id: alice.user.id, body: 'Thanks!' }).select('id').single()
check('comments: owner posts', !failed(c2))
check('comments: outsider cannot post', failed(await carol.c.from('checkin_comments').insert({ checkin_id: W, user_id: carol.user.id, body: 'hi' })))
check('comments: cannot post as someone else', failed(await bob.c.from('checkin_comments').insert({ checkin_id: W, user_id: alice.user.id, body: 'fake' })))
check('comments: empty body rejected', failed(await bob.c.from('checkin_comments').insert({ checkin_id: W, user_id: bob.user.id, body: '   ' })))
check('comments: 501 chars rejected', failed(await bob.c.from('checkin_comments').insert({ checkin_id: W, user_id: bob.user.id, body: 'x'.repeat(501) })))
check('comments: 500 chars accepted', !failed(await bob.c.from('checkin_comments').insert({ checkin_id: W, user_id: bob.user.id, body: 'x'.repeat(500) })))
check('comments: cannot backdate or pre-delete', failed(await bob.c.from('checkin_comments').insert({ checkin_id: W, user_id: bob.user.id, body: 'old', created_at: '2020-01-01T00:00:00Z' })))
const carolComments = await carol.c.from('checkin_comments').select('*').eq('checkin_id', W)
check('comments: outsider reads nothing', !carolComments.error && carolComments.data.length === 0)
const bobComments = await bob.c.from('checkin_comments').select('id, body, profiles!checkin_comments_user_id_fkey(display_name, avatar_url), comment_likes(user_id)').eq('checkin_id', W).order('created_at')
check('comments: squadmate reads thread with authors', bobComments.data?.length === 3 && bobComments.data[1].profiles?.display_name === 'Alice', JSON.stringify(bobComments.error))

const edit = await bob.c.from('checkin_comments').update({ body: 'edited' }).eq('id', c2.data.id).select()
check('comments: cannot edit someone else’s comment', failed(edit) || edit.data.length === 0)
const editOwn = await bob.c.from('checkin_comments').update({ body: 'edited' }).eq('id', c1.data.id).select()
check('comments: no direct edits even on own comment', failed(editOwn) || editOwn.data.length === 0)
await bob.c.from('checkin_comments').delete().eq('id', c2.data.id)
check('comments: hard delete of others is blocked', (await alice.c.from('checkin_comments').select('id').eq('id', c2.data.id)).data?.length === 1)
check('comments: squadmate cannot delete others’ comment (RPC)', failed(await bob.c.rpc('delete_comment', { p_id: c2.data.id })))
check('comments: outsider cannot delete (RPC)', failed(await carol.c.rpc('delete_comment', { p_id: c1.data.id })))

// Realtime delivery
for (let i = 0; i < 20 && heard.bob.length < 2; i++) await sleep(250)
check('realtime: squadmate receives new comments live', heard.bob.some((r) => r.body === 'Thanks!'), `got ${heard.bob.length}`)
check('realtime: outsider receives nothing', heard.carol.length === 0, `got ${heard.carol.length}`)
await bob.c.removeChannel(chBob)
await carol.c.removeChannel(chCarol)

// --- Comment likes -----------------------------------------------------------------------------------
check('likes: squadmate likes a comment', !failed(await alice.c.from('comment_likes').insert({ comment_id: c1.data.id, user_id: alice.user.id })))
check('likes: cannot like twice', failed(await alice.c.from('comment_likes').insert({ comment_id: c1.data.id, user_id: alice.user.id })))
check('likes: outsider cannot like', failed(await carol.c.from('comment_likes').insert({ comment_id: c1.data.id, user_id: carol.user.id })))
check('likes: cannot like as someone else', failed(await bob.c.from('comment_likes').insert({ comment_id: c2.data.id, user_id: alice.user.id })))
await bob.c.from('comment_likes').delete().eq('comment_id', c1.data.id).eq('user_id', alice.user.id)
const likes = await bob.c.from('checkin_comments').select('id, comment_likes(user_id)').eq('id', c1.data.id).single()
check('likes: cannot remove someone else’s like; counts embed', likes.data?.comment_likes?.length === 1, JSON.stringify(likes))
check('likes: outsider sees no likes', (await carol.c.from('comment_likes').select('*').eq('comment_id', c1.data.id)).data?.length === 0)
check('likes: re-like via upsert (app path) is idempotent', !failed(await bob.c.from('comment_likes').upsert({ comment_id: c1.data.id, user_id: bob.user.id }, { onConflict: 'comment_id,user_id', ignoreDuplicates: true })) && !failed(await bob.c.from('comment_likes').upsert({ comment_id: c1.data.id, user_id: bob.user.id }, { onConflict: 'comment_id,user_id', ignoreDuplicates: true })))
check('likes: unlike own', !failed(await alice.c.from('comment_likes').delete().eq('comment_id', c1.data.id).eq('user_id', alice.user.id)))

// --- Soft delete of comments ---------------------------------------------------------------------------
const c3 = await bob.c.from('checkin_comments').insert({ checkin_id: W, user_id: bob.user.id, body: 'oops' }).select('id').single()
check('comments: author soft-deletes own (RPC)', !failed(await bob.c.rpc('delete_comment', { p_id: c3.data.id })))
check('comments: deleted comment hidden', (await alice.c.from('checkin_comments').select('id').eq('id', c3.data.id)).data?.length === 0)
check('comments: double delete reports not found', failed(await bob.c.rpc('delete_comment', { p_id: c3.data.id })))
check('comments: workout owner deletes a squadmate’s comment', !failed(await alice.c.rpc('delete_comment', { p_id: c1.data.id })))
check('comments: likes on deleted comment can’t be added', failed(await alice.c.from('comment_likes').insert({ comment_id: c1.data.id, user_id: alice.user.id })))

// --- Reports -----------------------------------------------------------------------------------------
check('reports: member files a report', !failed(await bob.c.from('reports').insert({ reporter_id: bob.user.id, target_type: 'workout', target_id: W, reason: 'Fake workout' })))
check('reports: any signed-in member can report', !failed(await carol.c.from('reports').insert({ reporter_id: carol.user.id, target_type: 'user', target_id: alice.user.id, reason: 'Spam' })))
check('reports: cannot report as someone else', failed(await bob.c.from('reports').insert({ reporter_id: alice.user.id, target_type: 'workout', target_id: W, reason: 'Spam' })))
check('reports: cannot pre-resolve', failed(await bob.c.from('reports').insert({ reporter_id: bob.user.id, target_type: 'workout', target_id: W, reason: 'Spam', status: 'resolved' })))
check('reports: invalid target type rejected', failed(await bob.c.from('reports').insert({ reporter_id: bob.user.id, target_type: 'squad', target_id: W, reason: 'Spam' })))
check('reports: empty reason rejected', failed(await bob.c.from('reports').insert({ reporter_id: bob.user.id, target_type: 'workout', target_id: W, reason: ' ' })))
const bobReports = await bob.c.from('reports').select('*')
check('reports: members cannot read reports (even their own)', !bobReports.error && bobReports.data.length === 0)
const bobResolve = await bob.c.from('reports').update({ status: 'resolved' }).eq('target_id', W).select()
check('reports: members cannot resolve', failed(bobResolve) || bobResolve.data.length === 0)
const adminReads = await f.c.from('reports').select('*').eq('target_id', W)
check('reports: platform admin reads the queue', adminReads.data?.length === 1 && adminReads.data[0].status === 'open', JSON.stringify(adminReads.error))
const resolved = await f.c.from('reports').update({ status: 'resolved', resolved_by: f.user.id, resolved_at: new Date().toISOString() }).eq('id', adminReads.data?.[0]?.id).select()
check('reports: platform admin resolves', resolved.data?.[0]?.status === 'resolved', JSON.stringify(resolved.error))

// --- Workout detail (exercises + sets + names, incl. custom exercise) ----------------------------------
const detail = await bob.c
  .from('workout_checkins')
  .select('*, profiles!workout_checkins_user_id_fkey(display_name, avatar_url), workout_exercises(id, position, notes, exercise_name, workout_sets(set_number, reps, weight_kg, duration_sec, distance_km))')
  .eq('id', W)
  .single()
const exs = (detail.data?.workout_exercises ?? []).sort((a, b) => a.position - b.position)
check('detail: squadmate sees exercises with names and sets', exs.length === 2 && exs[0].exercise_name === 'Bench Press' && exs[0].workout_sets.length === 2, JSON.stringify(detail.error ?? detail.data))
check('detail: custom exercise name visible to squadmate', exs[1]?.exercise_name === `Secret Press ${tag}`)
check('detail: author embedded (app query)', detail.data?.profiles?.display_name === 'Alice')
const bobPicker = await bob.c.from('exercises').select('id').eq('id', custom.id)
check('detail: custom exercise stays out of others’ picker', bobPicker.data?.length === 0)
const carolDetail = await carol.c.from('workout_checkins').select('id').eq('id', W)
check('detail: outsider cannot open the workout', carolDetail.data?.length === 0)
const leak = await carol.c.rpc('exercise_name', { we: { id: randomUUID(), exercise_id: custom.id } })
check('detail: exercise_name RPC does not leak private names', failed(leak) || leak.data == null)

// --- Feed page RPC -----------------------------------------------------------------------------------
const page = await bob.c.rpc('feed_page', { p_limit: 15 })
const item = page.data?.find((r) => r.id === W)
check('feed: squadmate sees the workout', !!item, JSON.stringify(page.error))
check('feed: reaction counts aggregated', item?.reactions?.find((r) => r.emoji === '🔥')?.count === 2, JSON.stringify(item?.reactions))
check('feed: my reactions listed', JSON.stringify(item?.my_reactions) === JSON.stringify(['🔥']), JSON.stringify(item?.my_reactions))
check('feed: comment count excludes deleted', item?.comment_count === 2, String(item?.comment_count))
check('feed: author name joined', item?.display_name === 'Alice')
check('feed: page size is capped at 15 by default', (await bob.c.rpc('feed_page', {})).data?.length <= 15)
const carolFeed = await carol.c.rpc('feed_page', { p_limit: 50 })
check('feed: outsider does not see the workout', !carolFeed.error && !carolFeed.data.some((r) => r.id === W))
check('feed: outsider cannot read another squad’s feed', (await carol.c.rpc('feed_page', { p_squad: A.squadId })).data?.length === 0)

// Pagination: three more workouts from bob, then walk the squad feed two at a time.
for (let i = 0; i < 3; i++) await logWorkout(bob.c, bob.user.id)
const seen = []
let cursor = null
for (let i = 0; i < 100; i++) {
  const res = await alice.c.rpc('feed_page', { p_squad: A.squadId, p_limit: 2, p_before: cursor?.created_at ?? null, p_before_id: cursor?.id ?? null })
  if (res.error || res.data.length === 0) break
  seen.push(...res.data.map((r) => r.id))
  cursor = res.data[res.data.length - 1]
}
// The founder is in every test squad and may have seeded workouts, so compare against one big page instead of a fixed count.
const all = ((await alice.c.rpc('feed_page', { p_squad: A.squadId, p_limit: 50 })).data ?? []).map((r) => r.id)
check('feed: squad feed paginates without gaps or duplicates', seen.length >= 4 && new Set(seen).size === seen.length && JSON.stringify(seen) === JSON.stringify(all), `${seen.length} paged vs ${all.length}`)
check('feed: squad feed is newest-first and ends with the first workout', seen[3] === W)
const sorted = await alice.c.rpc('feed_page', { p_squad: A.squadId, p_limit: 15 })
check('feed: squad filter only returns squad members', sorted.data?.every((r) => [alice.user.id, bob.user.id, f.user.id].includes(r.user_id)))

// --- Deleted workouts lock social actions --------------------------------------------------------------
const W2 = await logWorkout(alice.c, alice.user.id)
await bob.c.from('checkin_comments').insert({ checkin_id: W2, user_id: bob.user.id, body: 'nice' })
check('deleted workout: owner soft-deletes', !failed(await alice.c.rpc('delete_workout', { p_id: W2 })))
check('deleted workout: no new reactions', failed(await bob.c.from('checkin_reactions').insert({ checkin_id: W2, user_id: bob.user.id, emoji: '🔥' })))
check('deleted workout: no new comments', failed(await bob.c.from('checkin_comments').insert({ checkin_id: W2, user_id: bob.user.id, body: 'hello?' })))
check('deleted workout: comments hidden', (await bob.c.from('checkin_comments').select('id').eq('checkin_id', W2)).data?.length === 0)
check('deleted workout: not in feed', !(await bob.c.rpc('feed_page', { p_limit: 50 })).data?.some((r) => r.id === W2))

// --- Anonymous access ----------------------------------------------------------------------------------
const anon = client()
check('anon: cannot call feed_page', failed(await anon.rpc('feed_page', {})))
check('anon: cannot file reports', failed(await anon.from('reports').insert({ reporter_id: bob.user.id, target_type: 'workout', target_id: W, reason: 'x' })))

done()
process.exit(0)
