-- REPULSE migration: engagement layer.
--   XP & levels (my_progression, level_for_xp), daily missions (daily_missions), streak freezes
--   (current_streak_with_freezes, streak_status, use_streak_freeze), squad pulse + nudges
--   (squad_pulse, send_nudge, unread_nudges, dismiss_nudges) and the squad weekly goal (squad_week_goal).
--
-- Design rules
--   * XP is never stored as a number the client can write: it is derived from real activity every time
--     (workouts, step logs, reactions, chat, streak). Only mission completions are recorded, and those are
--     reconciled against real progress on every read, so deleting a workout also takes its mission XP back.
--   * Soft-deleted workouts (deleted_at is not null) never count anywhere.
--   * "Today" is always the member's own local day (profiles.timezone), like log_workout().
--   * Healthy loops: planned rest days never break a streak, nudges are capped (1 per pair per day,
--     3 per recipient per day) and only squadmates can nudge.
--   * current_streak() is left untouched; Home uses current_streak_with_freezes().

begin;

-- =====================================================================
-- Tables
-- =====================================================================

-- A banked freeze spent on a missed day. Freezes are earned (1 per 7 workout days in a streak, max 2 banked)
-- and the balance is derived by _streak_walk(), so only the spending is stored.
create table public.streak_freezes (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  used_on     date not null,
  created_at  timestamptz not null default now(),
  primary key (user_id, used_on)
);

-- Completed daily missions (+ the '__all' bonus row). Written only by _sync_missions().
create table public.mission_claims (
  user_id      uuid not null references public.profiles (id) on delete cascade,
  local_date   date not null,
  mission_key  text not null,
  xp           int  not null check (xp between 0 and 500),
  created_at   timestamptz not null default now(),
  primary key (user_id, local_date, mission_key)
);

-- Friendly "go train" nudges between squadmates. Written only by send_nudge().
create table public.nudges (
  id          uuid primary key default gen_random_uuid(),
  from_user   uuid not null references public.profiles (id) on delete cascade,
  to_user     uuid not null references public.profiles (id) on delete cascade,
  squad_id    uuid not null references public.squads (id) on delete cascade,
  nudge_date  date not null,                 -- the recipient's local day
  created_at  timestamptz not null default now(),
  read_at     timestamptz,
  check (from_user <> to_user),
  unique (from_user, to_user, nudge_date)    -- max 1 per pair per day
);
create index nudges_to_user_idx on public.nudges (to_user, nudge_date);
create index nudges_unread_idx on public.nudges (to_user, created_at desc) where read_at is null;

-- =====================================================================
-- Helpers (internal: not callable by clients)
-- =====================================================================

create or replace function public._user_tz(p_user uuid)
returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select timezone from public.profiles where id = p_user), 'Asia/Kolkata');
$$;

create or replace function public._user_today(p_user uuid)
returns date
language sql stable security definer set search_path = public as $$
  select (now() at time zone public._user_tz(p_user))::date;
$$;

-- Walks a member's history day by day (first workout → p_until) and returns:
--   streak          workout days in the current run (planned rest days and frozen days bridge gaps)
--   streak_bonus    sum over workout days of 10 × min(run length that day, 10)
--   freezes_banked  freezes available (earn 1 every 7th workout day of a run, max 2, minus freezes used)
--   freezes_earned  lifetime freezes earned
-- p_until_open = true means p_until is "today": not having trained yet doesn't break the streak.
create or replace function public._streak_walk(
  p_user uuid, p_until date, p_until_open boolean default true,
  out streak int, out streak_bonus int, out freezes_banked int, out freezes_earned int
)
language plpgsql stable security definer set search_path = public as $$
declare
  v_rest   smallint[];
  v_days   date[];
  v_frozen date[];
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
    elsif (extract(isodow from d)::int - 1) = any (v_rest) or (p_until_open and d = p_until) then
      null;                                                -- planned rest day / today not over yet
    else
      streak := 0;
    end if;
    d := d + 1;
  end loop;
end;
$$;

