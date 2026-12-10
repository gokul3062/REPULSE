-- REPULSE migration: challenges & achievements (module C).
--   Achievements: catalogue `achievements` + `user_achievements` (progress and earned state per member), evaluated
--   server-side by evaluate_achievements(p_user) from a deferred trigger on workout check-ins and from my_achievements().
--   Monthly challenges: monthly_challenges() (3 per member, deterministic per month, targets adapt to the weekly goal).
--   Squad challenges: `squad_challenges` (admins create), progress computed on read by squad_challenge_progress()
--   and squad_challenge_list(); nothing about progress is stored.
--   Comeback mode: comeback_status() (fresh-start card + "best 4 of the last 6 weeks" consistency score).
--
-- Design rules
--   * Soft-deleted workouts never count. Achievement state is reconciled on every evaluation, so deleting a workout
--     can also take back a badge that it alone earned (like mission XP in the engagement layer).
--   * The trigger is deferred to commit (log_workout adds sets after the insert), runs once per check-in event and
--     swallows every error: a check-in insert is never blocked by achievements.
--   * Streaks reuse the engagement rules: workout days in a run, planned rest days and spent freezes bridge gaps.
--   * Only the owner sees progress; squadmates see earned badges only.

begin;

-- =====================================================================
-- Tables
-- =====================================================================

create table if not exists public.achievements (
  key          text primary key check (key ~ '^[a-z0-9_]{2,40}$'),
  name         text not null check (char_length(name) between 1 and 40),
  description  text not null check (char_length(description) <= 200),
  icon         text not null,                                   -- Ionicons glyph name
  tier         text not null check (tier in ('bronze', 'silver', 'gold', 'legend')),
  metric       text not null,                                   -- stat in _achievement_stats() that drives it
  target       numeric not null check (target > 0),
  hidden       boolean not null default false,                  -- secret until earned
  progressive  boolean not null default false,                  -- show a progress ring while locked
  repeatable   boolean not null default false,                  -- keeps counting after it is earned (context.count)
  active       boolean not null default true,
  sort         int not null default 0
);

create table if not exists public.user_achievements (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  key         text not null references public.achievements (key) on delete cascade,
  earned_at   timestamptz,                                      -- null = not earned (yet)
  progress    int not null default 0 check (progress between 0 and 100),
  context     jsonb not null default '{}'::jsonb,               -- { value, target, … metric details }
  updated_at  timestamptz not null default now(),
  primary key (user_id, key)
);
create index if not exists user_achievements_earned_idx on public.user_achievements (user_id, earned_at desc) where earned_at is not null;

create table if not exists public.squad_challenges (
  id           uuid primary key default gen_random_uuid(),
  squad_id     uuid not null references public.squads (id) on delete cascade,
  created_by   uuid references public.profiles (id) on delete set null default auth.uid(),
  name         text not null check (char_length(btrim(name)) between 3 and 60),
  description  text check (char_length(description) <= 280),
  metric       text not null check (metric in ('workouts', 'minutes', 'steps')),
  scope        text not null check (scope in ('per_member', 'squad_total')),
  target       int  not null check (target between 1 and 10000000),
  starts_on    date not null,
  ends_on      date not null,
  created_at   timestamptz not null default now(),
  check (ends_on >= starts_on and ends_on - starts_on <= 92)
);
create index if not exists squad_challenges_squad_idx on public.squad_challenges (squad_id, ends_on desc);

-- =====================================================================
-- Catalogue (our own names and copy)
-- =====================================================================

