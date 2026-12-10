-- REPULSE migration: workout templates (built-in, private, squad-shared), weekly plan, exercise how-to cues.
begin;

-- =====================================================================
-- Exercise instructions (short how-to cues shown in the picker / session)
-- =====================================================================
alter table public.exercises add column if not exists instructions text check (char_length(instructions) <= 600);

update public.exercises e set instructions = v.cue
from (values
  ('Bench Press', 'Lie with eyes under the bar, feet planted and shoulder blades pinched. Lower to mid-chest, then press up and slightly back.'),
  ('Incline Bench Press', 'Set the bench to 30–45°. Lower the bar to your upper chest with elbows tucked about 45°, then press to lockout.'),
  ('Dumbbell Bench Press', 'Start with dumbbells over your chest, palms forward. Lower until elbows sit just below the bench, then press together.'),
  ('Incline Dumbbell Press', 'On a 30–45° bench, lower the dumbbells to upper-chest level and press up in a slight arc without clanking them.'),
  ('Chest Fly', 'With a soft bend in the elbows, open your arms wide until you feel a chest stretch, then hug the weights back together.'),
  ('Cable Crossover', 'Step forward with a staggered stance and sweep the handles down and together in front of your hips. Control the return.'),
  ('Push-up', 'Hands under shoulders, body in one straight line. Lower your chest to just above the floor and push back up.'),
  ('Dips', 'Support yourself on the bars, lean slightly forward and lower until shoulders are level with elbows. Press back to lockout.'),
  ('Deadlift', 'Bar over mid-foot, hinge and grip just outside your legs. Brace, push the floor away and stand tall with a neutral back.'),
  ('Barbell Row', 'Hinge to about 45° with a flat back. Pull the bar to your lower ribs, squeeze the shoulder blades, lower under control.'),
  ('Dumbbell Row', 'One hand and knee on a bench, back flat. Row the dumbbell to your hip, pause, then lower to a full stretch.'),
  ('Lat Pulldown', 'Grip slightly wider than shoulders, chest up. Pull the bar to your upper chest by driving elbows down, then let it rise slowly.'),
  ('Seated Cable Row', 'Sit tall with knees soft. Pull the handle to your belly button, squeeze the shoulder blades, and return without rounding.'),
  ('Pull-up', 'Hang with an overhand grip. Pull your chest toward the bar until the chin clears it, then lower to a full hang.'),
  ('Chin-up', 'Hang with palms facing you, shoulder width. Pull until your chin clears the bar, then lower all the way down.'),
  ('Overhead Press', 'Bar on front shoulders, glutes and core tight. Press straight overhead, moving your head back then through at the top.'),
  ('Dumbbell Shoulder Press', 'Start with dumbbells at ear height, palms forward. Press overhead until arms are straight without arching your back.'),
  ('Lateral Raise', 'With a slight elbow bend, raise the dumbbells out to the side to shoulder height, leading with the elbows. Lower slowly.'),
  ('Rear Delt Fly', 'Hinge forward with a flat back and raise the dumbbells out wide, squeezing the back of the shoulders. Lower with control.'),
  ('Face Pull', 'Set the rope at face height. Pull it toward your forehead, flaring the elbows and rotating hands back at the end.'),
  ('Barbell Curl', 'Elbows pinned at your sides, curl the bar up to your shoulders without swinging. Lower all the way down.'),
  ('Dumbbell Curl', 'Curl the dumbbells up while turning palms toward the ceiling. Keep elbows still and lower slowly.'),
  ('Hammer Curl', 'Hold the dumbbells with palms facing each other and curl to the shoulder, keeping elbows tucked.'),
  ('Tricep Pushdown', 'Elbows tucked at your sides, push the bar or rope down until arms are straight. Let it rise only to 90°.'),
  ('Skull Crusher', 'Lying on a bench, lower the bar toward your forehead by bending only the elbows, then extend back to straight arms.'),
  ('Overhead Tricep Extension', 'Hold one dumbbell overhead with both hands. Lower it behind your head with elbows pointing up, then extend.'),
  ('Back Squat', 'Bar on upper back, feet shoulder width. Sit down and back until hips pass knees, then drive up through mid-foot.'),
  ('Front Squat', 'Bar resting on the front of your shoulders, elbows high. Squat straight down with an upright torso and stand back up.'),
  ('Leg Press', 'Feet shoulder width on the platform. Lower until knees reach about 90° without your lower back lifting, then press.'),
  ('Romanian Deadlift', 'Soft knees, push your hips back and slide the bar down your thighs until you feel a hamstring stretch. Drive hips forward.'),
  ('Lunges', 'Step forward and lower until both knees are about 90°, front knee over the ankle. Push back up and alternate legs.'),
  ('Bulgarian Split Squat', 'Rear foot on a bench, front foot well forward. Lower straight down until the back knee nearly touches, then drive up.'),
  ('Leg Extension', 'Pad on your lower shins. Straighten your legs fully, squeeze the quads for a beat, then lower slowly.'),
  ('Leg Curl', 'Pad just above your heels. Curl your heels toward your glutes, pause, and return under control.'),
  ('Calf Raise', 'Balls of the feet on the edge, heels low. Rise as high as you can onto your toes, pause, then lower to a full stretch.'),
  ('Hip Thrust', 'Upper back on a bench, bar over your hips. Drive through your heels until hips are level, squeeze glutes, lower.'),
  ('Plank', 'Forearms under shoulders, body straight from head to heels. Brace your abs and squeeze your glutes; don’t let hips sag.'),
  ('Crunches', 'Lie with knees bent, hands by your temples. Curl your shoulders off the floor using your abs, then lower slowly.'),
  ('Hanging Leg Raise', 'Hang from a bar with straight arms. Raise your legs to hip height or higher without swinging, then lower slowly.'),
  ('Russian Twist', 'Sit leaning back with feet up or down. Rotate your torso side to side, touching the floor beside each hip.'),
  ('Cable Crunch', 'Kneel facing the cable with the rope by your head. Crunch your ribs toward your hips, keeping hips still.'),
  ('Burpees', 'Squat, kick your feet back to a plank, do a push-up, jump the feet in, then explode up into a jump.'),
  ('Kettlebell Swing', 'Hinge and hike the bell between your legs, then snap the hips forward to float it to chest height. Arms stay loose.'),
  ('Clean and Press', 'Pull the bar from the floor and catch it on your front shoulders, then press it overhead in one fluid motion.'),
  ('Treadmill Run', 'Run tall with relaxed shoulders and quick, light steps. Set a 1% incline to mimic outdoor running.'),
  ('Outdoor Run', 'Start easy for the first few minutes, keep a conversational pace and land with your feet under your hips.'),
  ('Cycling', 'Set the saddle so your knee is slightly bent at the bottom. Keep a steady cadence and a relaxed upper body.'),
  ('Rowing Machine', 'Drive with legs first, then lean back and pull the handle to your ribs. Return arms, body, then legs.'),
  ('Elliptical', 'Stand tall, push and pull the handles, and drive through your heels. Keep a steady, smooth rhythm.'),
  ('Jump Rope', 'Stay on the balls of your feet with small hops. Turn the rope from the wrists, elbows close to your sides.'),
  ('Stair Climber', 'Stand upright and only lightly touch the rails. Push through the whole foot on each step.')
) as v(name, cue)
where e.name = v.name and e.created_by is null;