-- XP per source for a member between two of their local dates (inclusive). Streak bonus is separate.
create or replace function public._xp_sources(p_user uuid, p_from date, p_to date)
returns table (workouts int, steps int, cheers int, chat int, missions int)
language sql stable security definer set search_path = public as $$
  with tz as (select public._user_tz(p_user) as name),
  w as (
    select c.duration_min,
           row_number() over (partition by c.local_date order by c.created_at, c.id) as rn
    from public.workout_checkins c
    where c.user_id = p_user and c.deleted_at is null and c.local_date between p_from and p_to
  ),
  rx as (
    select (r.created_at at time zone (select name from tz))::date as d, count(*) as n
    from public.checkin_reactions r
    join public.workout_checkins c on c.id = r.checkin_id
    where r.user_id = p_user and c.user_id <> p_user and c.deleted_at is null
    group by 1
  ),
  mx as (
    select (m.created_at at time zone (select name from tz))::date as d, count(*) as n
    from public.messages m
    where m.user_id = p_user
    group by 1
  )
  select
    -- workout: 50 + 1 per active minute (cap 120), first 2 workouts per day
    coalesce((select sum(50 + least(coalesce(w.duration_min, 0), 120)) from w where w.rn <= 2), 0)::int,
    -- daily step goal hit: 30
    coalesce((select 30 * count(*)
              from public.step_logs s join public.profiles p on p.id = s.user_id
              where s.user_id = p_user and s.log_date between p_from and p_to and s.steps >= p.daily_step_goal), 0)::int,
    -- reactions given on squadmates' workouts: 2 each, cap 20 per day
    coalesce((select sum(2 * least(rx.n, 10)) from rx where rx.d between p_from and p_to), 0)::int,
    -- chat messages: 1 each, cap 10 per day
    coalesce((select sum(least(mx.n, 10)) from mx where mx.d between p_from and p_to), 0)::int,
    -- daily missions (+ all-three bonus)
    coalesce((select sum(mc.xp) from public.mission_claims mc
              where mc.user_id = p_user and mc.local_date between p_from and p_to), 0)::int;
$$;

-- Deterministic 1..p_n pick per member + date + slot.
create or replace function public._mission_pick(p_user uuid, p_date date, p_slot int, p_n int)
returns int
language sql immutable set search_path = public as $$
  select (('x' || substr(md5(p_user::text || ':' || p_date::text || ':' || p_slot::text), 1, 7))::bit(28)::int % p_n) + 1;
$$;

-- The member's 3 missions for a day (one training, one steps, one social) with live progress.
-- Planned rest days swap the training mission for an easy walk.
create or replace function public._mission_status(p_user uuid, p_date date)
returns table (slot int, key text, title text, icon text, progress int, target int, xp int)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_tz        text := public._user_tz(p_user);
  v_goal      int;
  v_restdays  smallint[];
  v_train     text;
  v_steps_key text;
  v_social    text;
  v_steps     int;
  v_steps_y   int;
  v_cnt       int;
  v_early     int;
  v_max       int;
  v_sum       int;
  v_cheer     int;
  v_msg       int;