insert into public.achievements (key, name, description, icon, tier, metric, target, hidden, progressive, repeatable, sort) values
  ('workouts_1',      'First rep',          'Log your first workout. Everything starts here.',                        'barbell',   'bronze', 'workouts',  1,      false, false, false, 10),
  ('workouts_10',     'Getting going',      'Log 10 workouts.',                                                       'barbell',   'bronze', 'workouts',  10,     false, true,  false, 11),
  ('workouts_25',     'Habit forming',      'Log 25 workouts. This is who you are now.',                              'barbell',   'silver', 'workouts',  25,     false, true,  false, 12),
  ('workouts_50',     'Half century',       'Log 50 workouts.',                                                       'barbell',   'silver', 'workouts',  50,     false, true,  false, 13),
  ('workouts_100',    'Triple digits',      'Log 100 workouts.',                                                      'barbell',   'gold',   'workouts',  100,    false, true,  false, 14),
  ('workouts_250',    'Iron will',          'Log 250 workouts.',                                                      'barbell',   'gold',   'workouts',  250,    false, true,  false, 15),
  ('workouts_500',    'Living legend',      'Log 500 workouts.',                                                      'barbell',   'legend', 'workouts',  500,    false, true,  false, 16),
  ('streak_7',        'One-week wonder',    'Train 7 workout days in a row. Rest days and freezes keep a run alive.', 'flame',     'bronze', 'streak',    7,      false, true,  false, 20),
  ('streak_30',       'Month of momentum',  'Train 30 workout days in a row.',                                        'flame',     'silver', 'streak',    30,     false, true,  false, 21),
  ('streak_100',      'Unbreakable',        'Train 100 workout days in a row.',                                       'flame',     'gold',   'streak',    100,    false, true,  false, 22),
  ('weekend_warrior', 'Weekend warrior',    'Train on both Saturday and Sunday of 4 weekends.',                       'calendar',  'silver', 'weekends',  4,      false, true,  false, 30),
  ('early_bird',      'Sunrise club',       'Start a workout before 6am.',                                            'sunny',     'bronze', 'early',     1,      false, false, false, 31),
  ('night_owl',       'Night shift',        'Start a workout after 10pm.',                                            'moon',      'bronze', 'night',     1,      false, false, false, 32),
  ('new_year',        'Fresh calendar',     'Train on 1 January.',                                                    'sparkles',  'silver', 'new_year',  1,      false, false, false, 33),
  ('comeback',        'Rebound',            'Come back after 14 or more days away. Welcome back!',                    'refresh',   'bronze', 'comeback',  1,      false, false, false, 34),
  ('volume_5t',       'Elephant',           'Lift 5 tonnes in total. That’s an elephant.',                            'paw',       'bronze', 'volume_kg', 5000,   false, true,  false, 40),
  ('volume_20t',      'Bus',                'Lift 20 tonnes in total, about a city bus.',                             'bus',       'silver', 'volume_kg', 20000,  false, true,  false, 41),
  ('volume_50t',      'Jet',                'Lift 50 tonnes in total, roughly a passenger jet.',                      'airplane',  'silver', 'volume_kg', 50000,  false, true,  false, 42),
  ('volume_100t',     'Blue whale',         'Lift 100 tonnes in total. Blue-whale territory.',                        'fish',      'gold',   'volume_kg', 100000, false, true,  false, 43),
  ('volume_450t',     'Space station',      'Lift 450 tonnes in total, as much as a space station.',                  'planet',    'legend', 'volume_kg', 450000, false, true,  false, 44),
  ('squad_player',    'Hype squad',         'Cheer 50 of your squadmates’ workouts.',                                 'heart',     'silver', 'cheers',    50,     false, true,  false, 50),
  ('first_pr',        'Record breaker',     'Beat one of your own bests. Every new record adds to the count.',        'trophy',    'bronze', 'prs',       1,      false, false, true,  51),
  ('midnight',        'Midnight grinder',   'Train through midnight. Respect.',                                       'time',      'gold',   'midnight',  1,      true,  false, false, 90)
on conflict (key) do update set
  name = excluded.name, description = excluded.description, icon = excluded.icon, tier = excluded.tier,
  metric = excluded.metric, target = excluded.target, hidden = excluded.hidden, progressive = excluded.progressive,
  repeatable = excluded.repeatable, sort = excluded.sort;

-- =====================================================================
-- Helpers (internal: not callable by clients)
-- =====================================================================

-- Longest run of workout days ever. Same rules as _streak_walk(): planned rest days and spent freezes bridge gaps.
-- O(workout days): only the gap days between two workout days are inspected (gaps over 30 days always break).
create or replace function public._longest_streak(p_user uuid)
returns int
language plpgsql stable security definer set search_path = public as $$
declare
  v_rest   smallint[];
  v_frozen date[];
  v_prev   date;
  v_run    int := 0;
  v_best   int := 0;
  v_ok     boolean;
  d        date;
  g        date;
begin
  select coalesce(p.rest_days, '{}') into v_rest from public.profiles p where p.id = p_user;
  v_rest := coalesce(v_rest, '{}');
  select coalesce(array_agg(f.used_on), '{}') into v_frozen from public.streak_freezes f where f.user_id = p_user;

  for d in
    select distinct c.local_date from public.workout_checkins c
    where c.user_id = p_user and c.deleted_at is null
    order by 1
  loop
    if v_prev is null then
      v_run := 1;
    else
      v_ok := d - v_prev <= 30;
      g := v_prev + 1;
      while v_ok and g < d loop
        if not ((extract(isodow from g)::int - 1) = any (v_rest) or g = any (v_frozen)) then
          v_ok := false;
        end if;
        g := g + 1;
      end loop;
      v_run := case when v_ok then v_run + 1 else 1 end;
    end if;
    v_best := greatest(v_best, v_run);
    v_prev := d;
  end loop;
  return v_best;
