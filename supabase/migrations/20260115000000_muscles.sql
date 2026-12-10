-- REPULSE migration: muscle map.
-- Fine-grained muscles per exercise (primary / secondary), plus per-member muscle stats for the body map:
-- Balance (weighted sets & volume in a window), Recovery (decaying fatigue from the last ~72 h) and Last trained.
begin;

-- =====================================================================
-- Muscle keys
-- =====================================================================
create or replace function public.muscle_keys()
returns text[]
language sql immutable as $$
  select array[
    'chest', 'front_delts', 'side_delts', 'rear_delts', 'biceps', 'triceps', 'forearms', 'abs', 'obliques',
    'lats', 'upper_back', 'traps', 'lower_back', 'glutes', 'quads', 'hamstrings', 'adductors', 'calves'
  ]::text[];
$$;

alter table public.exercises
  add column primary_muscles   text[] not null default '{}',
  add column secondary_muscles text[] not null default '{}';

alter table public.exercises
  add constraint exercises_muscles_valid
  check (primary_muscles <@ public.muscle_keys() and secondary_muscles <@ public.muscle_keys());

-- Coarse muscle_group → fine muscles, used for custom exercises (and as a fallback if arrays are ever empty).
create or replace function public.muscle_group_primary(p_group text)
returns text[]
language sql immutable as $$
  select case p_group
    when 'chest'     then array['chest']
    when 'back'      then array['lats', 'upper_back']
    when 'shoulders' then array['front_delts', 'side_delts']
    when 'arms'      then array['biceps', 'triceps']
    when 'legs'      then array['quads', 'glutes', 'hamstrings']
    when 'core'      then array['abs']
    when 'full_body' then array['quads', 'glutes', 'upper_back', 'front_delts']
    else '{}'::text[]   -- cardio: no primary strength work
  end::text[];
$$;

create or replace function public.muscle_group_secondary(p_group text)
returns text[]
language sql immutable as $$
  select case p_group
    when 'chest'     then array['front_delts', 'triceps']
    when 'back'      then array['biceps', 'rear_delts', 'traps']
    when 'shoulders' then array['rear_delts', 'triceps', 'traps']
    when 'arms'      then array['forearms']
    when 'legs'      then array['calves', 'adductors']
    when 'core'      then array['obliques']
    when 'full_body' then array['hamstrings', 'abs', 'traps']
    when 'cardio'    then array['quads', 'calves']
    else '{}'::text[]
  end::text[];
$$;

-- Custom exercises: fill the fine muscles from muscle_group when the client doesn't send them.
create or replace function public.exercises_default_muscles()
returns trigger
language plpgsql as $$
begin
  if cardinality(new.primary_muscles) = 0 and cardinality(new.secondary_muscles) = 0 then
    new.primary_muscles := public.muscle_group_primary(new.muscle_group);
    new.secondary_muscles := public.muscle_group_secondary(new.muscle_group);
  end if;
  return new;
end;
$$;

create trigger exercises_default_muscles
  before insert on public.exercises
  for each row execute function public.exercises_default_muscles();

