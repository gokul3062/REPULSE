#!/usr/bin/env node
// Generates supabase/migrations/20260118000000_exercise_library.sql from free-exercise-db's exercises.json.
//
//   node scripts/gen-exercise-library.mjs <path-to-exercises.json>
//
// Source: https://github.com/yuhonas/free-exercise-db (Unlicense / public domain), dist/exercises.json at the commit
// pinned in src/features/exercises/images.ts. The raw JSON is not committed — only this script and its output.
//
// What it does
// - Maps the dataset's muscles / equipment / category onto REPULSE's vocabulary (muscle_keys(), equipment check).
// - Built-ins that already exist (Bench Press, Back Squat, Pull-up …) are ENRICHED (images, steps, level, source_id)
//   instead of duplicated: exact name matches plus the hand-picked ALIASES below. Their curated name, group,
//   equipment, tracking and muscles stay exactly as they are (workouts, templates and tests depend on them).
// - Every other exercise is upserted on source_id, so the migration is idempotent and re-runnable.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const input = process.argv[2]
if (!input) {
  console.error('usage: node scripts/gen-exercise-library.mjs <path-to-exercises.json>')
  process.exit(1)
}
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../supabase/migrations/20260118000000_exercise_library.sql')
const SOURCE = 'free-exercise-db'
const data = JSON.parse(readFileSync(input, 'utf8'))

/** Existing built-in name → free-exercise-db id (in addition to exact, case-insensitive name matches). */
const ALIASES = {
  'Back Squat': 'Barbell_Squat',
  'Barbell Row': 'Bent_Over_Barbell_Row',
  'Bench Press': 'Barbell_Bench_Press_-_Medium_Grip',
  'Calf Raise': 'Standing_Calf_Raises',
  'Chest Fly': 'Dumbbell_Flyes',
  Cycling: 'Bicycling',
  Deadlift: 'Barbell_Deadlift',
  Dips: 'Dips_-_Chest_Version',
  'Dumbbell Curl': 'Dumbbell_Bicep_Curl',
  'Dumbbell Row': 'One-Arm_Dumbbell_Row',
  Elliptical: 'Elliptical_Trainer',
  'Front Squat': 'Front_Squat_Clean_Grip',
  'Hammer Curl': 'Hammer_Curls',
  'Hip Thrust': 'Barbell_Hip_Thrust',
  'Incline Bench Press': 'Barbell_Incline_Bench_Press_-_Medium_Grip',
  'Jump Rope': 'Rope_Jumping',
  'Lat Pulldown': 'Wide-Grip_Lat_Pulldown',
  'Lateral Raise': 'Side_Lateral_Raise',
  'Leg Curl': 'Lying_Leg_Curls',
  'Leg Extension': 'Leg_Extensions',
  Lunges: 'Dumbbell_Lunges',
  'Overhead Press': 'Standing_Military_Press',
  'Overhead Tricep Extension': 'Standing_Dumbbell_Triceps_Extension',
  'Pull-up': 'Pullups',
  'Push-up': 'Pushups',
  'Rear Delt Fly': 'Reverse_Flyes',
  'Rowing Machine': 'Rowing_Stationary',
  'Seated Cable Row': 'Seated_Cable_Rows',
  'Skull Crusher': 'EZ-Bar_Skullcrusher',
  'Stair Climber': 'Stairmaster',
  'Treadmill Run': 'Running_Treadmill',
  'Tricep Pushdown': 'Triceps_Pushdown',
}