-- =====================================================================
-- Workout templates
--   owner_id null            → built-in (readable by every signed-in user)
--   owner_id set, squad null → private to the owner
--   owner_id set, squad set  → shared with that squad (readable by its members)
-- =====================================================================
create table public.workout_templates (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid references public.profiles (id) on delete cascade,
  squad_id     uuid references public.squads (id) on delete set null,
  name         text not null check (char_length(btrim(name)) between 1 and 80),
  category     text not null default 'Strength'
               check (category in ('Strength', 'Cardio', 'Running', 'Walking', 'Cycling', 'Yoga', 'HIIT', 'Functional', 'Sports', 'Other')),
  description  text check (char_length(description) <= 500),
  est_minutes  int check (est_minutes between 1 and 600),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (owner_id is not null or squad_id is null)
);
create unique index workout_templates_builtin_name_idx on public.workout_templates (lower(name)) where owner_id is null;
create index workout_templates_owner_idx on public.workout_templates (owner_id);
create index workout_templates_squad_idx on public.workout_templates (squad_id) where squad_id is not null;

create trigger workout_templates_updated_at before update on public.workout_templates
  for each row execute function public.set_updated_at();

create table public.template_exercises (
  id                   uuid primary key default gen_random_uuid(),
  template_id          uuid not null references public.workout_templates (id) on delete cascade,
  exercise_id          uuid not null references public.exercises (id) on delete cascade,
  position             int  not null check (position between 1 and 100),
  target_sets          int  not null default 3 check (target_sets between 1 and 20),
  target_reps          int  check (target_reps between 0 and 1000),
  target_weight_kg     numeric(6,2) check (target_weight_kg between 0 and 1000),
  target_duration_sec  int  check (target_duration_sec between 0 and 86400),
  rest_sec             int  not null default 90 check (rest_sec between 0 and 1800),
  -- Consecutive rows with the same superset_group are performed alternately (A1, B1, A2, B2 …).
  superset_group       smallint check (superset_group between 1 and 40),
  -- Progression: suggest +X kg and/or +X % once per week, optionally only if every target rep was hit last time.
  progression_kg       numeric(5,2) check (progression_kg between 0 and 50),
  progression_pct      numeric(5,2) check (progression_pct between 0 and 50),
  progression_requires_all_reps boolean not null default false,
  unique (template_id, position)
);
create index template_exercises_exercise_idx on public.template_exercises (exercise_id);