-- =====================================================================
-- Backfill the 51 built-in exercises
-- =====================================================================
update public.exercises e
set primary_muscles = m.p, secondary_muscles = m.s
from (values
  ('Bench Press',               array['chest'],                               array['front_delts', 'triceps']),
  ('Incline Bench Press',       array['chest', 'front_delts'],                array['triceps']),
  ('Dumbbell Bench Press',      array['chest'],                               array['front_delts', 'triceps']),
  ('Incline Dumbbell Press',    array['chest', 'front_delts'],                array['triceps']),
  ('Chest Fly',                 array['chest'],                               array['front_delts']),
  ('Cable Crossover',           array['chest'],                               array['front_delts']),
  ('Push-up',                   array['chest'],                               array['front_delts', 'triceps', 'abs']),
  ('Dips',                      array['chest', 'triceps'],                    array['front_delts']),
  ('Deadlift',                  array['hamstrings', 'glutes', 'lower_back'],  array['quads', 'traps', 'upper_back', 'forearms']),
  ('Barbell Row',               array['lats', 'upper_back'],                  array['biceps', 'rear_delts', 'lower_back', 'forearms']),
  ('Dumbbell Row',              array['lats', 'upper_back'],                  array['biceps', 'rear_delts']),
  ('Lat Pulldown',              array['lats'],                                array['biceps', 'upper_back', 'rear_delts']),
  ('Seated Cable Row',          array['upper_back', 'lats'],                  array['biceps', 'rear_delts', 'traps']),
  ('Pull-up',                   array['lats'],                                array['biceps', 'upper_back', 'forearms']),
  ('Chin-up',                   array['lats', 'biceps'],                      array['upper_back', 'forearms']),
  ('Overhead Press',            array['front_delts'],                         array['side_delts', 'triceps', 'traps', 'abs']),
  ('Dumbbell Shoulder Press',   array['front_delts', 'side_delts'],           array['triceps', 'traps']),
  ('Lateral Raise',             array['side_delts'],                          array['traps', 'front_delts']),
  ('Rear Delt Fly',             array['rear_delts'],                          array['upper_back', 'traps']),
  ('Face Pull',                 array['rear_delts', 'upper_back'],            array['traps', 'side_delts']),
  ('Barbell Curl',              array['biceps'],                              array['forearms']),
  ('Dumbbell Curl',             array['biceps'],                              array['forearms']),
  ('Hammer Curl',               array['biceps', 'forearms'],                  array[]::text[]),
  ('Tricep Pushdown',           array['triceps'],                             array[]::text[]),
  ('Skull Crusher',             array['triceps'],                             array[]::text[]),
  ('Overhead Tricep Extension', array['triceps'],                             array[]::text[]),
  ('Back Squat',                array['quads', 'glutes'],                     array['adductors', 'hamstrings', 'lower_back']),
  ('Front Squat',               array['quads'],                               array['glutes', 'abs', 'upper_back']),
  ('Leg Press',                 array['quads', 'glutes'],                     array['adductors', 'hamstrings']),
  ('Romanian Deadlift',         array['hamstrings', 'glutes'],                array['lower_back', 'adductors', 'forearms']),
  ('Lunges',                    array['quads', 'glutes'],                     array['hamstrings', 'adductors', 'calves']),
  ('Bulgarian Split Squat',     array['quads', 'glutes'],                     array['adductors', 'hamstrings']),
  ('Leg Extension',             array['quads'],                               array[]::text[]),
  ('Leg Curl',                  array['hamstrings'],                          array['calves']),
  ('Calf Raise',                array['calves'],                              array[]::text[]),
  ('Hip Thrust',                array['glutes'],                              array['hamstrings', 'adductors']),
  ('Plank',                     array['abs'],                                 array['obliques', 'front_delts']),
  ('Crunches',                  array['abs'],                                 array['obliques']),
  ('Hanging Leg Raise',         array['abs'],                                 array['obliques', 'forearms']),
  ('Russian Twist',             array['obliques'],                            array['abs']),
  ('Cable Crunch',              array['abs'],                                 array['obliques']),
  ('Burpees',                   array['quads', 'chest'],                      array['front_delts', 'triceps', 'abs', 'calves']),
  ('Kettlebell Swing',          array['glutes', 'hamstrings'],                array['lower_back', 'front_delts', 'forearms', 'abs']),
  ('Clean and Press',           array['quads', 'glutes', 'front_delts'],      array['traps', 'triceps', 'hamstrings', 'upper_back']),
  ('Treadmill Run',             array['quads', 'calves'],                     array['hamstrings', 'glutes']),
  ('Outdoor Run',               array['quads', 'calves'],                     array['hamstrings', 'glutes']),
  ('Cycling',                   array['quads'],                               array['glutes', 'calves', 'hamstrings']),
  ('Rowing Machine',            array['lats', 'upper_back', 'quads'],         array['biceps', 'hamstrings', 'glutes', 'lower_back']),
  ('Elliptical',                array['quads', 'glutes'],                     array['calves', 'hamstrings']),
  ('Jump Rope',                 array['calves'],                              array['quads']),
  ('Stair Climber',             array['glutes', 'quads'],                     array['calves', 'hamstrings'])
) as m(name, p, s)
where e.created_by is null and lower(e.name) = lower(m.name);

-- Existing custom exercises: derive from their muscle_group.
update public.exercises
set primary_muscles = public.muscle_group_primary(muscle_group),
    secondary_muscles = public.muscle_group_secondary(muscle_group)
where cardinality(primary_muscles) = 0 and cardinality(secondary_muscles) = 0;

-- =====================================================================
-- Per-set muscle credit for one member (primary = 1, secondary = 0.5; a muscle listed twice counts once at its
-- highest weight). Internal helper; not callable by clients.
-- =====================================================================
create or replace function public.member_muscle_sets(p_user uuid)
returns table (set_id uuid, exercise_id uuid, local_date date, done_at timestamptz, reps int, weight_kg numeric, muscle text, w numeric)
language sql stable security definer set search_path = public as $$
  with s as (
    select ws.id as set_id, e.id as exercise_id, c.local_date, coalesce(c.ended_at, c.created_at) as done_at,
           ws.reps, ws.weight_kg,
           case when cardinality(e.primary_muscles) + cardinality(e.secondary_muscles) > 0
                then e.primary_muscles else public.muscle_group_primary(e.muscle_group) end as pm,
           case when cardinality(e.primary_muscles) + cardinality(e.secondary_muscles) > 0
                then e.secondary_muscles else public.muscle_group_secondary(e.muscle_group) end as sm
    from public.workout_checkins c
    join public.workout_exercises we on we.checkin_id = c.id
    join public.workout_sets ws on ws.workout_exercise_id = we.id
    join public.exercises e on e.id = we.exercise_id
    where c.user_id = p_user and c.deleted_at is null
  )
  select s.set_id, s.exercise_id, s.local_date, s.done_at, s.reps, s.weight_kg, m.muscle, max(m.w)
  from s
  cross join lateral (
    select unnest(s.pm) as muscle, 1.0::numeric as w
    union all
    select unnest(s.sm), 0.5::numeric
  ) m
  group by s.set_id, s.exercise_id, s.local_date, s.done_at, s.reps, s.weight_kg, m.muscle;