end;
$$;

-- Every stat the catalogue needs, in one pass over the member's (non-deleted) history.
-- Returns { <metric>: number, …, ctx: { <metric>: { details } } }.
create or replace function public._achievement_stats(p_user uuid)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_tz        text := public._user_tz(p_user);
  v_count     int;
  v_volume    numeric;
  v_early     date;
  v_night     date;
  v_newyear   date;
  v_midnight  date;
  v_weekends  int;
  v_gap       int;
  v_gap_on    date;
  v_cheers    int;
  v_prs       int;
  v_pr_last   date;
  v_longest   int;
begin
  select count(*),
         coalesce(sum(c.total_volume_kg), 0),
         min(c.local_date) filter (where (coalesce(c.started_at, c.created_at) at time zone v_tz)::time < time '06:00'),
         min(c.local_date) filter (where (coalesce(c.started_at, c.created_at) at time zone v_tz)::time >= time '22:00'),
         min(c.local_date) filter (where extract(month from c.local_date) = 1 and extract(day from c.local_date) = 1),
         min(c.local_date) filter (where c.started_at is not null and c.ended_at is not null
                                     and (c.started_at at time zone v_tz)::date < (c.ended_at at time zone v_tz)::date)
    into v_count, v_volume, v_early, v_night, v_newyear, v_midnight
  from public.workout_checkins c
  where c.user_id = p_user and c.deleted_at is null;

  with d as (
    select distinct c.local_date as day from public.workout_checkins c
    where c.user_id = p_user and c.deleted_at is null
  ),
  gaps as (select day, day - lag(day) over (order by day) as gap from d)
  select (select count(*) from d sat
          where extract(isodow from sat.day) = 6 and exists (select 1 from d sun where sun.day = sat.day + 1)),
         (select max(gap) from gaps),
         (select min(day) from gaps where gap >= 14)
    into v_weekends, v_gap, v_gap_on;

  select count(distinct r.checkin_id) into v_cheers
  from public.checkin_reactions r
  join public.workout_checkins c on c.id = r.checkin_id
  where r.user_id = p_user and c.user_id <> p_user and c.deleted_at is null;

  -- A PR = a workout day whose best estimated 1RM (Epley) for an exercise beats every earlier day for it.
  with day_best as (
    select we.exercise_id, c.local_date, max(public.e1rm_epley(ws.weight_kg, ws.reps)) as best
    from public.workout_checkins c
    join public.workout_exercises we on we.checkin_id = c.id
    join public.workout_sets ws on ws.workout_exercise_id = we.id
    where c.user_id = p_user and c.deleted_at is null and ws.weight_kg > 0 and ws.reps > 0
    group by we.exercise_id, c.local_date
  ),
  w as (
    select local_date, best,
           max(best) over (partition by exercise_id order by local_date rows between unbounded preceding and 1 preceding) as prev
    from day_best
  )
  select count(*), max(local_date) into v_prs, v_pr_last from w where prev is not null and best > prev;

  v_longest := public._longest_streak(p_user);

  return jsonb_build_object(
    'workouts',  v_count,
    'volume_kg', round(v_volume),
    'streak',    v_longest,
    'weekends',  v_weekends,
    'early',     (v_early is not null)::int,
    'night',     (v_night is not null)::int,
    'new_year',  (v_newyear is not null)::int,
    'midnight',  (v_midnight is not null)::int,
    'comeback',  (v_gap_on is not null)::int,
    'cheers',    v_cheers,
    'prs',       v_prs,
    'ctx', jsonb_strip_nulls(jsonb_build_object(
      'early',    case when v_early is not null then jsonb_build_object('on', v_early) end,
      'night',    case when v_night is not null then jsonb_build_object('on', v_night) end,
      'new_year', case when v_newyear is not null then jsonb_build_object('on', v_newyear) end,
      'midnight', case when v_midnight is not null then jsonb_build_object('on', v_midnight) end,
      'comeback', case when v_gap_on is not null then jsonb_build_object('on', v_gap_on, 'longest_gap_days', v_gap) end,
      'prs',      case when v_prs > 0 then jsonb_build_object('count', v_prs, 'last_on', v_pr_last) end
    ))
  );