begin
  select coalesce(p.daily_step_goal, 10000), coalesce(p.rest_days, '{}') into v_goal, v_restdays
  from public.profiles p where p.id = p_user;
  v_goal := coalesce(v_goal, 10000);

  v_train := case
    when (extract(isodow from p_date)::int - 1) = any (coalesce(v_restdays, '{}')) then 'rest_walk'
    else (array['workout', 'early_bird', 'long_session', 'active_45'])[public._mission_pick(p_user, p_date, 1, 4)]
  end;
  v_steps_key := (array['step_goal', 'beat_steps'])[public._mission_pick(p_user, p_date, 2, 2)];
  v_social := (array['cheer', 'message'])[public._mission_pick(p_user, p_date, 3, 2)];

  select coalesce(sum(s.steps), 0) into v_steps from public.step_logs s where s.user_id = p_user and s.log_date = p_date;
  select coalesce(sum(s.steps), 0) into v_steps_y from public.step_logs s where s.user_id = p_user and s.log_date = p_date - 1;

  select count(*),
         count(*) filter (where (coalesce(c.started_at, c.created_at) at time zone v_tz)::time < time '09:00'),
         coalesce(max(c.duration_min), 0),
         coalesce(sum(c.duration_min), 0)
    into v_cnt, v_early, v_max, v_sum
  from public.workout_checkins c
  where c.user_id = p_user and c.deleted_at is null and c.local_date = p_date;

  select count(distinct c.user_id) into v_cheer
  from public.checkin_reactions r
  join public.workout_checkins c on c.id = r.checkin_id
  where r.user_id = p_user and c.user_id <> p_user and c.deleted_at is null
    and (r.created_at at time zone v_tz)::date = p_date;

  select count(*) into v_msg
  from public.messages m
  where m.user_id = p_user and (m.created_at at time zone v_tz)::date = p_date;

  return query
  with defs (k, t, i, tg, x, pr) as (
    values
      ('workout',      'Log a workout',          'barbell',     1,                           25, v_cnt),
      ('early_bird',   'Train before 9am',       'sunny',       1,                           30, v_early),
      ('long_session', 'Train 30+ minutes',      'timer',       30,                          25, v_max),
      ('active_45',    'Move 45 minutes',        'flash',       45,                          30, v_sum),
      ('rest_walk',    'Rest-day walk',          'leaf',        3000,                        15, v_steps),
      ('step_goal',    'Hit your step goal',     'footsteps',   v_goal,                      20, v_steps),
      ('beat_steps',   'Beat yesterday’s steps', 'trending-up', greatest(v_steps_y + 1, 1000), 20, v_steps),
      ('cheer',        'Cheer 2 squadmates',     'heart',       2,                           15, v_cheer),
      ('message',      'Message your squad',     'chatbubbles', 1,                           10, v_msg)
  ),
  picked (s, k) as (values (1, v_train), (2, v_steps_key), (3, v_social))
  select p.s, d.k, d.t, d.i, least(d.pr, d.tg)::int, d.tg::int, d.x::int
  from picked p join defs d on d.k = p.k
  order by p.s;
end;
$$;

-- Records (or takes back) mission claims so they always match real progress for that day.
create or replace function public._sync_missions(p_user uuid, p_date date)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_keys text[];
  v_xps  int[];
begin
  select coalesce(array_agg(ms.key), '{}'), coalesce(array_agg(ms.xp), '{}')
    into v_keys, v_xps
  from public._mission_status(p_user, p_date) ms
  where ms.progress >= ms.target;

  if cardinality(v_keys) = 3 then
    v_keys := v_keys || '__all'::text;
    v_xps := v_xps || 50;
  end if;

  delete from public.mission_claims mc
  where mc.user_id = p_user and mc.local_date = p_date and not (mc.mission_key = any (v_keys));

  insert into public.mission_claims (user_id, local_date, mission_key, xp)
  select p_user, p_date, k, x from unnest(v_keys, v_xps) as u(k, x)
  on conflict do nothing;
end;
$$;

-- =====================================================================
-- Levels (pure maths, public to signed-in users)
-- Going from level n to n+1 needs round(100 · n^1.5) XP: 100, 283, 520, 800, 1118, …
-- =====================================================================

create or replace function public.level_name(p_level int)
returns text
language sql immutable set search_path = public as $$
  select case
    when p_level >= 30 then 'Mythic'
    when p_level >= 20 then 'Legend'
    when p_level >= 15 then 'Titan'
    when p_level >= 11 then 'Beast'
    when p_level >= 8  then 'Machine'
    when p_level >= 5  then 'Grinder'
    when p_level >= 3  then 'Regular'
    else 'Rookie'
  end;
$$;

create or replace function public.level_for_xp(p_xp int)
returns table (level int, level_name text, level_floor int, xp_into_level int, xp_for_next int)
language plpgsql immutable set search_path = public as $$
declare
  v_xp    int := greatest(coalesce(p_xp, 0), 0);
  v_level int := 1;
  v_floor int := 0;
  v_need  int;
begin
  loop
    v_need := round(100 * power(v_level::numeric, 1.5))::int;
    exit when v_xp < v_floor + v_need or v_level >= 999;
    v_floor := v_floor + v_need;
    v_level := v_level + 1;
  end loop;
  return query select v_level, public.level_name(v_level), v_floor, v_xp - v_floor, v_need;
