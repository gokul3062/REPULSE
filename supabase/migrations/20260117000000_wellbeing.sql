-- REPULSE migration: Fair play & wellbeing (module P).
--   1. Effort-normalised leaderboard: squad_leaderboard_effort() scores each member against their OWN weekly goals,
--      with a minimum goal floor (3 workout days / week, 5,000 steps / day) so a low goal can't be gamed.
--   2. Sick / injury pause: wellbeing_pauses + start_break() / end_break() / my_wellbeing(). While paused a member's
--      streak is protected (paused days count like planned rest days), they're hidden from both leaderboards and the
--      rank gap, nobody can nudge them, and the squad goal doesn't count them. Squad pulse gains a `paused` flag.
--   3. Ranking opt-out: profiles.hide_rank. Hidden members still count toward the squad goal; others see "Hidden"
--      without a position; they still see their own position privately.
--   4. Per-field privacy: profiles.privacy {weight, measurements, photos, prs: private|squad}. Weight and measurements
--      default to private; photos and PRs default to squad. Enforced in RLS (body_metrics, measurements, storage)
--      and in personal_records() / e1rm_trend() (which keep session_pro's warm-up exclusion and RIR-aware e1RM).
--   5. Block & mute: user_blocks. Mute hides their posts + comments from my feed; block also stops their nudges,
--      reactions and comments to me.
--   6. Kind-only squads: squads.kind_mode (positive reactions only) and squads.no_body_photos (a posting notice).
--   7. Hall of fame: squad_weekly_champions() (weekly steps + workouts champions; respects hide_rank and breaks).
--
-- Replaced functions keep their signatures and return shapes. squad_pulse gains one trailing column (paused), which
-- needs a drop + create. jsonb results only gain keys.

begin;

-- =====================================================================
-- Columns
-- =====================================================================

alter table public.profiles
  add column if not exists hide_rank boolean not null default false,
  add column if not exists privacy   jsonb   not null default '{}'::jsonb;

alter table public.profiles drop constraint if exists profiles_privacy_shape;
alter table public.profiles add constraint profiles_privacy_shape check (
  jsonb_typeof(privacy) = 'object'
  and (privacy - array['weight', 'measurements', 'photos', 'prs']) = '{}'::jsonb
  and coalesce(privacy ->> 'weight', 'private')       in ('private', 'squad')
  and coalesce(privacy ->> 'measurements', 'private') in ('private', 'squad')
  and coalesce(privacy ->> 'photos', 'squad')         in ('private', 'squad')
  and coalesce(privacy ->> 'prs', 'squad')            in ('private', 'squad')
);

alter table public.squads
  add column if not exists kind_mode      boolean not null default false,
  add column if not exists no_body_photos boolean not null default false;

-- =====================================================================
-- Tables
-- =====================================================================

-- A break (sick, injured, life, travel). ends_on null = open-ended. Written only by start_break() / end_break().
create table if not exists public.wellbeing_pauses (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  starts_on   date not null,
  ends_on     date,
  reason      text not null check (reason in ('sick', 'injury', 'life', 'travel')),
  note        text check (char_length(note) <= 280),
  created_at  timestamptz not null default now(),
  check (ends_on is null or ends_on >= starts_on)
);
create index if not exists wellbeing_pauses_user_idx on public.wellbeing_pauses (user_id, starts_on desc);

-- Mute (hide their posts + comments from me) or block (mute + they can't nudge, react or comment on my posts).
create table if not exists public.user_blocks (
  blocker     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked     uuid not null references public.profiles (id) on delete cascade,
  kind        text not null check (kind in ('mute', 'block')),
  created_at  timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
create index if not exists user_blocks_blocked_idx on public.user_blocks (blocked);

alter table public.wellbeing_pauses enable row level security;
alter table public.user_blocks      enable row level security;

drop policy if exists "wellbeing_pauses: read own" on public.wellbeing_pauses;
create policy "wellbeing_pauses: read own" on public.wellbeing_pauses
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "user_blocks: read own" on public.user_blocks;
create policy "user_blocks: read own" on public.user_blocks
  for select to authenticated using (blocker = auth.uid());

-- Writes only through the RPCs below.
revoke all on public.wellbeing_pauses, public.user_blocks from anon, authenticated;
grant select on public.wellbeing_pauses, public.user_blocks to authenticated;

-- =====================================================================
-- Helpers
-- =====================================================================

-- Is the member on a break on this (their local) day?
create or replace function public._paused_on(p_user uuid, p_date date)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.wellbeing_pauses w
    where w.user_id = p_user and p_date >= w.starts_on and (w.ends_on is null or p_date <= w.ends_on)
  );
$$;

-- On a break today (in their own timezone)?
create or replace function public._paused_now(p_user uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select public._paused_on(p_user, public._user_today(p_user));
$$;

-- Effective privacy level of one field, defaults filled in.
create or replace function public._privacy_level(p_user uuid, p_field text)
returns text
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select p.privacy ->> p_field from public.profiles p where p.id = p_user),
    case when p_field in ('weight', 'measurements') then 'private' else 'squad' end
  );
$$;

-- Can the signed-in member see this field of p_owner? Always for yourself; squadmates only when shared.
-- Used by RLS policies, so callable by signed-in users (it only reveals what the caller may already see).
create or replace function public.can_view_field(p_owner uuid, p_field text)
returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    p_owner = auth.uid()
    or (public.shares_squad_with(p_owner) and public._privacy_level(p_owner, p_field) = 'squad')
  );
$$;

-- Positive reactions allowed in kind-only squads.
create or replace function public.kind_reactions()
returns text[]
language sql immutable set search_path = public as $$
  select array['🔥', '💪', '👏', '🏆', '❤️', '🙌', '🎉', '⭐', '💯', '👍'];
$$;

