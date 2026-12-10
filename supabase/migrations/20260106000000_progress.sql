-- REPULSE migration: Progress & insights (streak engine with rest days, personal records, body weight log).
-- Safe to re-apply on a dev DB (create or replace / if not exists / drop … if exists).
begin;

-- =====================================================================
-- Body weight log (private: only the owner can read or write)
-- =====================================================================
create table if not exists public.body_metrics (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  measured_on   date not null,
  weight_kg     numeric(5,1) not null check (weight_kg between 20 and 400),   -- same bounds as profiles.weight_kg
  body_fat_pct  numeric(4,1) check (body_fat_pct between 2 and 75),
  note          text check (char_length(note) <= 280),
  created_at    timestamptz not null default now(),
  unique (user_id, measured_on)
);
create index if not exists body_metrics_user_date_idx on public.body_metrics (user_id, measured_on desc);

alter table public.body_metrics enable row level security;

drop policy if exists "body_metrics: read own" on public.body_metrics;
drop policy if exists "body_metrics: insert own" on public.body_metrics;
drop policy if exists "body_metrics: update own" on public.body_metrics;
drop policy if exists "body_metrics: delete own" on public.body_metrics;
create policy "body_metrics: read own" on public.body_metrics
  for select to authenticated using (user_id = auth.uid());
create policy "body_metrics: insert own" on public.body_metrics
  for insert to authenticated with check (user_id = auth.uid());
create policy "body_metrics: update own" on public.body_metrics
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "body_metrics: delete own" on public.body_metrics
  for delete to authenticated using (user_id = auth.uid());

revoke all on public.body_metrics from anon, authenticated;
grant select, insert, update, delete on public.body_metrics to authenticated;

-- Optional target weight (dashed goal line on the weight chart; "toward goal" colouring).
alter table public.profiles
  add column if not exists goal_weight_kg numeric(5,1) check (goal_weight_kg between 20 and 400);

-- Calorie estimates (log_workout) read profiles.weight_kg, so keep it in sync with the latest entry.
create or replace function public.sync_profile_weight()
returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_user   uuid := coalesce(new.user_id, old.user_id);
  v_weight numeric;
begin
  select weight_kg into v_weight
  from public.body_metrics
  where user_id = v_user
  order by measured_on desc, created_at desc
  limit 1;

  -- Deleting the last entry keeps the profile weight as it was (still the best estimate we have).
  if v_weight is not null then
    update public.profiles set weight_kg = v_weight where id = v_user and weight_kg is distinct from v_weight;
  end if;
  return null;
end;
$$;

drop trigger if exists body_metrics_sync_profile on public.body_metrics;
create trigger body_metrics_sync_profile
  after insert or update or delete on public.body_metrics
  for each row execute function public.sync_profile_weight();

revoke execute on function public.sync_profile_weight() from public, anon, authenticated;

-- =====================================================================
-- streak_stats(p_user): current (strict, like current_streak), longest, total_days, rest_aware_current.
--   * A streak counts workout days. Today never breaks a streak (the day is not over yet).
--   * Rest-aware: a missed day that is one of the member's planned rest days (profiles.rest_days,
--     0 = Monday … 6 = Sunday) does not break the streak. A workout on a rest day still counts.
--   * longest is the longest rest-aware run ever (with no rest days planned it equals the strict run).
--   Only the member and their squadmates get real numbers; anyone else gets zeros.
-- =====================================================================
drop function if exists public.streak_stats(uuid);
create function public.streak_stats(p_user uuid)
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
           (extract(isodow from g)::int - 1)::smallint = any (p.rest) as rest,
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

revoke execute on function public.streak_stats(uuid) from public, anon;
grant  execute on function public.streak_stats(uuid) to authenticated;

-- =====================================================================
-- Estimated one-rep max. Epley: w × (1 + reps / 30). Brzycki: w × 36 / (37 − reps), valid for 1 ≤ reps < 37.
-- (workout_sets has no RIR column yet; when it does, pass reps + rir.)
-- =====================================================================
create or replace function public.e1rm_epley(p_weight numeric, p_reps int)
returns numeric
language sql immutable set search_path = public as $$
  select case when p_weight > 0 and p_reps >= 1 then p_weight * (1 + p_reps / 30.0) end;
$$;

create or replace function public.e1rm_brzycki(p_weight numeric, p_reps int)
returns numeric
language sql immutable set search_path = public as $$
  select case when p_weight > 0 and p_reps >= 1 and p_reps < 37 then p_weight * 36.0 / (37 - p_reps) end;