-- Weekly plan: one entry per weekday (0 = Monday … 6 = Sunday), private to the user.
-- template_id null = an explicit rest day; no row = nothing planned.
create table public.plan_days (
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  weekday      smallint not null check (weekday between 0 and 6),
  template_id  uuid references public.workout_templates (id) on delete cascade,
  primary key (user_id, weekday)
);
create index plan_days_template_idx on public.plan_days (template_id);

-- How the member trains: a fixed week (plan_days) or a rotation (A → B → C … regardless of weekday).
create table public.plan_settings (
  user_id        uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  mode           text not null default 'fixed' check (mode in ('fixed', 'rotation')),
  rotation       uuid[] not null default '{}' check (cardinality(rotation) <= 14),
  rotation_next  int not null default 0 check (rotation_next between 0 and 13),
  updated_at     timestamptz not null default now()
);
create trigger plan_settings_updated_at before update on public.plan_settings
  for each row execute function public.set_updated_at();

-- =====================================================================
-- Helpers (security definer → no RLS recursion between exercises ↔ templates)
-- =====================================================================

-- Exercises used in a template shared to one of my squads (so squadmates can see custom moves in it).
create or replace function public.exercise_in_shared_template(p_exercise uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.template_exercises te
    join public.workout_templates t on t.id = te.template_id
    where te.exercise_id = p_exercise
      and t.squad_id is not null
      and public.is_squad_member(t.squad_id)
  );
$$;

-- Exercises I may put into a template: built-in, my own, or one I can already see in a squad template.
create or replace function public.can_use_exercise(p_exercise uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.exercises e
    where e.id = p_exercise and (e.created_by is null or e.created_by = auth.uid())
  ) or public.exercise_in_shared_template(p_exercise);
$$;

revoke execute on function public.exercise_in_shared_template(uuid) from public, anon;
revoke execute on function public.can_use_exercise(uuid)            from public, anon;
grant  execute on function public.exercise_in_shared_template(uuid) to authenticated;
grant  execute on function public.can_use_exercise(uuid)            to authenticated;

-- =====================================================================
-- RLS
-- =====================================================================
alter table public.workout_templates  enable row level security;
alter table public.template_exercises enable row level security;
alter table public.plan_days          enable row level security;
alter table public.plan_settings      enable row level security;

create policy "plan_settings: own" on public.plan_settings
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "templates: read built-in, own, squad-shared" on public.workout_templates
  for select to authenticated using (
    owner_id is null
    or owner_id = auth.uid()
    or (squad_id is not null and public.is_squad_member(squad_id))
  );
create policy "templates: create own" on public.workout_templates
  for insert to authenticated with check (
    owner_id = auth.uid() and (squad_id is null or public.is_squad_member(squad_id))
  );
create policy "templates: update own" on public.workout_templates
  for update to authenticated using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and (squad_id is null or public.is_squad_member(squad_id)));