-- Has p_owner blocked the signed-in member?
create or replace function public.blocked_by(p_owner uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_blocks b
    where b.blocker = p_owner and b.blocked = auth.uid() and b.kind = 'block'
  );
$$;

-- Reaction gate (restrictive RLS on checkin_reactions): the workout's owner hasn't blocked me, and in a kind-only
-- squad we share only positive emojis are allowed.
create or replace function public.reaction_allowed(p_checkin uuid, p_emoji text)
returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select not public.blocked_by(c.user_id)
       and (
         p_emoji = any (public.kind_reactions())
         or not exists (
           select 1
           from public.squad_members a
           join public.squad_members o on o.squad_id = a.squad_id and o.user_id = c.user_id
           join public.squads s on s.id = a.squad_id
           where a.user_id = auth.uid() and s.kind_mode
         )
       )
    from public.workout_checkins c
    where c.id = p_checkin
  ), true);
$$;

-- Comment gate: the workout's owner hasn't blocked me.
create or replace function public.comment_allowed(p_checkin uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select not public.blocked_by(c.user_id) from public.workout_checkins c where c.id = p_checkin), true);
$$;

-- =====================================================================
-- Breaks (client API)
-- =====================================================================

-- Everything the wellbeing settings need for the signed-in member.
create or replace function public.my_wellbeing()
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_user  uuid := auth.uid();
  v_today date;
  v_pause public.wellbeing_pauses;
  v_prof  public.profiles;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;
  v_today := public._user_today(v_user);
  select * into v_prof from public.profiles where id = v_user;
  select * into v_pause from public.wellbeing_pauses w
  where w.user_id = v_user and v_today >= w.starts_on and (w.ends_on is null or v_today <= w.ends_on)
  order by w.starts_on desc limit 1;

  return jsonb_build_object(
    'today',     v_today,
    'paused',    v_pause.id is not null,
    'pause',     case when v_pause.id is null then null else jsonb_build_object(
                   'id', v_pause.id, 'starts_on', v_pause.starts_on, 'ends_on', v_pause.ends_on,
                   'reason', v_pause.reason, 'note', v_pause.note,
                   'days_left', case when v_pause.ends_on is null then null else v_pause.ends_on - v_today + 1 end) end,
    'hide_rank', coalesce(v_prof.hide_rank, false),
    'privacy',   jsonb_build_object(
                   'weight',       public._privacy_level(v_user, 'weight'),
                   'measurements', public._privacy_level(v_user, 'measurements'),
                   'photos',       public._privacy_level(v_user, 'photos'),
                   'prs',          public._privacy_level(v_user, 'prs'))
  );
end;
$$;