end;
$$;

-- Squad challenge contributions per current member: value within the challenge window.
-- Workouts count at most 2 per day (same fairness rule as XP); minutes = active minutes; steps = logged steps.
create or replace function public._squad_challenge_values(p_challenge uuid)
returns table (user_id uuid, display_name text, avatar_url text, value bigint)
language sql stable security definer set search_path = public as $$
  with ch as (select * from public.squad_challenges where id = p_challenge),
  mem as (
    select m.user_id from public.squad_members m join ch on ch.squad_id = m.squad_id
  )
  select p.id, p.display_name, p.avatar_url,
    case (select metric from ch)
      when 'workouts' then coalesce((
        select sum(least(x.n, 2)) from (
          select count(*) as n from public.workout_checkins c, ch
          where c.user_id = p.id and c.deleted_at is null and c.local_date between ch.starts_on and ch.ends_on
          group by c.local_date) x), 0)
      when 'minutes' then coalesce((
        select sum(coalesce(c.duration_min, 0)) from public.workout_checkins c, ch
        where c.user_id = p.id and c.deleted_at is null and c.local_date between ch.starts_on and ch.ends_on), 0)
      else coalesce((
        select sum(s.steps) from public.step_logs s, ch
        where s.user_id = p.id and s.log_date between ch.starts_on and ch.ends_on), 0)
    end::bigint
  from mem join public.profiles p on p.id = mem.user_id;
$$;

-- =====================================================================
-- Achievements
-- =====================================================================

-- Recomputes every achievement for a member and reconciles user_achievements. Returns how many were newly earned.
-- Earned badges keep their first earned_at; a badge whose requirement is no longer met (e.g. its workout was
-- deleted) goes back to locked.
create or replace function public.evaluate_achievements(p_user uuid)
returns int
language plpgsql security definer set search_path = public as $$
declare
  s        jsonb;
  v_before int;
  v_after  int;
begin
  if p_user is null or not exists (select 1 from public.profiles where id = p_user) then
    return 0;
  end if;
  perform pg_advisory_xact_lock(hashtext('achievements:' || p_user::text));
  s := public._achievement_stats(p_user);

  select count(*) into v_before from public.user_achievements ua where ua.user_id = p_user and ua.earned_at is not null;

  insert into public.user_achievements as ua (user_id, key, earned_at, progress, context, updated_at)
  select p_user, a.key,
         case when v.val >= a.target then now() end,
         least(100, floor(100 * v.val / a.target))::int,
         jsonb_build_object('value', v.val, 'target', a.target) || coalesce(s -> 'ctx' -> a.metric, '{}'::jsonb),
         now()
  from public.achievements a
  cross join lateral (select coalesce((s ->> a.metric)::numeric, 0) as val) v
  where a.active
  on conflict (user_id, key) do update set
    earned_at  = case when excluded.earned_at is null then null else coalesce(ua.earned_at, excluded.earned_at) end,
    progress   = excluded.progress,
    context    = excluded.context,
    updated_at = now()
  where ua.progress is distinct from excluded.progress
     or ua.context is distinct from excluded.context
     or (ua.earned_at is null) <> (excluded.earned_at is null);

  select count(*) into v_after from public.user_achievements ua where ua.user_id = p_user and ua.earned_at is not null;
  return greatest(v_after - v_before, 0);
end;
$$;

-- Trigger: deferred to commit so log_workout's exercises/sets and totals exist. Never blocks the check-in.
create or replace function public._achievements_on_checkin()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and old.deleted_at is not distinct from new.deleted_at then
    return null;
  end if;
  begin
    perform public.evaluate_achievements(new.user_id);
  exception when others then
    raise warning 'evaluate_achievements(%) failed: %', new.user_id, sqlerrm;
  end;
  return null;
end;
$$;

drop trigger if exists workout_checkins_achievements on public.workout_checkins;
create constraint trigger workout_checkins_achievements
  after insert or update of deleted_at on public.workout_checkins
  deferrable initially deferred
  for each row execute function public._achievements_on_checkin();

