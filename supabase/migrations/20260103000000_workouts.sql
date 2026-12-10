-- REPULSE migration 3: full workout logging (exercises, sets, duration, calories) – spec §5E.
-- Workouts are saved atomically through log_workout(); the workout date is computed server-side
-- from the member's timezone so streaks can't be manipulated with the device clock.

-- =====================================================================
-- Extend check-ins into full workout records
-- =====================================================================
alter table public.workout_checkins
  add column started_at        timestamptz,
  add column ended_at          timestamptz,
  add column calories_kcal     int check (calories_kcal between 0 and 10000),
  add column distance_km       numeric(6,2) check (distance_km between 0 and 1000),
  add column total_volume_kg   numeric(10,1) not null default 0,
  add column total_sets        int not null default 0,
  add column is_sample         boolean not null default false,   -- demo data is always labelled (§14)
  add column deleted_at        timestamptz;

-- Hide soft-deleted workouts from everyone.
drop policy "checkins: squadmates read" on public.workout_checkins;
create policy "checkins: squadmates read" on public.workout_checkins
  for select using (deleted_at is null and public.shares_squad_with(user_id));
create policy "checkins: soft delete own" on public.workout_checkins
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- =====================================================================
-- Exercise library
-- =====================================================================
create table public.exercises (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  muscle_group  text not null check (muscle_group in ('chest', 'back', 'shoulders', 'arms', 'legs', 'core', 'full_body', 'cardio')),
  equipment     text not null default 'none' check (equipment in ('barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'kettlebell', 'band', 'none')),
  tracking      text not null default 'weight_reps' check (tracking in ('weight_reps', 'reps', 'duration', 'distance_duration')),
  created_by    uuid references public.profiles (id) on delete cascade,   -- null = built-in
  created_at    timestamptz not null default now(),
  unique (name, created_by)
);
create unique index exercises_builtin_name_idx on public.exercises (lower(name)) where created_by is null;

alter table public.exercises enable row level security;
create policy "exercises: read built-in and own" on public.exercises
  for select to authenticated using (created_by is null or created_by = auth.uid());
create policy "exercises: create own" on public.exercises
  for insert to authenticated with check (created_by = auth.uid());
grant select, insert on public.exercises to authenticated;

insert into public.exercises (name, muscle_group, equipment, tracking) values
  ('Bench Press', 'chest', 'barbell', 'weight_reps'),
  ('Incline Bench Press', 'chest', 'barbell', 'weight_reps'),
  ('Dumbbell Bench Press', 'chest', 'dumbbell', 'weight_reps'),
  ('Incline Dumbbell Press', 'chest', 'dumbbell', 'weight_reps'),
  ('Chest Fly', 'chest', 'dumbbell', 'weight_reps'),
  ('Cable Crossover', 'chest', 'cable', 'weight_reps'),
  ('Push-up', 'chest', 'bodyweight', 'reps'),
  ('Dips', 'chest', 'bodyweight', 'reps'),
  ('Deadlift', 'back', 'barbell', 'weight_reps'),
  ('Barbell Row', 'back', 'barbell', 'weight_reps'),
  ('Dumbbell Row', 'back', 'dumbbell', 'weight_reps'),
  ('Lat Pulldown', 'back', 'cable', 'weight_reps'),
  ('Seated Cable Row', 'back', 'cable', 'weight_reps'),
  ('Pull-up', 'back', 'bodyweight', 'reps'),
  ('Chin-up', 'back', 'bodyweight', 'reps'),
  ('Overhead Press', 'shoulders', 'barbell', 'weight_reps'),
  ('Dumbbell Shoulder Press', 'shoulders', 'dumbbell', 'weight_reps'),
  ('Lateral Raise', 'shoulders', 'dumbbell', 'weight_reps'),
  ('Rear Delt Fly', 'shoulders', 'dumbbell', 'weight_reps'),
  ('Face Pull', 'shoulders', 'cable', 'weight_reps'),
  ('Barbell Curl', 'arms', 'barbell', 'weight_reps'),
  ('Dumbbell Curl', 'arms', 'dumbbell', 'weight_reps'),
  ('Hammer Curl', 'arms', 'dumbbell', 'weight_reps'),
  ('Tricep Pushdown', 'arms', 'cable', 'weight_reps'),
  ('Skull Crusher', 'arms', 'barbell', 'weight_reps'),
  ('Overhead Tricep Extension', 'arms', 'dumbbell', 'weight_reps'),
  ('Back Squat', 'legs', 'barbell', 'weight_reps'),
  ('Front Squat', 'legs', 'barbell', 'weight_reps'),
  ('Leg Press', 'legs', 'machine', 'weight_reps'),
  ('Romanian Deadlift', 'legs', 'barbell', 'weight_reps'),
  ('Lunges', 'legs', 'dumbbell', 'weight_reps'),
  ('Bulgarian Split Squat', 'legs', 'dumbbell', 'weight_reps'),
  ('Leg Extension', 'legs', 'machine', 'weight_reps'),
  ('Leg Curl', 'legs', 'machine', 'weight_reps'),
  ('Calf Raise', 'legs', 'machine', 'weight_reps'),
  ('Hip Thrust', 'legs', 'barbell', 'weight_reps'),
  ('Plank', 'core', 'bodyweight', 'duration'),
  ('Crunches', 'core', 'bodyweight', 'reps'),
  ('Hanging Leg Raise', 'core', 'bodyweight', 'reps'),
  ('Russian Twist', 'core', 'bodyweight', 'reps'),
  ('Cable Crunch', 'core', 'cable', 'weight_reps'),
  ('Burpees', 'full_body', 'bodyweight', 'reps'),
  ('Kettlebell Swing', 'full_body', 'kettlebell', 'weight_reps'),
  ('Clean and Press', 'full_body', 'barbell', 'weight_reps'),
  ('Treadmill Run', 'cardio', 'machine', 'distance_duration'),
  ('Outdoor Run', 'cardio', 'none', 'distance_duration'),
  ('Cycling', 'cardio', 'none', 'distance_duration'),
  ('Rowing Machine', 'cardio', 'machine', 'distance_duration'),
  ('Elliptical', 'cardio', 'machine', 'duration'),
  ('Jump Rope', 'cardio', 'none', 'duration'),
  ('Stair Climber', 'cardio', 'machine', 'duration');

-- =====================================================================
-- Exercises and sets performed in a workout
-- =====================================================================
create table public.workout_exercises (
  id           uuid primary key default gen_random_uuid(),
  checkin_id   uuid not null references public.workout_checkins (id) on delete cascade,
  exercise_id  uuid not null references public.exercises (id),
  position     int  not null,
  notes        text check (char_length(notes) <= 500),
  unique (checkin_id, position)
);

create table public.workout_sets (
  id                   uuid primary key default gen_random_uuid(),
  workout_exercise_id  uuid not null references public.workout_exercises (id) on delete cascade,
  set_number           int  not null,
  reps                 int  check (reps between 0 and 1000),
  weight_kg            numeric(6,2) check (weight_kg between 0 and 1000),
  duration_sec         int  check (duration_sec between 0 and 86400),
  distance_km          numeric(6,2) check (distance_km between 0 and 1000),
  unique (workout_exercise_id, set_number)
);
create index workout_exercises_checkin_idx on public.workout_exercises (checkin_id);

alter table public.workout_exercises enable row level security;
alter table public.workout_sets      enable row level security;

create policy "workout_exercises: squadmates read" on public.workout_exercises
  for select using (exists (
    select 1 from public.workout_checkins c
    where c.id = checkin_id and c.deleted_at is null and public.shares_squad_with(c.user_id)
  ));
create policy "workout_sets: squadmates read" on public.workout_sets
  for select using (exists (
    select 1 from public.workout_exercises we
    join public.workout_checkins c on c.id = we.checkin_id
    where we.id = workout_exercise_id and c.deleted_at is null and public.shares_squad_with(c.user_id)
  ));
grant select on public.workout_exercises, public.workout_sets to authenticated;

-- =====================================================================
-- MET-based calorie estimate (kcal = MET × kg × hours). Clearly an estimate.
-- =====================================================================
create or replace function public.workout_met(p_category text)
returns numeric
language sql immutable as $$
  select case lower(coalesce(p_category, ''))
    when 'strength'   then 5.0
    when 'cardio'     then 7.0
    when 'running'    then 9.8
    when 'walking'    then 3.5
    when 'cycling'    then 7.5
    when 'yoga'       then 2.5
    when 'hiit'       then 8.0
    when 'functional' then 6.0
    when 'sports'     then 7.0
    when 'swimming'   then 7.0
    else 5.0
  end;
$$;

-- =====================================================================
-- log_workout(payload): one transaction for check-in + exercises + sets.
-- payload = {
--   photo_path, category, caption?, gym_name?, started_at, ended_at, distance_km?,
--   exercises: [{ exercise_id, notes?, sets: [{ reps?, weight_kg?, duration_sec?, distance_km? }] }]
-- }
-- =====================================================================
create or replace function public.log_workout(payload jsonb)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_user      uuid := auth.uid();
  v_profile   public.profiles;
  v_started   timestamptz := coalesce((payload ->> 'started_at')::timestamptz, now());
  v_ended     timestamptz := least(coalesce((payload ->> 'ended_at')::timestamptz, now()), now());
  v_minutes   int;
  v_checkin   uuid;
  v_ex        jsonb;
  v_set       jsonb;
  v_we        uuid;
  v_pos       int := 0;
  v_setno     int;
  v_volume    numeric := 0;
  v_sets      int := 0;
  v_path      text := payload ->> 'photo_path';
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;
  if v_path is null or split_part(v_path, '/', 1) <> v_user::text then
    raise exception 'Invalid photo';
  end if;

  select * into v_profile from public.profiles where id = v_user;
  if v_started > v_ended then v_started := v_ended; end if;
  v_minutes := greatest(1, least(600, round(extract(epoch from (v_ended - v_started)) / 60)::int));

  insert into public.workout_checkins (
    user_id, photo_path, caption, category, gym_name, duration_min, local_date,
    started_at, ended_at, distance_km, calories_kcal
  ) values (
    v_user,
    v_path,
    nullif(left(payload ->> 'caption', 500), ''),
    nullif(payload ->> 'category', ''),
    nullif(left(payload ->> 'gym_name', 80), ''),
    v_minutes,
    (v_ended at time zone coalesce(v_profile.timezone, 'Asia/Kolkata'))::date,   -- server-authoritative day
    v_started,
    v_ended,
    nullif(payload ->> 'distance_km', '')::numeric,
    round(public.workout_met(payload ->> 'category') * coalesce(v_profile.weight_kg, 70) * (v_minutes / 60.0))::int
  )
  returning id into v_checkin;

  for v_ex in select * from jsonb_array_elements(coalesce(payload -> 'exercises', '[]'::jsonb)) loop
    v_pos := v_pos + 1;
    insert into public.workout_exercises (checkin_id, exercise_id, position, notes)
    values (v_checkin, (v_ex ->> 'exercise_id')::uuid, v_pos, nullif(v_ex ->> 'notes', ''))
    returning id into v_we;

    v_setno := 0;
    for v_set in select * from jsonb_array_elements(coalesce(v_ex -> 'sets', '[]'::jsonb)) loop
      v_setno := v_setno + 1;
      insert into public.workout_sets (workout_exercise_id, set_number, reps, weight_kg, duration_sec, distance_km)
      values (
        v_we, v_setno,
        nullif(v_set ->> 'reps', '')::int,
        nullif(v_set ->> 'weight_kg', '')::numeric,
        nullif(v_set ->> 'duration_sec', '')::int,
        nullif(v_set ->> 'distance_km', '')::numeric
      );
      v_sets := v_sets + 1;
      v_volume := v_volume + coalesce(nullif(v_set ->> 'reps', '')::numeric, 0) * coalesce(nullif(v_set ->> 'weight_kg', '')::numeric, 0);
    end loop;
  end loop;

  update public.workout_checkins set total_volume_kg = v_volume, total_sets = v_sets where id = v_checkin;
  return v_checkin;
end;
$$;

revoke execute on function public.log_workout(jsonb) from public, anon;
grant  execute on function public.log_workout(jsonb) to authenticated;

-- Workout days must count once per day for streaks and leaderboards (already distinct by local_date),
-- and soft-deleted workouts must not count at all.
create or replace function public.current_streak(p_user uuid, p_timezone text default 'Asia/Kolkata')
returns int
language sql stable security definer set search_path = public as $$
  with days as (
    select distinct local_date as d
    from public.workout_checkins
    where user_id = p_user and deleted_at is null and public.shares_squad_with(p_user)
  ),
  numbered as (select d, d + (row_number() over (order by d desc))::int as grp from days),
  newest as (select grp, d from numbered order by d desc limit 1)
  select coalesce((
    select count(*)::int from numbered
    where grp = (select grp from newest)
      and (select d from newest) >= ((now() at time zone p_timezone)::date - 1)
  ), 0);
$$;