-- Starts a break today (or changes the current one). p_days 1–30 or null for open-ended.
create or replace function public.start_break(p_days int default null, p_reason text default 'sick', p_note text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_user  uuid := auth.uid();
  v_today date;
  v_end   date;
  v_id    uuid;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;
  if p_days is not null and (p_days < 1 or p_days > 30) then
    raise exception 'A break can be 1 to 30 days, or open-ended';
  end if;
  if coalesce(p_reason, '') not in ('sick', 'injury', 'life', 'travel') then
    raise exception 'Pick a reason: sick, injury, life or travel';
  end if;
  perform pg_advisory_xact_lock(hashtext('break:' || v_user::text));
  v_today := public._user_today(v_user);
  v_end := case when p_days is null then null else v_today + p_days - 1 end;

  select w.id into v_id from public.wellbeing_pauses w
  where w.user_id = v_user and v_today >= w.starts_on and (w.ends_on is null or v_today <= w.ends_on)
  order by w.starts_on desc limit 1;

  if v_id is not null then
    update public.wellbeing_pauses
    set ends_on = v_end, reason = p_reason, note = nullif(btrim(p_note), '')
    where id = v_id;
  else
    insert into public.wellbeing_pauses (user_id, starts_on, ends_on, reason, note)
    values (v_user, v_today, v_end, p_reason, nullif(btrim(p_note), ''));
  end if;
  return public.my_wellbeing();
end;
$$;

-- Ends the current break: today is a normal day again. A break started today is simply removed.
create or replace function public.end_break()
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_user  uuid := auth.uid();
  v_today date;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;
  perform pg_advisory_xact_lock(hashtext('break:' || v_user::text));
  v_today := public._user_today(v_user);
  delete from public.wellbeing_pauses w
  where w.user_id = v_user and w.starts_on >= v_today;
  update public.wellbeing_pauses w set ends_on = v_today - 1
  where w.user_id = v_user and w.starts_on < v_today and (w.ends_on is null or w.ends_on >= v_today);
  return public.my_wellbeing();
end;
$$;

-- =====================================================================
-- Block & mute (client API)
-- =====================================================================

create or replace function public.set_block(p_user uuid, p_kind text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  if p_user is null or p_user = auth.uid() then
    raise exception 'You can’t mute or block yourself';
  end if;
  if coalesce(p_kind, '') not in ('mute', 'block') then
    raise exception 'Choose mute or block';
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'Member not found';
  end if;
  insert into public.user_blocks (blocker, blocked, kind) values (auth.uid(), p_user, p_kind)
  on conflict (blocker, blocked) do update set kind = excluded.kind, created_at = now();
  if p_kind = 'block' then
    -- take back their reactions on my workouts
    delete from public.checkin_reactions r
    using public.workout_checkins c
    where c.id = r.checkin_id and c.user_id = auth.uid() and r.user_id = p_user;
  end if;
end;
$$;

create or replace function public.remove_block(p_user uuid)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  delete from public.user_blocks where blocker = auth.uid() and blocked = p_user;
end;
$$;

-- My muted / blocked people with names (they may no longer share a squad with me).
create or replace function public.my_blocks()
returns table (user_id uuid, display_name text, avatar_url text, kind text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select b.blocked, coalesce(p.display_name, 'Member'), p.avatar_url, b.kind, b.created_at
  from public.user_blocks b
  left join public.profiles p on p.id = b.blocked
  where b.blocker = auth.uid()
  order by b.created_at desc;
$$;

-- =====================================================================
-- Feed: muted / blocked people's posts and comments are hidden from me.
-- =====================================================================

drop policy if exists "comments: hide muted" on public.checkin_comments;
create policy "comments: hide muted" on public.checkin_comments
  as restrictive for select to authenticated
  using (not exists (select 1 from public.user_blocks b where b.blocker = auth.uid() and b.blocked = checkin_comments.user_id));

drop policy if exists "comments: not blocked by owner" on public.checkin_comments;
create policy "comments: not blocked by owner" on public.checkin_comments
  as restrictive for insert to authenticated
  with check (public.comment_allowed(checkin_id));

drop policy if exists "reactions: kind + not blocked" on public.checkin_reactions;
create policy "reactions: kind + not blocked" on public.checkin_reactions
  as restrictive for insert to authenticated
  with check (public.reaction_allowed(checkin_id, emoji));

create or replace function public.feed_page(
  p_before     timestamptz default null,
  p_before_id  uuid default null,
  p_limit      int default 15,
  p_squad      uuid default null
)
returns table (
  id               uuid,
  user_id          uuid,
  photo_path       text,
  caption          text,
  category         text,
  gym_name         text,
  duration_min     int,
  calories_kcal    int,
  distance_km      numeric,
  total_volume_kg  numeric,
  total_sets       int,
  is_sample        boolean,
  local_date       date,
  created_at       timestamptz,
  display_name     text,
  avatar_url       text,
  reactions        jsonb,
  my_reactions     text[],
  comment_count    int
)
language sql stable security invoker set search_path = public as $$
  select
    c.id, c.user_id, c.photo_path, c.caption, c.category, c.gym_name, c.duration_min, c.calories_kcal,
    c.distance_km, c.total_volume_kg, c.total_sets, c.is_sample, c.local_date, c.created_at,
    coalesce(p.display_name, 'Member'),
    p.avatar_url,
    coalesce((
      select jsonb_agg(jsonb_build_object('emoji', r.emoji, 'count', r.n) order by r.n desc, r.first_at)
      from (
        select emoji, count(*)::int as n, min(created_at) as first_at
        from public.checkin_reactions where checkin_id = c.id group by emoji
      ) r
    ), '[]'::jsonb),
    coalesce((select array_agg(emoji order by created_at) from public.checkin_reactions where checkin_id = c.id and user_id = auth.uid()), '{}'),
    -- the comments RLS already hides muted people's comments from me
    (select count(*)::int from public.checkin_comments cm where cm.checkin_id = c.id and cm.deleted_at is null)
  from public.workout_checkins c
  left join public.profiles p on p.id = c.user_id
  where c.deleted_at is null
    and not exists (select 1 from public.user_blocks b where b.blocker = auth.uid() and b.blocked = c.user_id)
    and (p_before is null or (c.created_at, c.id) < (p_before, coalesce(p_before_id, 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)))
    and (
      p_squad is null
      or (public.is_squad_member(p_squad)
          and exists (select 1 from public.squad_members m where m.squad_id = p_squad and m.user_id = c.user_id))
    )
  order by c.created_at desc, c.id desc
  limit least(greatest(coalesce(p_limit, 15), 1), 50);
$$;

-- =====================================================================
-- Per-field privacy
-- =====================================================================

drop policy if exists "body_metrics: squad reads when shared" on public.body_metrics;
create policy "body_metrics: squad reads when shared" on public.body_metrics
  for select to authenticated using (public.can_view_field(user_id, 'weight'));

drop policy if exists "measurements: squad reads when shared" on public.measurements;
create policy "measurements: squad reads when shared" on public.measurements
  for select to authenticated using (public.can_view_field(user_id, 'measurements'));

drop policy if exists "measurement_categories: squad reads when shared" on public.measurement_categories;
create policy "measurement_categories: squad reads when shared" on public.measurement_categories
  for select to authenticated using (public.can_view_field(user_id, 'measurements'));

-- Workout photos: squadmates see them only when shared (the post itself stays in the feed).
drop policy if exists "photos: squadmates read" on storage.objects;
create policy "photos: squadmates read" on storage.objects
  for select to authenticated
  using (bucket_id = 'checkin-photos' and public.can_view_field(((storage.foldername(name))[1])::uuid, 'photos'));

create or replace function public.personal_records(p_user uuid)
returns table (
  exercise_id            uuid,
  exercise_name          text,
  muscle_group           text,
  heaviest_kg            numeric,
  heaviest_reps          int,
  heaviest_on            date,
  best_1rm_kg            numeric,
  best_1rm_on            date,
  best_brzycki_kg        numeric,
  best_brzycki_on        date,
  best_volume_kg        numeric,
  best_volume_weight_kg  numeric,
  best_volume_reps       int,
  best_volume_on         date,
  sets_logged            int,
  last_pr_on             date,
  is_new                 boolean
)
language sql stable security definer set search_path = public as $$
  with s as (
    select we.exercise_id, c.local_date, ws.reps, ws.weight_kg,
           public.e1rm_epley_rir(ws.weight_kg, ws.reps, ws.rir)   as e1rm,
           public.e1rm_brzycki_rir(ws.weight_kg, ws.reps, ws.rir) as brz,
           ws.weight_kg * ws.reps                     as vol
    from public.workout_checkins c
    join public.workout_exercises we on we.checkin_id = c.id
    join public.workout_sets ws      on ws.workout_exercise_id = we.id
    where c.user_id = p_user
      and c.deleted_at is null
      and ws.weight_kg > 0 and ws.reps > 0
      and not ws.is_warmup
      and public.can_view_field(p_user, 'prs')
  ),
  brz as (
    select distinct on (exercise_id) exercise_id, brz, local_date
    from s where brz is not null order by exercise_id, brz desc, local_date asc
  ),
  heavy as (
    select distinct on (exercise_id) exercise_id, weight_kg, reps, local_date
    from s order by exercise_id, weight_kg desc, reps desc, local_date asc
  ),
  orm as (
    select distinct on (exercise_id) exercise_id, e1rm, local_date
    from s order by exercise_id, e1rm desc, local_date asc
  ),
  vol as (
    select distinct on (exercise_id) exercise_id, vol, weight_kg, reps, local_date
    from s order by exercise_id, vol desc, local_date asc
  ),
  cnt as (select exercise_id, count(*)::int as n from s group by exercise_id),
  today as (
    select (now() at time zone coalesce((select timezone from public.profiles where id = p_user), 'Asia/Kolkata'))::date as t
  )
  select
    e.id, e.name, e.muscle_group,
    h.weight_kg, h.reps, h.local_date,
    round(o.e1rm, 1), o.local_date,
    round(b.brz, 1), b.local_date,
    round(v.vol, 1), v.weight_kg, v.reps, v.local_date,
    cnt.n,
    greatest(h.local_date, o.local_date, b.local_date, v.local_date),
    greatest(h.local_date, o.local_date, b.local_date, v.local_date) >= today.t - 6
  from heavy h
  join orm o   on o.exercise_id = h.exercise_id
  left join brz b on b.exercise_id = h.exercise_id
  join vol v   on v.exercise_id = h.exercise_id
  join cnt     on cnt.exercise_id = h.exercise_id
  join public.exercises e on e.id = h.exercise_id
  cross join today
  order by e.muscle_group, e.name;
$$;

create or replace function public.e1rm_trend(p_user uuid, p_exercise uuid)
returns table (local_date date, best_1rm_kg numeric, best_brzycki_kg numeric, top_weight_kg numeric)
language sql stable security definer set search_path = public as $$
  select c.local_date,
         round(max(public.e1rm_epley_rir(ws.weight_kg, ws.reps, ws.rir)), 1),
         round(max(public.e1rm_brzycki_rir(ws.weight_kg, ws.reps, ws.rir)), 1),
         max(ws.weight_kg)
  from public.workout_checkins c
  join public.workout_exercises we on we.checkin_id = c.id
  join public.workout_sets ws      on ws.workout_exercise_id = we.id
  where c.user_id = p_user
    and we.exercise_id = p_exercise
    and c.deleted_at is null
    and ws.weight_kg > 0 and ws.reps > 0
    and not ws.is_warmup
      and public.can_view_field(p_user, 'prs')
  group by c.local_date
  order by c.local_date;
$$;

-- =====================================================================
-- Streaks: paused days count like planned rest days
-- =====================================================================

create or replace function public._streak_walk(
  p_user uuid, p_until date, p_until_open boolean default true,
  out streak int, out streak_bonus int, out freezes_banked int, out freezes_earned int
)
language plpgsql stable security definer set search_path = public as $$
declare
  v_rest   smallint[];
  v_days   date[];
  v_frozen date[];
  v_paused date[];
  d        date;
begin
  streak := 0; streak_bonus := 0; freezes_banked := 0; freezes_earned := 0;

  select coalesce(p.rest_days, '{}') into v_rest from public.profiles p where p.id = p_user;
  select array_agg(distinct c.local_date order by c.local_date) into v_days
  from public.workout_checkins c
  where c.user_id = p_user and c.deleted_at is null and c.local_date <= p_until;
  if v_days is null then
    return;
  end if;
  select coalesce(array_agg(f.used_on), '{}') into v_frozen
  from public.streak_freezes f
  where f.user_id = p_user and f.used_on <= p_until;
  select coalesce(array_agg(distinct g::date), '{}') into v_paused
  from public.wellbeing_pauses w
  cross join lateral generate_series(greatest(w.starts_on, v_days[1]), least(coalesce(w.ends_on, p_until), p_until), interval '1 day') g
  where w.user_id = p_user and w.starts_on <= p_until;
  v_rest := coalesce(v_rest, '{}');

  d := v_days[1];
  while d <= p_until loop
    if d = any (v_days) then
      streak := streak + 1;
      streak_bonus := streak_bonus + 10 * least(streak, 10);
      if streak % 7 = 0 then
        freezes_earned := freezes_earned + 1;
        freezes_banked := least(2, freezes_banked + 1);
      end if;
    elsif d = any (v_frozen) then
      freezes_banked := greatest(0, freezes_banked - 1);   -- spent here, streak survives
    elsif (extract(isodow from d)::int - 1) = any (v_rest) or d = any (v_paused) or (p_until_open and d = p_until) then
      null;                                                -- planned rest day / on a break / today not over yet
    else
      streak := 0;
    end if;
    d := d + 1;
  end loop;
end;
$$;

-- Same as before (reads the pause-aware walk); restated so the dependency is explicit.
create or replace function public.current_streak_with_freezes(p_user uuid)
returns int
language sql stable security definer set search_path = public as $$
  select case
    when public.shares_squad_with(p_user) then (select w.streak from public._streak_walk(p_user, public._user_today(p_user), true) w)
    else 0
  end;
$$;

-- Adds 'paused_today'. A paused yesterday is never "missed"; a week with break days needs a proportionally smaller
-- target, and a week spent entirely on a break neither counts nor breaks the week streak.
create or replace function public.streak_status()
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_user      uuid := auth.uid();
  v_tz        text;
  v_today     date;
  v_rest      smallint[];
  w           record;
  v_prev      int := 0;
  v_trained   boolean;
  v_rest_t    boolean;
  v_paused_t  boolean;
  v_missed_y  boolean;
  v_goal        int;
  v_week        date;
  v_week_days   int := 0;
  v_week_streak int := 0;
  v_active      int;
  v_need        int;
  v_n           int;
  v_guard       int := 0;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;
  v_tz := public._user_tz(v_user);
  v_today := (now() at time zone v_tz)::date;
  select coalesce(p.rest_days, '{}') into v_rest from public.profiles p where p.id = v_user;
  v_rest := coalesce(v_rest, '{}');

  select * into w from public._streak_walk(v_user, v_today, true);

  v_trained := exists (select 1 from public.workout_checkins c
                       where c.user_id = v_user and c.deleted_at is null and c.local_date = v_today);
  v_rest_t := (extract(isodow from v_today)::int - 1) = any (v_rest);
  v_paused_t := public._paused_on(v_user, v_today);
  v_missed_y := not exists (select 1 from public.workout_checkins c
                            where c.user_id = v_user and c.deleted_at is null and c.local_date = v_today - 1)
                and not exists (select 1 from public.streak_freezes f where f.user_id = v_user and f.used_on = v_today - 1)
                and not ((extract(isodow from v_today - 1)::int - 1) = any (v_rest))
                and not public._paused_on(v_user, v_today - 1);
  if v_missed_y then
    select pw.streak into v_prev from public._streak_walk(v_user, v_today - 2, false) pw;
  end if;

  -- Week streak: consecutive Mon–Sun weeks hitting the personal weekly target (scaled down for break days).
  select coalesce(p.workout_days_per_week, 4) into v_goal from public.profiles p where p.id = v_user;
  v_goal := coalesce(v_goal, 4);
  v_week := date_trunc('week', v_today)::date;
  select count(distinct c.local_date) into v_week_days
  from public.workout_checkins c
  where c.user_id = v_user and c.deleted_at is null and c.local_date between v_week and v_today;
  select 7 - count(*) into v_active from generate_series(v_week, v_week + 6, interval '1 day') g where public._paused_on(v_user, g::date);
  if v_active > 0 and v_week_days >= ceil(v_goal * v_active / 7.0) then
    v_week_streak := 1;
  end if;
  loop
    v_week := v_week - 7;
    v_guard := v_guard + 1;
    exit when v_guard > 520;
    select 7 - count(*) into v_active from generate_series(v_week, v_week + 6, interval '1 day') g where public._paused_on(v_user, g::date);
    select count(distinct c.local_date) into v_n from public.workout_checkins c
    where c.user_id = v_user and c.deleted_at is null and c.local_date between v_week and v_week + 6;
    if v_active = 0 then
      continue;                                  -- a whole week on a break: bridges, doesn't count
    end if;
    v_need := ceil(v_goal * v_active / 7.0);
    exit when v_n < v_need;
    v_week_streak := v_week_streak + 1;
  end loop;

  return jsonb_build_object(
    'week_streak',     v_week_streak,
    'week_goal',       v_goal,
    'week_days',       v_week_days,
    'streak',          w.streak,
    'freezes',         w.freezes_banked,
    'freezes_earned',  w.freezes_earned,
    'trained_today',   v_trained,
    'rest_today',      v_rest_t,
    'paused_today',    v_paused_t,
    'today',           v_today,
    'day_ends_at',     ((v_today + 1)::timestamp at time zone v_tz),
    'saveable_streak', case when v_missed_y then coalesce(v_prev, 0) else 0 end,
    'can_freeze',      v_missed_y and coalesce(v_prev, 0) > 0 and w.freezes_banked > 0
  );
end;
$$;

-- Rest-aware numbers treat break days like planned rest days (strict `current` is unchanged).
create or replace function public.streak_stats(p_user uuid)
returns table (current int, longest int, total_days int, rest_aware_current int)
language sql stable security definer set search_path = public as $$
  with prof as (
    select coalesce((select timezone from public.profiles where id = p_user), 'Asia/Kolkata') as tz,
           coalesce((select rest_days from public.profiles where id = p_user), '{}'::smallint[]) as rest
  ),
  days as (
    select distinct c.local_date as d
    from public.workout_checkins c
    where c.user_id = p_user and c.deleted_at is null and public.shares_squad_with(p_user)
  ),
  bounds as (
    select (now() at time zone (select tz from prof))::date as today,
           (select min(d) from days) as first_day,
           (select max(d) from days) as last_day
  ),
  cal as (
    select g::date as d,
           exists (select 1 from days where days.d = g::date) as worked,
           ((extract(isodow from g)::int - 1)::smallint = any (p.rest)
             or exists (select 1 from public.wellbeing_pauses w
                        where w.user_id = p_user and g::date >= w.starts_on and (w.ends_on is null or g::date <= w.ends_on))) as rest,
           b.today
    from bounds b
    cross join prof p
    cross join generate_series(b.first_day, greatest(b.today, b.last_day), interval '1 day') as g
  ),
  grouped as (
    select d, worked,
           sum(case when not worked and d < today then 1 else 0 end) over (order by d) as strict_grp,
           sum(case when not worked and not rest and d < today then 1 else 0 end) over (order by d) as rest_grp
    from cal
  ),
  strict_runs as (select strict_grp as grp, count(*) filter (where worked) as n from grouped group by strict_grp),
  rest_runs   as (select rest_grp   as grp, count(*) filter (where worked) as n from grouped group by rest_grp)
  select
    coalesce((select n from strict_runs where grp = (select max(strict_grp) from grouped)), 0)::int as current,
    coalesce((select max(n) from rest_runs), 0)::int                                                as longest,
    (select count(*) from days)::int                                                                as total_days,
    coalesce((select n from rest_runs where grp = (select max(rest_grp) from grouped)), 0)::int     as rest_aware_current;
$$;

-- =====================================================================
-- Leaderboards
-- =====================================================================

-- Totals (same shape as before). Members on a break are left out; members who hide their rank are left out for
-- everyone but themselves (so the rank gap on Home still works for them, privately).
create or replace function public.squad_leaderboard(p_squad uuid, p_from date, p_to date)
returns table (
  user_id       uuid,
  display_name  text,
  avatar_url    text,
  total_steps   bigint,
  workouts      bigint
)
language sql stable security definer set search_path = public as $$
  select
    p.id,
    p.display_name,
    p.avatar_url,
    coalesce((select sum(s.steps) from public.step_logs s
              where s.user_id = p.id and s.log_date between p_from and p_to), 0)::bigint,
    coalesce((select count(distinct c.local_date) from public.workout_checkins c
              where c.user_id = p.id and c.deleted_at is null and c.local_date between p_from and p_to), 0)::bigint
  from public.squad_members m
  join public.profiles p on p.id = m.user_id
  where m.squad_id = p_squad and public.is_squad_member(p_squad)
    and not public._paused_now(p.id)
    and (p.id = auth.uid() or not p.hide_rank)
  order by 4 desc, 5 desc;
$$;

-- Effort: each member against their own goals, with a floor so a tiny goal can't be gamed.
--   workout_pct = workout days ÷ (max(weekly goal, 3) × active days ÷ 7), capped at 150
--   steps_pct   = steps ÷ (max(daily goal, 5000) × active days), capped at 150
--   score       = mean of the two. Active days = days in the range minus break days.
-- Members on a break today are left out. Members who hide their rank appear to others as "Hidden" with no numbers
-- and no position; they see their own row and position. Ranks are shared on ties (rank()).
create or replace function public.squad_leaderboard_effort(p_squad uuid, p_from date, p_to date)
returns table (
  user_id         uuid,
  display_name    text,
  avatar_url      text,
  is_me           boolean,
  hidden          boolean,
  workout_days    int,
  workout_goal    int,
  workout_target  numeric,
  workout_pct     int,
  steps           bigint,
  step_goal       int,
  step_target     bigint,
  steps_pct       int,
  score           int,
  effort_rank     int,
  steps_rank      int,
  workouts_rank   int
)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then
    raise exception 'Pick a date range of up to a year';
  end if;
  if not public.is_squad_member(p_squad) then
    return;
  end if;

  return query
  with base as (
    select p.id, p.display_name as name, p.avatar_url as avatar, p.id = auth.uid() as me,
           (p.hide_rank and p.id <> auth.uid()) as masked,
           greatest(coalesce(p.workout_days_per_week, 4), 3) as wgoal,
           greatest(coalesce(p.daily_step_goal, 10000), 5000) as sgoal,
           (p_to - p_from + 1) - (
             select count(distinct g::date)::int
             from public.wellbeing_pauses w
             cross join lateral generate_series(greatest(w.starts_on, p_from), least(coalesce(w.ends_on, p_to), p_to), interval '1 day') g
             where w.user_id = p.id and w.starts_on <= p_to and coalesce(w.ends_on, p_to) >= p_from
           ) as active
    from public.squad_members m
    join public.profiles p on p.id = m.user_id
    where m.squad_id = p_squad and not public._paused_now(p.id)
  ),
  stats as (
    select b.*,
           (select count(distinct c.local_date)::int from public.workout_checkins c
            where c.user_id = b.id and c.deleted_at is null and c.local_date between p_from and p_to) as wdays,
           (select coalesce(sum(s.steps), 0)::bigint from public.step_logs s
            where s.user_id = b.id and s.log_date between p_from and p_to) as st,
           b.wgoal * b.active / 7.0 as wtarget,
           b.sgoal::bigint * b.active as starget
    from base b
    where b.active > 0
  ),
  pct as (
    select s.*,
           least(150, round(100 * s.wdays / s.wtarget))::int as wp,
           least(150, round(100.0 * s.st / s.starget))::int as sp
    from stats s
  ),
  scored as (
    select x.*, round((x.wp + x.sp) / 2.0)::int as sc from pct x
  ),
  ranked as (
    select r.id,
           rank() over (order by r.sc desc)::int as er,
           rank() over (order by r.st desc)::int as sr,
           rank() over (order by r.wdays desc)::int as wr
    from scored r
    where not r.masked
  )
  select
    case when x.masked then null else x.id end,
    case when x.masked then 'Hidden' else coalesce(x.name, 'Member') end,
    case when x.masked then null else x.avatar end,
    x.me,
    x.masked,
    case when x.masked then null else x.wdays end,
    case when x.masked then null else x.wgoal end,
    case when x.masked then null else round(x.wtarget, 1) end,
    case when x.masked then null else x.wp end,
    case when x.masked then null else x.st end,
    case when x.masked then null else x.sgoal end,
    case when x.masked then null else x.starget end,
    case when x.masked then null else x.sp end,
    case when x.masked then null else x.sc end,
    k.er, k.sr, k.wr
  from scored x
  left join ranked k on k.id = x.id
  order by x.masked, x.sc desc, x.name;
end;
$$;

-- Hall of fame: the steps champion and the workouts champion of each of the last p_weeks COMPLETED Mon–Sun weeks
-- (squad timezone), newest first. Current members only. Members who hide their rank never appear, and a member on a
-- break for any day of a week sits that week out. A champion needs more than zero; ties go to the higher other metric,
-- then the name. Non-members get no rows.
create or replace function public.squad_weekly_champions(p_squad uuid, p_weeks int default 8)
returns table (
  week_start        date,
  week_end          date,
  steps_user_id     uuid,
  steps_name        text,
  steps_avatar      text,
  steps             bigint,
  workouts_user_id  uuid,
  workouts_name     text,
  workouts_avatar   text,
  workout_days      int
)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_week date;
begin
  if auth.uid() is null or not public.is_squad_member(p_squad) then
    return;
  end if;
  select date_trunc('week', (now() at time zone coalesce(s.timezone, 'Asia/Kolkata'))::date)::date into v_week
  from public.squads s where s.id = p_squad;

  return query
  with weeks as (
    select (v_week - 7 * g)::date as ws
    from generate_series(1, least(greatest(coalesce(p_weeks, 8), 1), 52)) g
  ),
  members as (
    select p.id, coalesce(p.display_name, 'Member') as nm, p.avatar_url as av
    from public.squad_members m
    join public.profiles p on p.id = m.user_id
    where m.squad_id = p_squad and not p.hide_rank
  ),
  eligible as (
    select w.ws, mb.id, mb.nm, mb.av
    from weeks w
    cross join members mb
    where not exists (
      select 1 from public.wellbeing_pauses wp
      where wp.user_id = mb.id and wp.starts_on <= w.ws + 6 and (wp.ends_on is null or wp.ends_on >= w.ws)
    )
  ),
  stats as (
    select e.*,
           (select coalesce(sum(s.steps), 0)::bigint from public.step_logs s
            where s.user_id = e.id and s.log_date between e.ws and e.ws + 6) as st,
           (select count(distinct c.local_date)::int from public.workout_checkins c
            where c.user_id = e.id and c.deleted_at is null and c.local_date between e.ws and e.ws + 6) as wd
    from eligible e
  ),
  sc as (
    select distinct on (x.ws) x.ws, x.id, x.nm, x.av, x.st
    from stats x where x.st > 0
    order by x.ws, x.st desc, x.wd desc, x.nm
  ),
  wc as (
    select distinct on (x.ws) x.ws, x.id, x.nm, x.av, x.wd
    from stats x where x.wd > 0
    order by x.ws, x.wd desc, x.st desc, x.nm
  )
  select w.ws, w.ws + 6, sc.id, sc.nm, sc.av, sc.st, wc.id, wc.nm, wc.av, wc.wd
  from weeks w
  left join sc on sc.ws = w.ws
  left join wc on wc.ws = w.ws
  order by w.ws desc;
end;
$$;

-- =====================================================================
-- Squad pulse (+ paused), nudges, weekly goal
-- =====================================================================

drop function if exists public.squad_pulse(uuid);
create function public.squad_pulse(p_squad uuid)
returns table (user_id uuid, display_name text, avatar_url text, trained_today boolean, nudged_by_me boolean, is_me boolean, paused boolean)
language sql stable security definer set search_path = public as $$
  select
    p.id,
    p.display_name,
    p.avatar_url,
    exists (select 1 from public.workout_checkins c
            where c.user_id = p.id and c.deleted_at is null
              and c.local_date = (now() at time zone coalesce(p.timezone, 'Asia/Kolkata'))::date),
    exists (select 1 from public.nudges n
            where n.from_user = auth.uid() and n.to_user = p.id
              and n.nudge_date = (now() at time zone coalesce(p.timezone, 'Asia/Kolkata'))::date),
    p.id = auth.uid(),
    public._paused_now(p.id)
  from public.squad_members m
  join public.profiles p on p.id = m.user_id
  where m.squad_id = p_squad and public.is_squad_member(p_squad)
  order by (p.id = auth.uid()) desc, m.joined_at;
$$;

create or replace function public.send_nudge(p_to uuid, p_squad uuid default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_user  uuid := auth.uid();
  v_squad uuid;
  v_day   date;
  v_id    uuid;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;
  if p_to is null or p_to = v_user then
    raise exception 'You can’t nudge yourself';
  end if;

  select a.squad_id into v_squad
  from public.squad_members a
  join public.squad_members b on b.squad_id = a.squad_id and b.user_id = p_to
  where a.user_id = v_user and (p_squad is null or a.squad_id = p_squad)
  order by a.joined_at
  limit 1;
  if v_squad is null then
    raise exception 'You can only nudge your squadmates';
  end if;

  if public._paused_now(p_to) then
    raise exception 'They’re taking a break right now 🌿 Let’s give them some space.';
  end if;
  if exists (select 1 from public.user_blocks b where b.blocker = p_to and b.blocked = v_user and b.kind = 'block') then
    raise exception 'You can’t nudge this member';
  end if;

  v_day := public._user_today(p_to);
  if exists (select 1 from public.workout_checkins c
             where c.user_id = p_to and c.deleted_at is null and c.local_date = v_day) then
    raise exception 'They already trained today 💪';
  end if;

  perform pg_advisory_xact_lock(hashtext('nudge:' || p_to::text));
  if exists (select 1 from public.nudges n where n.from_user = v_user and n.to_user = p_to and n.nudge_date = v_day) then
    raise exception 'You already nudged them today';
  end if;
  if (select count(*) from public.nudges n where n.to_user = p_to and n.nudge_date = v_day) >= 3 then
    raise exception 'They’ve had plenty of nudges today';
  end if;

  insert into public.nudges (from_user, to_user, squad_id, nudge_date)
  values (v_user, p_to, v_squad, v_day)
  returning id into v_id;
  return v_id;
end;
$$;

-- Unread nudges (last 48 h), minus anyone I've blocked; none at all while I'm on a break.
create or replace function public.unread_nudges()
returns table (id uuid, from_user uuid, display_name text, avatar_url text, squad_id uuid, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select n.id, n.from_user, p.display_name, p.avatar_url, n.squad_id, n.created_at
  from public.nudges n
  join public.profiles p on p.id = n.from_user
  where n.to_user = auth.uid() and n.read_at is null and n.created_at > now() - interval '48 hours'
    and not exists (select 1 from public.user_blocks b where b.blocker = auth.uid() and b.blocked = n.from_user and b.kind = 'block')
    and not public._paused_now(auth.uid())
  order by n.created_at desc;
$$;

-- Members on a break today don't count toward the target (adds 'on_break'). Hidden-rank members still count.
create or replace function public.squad_week_goal(p_squad uuid)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_squad   public.squads;
  v_today   date;
  v_from    date;
  v_members int;
  v_paused  int;
  v_days    int;
  v_steps   bigint;
begin
  if not public.is_squad_member(p_squad) then
    raise exception 'Not a member of this squad';
  end if;
  select * into v_squad from public.squads where id = p_squad;
  v_today := (now() at time zone coalesce(v_squad.timezone, 'Asia/Kolkata'))::date;
  v_from := date_trunc('week', v_today)::date;

  select count(*), count(*) filter (where public._paused_now(m.user_id)) into v_members, v_paused
  from public.squad_members m where m.squad_id = p_squad;
  v_members := v_members - v_paused;

  select count(*) into v_days
  from (
    select distinct c.user_id, c.local_date
    from public.workout_checkins c
    join public.squad_members m on m.user_id = c.user_id and m.squad_id = p_squad
    where c.deleted_at is null and c.local_date between v_from and v_from + 6
  ) x;

  select coalesce(sum(s.steps), 0) into v_steps
  from public.step_logs s
  join public.squad_members m on m.user_id = s.user_id and m.squad_id = p_squad
  where s.log_date between v_from and v_from + 6;

  return jsonb_build_object(
    'squad_id',       v_squad.id,
    'name',           v_squad.name,
    'members',        v_members,
    'on_break',       v_paused,
    'week_start',     v_from,
    'week_end',       v_from + 6,
    'workout_days',   v_days,
    'workout_target', v_squad.weekly_workout_target * v_members,
    'steps',          v_steps,
    'step_target',    v_squad.weekly_step_target::bigint * v_members
  );
end;
$$;

-- =====================================================================
-- Function grants
-- =====================================================================

-- internal helpers: owner only
revoke execute on function public._paused_on(uuid, date)         from public, anon, authenticated;
revoke execute on function public._paused_now(uuid)              from public, anon, authenticated;
revoke execute on function public._privacy_level(uuid, text)     from public, anon, authenticated;
revoke execute on function public._streak_walk(uuid, date, boolean) from public, anon, authenticated;

-- client API + RLS helpers: signed-in members only
revoke execute on function public.can_view_field(uuid, text)                from public, anon;
revoke execute on function public.kind_reactions()                          from public, anon;
revoke execute on function public.blocked_by(uuid)                          from public, anon;
revoke execute on function public.reaction_allowed(uuid, text)              from public, anon;
revoke execute on function public.comment_allowed(uuid)                     from public, anon;
revoke execute on function public.my_wellbeing()                            from public, anon;
revoke execute on function public.start_break(int, text, text)              from public, anon;
revoke execute on function public.end_break()                               from public, anon;
revoke execute on function public.set_block(uuid, text)                     from public, anon;
revoke execute on function public.remove_block(uuid)                        from public, anon;
revoke execute on function public.my_blocks()                               from public, anon;
revoke execute on function public.feed_page(timestamptz, uuid, int, uuid)   from public, anon;
revoke execute on function public.personal_records(uuid)                    from public, anon;
revoke execute on function public.e1rm_trend(uuid, uuid)                    from public, anon;
revoke execute on function public.current_streak_with_freezes(uuid)         from public, anon;
revoke execute on function public.streak_status()                           from public, anon;
revoke execute on function public.streak_stats(uuid)                        from public, anon;
revoke execute on function public.squad_leaderboard(uuid, date, date)       from public, anon;
revoke execute on function public.squad_leaderboard_effort(uuid, date, date) from public, anon;
revoke execute on function public.squad_weekly_champions(uuid, int)        from public, anon;
revoke execute on function public.squad_pulse(uuid)                         from public, anon;
revoke execute on function public.send_nudge(uuid, uuid)                    from public, anon;
revoke execute on function public.unread_nudges()                           from public, anon;
revoke execute on function public.squad_week_goal(uuid)                     from public, anon;

grant execute on function public.can_view_field(uuid, text)                 to authenticated;
grant execute on function public.kind_reactions()                           to authenticated;
grant execute on function public.blocked_by(uuid)                           to authenticated;
grant execute on function public.reaction_allowed(uuid, text)               to authenticated;
grant execute on function public.comment_allowed(uuid)                      to authenticated;
grant execute on function public.my_wellbeing()                             to authenticated;
grant execute on function public.start_break(int, text, text)               to authenticated;
grant execute on function public.end_break()                                to authenticated;
grant execute on function public.set_block(uuid, text)                      to authenticated;
grant execute on function public.remove_block(uuid)                         to authenticated;
grant execute on function public.my_blocks()                                to authenticated;
grant execute on function public.feed_page(timestamptz, uuid, int, uuid)    to authenticated;
grant execute on function public.personal_records(uuid)                     to authenticated;
grant execute on function public.e1rm_trend(uuid, uuid)                     to authenticated;
grant execute on function public.current_streak_with_freezes(uuid)          to authenticated;
grant execute on function public.streak_status()                            to authenticated;
grant execute on function public.streak_stats(uuid)                         to authenticated;
grant execute on function public.squad_leaderboard(uuid, date, date)        to authenticated;
grant execute on function public.squad_leaderboard_effort(uuid, date, date) to authenticated;
grant execute on function public.squad_weekly_champions(uuid, int)         to authenticated;
grant execute on function public.squad_pulse(uuid)                          to authenticated;
grant execute on function public.send_nudge(uuid, uuid)                     to authenticated;
grant execute on function public.unread_nudges()                            to authenticated;
grant execute on function public.squad_week_goal(uuid)                      to authenticated;

commit;
