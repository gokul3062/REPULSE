-- REPULSE migration: Session pro (module W).
--   * workout_sets.rir (reps in reserve, 0–10 in 0.5 steps) and workout_sets.is_warmup
--   * workout_checkins.feel (1 = rough, 2 = ok, 3 = great)
--   * log_workout carries rir / is_warmup / feel; warm-ups never count towards volume
--   * e1RM uses reps + RIR; warm-ups are excluded from PRs, e1RM and progression
--   * exercise_history(p_exercise): "last time" sets + current bests for the live session
--   * update_workout(p_id, payload): owner-only edit within 7 days (never the workout day)
-- Safe to re-apply on a dev DB (if not exists / create or replace).
begin;

-- =====================================================================
-- Columns
-- =====================================================================
alter table public.workout_sets
  add column if not exists rir       numeric(3,1) check (rir between 0 and 10 and rir * 2 = round(rir * 2)),
  add column if not exists is_warmup boolean not null default false;

alter table public.workout_checkins
  add column if not exists feel smallint check (feel between 1 and 3);

-- =====================================================================
-- e1RM with reps in reserve: a set of w × r with RIR x counts as w × (r + x) to failure.
-- The 2-argument helpers keep their signatures; these are the RIR-aware variants.
-- =====================================================================
create or replace function public.e1rm_epley_rir(p_weight numeric, p_reps int, p_rir numeric)
returns numeric
language sql immutable set search_path = public as $$
  select case when p_weight > 0 and p_reps >= 1 then p_weight * (1 + (p_reps + coalesce(p_rir, 0)) / 30.0) end;
$$;

create or replace function public.e1rm_brzycki_rir(p_weight numeric, p_reps int, p_rir numeric)
returns numeric
language sql immutable set search_path = public as $$
  select case when p_weight > 0 and p_reps >= 1 and p_reps + coalesce(p_rir, 0) < 37
              then p_weight * 36.0 / (37 - (p_reps + coalesce(p_rir, 0))) end;
$$;

revoke execute on function public.e1rm_epley_rir(numeric, int, numeric)   from public, anon;
revoke execute on function public.e1rm_brzycki_rir(numeric, int, numeric) from public, anon;
grant  execute on function public.e1rm_epley_rir(numeric, int, numeric)   to authenticated;
grant  execute on function public.e1rm_brzycki_rir(numeric, int, numeric) to authenticated;