-- The catalogue with my progress. Re-evaluates first (cheers and freezes change outside check-ins).
-- Hidden achievements stay masked until earned.
create or replace function public.my_achievements()
returns table (
  key text, name text, description text, icon text, tier text, hidden boolean, progressive boolean, repeatable boolean,
  sort int, progress int, value numeric, target numeric, earned_at timestamptz, context jsonb
)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;
  perform public.evaluate_achievements(v_user);
  return query
  select a.key,
         case when a.hidden and ua.earned_at is null then '???' else a.name end,
         case when a.hidden and ua.earned_at is null then 'A secret badge. Keep showing up and you might find it.' else a.description end,
         case when a.hidden and ua.earned_at is null then 'help' else a.icon end,
         a.tier, a.hidden, a.progressive, a.repeatable, a.sort,
         case when a.hidden and ua.earned_at is null then 0 else coalesce(ua.progress, 0) end,
         case when a.hidden and ua.earned_at is null then 0 else coalesce((ua.context ->> 'value')::numeric, 0) end,
         a.target,
         ua.earned_at,
         case when a.hidden and ua.earned_at is null then '{}'::jsonb else coalesce(ua.context, '{}'::jsonb) end
  from public.achievements a
  left join public.user_achievements ua on ua.user_id = v_user and ua.key = a.key
  where a.active
  order by a.sort;
end;
$$;

-- Earned badges of a member (me or a squadmate), newest first. Anyone else gets no rows.
create or replace function public.member_achievements(p_user uuid)
returns table (key text, name text, description text, icon text, tier text, earned_at timestamptz, context jsonb)
language sql stable security definer set search_path = public as $$
  select a.key, a.name, a.description, a.icon, a.tier, ua.earned_at, ua.context
  from public.user_achievements ua
  join public.achievements a on a.key = ua.key
  where ua.user_id = p_user and ua.earned_at is not null and a.active and public.shares_squad_with(p_user)
  order by ua.earned_at desc, a.sort desc;
$$;