/** Our own how-to for the few dataset entries that ship without instructions. */
const FALLBACK_STEPS = {
  Iron_Cross: [
    'Stand with feet shoulder-width apart, a light dumbbell in each hand at your sides.',
    'Squat down while raising the dumbbells in front of you to shoulder height, arms straight.',
    'Stand back up as you open your arms out to the sides into a T.',
    'Bring the arms back to the front and lower them as you return to the start. Keep the weights light and controlled.',
  ],
  'One-Arm_Kettlebell_Swings': [
    'Stand with feet a little wider than hip-width, the kettlebell on the floor in front of you.',
    'Hinge at the hips with a flat back and grip the handle with one hand.',
    'Hike the bell back between your legs, then drive the hips forward to swing it up to chest height.',
    'Let it fall back between the legs, hinging again, and repeat. Switch hands after the set.',
  ],
  Push_Press: [
    'Hold a barbell in the front rack at your shoulders, hands just outside shoulder width.',
    'Dip a few centimetres by bending the knees, keeping the torso upright.',
    'Drive up through the legs and press the bar overhead in one motion until the arms lock out.',
    'Lower the bar back to the shoulders under control and reset.',
  ],
  Side_Bridge: [
    'Lie on your side, forearm on the floor under your shoulder and legs stacked.',
    'Lift your hips so your body forms a straight line from head to feet.',
    'Hold the position, breathing steadily, without letting the hips sag.',
    'Lower down and switch sides.',
  ],
  Side_Jackknife: [
    'Lie on your side with legs straight and stacked, bottom forearm on the floor for support.',
    'Place the top hand behind your head.',
    'Raise your legs and upper body toward each other, squeezing the side of your waist.',
    'Lower slowly and repeat, then switch sides.',
  ],
}
const stepsOf = (e) => {
  const s = e.instructions.map(clean).filter(Boolean)
  return s.length ? s : (FALLBACK_STEPS[e.id] ?? [])
}

/** The 51 built-ins seeded by earlier migrations (20260103 workouts). */
const BUILTINS = `Back Squat|Barbell Curl|Barbell Row|Bench Press|Bulgarian Split Squat|Burpees|Cable Crossover|Cable Crunch|Calf Raise|Chest Fly|Chin-up|Clean and Press|Crunches|Cycling|Deadlift|Dips|Dumbbell Bench Press|Dumbbell Curl|Dumbbell Row|Dumbbell Shoulder Press|Elliptical|Face Pull|Front Squat|Hammer Curl|Hanging Leg Raise|Hip Thrust|Incline Bench Press|Incline Dumbbell Press|Jump Rope|Kettlebell Swing|Lat Pulldown|Lateral Raise|Leg Curl|Leg Extension|Leg Press|Lunges|Outdoor Run|Overhead Press|Overhead Tricep Extension|Plank|Pull-up|Push-up|Rear Delt Fly|Romanian Deadlift|Rowing Machine|Russian Twist|Seated Cable Row|Skull Crusher|Stair Climber|Treadmill Run|Tricep Pushdown`.split('|')

// ------------------------------------------------------------------------------------------------ mapping
const EQUIPMENT = {
  barbell: 'barbell',
  dumbbell: 'dumbbell',
  machine: 'machine',
  cable: 'cable',
  'body only': 'bodyweight',
  kettlebells: 'kettlebell',
  bands: 'band',
  'e-z curl bar': 'ez_bar',
  'medicine ball': 'medicine_ball',
  'exercise ball': 'exercise_ball',
  'foam roll': 'foam_roll',
  other: 'other',
}
const CATEGORY = {
  strength: 'strength',
  stretching: 'stretching',
  plyometrics: 'plyometrics',
  strongman: 'strongman',
  powerlifting: 'powerlifting',
  cardio: 'cardio',
  'olympic weightlifting': 'olympic_weightlifting',
}
const GROUP_OF = {
  chest: 'chest',
  lats: 'back',
  'middle back': 'back',
  'lower back': 'back',
  traps: 'back',
  neck: 'back',
  shoulders: 'shoulders',
  biceps: 'arms',
  triceps: 'arms',
  forearms: 'arms',
  quadriceps: 'legs',
  hamstrings: 'legs',
  glutes: 'legs',
  calves: 'legs',
  adductors: 'legs',
  abductors: 'legs',
  abdominals: 'core',
}
const MUSCLE_KEYS = new Set(['chest', 'front_delts', 'side_delts', 'rear_delts', 'biceps', 'triceps', 'forearms', 'abs', 'obliques', 'lats', 'upper_back', 'traps', 'lower_back', 'glutes', 'quads', 'hamstrings', 'adductors', 'calves'])