end;
$$;

-- =====================================================================
-- Streaks with freezes
-- =====================================================================

create or replace function public.current_streak_with_freezes(p_user uuid)
returns int
language sql stable security definer set search_path = public as $$
  select case
    when public.shares_squad_with(p_user) then (select w.streak from public._streak_walk(p_user, public._user_today(p_user), true) w)
    else 0
  end;
$$;

-- Everything Home needs for the streak banner + freeze chip, for the signed-in member.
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
  v_missed_y  boolean;
  v_goal        int;
  v_week        date;
  v_week_days   int := 0;
  v_week_streak int := 0;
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
  v_missed_y := not exists (select 1 from public.workout_checkins c
                            where c.user_id = v_user and c.deleted_at is null and c.local_date = v_today - 1)
                and not exists (select 1 from public.streak_freezes f where f.user_id = v_user and f.used_on = v_today - 1)
                and not ((extract(isodow from v_today - 1)::int - 1) = any (v_rest));
  if v_missed_y then
    select pw.streak into v_prev from public._streak_walk(v_user, v_today - 2, false) pw;
  end if;

  -- Week streak: consecutive Mon–Sun weeks hitting the personal weekly target. The current week counts
  -- once it is hit and never breaks the streak while it is still in progress.
  select coalesce(p.workout_days_per_week, 4) into v_goal from public.profiles p where p.id = v_user;
  v_goal := coalesce(v_goal, 4);
  v_week := date_trunc('week', v_today)::date;
  select count(distinct c.local_date) into v_week_days
  from public.workout_checkins c
  where c.user_id = v_user and c.deleted_at is null and c.local_date between v_week and v_today;
  if v_week_days >= v_goal then
    v_week_streak := 1;
  end if;
  loop
    v_week := v_week - 7;
    exit when (select count(distinct c.local_date) from public.workout_checkins c
               where c.user_id = v_user and c.deleted_at is null
                 and c.local_date between v_week and v_week + 6) < v_goal;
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
    'today',           v_today,
    'day_ends_at',     ((v_today + 1)::timestamp at time zone v_tz),
    'saveable_streak', case when v_missed_y then coalesce(v_prev, 0) else 0 end,
    'can_freeze',      v_missed_y and coalesce(v_prev, 0) > 0 and w.freezes_banked > 0
  );
end;
$$;

-- Spends one banked freeze on yesterday. Returns the restored streak.
create or replace function public.use_streak_freeze()
returns int
language plpgsql security definer set search_path = public as $$
declare
  v_user   uuid := auth.uid();
  v_status jsonb;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;
  perform pg_advisory_xact_lock(hashtext('streak_freeze:' || v_user::text));
  v_status := public.streak_status();
  if (v_status ->> 'freezes')::int < 1 then
    raise exception 'No streak freezes banked';
  end if;
  if not (v_status ->> 'can_freeze')::boolean then
    raise exception 'There is no missed day to freeze';
  end if;
  insert into public.streak_freezes (user_id, used_on) values (v_user, (v_status ->> 'today')::date - 1);
  return public.current_streak_with_freezes(v_user);
end;
$$;

-- =====================================================================
-- XP & missions (client API)
-- =====================================================================

create or replace function public.daily_missions(p_date date default null)
returns table (slot int, key text, title text, icon text, progress int, target int, done boolean, xp int)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_user  uuid := auth.uid();
  v_today date;
  v_date  date;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;
  v_today := public._user_today(v_user);
  v_date := coalesce(p_date, v_today);
  if v_date > v_today or v_date < v_today - 7 then
    raise exception 'Missions are only available for the last 7 days';
  end if;
  perform public._sync_missions(v_user, v_date);
  return query
  select ms.slot, ms.key, ms.title, ms.icon, ms.progress, ms.target, ms.progress >= ms.target, ms.xp
  from public._mission_status(v_user, v_date) ms
  order by ms.slot;
end;
$$;