create policy "templates: delete own" on public.workout_templates
  for delete to authenticated using (owner_id = auth.uid());

create policy "template_exercises: read with template" on public.template_exercises
  for select to authenticated using (
    exists (select 1 from public.workout_templates t where t.id = template_id)
  );
create policy "template_exercises: owner inserts" on public.template_exercises
  for insert to authenticated with check (
    exists (select 1 from public.workout_templates t where t.id = template_id and t.owner_id = auth.uid())
    and public.can_use_exercise(exercise_id)
  );
create policy "template_exercises: owner updates" on public.template_exercises
  for update to authenticated
  using (exists (select 1 from public.workout_templates t where t.id = template_id and t.owner_id = auth.uid()))
  with check (
    exists (select 1 from public.workout_templates t where t.id = template_id and t.owner_id = auth.uid())
    and public.can_use_exercise(exercise_id)
  );
create policy "template_exercises: owner deletes" on public.template_exercises
  for delete to authenticated using (
    exists (select 1 from public.workout_templates t where t.id = template_id and t.owner_id = auth.uid())
  );

create policy "plan_days: own" on public.plan_days
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and (template_id is null or exists (select 1 from public.workout_templates t where t.id = template_id)));

-- Squadmates can read custom exercises that appear in a template shared with their squad.
create policy "exercises: read via squad template" on public.exercises
  for select to authenticated using (created_by is not null and public.exercise_in_shared_template(id));

grant select, insert, update, delete on public.workout_templates, public.template_exercises, public.plan_days, public.plan_settings to authenticated;

-- Rotation: after a workout from the rotation's next routine is posted, move on to the following one.
-- No-op unless the member is in rotation mode and p_template is the routine that was due.
create or replace function public.advance_rotation(p_template uuid)
returns int
language sql security invoker set search_path = public as $$
  update public.plan_settings
  set rotation_next = (rotation_next + 1) % cardinality(rotation)
  where user_id = auth.uid()
    and mode = 'rotation'
    and cardinality(rotation) > 0
    and rotation[(rotation_next % cardinality(rotation)) + 1] = p_template
  returning rotation_next;
$$;

revoke execute on function public.advance_rotation(uuid) from public, anon;
grant  execute on function public.advance_rotation(uuid) to authenticated;

-- =====================================================================
-- save_template(payload): create or update a template and replace its exercises atomically.
-- payload = { id?, name, category, description?, est_minutes?, squad_id?,
--             exercises: [{ exercise_id, target_sets, target_reps?, target_weight_kg?, target_duration_sec?, rest_sec?,
--                           superset_group?, progression_kg?, progression_pct?, progression_requires_all_reps? }] }
-- Runs as the caller (security invoker) so every write is checked by the RLS policies above.
-- =====================================================================
create or replace function public.save_template(payload jsonb)
returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_id   uuid := nullif(payload ->> 'id', '')::uuid;
  v_ex   jsonb;
  v_pos  int := 0;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;
  if jsonb_array_length(coalesce(payload -> 'exercises', '[]'::jsonb)) > 40 then
    raise exception 'A template can have at most 40 exercises';
  end if;

  if v_id is null then
    insert into public.workout_templates (owner_id, squad_id, name, category, description, est_minutes)
    values (
      v_user,
      nullif(payload ->> 'squad_id', '')::uuid,
      btrim(payload ->> 'name'),
      coalesce(nullif(payload ->> 'category', ''), 'Strength'),
      nullif(btrim(payload ->> 'description'), ''),
      nullif(payload ->> 'est_minutes', '')::int
    )
    returning id into v_id;
  else
    update public.workout_templates set
      squad_id    = nullif(payload ->> 'squad_id', '')::uuid,
      name        = btrim(payload ->> 'name'),
      category    = coalesce(nullif(payload ->> 'category', ''), 'Strength'),
      description = nullif(btrim(payload ->> 'description'), ''),
      est_minutes = nullif(payload ->> 'est_minutes', '')::int
    where id = v_id and owner_id = v_user;
    if not found then
      raise exception 'Template not found or not yours';
    end if;
    delete from public.template_exercises where template_id = v_id;
  end if;

  for v_ex in select * from jsonb_array_elements(coalesce(payload -> 'exercises', '[]'::jsonb)) loop
    v_pos := v_pos + 1;
    insert into public.template_exercises (
      template_id, exercise_id, position, target_sets, target_reps, target_weight_kg, target_duration_sec, rest_sec,
      superset_group, progression_kg, progression_pct, progression_requires_all_reps
    )
    values (
      v_id,
      (v_ex ->> 'exercise_id')::uuid,
      v_pos,
      coalesce(nullif(v_ex ->> 'target_sets', '')::int, 3),
      nullif(v_ex ->> 'target_reps', '')::int,
      nullif(v_ex ->> 'target_weight_kg', '')::numeric,
      nullif(v_ex ->> 'target_duration_sec', '')::int,
      coalesce(nullif(v_ex ->> 'rest_sec', '')::int, 90),
      nullif(v_ex ->> 'superset_group', '')::smallint,
      nullif(v_ex ->> 'progression_kg', '')::numeric,
      nullif(v_ex ->> 'progression_pct', '')::numeric,
      coalesce((v_ex ->> 'progression_requires_all_reps')::boolean, false)
    );
  end loop;

  return v_id;