-- =====================================================================
-- log_workout(payload): same contract as before, plus
--   payload.feel (1–3, optional) and per set: rir (0–10, optional), is_warmup (bool, optional).
-- Warm-up sets are stored and counted in total_sets, but not in total_volume_kg.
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
  v_warm      boolean;
  v_path      text := payload ->> 'photo_path';
  v_feel      smallint := nullif(payload ->> 'feel', '')::smallint;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;
  if v_path is null or split_part(v_path, '/', 1) <> v_user::text then
    raise exception 'Invalid photo';
  end if;
  if v_feel is not null and v_feel not between 1 and 3 then
    raise exception 'Invalid rating';
  end if;

  select * into v_profile from public.profiles where id = v_user;
  if v_started > v_ended then v_started := v_ended; end if;
  v_minutes := greatest(1, least(600, round(extract(epoch from (v_ended - v_started)) / 60)::int));

  insert into public.workout_checkins (
    user_id, photo_path, caption, category, gym_name, duration_min, local_date,
    started_at, ended_at, distance_km, calories_kcal, feel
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
    round(public.workout_met(payload ->> 'category') * coalesce(v_profile.weight_kg, 70) * (v_minutes / 60.0))::int,
    v_feel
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
      v_warm := coalesce((v_set ->> 'is_warmup')::boolean, false);
      insert into public.workout_sets (workout_exercise_id, set_number, reps, weight_kg, duration_sec, distance_km, rir, is_warmup)
      values (
        v_we, v_setno,
        nullif(v_set ->> 'reps', '')::int,
        nullif(v_set ->> 'weight_kg', '')::numeric,
        nullif(v_set ->> 'duration_sec', '')::int,
        nullif(v_set ->> 'distance_km', '')::numeric,
        nullif(v_set ->> 'rir', '')::numeric,
        v_warm
      );
      v_sets := v_sets + 1;
      if not v_warm then
        v_volume := v_volume + coalesce(nullif(v_set ->> 'reps', '')::numeric, 0) * coalesce(nullif(v_set ->> 'weight_kg', '')::numeric, 0);
      end if;
    end loop;
  end loop;

  update public.workout_checkins set total_volume_kg = v_volume, total_sets = v_sets where id = v_checkin;
  return v_checkin;
end;
$$;

revoke execute on function public.log_workout(jsonb) from public, anon;
grant  execute on function public.log_workout(jsonb) to authenticated;

-- =====================================================================
-- personal_records(p_user): same columns as before. Warm-ups excluded; e1RM (Epley + Brzycki) uses reps + RIR.
-- =====================================================================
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
           ws.weight_kg * ws.reps                                 as vol
    from public.workout_checkins c
    join public.workout_exercises we on we.checkin_id = c.id
    join public.workout_sets ws      on ws.workout_exercise_id = we.id
    where c.user_id = p_user
      and c.deleted_at is null
      and not ws.is_warmup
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
-- e1rm_trend(p_user, p_exercise): same columns; warm-ups excluded, RIR-aware.
-- =====================================================================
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
    and not ws.is_warmup
    and ws.weight_kg > 0 and ws.reps > 0
    and public.shares_squad_with(p_user)
  group by c.local_date
  order by c.local_date;
$$;

revoke execute on function public.e1rm_trend(uuid, uuid) from public, anon;
grant  execute on function public.e1rm_trend(uuid, uuid) to authenticated;

-- =====================================================================
-- template_suggestions: same contract; warm-up sets no longer count as "last weight" or missed reps.
-- =====================================================================
create or replace function public.template_suggestions(p_template uuid)
returns table (
  template_exercise_id uuid,
  exercise_id          uuid,
  last_date            date,
  last_weight_kg       numeric,
  all_reps_hit         boolean,
  suggested_weight_kg  numeric
)
language sql stable security invoker set search_path = public as $$
  with te as (
    select * from public.template_exercises where template_id = p_template
  ),
  last_we as (
    select distinct on (we.exercise_id) we.exercise_id, we.id as we_id, c.local_date
    from public.workout_exercises we
    join public.workout_checkins c on c.id = we.checkin_id
    where c.user_id = auth.uid()
      and c.deleted_at is null
      and we.exercise_id in (select exercise_id from te)
    order by we.exercise_id, c.local_date desc, c.created_at desc
  ),
  stats as (
    select te.id as te_id, l.local_date, max(s.weight_kg) as w,
           bool_and(te.target_reps is null or coalesce(s.reps, 0) >= te.target_reps) as hit
    from te
    join last_we l on l.exercise_id = te.exercise_id
    join public.workout_sets s on s.workout_exercise_id = l.we_id and not s.is_warmup
    group by te.id, l.local_date
  )
  select
    te.id,
    te.exercise_id,
    st.local_date,
    st.w,
    st.hit,
    case
      when st.w is null then te.target_weight_kg
      when te.progression_kg is null and te.progression_pct is null then st.w
      when te.progression_requires_all_reps and not coalesce(st.hit, false) then st.w
      when date_trunc('week', st.local_date) >= date_trunc('week', current_date) then st.w
      else round((st.w + coalesce(te.progression_kg, 0) + st.w * coalesce(te.progression_pct, 0) / 100) * 4) / 4
    end
  from te
  left join stats st on st.te_id = te.id
  order by te.position;
$$;

revoke execute on function public.template_suggestions(uuid) from public, anon;
grant  execute on function public.template_suggestions(uuid) to authenticated;

-- =====================================================================
-- exercise_history(p_exercise): the caller's own history for one exercise, for the live session.
--   last_date / last_sets  the most recent (non-deleted) workout that logged it, sets in order
--                          (jsonb: [{ reps, weight_kg, duration_sec, distance_km, rir, is_warmup }])
--   best_e1rm_kg           best RIR-aware Epley e1RM over working sets (warm-ups excluded)
--   best_weight_kg         heaviest working set
-- =====================================================================
create or replace function public.exercise_history(p_exercise uuid)
returns table (last_date date, last_sets jsonb, best_e1rm_kg numeric, best_weight_kg numeric)
language sql stable security definer set search_path = public as $$
  with mine as (
    select we.id as we_id, c.local_date, c.created_at
    from public.workout_exercises we
    join public.workout_checkins c on c.id = we.checkin_id
    where c.user_id = auth.uid() and c.deleted_at is null and we.exercise_id = p_exercise
  ),
  last_we as (select * from mine order by local_date desc, created_at desc limit 1),
  best as (
    select max(public.e1rm_epley_rir(ws.weight_kg, ws.reps, ws.rir)) as e1rm, max(ws.weight_kg) as w
    from mine m
    join public.workout_sets ws on ws.workout_exercise_id = m.we_id
    where not ws.is_warmup and ws.weight_kg > 0 and ws.reps > 0
  )
  select
    l.local_date,
    coalesce((
      select jsonb_agg(jsonb_build_object(
               'reps', ws.reps, 'weight_kg', ws.weight_kg, 'duration_sec', ws.duration_sec,
               'distance_km', ws.distance_km, 'rir', ws.rir, 'is_warmup', ws.is_warmup) order by ws.set_number)
      from public.workout_sets ws where ws.workout_exercise_id = l.we_id
    ), '[]'::jsonb),
    round(b.e1rm, 1),
    b.w
  from best b
  left join last_we l on true
  where auth.uid() is not null;
$$;

revoke execute on function public.exercise_history(uuid) from public, anon;
grant  execute on function public.exercise_history(uuid) to authenticated;

-- =====================================================================
-- update_workout(p_id, payload): the owner edits a workout logged in the last 7 days.
-- payload = {
--   duration_min?, caption?, category?, feel?,
--   sets?: [{ id, weight_kg?, reps?, rir?, is_warmup? }]     (ids must belong to this workout)
-- }
-- Never changes local_date / ended_at (the workout day is server-authoritative – anti-cheat).
-- Recomputes calories (duration / category) and total volume.
-- =====================================================================
create or replace function public.update_workout(p_id uuid, payload jsonb)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_user     uuid := auth.uid();
  v_row      public.workout_checkins;
  v_weight   numeric;
  v_minutes  int;
  v_category text;
  v_set      jsonb;
  v_feel     smallint;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_row from public.workout_checkins where id = p_id and deleted_at is null for update;
  if not found or v_row.user_id <> v_user then
    raise exception 'Workout not found';
  end if;
  if v_row.created_at < now() - interval '7 days' or coalesce(v_row.ended_at, v_row.created_at) < now() - interval '7 days' then
    raise exception 'Workouts can only be edited for 7 days';
  end if;

  v_minutes := coalesce(nullif(payload ->> 'duration_min', '')::int, v_row.duration_min);
  if v_minutes is not null and v_minutes not between 1 and 600 then
    raise exception 'Duration must be between 1 and 600 minutes';
  end if;

  v_category := case when payload ? 'category' then nullif(payload ->> 'category', '') else v_row.category end;
  if v_category is not null and v_category not in
     ('Strength', 'Cardio', 'Running', 'Walking', 'Cycling', 'Yoga', 'HIIT', 'Functional', 'Sports', 'Other') then
    raise exception 'Invalid category';
  end if;

  v_feel := case when payload ? 'feel' then nullif(payload ->> 'feel', '')::smallint else v_row.feel end;
  if v_feel is not null and v_feel not between 1 and 3 then
    raise exception 'Invalid rating';
  end if;

  for v_set in select * from jsonb_array_elements(coalesce(payload -> 'sets', '[]'::jsonb)) loop
    update public.workout_sets ws set
      weight_kg = case when v_set ? 'weight_kg' then nullif(v_set ->> 'weight_kg', '')::numeric else ws.weight_kg end,
      reps      = case when v_set ? 'reps'      then nullif(v_set ->> 'reps', '')::int          else ws.reps end,
      rir       = case when v_set ? 'rir'       then nullif(v_set ->> 'rir', '')::numeric       else ws.rir end,
      is_warmup = case when v_set ? 'is_warmup' then coalesce((v_set ->> 'is_warmup')::boolean, false) else ws.is_warmup end
    from public.workout_exercises we
    where ws.id = (v_set ->> 'id')::uuid
      and we.id = ws.workout_exercise_id
      and we.checkin_id = p_id;
    if not found then
      raise exception 'Set not found';
    end if;
  end loop;

  select weight_kg into v_weight from public.profiles where id = v_user;

  update public.workout_checkins c set
    duration_min    = v_minutes,
    started_at      = case when v_minutes is not null and c.ended_at is not null then c.ended_at - make_interval(mins => v_minutes) else c.started_at end,
    caption         = case when payload ? 'caption' then nullif(left(trim(payload ->> 'caption'), 500), '') else c.caption end,
    category        = v_category,
    feel            = v_feel,
    calories_kcal   = case when v_minutes is null then c.calories_kcal
                           else round(public.workout_met(v_category) * coalesce(v_weight, 70) * (v_minutes / 60.0))::int end,
    total_volume_kg = coalesce((
      select sum(coalesce(ws.reps, 0) * coalesce(ws.weight_kg, 0))
      from public.workout_exercises we
      join public.workout_sets ws on ws.workout_exercise_id = we.id
      where we.checkin_id = p_id and not ws.is_warmup
    ), 0)
  where c.id = p_id;
end;
$$;

revoke execute on function public.update_workout(uuid, jsonb) from public, anon;
grant  execute on function public.update_workout(uuid, jsonb) to authenticated;

-- =====================================================================
-- set_workout_feel(p_id, p_feel): rate your own workout (finish screen / detail). Owner only, any time.
-- =====================================================================
create or replace function public.set_workout_feel(p_id uuid, p_feel smallint)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_feel is not null and p_feel not between 1 and 3 then
    raise exception 'Invalid rating';
  end if;
  update public.workout_checkins set feel = p_feel
  where id = p_id and user_id = auth.uid() and deleted_at is null;
  if not found then
    raise exception 'Workout not found';
  end if;
end;
$$;

revoke execute on function public.set_workout_feel(uuid, smallint) from public, anon;
grant  execute on function public.set_workout_feel(uuid, smallint) to authenticated;

-- =====================================================================
-- member_muscle_sets: warm-up sets no longer count toward muscle volume / fatigue.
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
      and not ws.is_warmup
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

commit;