create or replace function public.my_progression()
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_user      uuid := auth.uid();
  v_today     date;
  s           record;
  t           record;
  w           record;
  lv          record;
  v_total     int;
  v_today_xp  int;
  v_streak_t  int := 0;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;
  v_today := public._user_today(v_user);

  -- keep mission XP in step with real progress (yesterday can still finish late-synced steps)
  perform public._sync_missions(v_user, v_today - 1);
  perform public._sync_missions(v_user, v_today);

  select * into s from public._xp_sources(v_user, date '0001-01-01', v_today);
  select * into t from public._xp_sources(v_user, v_today, v_today);
  select * into w from public._streak_walk(v_user, v_today, true);
  if exists (select 1 from public.workout_checkins c where c.user_id = v_user and c.deleted_at is null and c.local_date = v_today) then
    v_streak_t := 10 * least(w.streak, 10);
  end if;

  v_total := s.workouts + s.steps + s.cheers + s.chat + s.missions + w.streak_bonus;
  v_today_xp := t.workouts + t.steps + t.cheers + t.chat + t.missions + v_streak_t;
  select * into lv from public.level_for_xp(v_total);

  return jsonb_build_object(
    'xp',              v_total,
    'level',           lv.level,
    'level_name',      lv.level_name,
    'next_level_name', public.level_name(lv.level + 1),
    'xp_into_level',   lv.xp_into_level,
    'xp_for_next',     lv.xp_for_next,
    'today_xp',        v_today_xp,
    'totals', (
      select jsonb_build_object(
        'workouts', count(*),
        'minutes',  coalesce(sum(c.duration_min), 0),
        'kcal',     coalesce(sum(c.calories_kcal), 0)
      )
      from public.workout_checkins c
      where c.user_id = v_user and c.deleted_at is null
    ),
    'breakdown', jsonb_build_object(
      'workouts', s.workouts,
      'streak',   w.streak_bonus,
      'steps',    s.steps,
      'cheers',   s.cheers,
      'chat',     s.chat,
      'missions', s.missions
    )
  );
end;
$$;

-- Recovery insight: the strength muscle group (worked in the last 60 days) that has rested longest,
-- if it is 7+ days. Null when nothing is due. Uses logged exercises, so photo-only check-ins don't count.
create or replace function public.recovery_insight()
returns jsonb
language sql stable security definer set search_path = public as $$
  with last_worked as (
    select e.muscle_group, max(c.local_date) as last_date
    from public.workout_checkins c
    join public.workout_exercises we on we.checkin_id = c.id
    join public.exercises e on e.id = we.exercise_id
    where c.user_id = auth.uid() and c.deleted_at is null
      and e.muscle_group in ('chest', 'back', 'shoulders', 'arms', 'legs', 'core')
      and c.local_date >= public._user_today(auth.uid()) - 60
    group by e.muscle_group
  )
  select jsonb_build_object('muscle_group', l.muscle_group, 'last_date', l.last_date,
                            'days', public._user_today(auth.uid()) - l.last_date)
  from last_worked l
  where public._user_today(auth.uid()) - l.last_date >= 7
  order by l.last_date asc
  limit 1;
$$;

-- =====================================================================
-- Squad pulse, nudges, weekly goal
-- =====================================================================