/** One dataset muscle → our muscle keys. `shoulders` is split into delt heads using the exercise name. */
function muscleKeys(raw, name, primary) {
  switch (raw) {
    case 'abdominals':
      return /oblique|twist|side bend|side bridge|side jackknife|wood ?chop|russian|side plank|windmill|saxon/i.test(name) ? (primary ? ['obliques', 'abs'] : ['obliques']) : ['abs']
    case 'quadriceps':
      return ['quads']
    case 'middle back':
      return ['upper_back']
    case 'lower back':
      return ['lower_back']
    case 'abductors':
      return ['glutes']
    case 'neck':
      return ['traps']
    case 'shoulders':
      if (/rear|reverse fl|face pull|bent[- ]over.*(raise|fl)/i.test(name)) return ['rear_delts']
      if (/lateral|side raise|upright row|side delt/i.test(name)) return ['side_delts']
      if (/front raise|front delt|front plate/i.test(name)) return ['front_delts']
      return primary ? ['front_delts', 'side_delts'] : ['front_delts']
    default:
      if (!MUSCLE_KEYS.has(raw)) throw new Error(`Unmapped muscle "${raw}" in ${name}`)
      return [raw]
  }
}

function muscles(e) {
  const primary = [...new Set(e.primaryMuscles.flatMap((m) => muscleKeys(m, e.name, true)))]
  const secondary = [...new Set(e.secondaryMuscles.flatMap((m) => muscleKeys(m, e.name, false)))].filter((m) => !primary.includes(m))
  return { primary, secondary }
}

function muscleGroup(e) {
  if (e.category === 'cardio') return 'cardio'
  if (e.category === 'olympic weightlifting') return 'full_body'
  const g = GROUP_OF[e.primaryMuscles[0]]
  if (!g) throw new Error(`No muscle group for ${e.name}`)
  return g
}

function tracking(e, equipment) {
  if (e.category === 'stretching' || e.category === 'cardio' || equipment === 'foam_roll') return 'duration'
  if (e.category === 'plyometrics') return 'reps'
  if (equipment === 'bodyweight' || equipment === 'none') return e.force === 'static' ? 'duration' : 'reps'
  if (equipment === 'band' || equipment === 'exercise_ball') return 'reps'
  return 'weight_reps'
}

/** Short how-to for the legacy `instructions` column (≤ 600 chars, cut at a sentence end). Full text lives in `steps`. */
function shortInstructions(steps) {
  const all = steps.map((s) => s.trim()).filter(Boolean).join(' ')
  if (all.length <= 600) return all || null
  const cut = all.slice(0, 597)
  const end = cut.lastIndexOf('. ')
  return end > 200 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, '') + '…'
}

const clean = (s) => s.replace(/\s+/g, ' ').trim()

// ------------------------------------------------------------------------------------------------ SQL helpers
const q = (v) => (v == null ? 'null' : `'${String(v).replace(/'/g, "''")}'`)
const arr = (a) => (a.length ? `array[${a.map(q).join(', ')}]::text[]` : `'{}'::text[]`)

// ------------------------------------------------------------------------------------------------ build rows
const byId = new Map(data.map((e) => [e.id, e]))
const byName = new Map(data.map((e) => [clean(e.name).toLowerCase(), e]))
const enrich = [] // [builtinName, entry]
for (const b of BUILTINS) {
  const id = ALIASES[b]
  const hit = id ? byId.get(id) : byName.get(b.toLowerCase())
  if (id && !hit) throw new Error(`Alias for ${b} → ${id} not found in the dataset`)
  if (hit) enrich.push([b, hit])
}
const claimed = new Set(enrich.map(([, e]) => e.id))
const builtinNames = new Set(BUILTINS.map((b) => b.toLowerCase()))