-- =====================================================================
-- Monthly challenges (3 per member, deterministic per calendar month in the member's timezone)
--   slot 1 training: N workouts (≈ 80% of weekly goal × weeks in month) or active hours (40 min per planned workout)
--   slot 2 habits:   log weight on 8 days, hit the step goal on ~40% of days, or lift ~110% of recent monthly volume
--   slot 3 social:   cheer N squad workouts or leave N comments (scaled to how much the squad trained last month)
-- =====================================================================
create or replace function public.monthly_challenges()
returns table (
  slot int, key text, title text, icon text, unit text, progress numeric, target numeric, done boolean,
  month_start date, month_end date, days_left int
)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_user      uuid := auth.uid();
  v_tz        text;
  v_today     date;
  v_from      date;
  v_to        date;
  v_days      int;
  v_goal      int;
  v_step_goal int;
  v_prev_vol  numeric;
  v_mates_w   int;
  v_opts2     text[];
  k1 text; k2 text; k3 text;
  t_workouts int; t_minutes int; t_weigh int := 8; t_steps int; t_volume numeric; t_cheer int; t_comment int;
  p_workouts int; p_minutes int; p_weigh int; p_steps int; p_volume numeric; p_cheer int; p_comment int;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;
  v_tz := public._user_tz(v_user);
  v_today := (now() at time zone v_tz)::date;
  v_from := date_trunc('month', v_today)::date;
  v_to := (v_from + interval '1 month')::date - 1;
  v_days := v_to - v_from + 1;
  select coalesce(p.workout_days_per_week, 4), coalesce(p.daily_step_goal, 10000) into v_goal, v_step_goal
  from public.profiles p where p.id = v_user;
  v_goal := coalesce(v_goal, 4);
  v_step_goal := coalesce(v_step_goal, 10000);

  -- targets
  t_workouts := greatest(2, round(v_goal * v_days / 7.0 * 0.8))::int;
  t_minutes := greatest(2, round(v_goal * v_days / 7.0 * 0.8 * 40 / 60.0))::int * 60;
  t_steps := greatest(4, round(v_days * 0.4))::int;
  select coalesce(sum(c.total_volume_kg), 0) / 2 into v_prev_vol
  from public.workout_checkins c
  where c.user_id = v_user and c.deleted_at is null and c.local_date between (v_from - interval '2 months')::date and v_from - 1;
  t_volume := case when v_prev_vol > 0 then greatest(2000, round(v_prev_vol * 1.1 / 500) * 500) end;
  select count(*) into v_mates_w
  from public.workout_checkins c
  where c.deleted_at is null and c.user_id <> v_user and c.local_date between v_from - 30 and v_from - 1
    and c.user_id in (select b.user_id from public.squad_members a join public.squad_members b on b.squad_id = a.squad_id
                      where a.user_id = v_user);
  t_cheer := least(30, greatest(5, round(v_mates_w * 0.5 / 5.0) * 5))::int;
  t_comment := least(10, greatest(3, round(v_mates_w * 0.15)))::int;

  -- deterministic picks (seeded by member + month)
  k1 := (array['workouts', 'active_minutes'])[public._mission_pick(v_user, v_from, 11, 2)];
  v_opts2 := array['weigh_in', 'step_days'] || case when t_volume is not null then array['volume'] else '{}'::text[] end;
  k2 := v_opts2[public._mission_pick(v_user, v_from, 12, cardinality(v_opts2))];
  k3 := (array['cheer', 'comment'])[public._mission_pick(v_user, v_from, 13, 2)];

  -- progress this month
  select coalesce(sum(least(x.n, 2)), 0), coalesce(sum(x.mins), 0), coalesce(sum(x.vol), 0)
    into p_workouts, p_minutes, p_volume
  from (
    select count(*) as n, sum(coalesce(c.duration_min, 0)) as mins, sum(c.total_volume_kg) as vol
    from public.workout_checkins c
    where c.user_id = v_user and c.deleted_at is null and c.local_date between v_from and v_to
    group by c.local_date
  ) x;
  select count(distinct b.measured_on) into p_weigh
  from public.body_metrics b where b.user_id = v_user and b.measured_on between v_from and v_to;
  select count(*) into p_steps
  from public.step_logs s where s.user_id = v_user and s.log_date between v_from and v_to and s.steps >= v_step_goal;
  select count(distinct r.checkin_id) into p_cheer
  from public.checkin_reactions r
  join public.workout_checkins c on c.id = r.checkin_id
  where r.user_id = v_user and c.user_id <> v_user and c.deleted_at is null
    and (r.created_at at time zone v_tz)::date between v_from and v_to;
  select count(*) into p_comment
  from public.checkin_comments m
  join public.workout_checkins c on c.id = m.checkin_id
  where m.user_id = v_user and m.deleted_at is null and c.user_id <> v_user and c.deleted_at is null
    and (m.created_at at time zone v_tz)::date between v_from and v_to;

  return query
  with defs (k, t, i, u, pr, tg) as (
    values
      ('workouts',       format('%s workouts this month', t_workouts),            'barbell',     'workouts', p_workouts::numeric, t_workouts::numeric),
      ('active_minutes', format('Move %s active hours', t_minutes / 60),          'timer',       'minutes',  p_minutes::numeric,  t_minutes::numeric),
      ('weigh_in',       format('Log your weight on %s days', t_weigh),           'scale',       'days',     p_weigh::numeric,    t_weigh::numeric),
      ('step_days',      format('Hit your step goal on %s days', t_steps),        'footsteps',   'days',     p_steps::numeric,    t_steps::numeric),
      ('volume',         format('Lift %s t this month', regexp_replace(to_char(coalesce(t_volume, 0) / 1000.0, 'FM999990.0'), '\.0$', '')),
                                                                                  'barbell',     'kg',       p_volume,            coalesce(t_volume, 1)),
      ('cheer',          format('Cheer %s squad workouts', t_cheer),              'heart',       'cheers',   p_cheer::numeric,    t_cheer::numeric),
      ('comment',        format('Leave %s kind comments', t_comment),             'chatbubbles', 'comments', p_comment::numeric,  t_comment::numeric)
  ),
  picked (s, k) as (values (1, k1), (2, k2), (3, k3))
  select p.s, d.k, d.t, d.i, d.u, round(d.pr, 0), d.tg, d.pr >= d.tg, v_from, v_to, v_to - v_today
  from picked p join defs d on d.k = p.k
  order by p.s;
end;
$$;

-- =====================================================================
-- Squad challenges
-- =====================================================================

-- Board for one challenge: members' contributions (highest first) plus totals. Squad members only.
create or replace function public.squad_challenge_progress(p_challenge uuid)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  ch        public.squad_challenges;
  v_today   date;
  v_members int;
  v_total   bigint;
  v_done    int;
  v_goal    bigint;
  v_rows    jsonb;
begin
  select * into ch from public.squad_challenges where id = p_challenge;
  if ch.id is null or not public.is_squad_member(ch.squad_id) then
    raise exception 'Challenge not found';
  end if;
  v_today := (now() at time zone coalesce((select timezone from public.squads where id = ch.squad_id), 'Asia/Kolkata'))::date;

  select count(*), coalesce(sum(v.value), 0), count(*) filter (where v.value >= ch.target),
         coalesce(jsonb_agg(jsonb_build_object(
           'user_id', v.user_id, 'display_name', v.display_name, 'avatar_url', v.avatar_url, 'value', v.value,
           'done', ch.scope = 'per_member' and v.value >= ch.target, 'is_me', v.user_id = auth.uid())
           order by v.value desc, v.display_name), '[]'::jsonb)
    into v_members, v_total, v_done, v_rows
  from public._squad_challenge_values(p_challenge) v;

  v_goal := case when ch.scope = 'squad_total' then ch.target else ch.target::bigint * greatest(v_members, 1) end;

  return jsonb_build_object(
    'id', ch.id, 'squad_id', ch.squad_id, 'name', ch.name, 'description', ch.description,
    'metric', ch.metric, 'scope', ch.scope, 'target', ch.target,
    'starts_on', ch.starts_on, 'ends_on', ch.ends_on, 'created_by', ch.created_by,
    'status', case when v_today < ch.starts_on then 'upcoming' when v_today > ch.ends_on then 'ended' else 'active' end,
    'days_left', greatest(ch.ends_on - v_today, 0),
    'members', v_members,
    'total', v_total,
    'goal', v_goal,
    'members_done', case when ch.scope = 'per_member' then v_done end,
    'can_manage', public.is_squad_admin(ch.squad_id),
    'board', v_rows
  );
end;
$$;

-- A squad's challenges (active and upcoming first, then the 10 most recent finished ones) with summary progress.
create or replace function public.squad_challenge_list(p_squad uuid)
returns table (
  id uuid, name text, metric text, scope text, target int, starts_on date, ends_on date, status text, days_left int,
  total bigint, goal bigint, my_value bigint, members int, members_done int
)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_today date;
begin
  if not public.is_squad_member(p_squad) then
    raise exception 'Not a member of this squad';
  end if;
  v_today := (now() at time zone coalesce((select timezone from public.squads where id = p_squad), 'Asia/Kolkata'))::date;
  return query
  with chs as (
    (select * from public.squad_challenges c where c.squad_id = p_squad and c.ends_on >= v_today)
    union all
    (select * from public.squad_challenges c where c.squad_id = p_squad and c.ends_on < v_today order by c.ends_on desc limit 10)
  )
  select c.id, c.name, c.metric, c.scope, c.target, c.starts_on, c.ends_on,
         case when v_today < c.starts_on then 'upcoming' when v_today > c.ends_on then 'ended' else 'active' end,
         greatest(c.ends_on - v_today, 0),
         agg.total,
         case when c.scope = 'squad_total' then c.target::bigint else c.target::bigint * greatest(agg.n, 1) end,
         agg.mine, agg.n, agg.done
  from chs c
  cross join lateral (
    select coalesce(sum(v.value), 0)::bigint as total,
           coalesce(max(v.value) filter (where v.user_id = auth.uid()), 0)::bigint as mine,
           count(*)::int as n,
           (count(*) filter (where v.value >= c.target))::int as done
    from public._squad_challenge_values(c.id) v
  ) agg
  order by (v_today > c.ends_on), (v_today < c.starts_on), c.ends_on, c.created_at;
end;
$$;

-- =====================================================================
-- Comeback mode
-- =====================================================================

-- Fresh-start card data for the signed-in member. applicable = current streak 0 and longest streak ≥ 5.
-- consistency_pct = mean of the best 4 of the last 6 Mon–Sun weeks (this week included), each week scored as
-- min(1, workout days / weekly goal).
create or replace function public.comeback_status()
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_user     uuid := auth.uid();
  v_today    date;
  v_week     date;
  v_goal     int;
  v_streak   int;
  v_longest  int;
  v_last     date;
  v_week_d   int;
  v_weeks    jsonb;
  v_pct      int;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;
  v_today := public._user_today(v_user);
  v_week := date_trunc('week', v_today)::date;
  select coalesce(p.workout_days_per_week, 4) into v_goal from public.profiles p where p.id = v_user;
  v_goal := coalesce(v_goal, 4);
  select w.streak into v_streak from public._streak_walk(v_user, v_today, true) w;
  v_longest := public._longest_streak(v_user);
  select max(c.local_date) into v_last from public.workout_checkins c where c.user_id = v_user and c.deleted_at is null;

  with wk as (
    select (v_week - 7 * i) as week_start
    from generate_series(0, 5) as i
  ),
  scored as (
    select wk.week_start,
           (select count(distinct c.local_date) from public.workout_checkins c
            where c.user_id = v_user and c.deleted_at is null
              and c.local_date between wk.week_start and wk.week_start + 6)::int as days
    from wk
  )
  select jsonb_agg(jsonb_build_object('week_start', s.week_start, 'days', s.days) order by s.week_start),
         round(100 * (select avg(x.score) from (
           select least(1.0, s2.days::numeric / v_goal) as score from scored s2 order by 1 desc limit 4) x))::int
    into v_weeks, v_pct
  from scored s;

  select (v_weeks -> 5 ->> 'days')::int into v_week_d;

  return jsonb_build_object(
    'applicable',      coalesce(v_streak, 0) = 0 and v_longest >= 5,
    'streak',          coalesce(v_streak, 0),
    'longest',         v_longest,
    'last_workout',    v_last,
    'days_away',       case when v_last is not null then v_today - v_last end,
    'week_goal',       v_goal,
    'week_days',       coalesce(v_week_d, 0),
    'restart_target',  least(3, v_goal),
    'consistency_pct', coalesce(v_pct, 0),
    'weeks',           coalesce(v_weeks, '[]'::jsonb)
  );
end;
$$;

-- =====================================================================
-- Row Level Security
-- =====================================================================

alter table public.achievements      enable row level security;
alter table public.user_achievements enable row level security;
alter table public.squad_challenges  enable row level security;

-- Catalogue: visible to signed-in members, except hidden badges nobody in my squads (or I) has earned.
drop policy if exists "achievements: read catalogue" on public.achievements;
create policy "achievements: read catalogue" on public.achievements
  for select to authenticated using (
    active and (not hidden or exists (
      select 1 from public.user_achievements ua
      where ua.key = achievements.key and ua.earned_at is not null and public.shares_squad_with(ua.user_id)))
  );

-- Own rows (with progress); squadmates see earned rows only. Written only by evaluate_achievements().
drop policy if exists "user_achievements: own or squadmates' earned" on public.user_achievements;
create policy "user_achievements: own or squadmates' earned" on public.user_achievements
  for select to authenticated using (
    user_id = auth.uid() or (earned_at is not null and public.shares_squad_with(user_id))
  );

drop policy if exists "squad_challenges: members read" on public.squad_challenges;
create policy "squad_challenges: members read" on public.squad_challenges
  for select to authenticated using (public.is_squad_member(squad_id));
drop policy if exists "squad_challenges: admins create" on public.squad_challenges;
create policy "squad_challenges: admins create" on public.squad_challenges
  for insert to authenticated with check (public.is_squad_admin(squad_id) and created_by = auth.uid());
drop policy if exists "squad_challenges: admins update" on public.squad_challenges;
create policy "squad_challenges: admins update" on public.squad_challenges
  for update to authenticated using (public.is_squad_admin(squad_id)) with check (public.is_squad_admin(squad_id));
drop policy if exists "squad_challenges: admins delete" on public.squad_challenges;
create policy "squad_challenges: admins delete" on public.squad_challenges
  for delete to authenticated using (public.is_squad_admin(squad_id));

revoke all on public.achievements, public.user_achievements, public.squad_challenges from anon, authenticated;
grant select on public.achievements, public.user_achievements to authenticated;
grant select, insert, delete on public.squad_challenges to authenticated;
grant update (name, description, target, starts_on, ends_on) on public.squad_challenges to authenticated;

-- =====================================================================
-- Function grants
-- =====================================================================

revoke execute on function public._longest_streak(uuid)            from public, anon, authenticated;
revoke execute on function public._achievement_stats(uuid)         from public, anon, authenticated;
revoke execute on function public._squad_challenge_values(uuid)    from public, anon, authenticated;
revoke execute on function public._achievements_on_checkin()       from public, anon, authenticated;
revoke execute on function public.evaluate_achievements(uuid)      from public, anon, authenticated;

revoke execute on function public.my_achievements()                from public, anon;
revoke execute on function public.member_achievements(uuid)        from public, anon;
revoke execute on function public.monthly_challenges()             from public, anon;
revoke execute on function public.squad_challenge_progress(uuid)   from public, anon;
revoke execute on function public.squad_challenge_list(uuid)       from public, anon;
revoke execute on function public.comeback_status()                from public, anon;

grant execute on function public.my_achievements()                 to authenticated;
grant execute on function public.member_achievements(uuid)         to authenticated;
grant execute on function public.monthly_challenges()              to authenticated;
grant execute on function public.squad_challenge_progress(uuid)    to authenticated;
grant execute on function public.squad_challenge_list(uuid)        to authenticated;
grant execute on function public.comeback_status()                 to authenticated;

-- Backfill: badges members already deserve (cheap: a few ms per member).
do $$ begin perform public.evaluate_achievements(p.id) from public.profiles p; end $$;

commit;