-- Squadmates with "trained today" (in each member's own timezone). Empty for non-members.
create or replace function public.squad_pulse(p_squad uuid)
returns table (user_id uuid, display_name text, avatar_url text, trained_today boolean, nudged_by_me boolean, is_me boolean)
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
    p.id = auth.uid()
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

-- Unread nudges for the signed-in member (last 48 h), newest first.
create or replace function public.unread_nudges()
returns table (id uuid, from_user uuid, display_name text, avatar_url text, squad_id uuid, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select n.id, n.from_user, p.display_name, p.avatar_url, n.squad_id, n.created_at
  from public.nudges n
  join public.profiles p on p.id = n.from_user
  where n.to_user = auth.uid() and n.read_at is null and n.created_at > now() - interval '48 hours'
  order by n.created_at desc;
$$;

-- Marks the given nudges (or all, when null) as read. Returns how many changed.
create or replace function public.dismiss_nudges(p_ids uuid[] default null)
returns int
language plpgsql security definer set search_path = public as $$
declare
  v_count int;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  update public.nudges n set read_at = now()
  where n.to_user = auth.uid() and n.read_at is null and (p_ids is null or n.id = any (p_ids));
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Collective weekly progress (Mon–Sun in the squad's timezone):
-- workout days vs weekly_workout_target × members, steps vs weekly_step_target × members.
create or replace function public.squad_week_goal(p_squad uuid)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_squad   public.squads;
  v_today   date;
  v_from    date;
  v_members int;
  v_days    int;
  v_steps   bigint;
begin
  if not public.is_squad_member(p_squad) then
    raise exception 'Not a member of this squad';
  end if;
  select * into v_squad from public.squads where id = p_squad;
  v_today := (now() at time zone coalesce(v_squad.timezone, 'Asia/Kolkata'))::date;
  v_from := date_trunc('week', v_today)::date;

  select count(*) into v_members from public.squad_members m where m.squad_id = p_squad;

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
-- Row Level Security (writes only through the RPCs above)
-- =====================================================================

alter table public.streak_freezes enable row level security;
alter table public.mission_claims enable row level security;
alter table public.nudges         enable row level security;

create policy "streak_freezes: read own" on public.streak_freezes
  for select to authenticated using (user_id = auth.uid());
create policy "mission_claims: read own" on public.mission_claims
  for select to authenticated using (user_id = auth.uid());
create policy "nudges: sender or recipient reads" on public.nudges
  for select to authenticated using (from_user = auth.uid() or to_user = auth.uid());

revoke all on public.streak_freezes, public.mission_claims, public.nudges from anon, authenticated;
grant select on public.streak_freezes, public.mission_claims, public.nudges to authenticated;

-- Live in-app nudges (Realtime respects RLS).
alter publication supabase_realtime add table public.nudges;

-- =====================================================================
-- Function grants
-- =====================================================================

-- internal helpers: owner only
revoke execute on function public._user_tz(uuid)                       from public, anon, authenticated;
revoke execute on function public._user_today(uuid)                    from public, anon, authenticated;
revoke execute on function public._streak_walk(uuid, date, boolean)    from public, anon, authenticated;
revoke execute on function public._xp_sources(uuid, date, date)        from public, anon, authenticated;
revoke execute on function public._mission_pick(uuid, date, int, int)  from public, anon, authenticated;
revoke execute on function public._mission_status(uuid, date)          from public, anon, authenticated;
revoke execute on function public._sync_missions(uuid, date)           from public, anon, authenticated;

-- client API: signed-in members only
revoke execute on function public.level_name(int)                      from public, anon;
revoke execute on function public.level_for_xp(int)                    from public, anon;
revoke execute on function public.current_streak_with_freezes(uuid)    from public, anon;
revoke execute on function public.streak_status()                      from public, anon;
revoke execute on function public.use_streak_freeze()                  from public, anon;
revoke execute on function public.daily_missions(date)                 from public, anon;
revoke execute on function public.my_progression()                     from public, anon;
revoke execute on function public.squad_pulse(uuid)                    from public, anon;
revoke execute on function public.send_nudge(uuid, uuid)               from public, anon;
revoke execute on function public.unread_nudges()                      from public, anon;
revoke execute on function public.dismiss_nudges(uuid[])               from public, anon;
revoke execute on function public.squad_week_goal(uuid)                from public, anon;
revoke execute on function public.recovery_insight()                   from public, anon;
grant execute on function public.recovery_insight()                    to authenticated;

grant execute on function public.level_name(int)                       to authenticated;
grant execute on function public.level_for_xp(int)                     to authenticated;
grant execute on function public.current_streak_with_freezes(uuid)     to authenticated;
grant execute on function public.streak_status()                       to authenticated;
grant execute on function public.use_streak_freeze()                   to authenticated;
grant execute on function public.daily_missions(date)                  to authenticated;
grant execute on function public.my_progression()                      to authenticated;
grant execute on function public.squad_pulse(uuid)                     to authenticated;
grant execute on function public.send_nudge(uuid, uuid)                to authenticated;
grant execute on function public.unread_nudges()                       to authenticated;
grant execute on function public.dismiss_nudges(uuid[])                to authenticated;
grant execute on function public.squad_week_goal(uuid)                 to authenticated;

commit;