const rows = []
for (const e of data) {
  if (claimed.has(e.id)) continue
  const name = clean(e.name)
  if (builtinNames.has(name.toLowerCase())) throw new Error(`${name} collides with a built-in; add it to ALIASES`)
  const equipment = e.equipment ? EQUIPMENT[e.equipment] : 'none'
  if (!equipment) throw new Error(`Unmapped equipment "${e.equipment}"`)
  const category = CATEGORY[e.category]
  if (!category) throw new Error(`Unmapped category "${e.category}"`)
  const { primary, secondary } = muscles(e)
  const steps = stepsOf(e)
  rows.push({
    name,
    muscle_group: muscleGroup(e),
    equipment,
    tracking: tracking(e, equipment),
    instructions: shortInstructions(steps),
    primary,
    secondary,
    source_id: e.id,
    level: e.level ?? null,
    force: e.force ?? null,
    mechanic: e.mechanic ?? null,
    category,
    steps,
    images: e.images,
  })
}

// ------------------------------------------------------------------------------------------------ write
const header = `-- REPULSE migration: exercise library (module X).
-- GENERATED by scripts/gen-exercise-library.mjs from free-exercise-db (https://github.com/yuhonas/free-exercise-db,
-- Unlicense / public domain). Do not edit by hand — change the generator and re-run it.
--
-- * New columns: source, source_id (unique), level, force, mechanic, category, steps[] (full how-to; the legacy
--   ≤600-char \`instructions\` keeps a short version), images[] (paths relative to the dataset's exercises/ folder,
--   served from a CDN — base URL in src/features/exercises/images.ts) and photo_path (custom exercise photo in the
--   private \`exercise-photos\` bucket).
-- * Finer equipment values: ez_bar, medicine_ball, exercise_ball, foam_roll, other.
-- * ${enrich.length} existing built-ins are enriched in place (images, steps, level …) — never duplicated; their name,
--   group, equipment, tracking and muscles are untouched.
-- * ${rows.length} library exercises upserted on source_id → idempotent: re-running changes nothing.
-- * Storage: exercise-photos/{user_id}/… — owner writes own folder; readable by the owner and by anyone who can read
--   an exercise that uses the photo (so it follows the exercises RLS, incl. squad-shared templates).
begin;

-- =====================================================================
-- Columns & constraints
-- =====================================================================
alter table public.exercises
  add column if not exists source     text,
  add column if not exists source_id  text,
  add column if not exists level      text,
  add column if not exists force      text,
  add column if not exists mechanic   text,
  add column if not exists category   text,
  add column if not exists steps      text[] not null default '{}',
  add column if not exists images     text[] not null default '{}',
  add column if not exists photo_path text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'exercises_source_id_key' and conrelid = 'public.exercises'::regclass) then
    alter table public.exercises add constraint exercises_source_id_key unique (source_id);
  end if;
end $$;

alter table public.exercises drop constraint if exists exercises_equipment_check;
alter table public.exercises add constraint exercises_equipment_check check (equipment in (
  'barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'kettlebell', 'band', 'none',
  'ez_bar', 'medicine_ball', 'exercise_ball', 'foam_roll', 'other'));

alter table public.exercises drop constraint if exists exercises_library_fields_check;
alter table public.exercises add constraint exercises_library_fields_check check (
  (level is null or level in ('beginner', 'intermediate', 'expert'))
  and (force is null or force in ('push', 'pull', 'static'))
  and (mechanic is null or mechanic in ('compound', 'isolation'))
  and (category is null or category in ('strength', 'stretching', 'plyometrics', 'strongman', 'powerlifting', 'cardio', 'olympic_weightlifting'))
  and (source is null or source = '${SOURCE}')
  and cardinality(steps) <= 30
  and char_length(array_to_string(steps, '')) <= 5000
  and cardinality(images) <= 4
  and char_length(name) between 1 and 80
);

-- Custom exercises can't pose as library rows, and a photo must sit in the creator's own storage folder.
alter table public.exercises drop constraint if exists exercises_custom_fields_check;
alter table public.exercises add constraint exercises_custom_fields_check check (
  (created_by is null or (source is null and source_id is null and cardinality(images) = 0))
  and (photo_path is null or (created_by is not null
       and split_part(photo_path, '/', 1) = created_by::text
       and photo_path !~ '\\.\\.'
       and char_length(photo_path) <= 200))
);

create index if not exists exercises_photo_path_idx on public.exercises (photo_path) where photo_path is not null;

-- =====================================================================
-- Enrich existing built-ins (same movement) instead of duplicating them
-- =====================================================================
update public.exercises e
set source = '${SOURCE}', source_id = v.source_id, level = v.level, force = v.force, mechanic = v.mechanic,
    category = v.category, steps = v.steps, images = v.images
from (values
`