end;
$$;

revoke execute on function public.save_template(jsonb) from public, anon;
grant  execute on function public.save_template(jsonb) to authenticated;

-- =====================================================================
-- template_suggestions(template): per template row, my last top weight for that exercise and the
-- suggested weight for today after applying the row's progression rule:
--   • no history            → target_weight_kg
--   • no rule               → last weight
--   • rule needs all reps and a set missed its target → last weight (repeat)
--   • already trained it this week → last weight (progress at most once per week)
--   • otherwise             → last + progression_kg + last × progression_pct %, rounded to 0.25 kg
-- Runs as the caller: only my own workouts are considered.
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
    join public.workout_sets s on s.workout_exercise_id = l.we_id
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
-- Built-in plans
-- =====================================================================
insert into public.workout_templates (name, category, description, est_minutes) values
  ('Push Day', 'Strength', 'Chest, shoulders and triceps. Heavy presses first, isolation to finish.', 50),
  ('Pull Day', 'Strength', 'Back and biceps built around the deadlift and pull-ups.', 50),
  ('Leg Day', 'Strength', 'Squat-led lower body session for quads, hamstrings, glutes and calves.', 55),
  ('Full Body Beginner', 'Strength', 'Five foundational lifts, moderate reps. Perfect for your first months of training.', 40),
  ('Upper Body', 'Strength', 'Balanced push + pull upper session for a 4-day upper/lower split.', 45),
  ('Lower Body', 'Strength', 'Front squats, hip thrusts and single-leg work for a 4-day split.', 45),
  ('20-min HIIT', 'HIIT', 'Short rests, big effort. Move fast between exercises to keep the heart rate up.', 20),
  ('Core Blast', 'Functional', 'Anti-extension, flexion and rotation for a strong, stable trunk.', 20);