$$;
revoke execute on function public.member_muscle_sets(uuid) from public, anon, authenticated;

-- =====================================================================
-- muscle_stats(p_days): one row per muscle key for the signed-in member.
--   sets          weighted sets in the last p_days days
--   volume        weighted reps × kg in the window
--   last_trained  most recent workout day (all history) that hit the muscle
--   days_since    days since last_trained, in the member's timezone
--   recovery      0–100. Fatigue = Σ weight × e^(−hours/24) over sets in the last 72 h; 10 fresh weighted sets
--                 = fully fatigued. recovery = 100 × (1 − min(1, fatigue / 10)).
-- =====================================================================
create or replace function public.muscle_stats(p_days int default 28)
returns table (muscle text, sets numeric, volume numeric, last_trained date, days_since int, recovery int)
language sql stable security definer set search_path = public as $$
  with me as (
    select auth.uid() as id,
           (now() at time zone coalesce((select timezone from public.profiles where id = auth.uid()), 'Asia/Kolkata'))::date as today,
           now() - make_interval(days => greatest(1, least(coalesce(p_days, 28), 365))) as since
  ),
  credit as (
    select x.* from me, public.member_muscle_sets(me.id) x where me.id is not null
  ),
  agg as (
    select c.muscle,
           sum(c.w) filter (where c.done_at > me.since) as sets,
           sum(c.w * coalesce(c.reps, 0) * coalesce(c.weight_kg, 0)) filter (where c.done_at > me.since) as volume,
           max(c.local_date) as last_trained,
           sum(c.w * exp(-greatest(0, extract(epoch from (now() - c.done_at))) / 3600.0 / 24.0))
             filter (where c.done_at > now() - interval '72 hours') as fatigue
    from credit c, me
    group by c.muscle
  )
  select k.muscle,
         round(coalesce(a.sets, 0), 1),
         round(coalesce(a.volume, 0), 1),
         a.last_trained,
         (me.today - a.last_trained)::int,
         round(100 * (1 - least(1, coalesce(a.fatigue, 0) / 10.0)))::int
  from me
  cross join unnest(public.muscle_keys()) with ordinality as k(muscle, ord)
  left join agg a on a.muscle = k.muscle
  where me.id is not null
  order by k.ord;
$$;
revoke execute on function public.muscle_stats(int) from public, anon;
grant  execute on function public.muscle_stats(int) to authenticated;

-- =====================================================================
-- muscle_exercises(p_muscle, p_days): exercises that train a muscle (built-in + my own), with how many weighted
-- sets I did of each in the window. My most-used first, then primary movers, then by name.
-- =====================================================================
create or replace function public.muscle_exercises(p_muscle text, p_days int default 28)
returns table (id uuid, name text, equipment text, is_primary boolean, my_sets numeric)
language sql stable security definer set search_path = public as $$
  with mine as (
    select x.exercise_id, sum(x.w) as sets
    from public.member_muscle_sets(auth.uid()) x
    where x.muscle = p_muscle
      and x.done_at > now() - make_interval(days => greatest(1, least(coalesce(p_days, 28), 365)))
    group by x.exercise_id
  ),
  ex as (
    select e.id, e.name, e.equipment,
           case when cardinality(e.primary_muscles) + cardinality(e.secondary_muscles) > 0
                then e.primary_muscles else public.muscle_group_primary(e.muscle_group) end as pm,
           case when cardinality(e.primary_muscles) + cardinality(e.secondary_muscles) > 0
                then e.secondary_muscles else public.muscle_group_secondary(e.muscle_group) end as sm
    from public.exercises e
    where auth.uid() is not null and (e.created_by is null or e.created_by = auth.uid())
  )
  select ex.id, ex.name, ex.equipment, p_muscle = any(ex.pm), round(coalesce(mine.sets, 0), 1)
  from ex
  left join mine on mine.exercise_id = ex.id
  where p_muscle = any(ex.pm) or p_muscle = any(ex.sm)
  order by coalesce(mine.sets, 0) desc, (p_muscle = any(ex.pm)) desc, ex.name
  limit 12;
$$;
revoke execute on function public.muscle_exercises(text, int) from public, anon;
grant  execute on function public.muscle_exercises(text, int) to authenticated;

commit;