const cat = (e) => CATEGORY[e.category]
const enrichSql =
  enrich
    .map(([b, e]) => `  (${q(b)}, ${q(e.id)}, ${q(e.level)}, ${q(e.force)}, ${q(e.mechanic)}, ${q(cat(e))}, ${arr(stepsOf(e))}, ${arr(e.images)})`)
    .join(',\n') +
  `
) as v(name, source_id, level, force, mechanic, category, steps, images)
where e.created_by is null and lower(e.name) = lower(v.name)
  and (e.source, e.source_id, e.level, e.force, e.mechanic, e.category, e.steps, e.images)
      is distinct from ('${SOURCE}', v.source_id, v.level, v.force, v.mechanic, v.category, v.steps, v.images);

-- =====================================================================
-- Library (upsert on source_id)
-- =====================================================================
insert into public.exercises
  (name, muscle_group, equipment, tracking, instructions, primary_muscles, secondary_muscles,
   source, source_id, level, force, mechanic, category, steps, images)
values
`

const COLS = ['name', 'muscle_group', 'equipment', 'tracking', 'instructions', 'primary_muscles', 'secondary_muscles', 'source', 'level', 'force', 'mechanic', 'category', 'steps', 'images']
const insertSql =
  rows
    .map((r) => `  (${[q(r.name), q(r.muscle_group), q(r.equipment), q(r.tracking), q(r.instructions), arr(r.primary), arr(r.secondary), q(SOURCE), q(r.source_id), q(r.level), q(r.force), q(r.mechanic), q(r.category), arr(r.steps), arr(r.images)].join(', ')})`)
    .join(',\n') +
  `
on conflict (source_id) do update set
${COLS.map((c) => `  ${c} = excluded.${c}`).join(',\n')}
where (${COLS.map((c) => `exercises.${c}`).join(', ')})
  is distinct from (${COLS.map((c) => `excluded.${c}`).join(', ')});
`

const storageSql = `
-- =====================================================================
-- Custom exercise photos: private bucket, files at {user_id}/{file}
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('exercise-photos', 'exercise-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "exercise photos: upload to own folder" on storage.objects;
create policy "exercise photos: upload to own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'exercise-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Owner always; anyone else only if an exercise they can read (exercises RLS applies inside) uses this photo.
drop policy if exists "exercise photos: read with exercise" on storage.objects;
create policy "exercise photos: read with exercise" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'exercise-photos'
    and ((storage.foldername(name))[1] = auth.uid()::text
         or exists (select 1 from public.exercises e where e.photo_path = storage.objects.name))
  );

drop policy if exists "exercise photos: delete own" on storage.objects;
create policy "exercise photos: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'exercise-photos' and (storage.foldername(name))[1] = auth.uid()::text);

commit;
`

writeFileSync(OUT, header + enrichSql + insertSql + storageSql)
console.log(`Wrote ${OUT}\n  enriched built-ins: ${enrich.length}\n  library rows: ${rows.length}\n  total with images: ${enrich.length + rows.length}`)