insert into public.template_exercises (template_id, exercise_id, position, target_sets, target_reps, target_duration_sec, rest_sec)
select t.id, e.id, v.pos, v.sets, v.reps, v.dur, v.rest
from (values
  ('Push Day', 1, 'Bench Press', 4, 8, null, 120),
  ('Push Day', 2, 'Incline Dumbbell Press', 3, 10, null, 90),
  ('Push Day', 3, 'Overhead Press', 3, 8, null, 120),
  ('Push Day', 4, 'Lateral Raise', 3, 15, null, 60),
  ('Push Day', 5, 'Tricep Pushdown', 3, 12, null, 60),
  ('Push Day', 6, 'Dips', 3, 10, null, 90),

  ('Pull Day', 1, 'Deadlift', 3, 5, null, 180),
  ('Pull Day', 2, 'Pull-up', 4, 8, null, 120),
  ('Pull Day', 3, 'Barbell Row', 3, 8, null, 90),
  ('Pull Day', 4, 'Seated Cable Row', 3, 12, null, 90),
  ('Pull Day', 5, 'Face Pull', 3, 15, null, 60),
  ('Pull Day', 6, 'Barbell Curl', 3, 10, null, 60),
  ('Pull Day', 7, 'Hammer Curl', 3, 12, null, 60),

  ('Leg Day', 1, 'Back Squat', 4, 6, null, 180),
  ('Leg Day', 2, 'Romanian Deadlift', 3, 8, null, 120),
  ('Leg Day', 3, 'Leg Press', 3, 12, null, 90),
  ('Leg Day', 4, 'Bulgarian Split Squat', 3, 10, null, 90),
  ('Leg Day', 5, 'Leg Curl', 3, 12, null, 60),
  ('Leg Day', 6, 'Calf Raise', 4, 15, null, 60),

  ('Full Body Beginner', 1, 'Back Squat', 3, 10, null, 90),
  ('Full Body Beginner', 2, 'Bench Press', 3, 10, null, 90),
  ('Full Body Beginner', 3, 'Dumbbell Row', 3, 10, null, 90),
  ('Full Body Beginner', 4, 'Dumbbell Shoulder Press', 3, 10, null, 90),
  ('Full Body Beginner', 5, 'Plank', 3, null, 30, 60),

  ('Upper Body', 1, 'Bench Press', 4, 8, null, 120),
  ('Upper Body', 2, 'Barbell Row', 4, 8, null, 120),
  ('Upper Body', 3, 'Dumbbell Shoulder Press', 3, 10, null, 90),
  ('Upper Body', 4, 'Lat Pulldown', 3, 10, null, 90),
  ('Upper Body', 5, 'Dumbbell Curl', 3, 12, null, 60),
  ('Upper Body', 6, 'Overhead Tricep Extension', 3, 12, null, 60),

  ('Lower Body', 1, 'Front Squat', 4, 8, null, 150),
  ('Lower Body', 2, 'Hip Thrust', 3, 10, null, 90),
  ('Lower Body', 3, 'Lunges', 3, 12, null, 90),
  ('Lower Body', 4, 'Leg Extension', 3, 12, null, 60),
  ('Lower Body', 5, 'Leg Curl', 3, 12, null, 60),
  ('Lower Body', 6, 'Calf Raise', 3, 15, null, 60),

  ('20-min HIIT', 1, 'Burpees', 4, 12, null, 30),
  ('20-min HIIT', 2, 'Kettlebell Swing', 4, 15, null, 30),
  ('20-min HIIT', 3, 'Jump Rope', 4, null, 60, 30),
  ('20-min HIIT', 4, 'Push-up', 4, 15, null, 30),
  ('20-min HIIT', 5, 'Russian Twist', 4, 20, null, 30),

  ('Core Blast', 1, 'Plank', 3, null, 45, 45),
  ('Core Blast', 2, 'Hanging Leg Raise', 3, 12, null, 60),
  ('Core Blast', 3, 'Russian Twist', 3, 20, null, 45),
  ('Core Blast', 4, 'Cable Crunch', 3, 15, null, 60),
  ('Core Blast', 5, 'Crunches', 3, 20, null, 45)
) as v(tname, pos, ename, sets, reps, dur, rest)
join public.workout_templates t on t.name = v.tname and t.owner_id is null
join public.exercises e on e.name = v.ename and e.created_by is null;

-- Built-in progression rules (linear, only after a clean session) and one superset.
update public.template_exercises te
set progression_kg = v.kg, progression_requires_all_reps = true
from (values
  ('Push Day', 'Bench Press', 2.5),
  ('Pull Day', 'Deadlift', 5.0),
  ('Leg Day', 'Back Squat', 2.5),
  ('Full Body Beginner', 'Back Squat', 2.5),
  ('Full Body Beginner', 'Bench Press', 2.5),
  ('Full Body Beginner', 'Dumbbell Row', 1.0),
  ('Full Body Beginner', 'Dumbbell Shoulder Press', 1.0)
) as v(tname, ename, kg),
public.workout_templates t, public.exercises e
where t.name = v.tname and t.owner_id is null and e.name = v.ename and e.created_by is null
  and te.template_id = t.id and te.exercise_id = e.id;

update public.template_exercises te
set superset_group = 1
from public.workout_templates t, public.exercises e
where t.name = 'Upper Body' and t.owner_id is null and te.template_id = t.id and te.exercise_id = e.id
  and e.created_by is null and e.name in ('Dumbbell Curl', 'Overhead Tricep Extension');

commit;