$$;

revoke execute on function public.e1rm_epley(numeric, int)   from public, anon;
revoke execute on function public.e1rm_brzycki(numeric, int) from public, anon;
grant  execute on function public.e1rm_epley(numeric, int)   to authenticated;
grant  execute on function public.e1rm_brzycki(numeric, int) to authenticated;

-- =====================================================================
-- personal_records(p_user): per exercise, from weighted sets (weight_kg > 0 and reps > 0):
--   heaviest weight, best estimated 1RM (Epley, plus Brzycki for reps < 37), best single-set volume (w × reps),
--   each with the day it was first achieved. is_new = any of them set in the last 7 days (member's timezone).
--   Readable by the member and their squadmates only (shares_squad_with); anyone else gets no rows.
-- =====================================================================
drop function if exists public.personal_records(uuid);
create function public.personal_records(p_user uuid)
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
           public.e1rm_epley(ws.weight_kg, ws.reps)   as e1rm,
           public.e1rm_brzycki(ws.weight_kg, ws.reps) as brz,
           ws.weight_kg * ws.reps                     as vol
    from public.workout_checkins c
    join public.workout_exercises we on we.checkin_id = c.id
    join public.workout_sets ws      on ws.workout_exercise_id = we.id
    where c.user_id = p_user
      and c.deleted_at is null
      and ws.weight_kg > 0 and ws.reps > 0
      and public.shares_squad_with(p_user)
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

revoke execute on function public.personal_records(uuid) from public, anon;
grant  execute on function public.personal_records(uuid) to authenticated;

-- =====================================================================
-- e1rm_trend(p_user, p_exercise): best estimated 1RM per workout day for one exercise (oldest first).
-- Same visibility as personal_records.
-- =====================================================================
drop function if exists public.e1rm_trend(uuid, uuid);
create function public.e1rm_trend(p_user uuid, p_exercise uuid)
returns table (local_date date, best_1rm_kg numeric, best_brzycki_kg numeric, top_weight_kg numeric)
language sql stable security definer set search_path = public as $$
  select c.local_date,
         round(max(public.e1rm_epley(ws.weight_kg, ws.reps)), 1),
         round(max(public.e1rm_brzycki(ws.weight_kg, ws.reps)), 1),
         max(ws.weight_kg)
  from public.workout_checkins c
  join public.workout_exercises we on we.checkin_id = c.id
  join public.workout_sets ws      on ws.workout_exercise_id = we.id
  where c.user_id = p_user
    and we.exercise_id = p_exercise
    and c.deleted_at is null
    and ws.weight_kg > 0 and ws.reps > 0
    and public.shares_squad_with(p_user)
  group by c.local_date
  order by c.local_date;
$$;

revoke execute on function public.e1rm_trend(uuid, uuid) from public, anon;
grant  execute on function public.e1rm_trend(uuid, uuid) to authenticated;

-- =====================================================================
-- Body measurements beyond weight: member-defined categories (name + unit, e.g. Waist / cm) and readings.
-- Private like body_metrics. Values are stored in the category's own unit.
-- =====================================================================
create table if not exists public.measurement_categories (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name        text not null check (char_length(trim(name)) between 1 and 40),
  unit        text not null check (char_length(trim(unit)) between 1 and 12),
  created_at  timestamptz not null default now()
);
create unique index if not exists measurement_categories_user_name_idx on public.measurement_categories (user_id, lower(name));

create table if not exists public.measurements (
  id           uuid primary key default gen_random_uuid(),
  category_id  uuid not null references public.measurement_categories (id) on delete cascade,
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  measured_on  date not null,
  value        numeric(7,2) not null check (value > 0 and value < 100000),
  note         text check (char_length(note) <= 280),
  created_at   timestamptz not null default now(),
  unique (category_id, measured_on)
);
create index if not exists measurements_user_date_idx on public.measurements (user_id, measured_on desc);

alter table public.measurement_categories enable row level security;
alter table public.measurements           enable row level security;

drop policy if exists "measurement_categories: own" on public.measurement_categories;
create policy "measurement_categories: own" on public.measurement_categories
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "measurements: own" on public.measurements;
create policy "measurements: own" on public.measurements
  for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.measurement_categories mc where mc.id = category_id and mc.user_id = auth.uid())
  );

revoke all on public.measurement_categories, public.measurements from anon, authenticated;
grant select, insert, update, delete on public.measurement_categories, public.measurements to authenticated;

commit;
