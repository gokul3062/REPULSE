# wger — what we took (ideas only)

Source: github.com/wger-project/wger (Django). Reviewed from a shallow clone on 2026-12-10; the clone was then deleted.
**Licence:** code is AGPL-3.0, exercise/ingredient data CC-BY-SA. Nothing was copied into REPULSE. Everything below is a
feature/flow description that we re-implement in our own stack (Supabase SQL + Expo). Formulas are public-domain maths.

## 1. Trophies / achievements → Module C (wave 2)
- `trophies` catalogue + `user_trophies` (earned_at, progress 0–100, is_notified, context jsonb). Flags: hidden (secret until earned), progressive (show % bar), repeatable (e.g. PRs), active.
- Checker types (server-side, run on workout insert): count, streak (days), weekend warrior (Sat+Sun for N weekends), volume (cumulative kg), time-of-day (before 06:00 / after 23:00), date (Jan 1st), comeback (return after ≥30 days inactive), personal record (repeatable).
- Denormalised `user_statistics` row (total workouts, total kg, current/longest streak, earliest/latest workout time, weekend streak, last inactive date) so checks are cheap.
- Catalogue to adapt (our own names/copy): 1/10/50/100/200/500/1000 workouts; 30-day streak; 4 complete weekends; volume ladder 5t → 20t → 50t → 100t → 450t → 1,000t → 10,000t with fun "you lifted a bus/plane/whale/space station" framing; early bird; night owl; New Year; comeback ("Phoenix"); PR.
- REPULSE twist: squad trophies (whole squad hits weekly target 4 weeks in a row) + trophy cabinet on Profile + feed post when earned.

## 2. Personal records & strength → Module B (progress)
- 1RM estimate (Brzycki): `1RM = weight × 36 / (37 − reps)`, valid for 1 ≤ reps < 37; reps in reserve count as extra reps (`reps + rir`). Only weight > 0 and rep-counted sets qualify.
- PR = new best estimated 1RM per exercise (compare with last PR). Repeatable trophy + 🏆 badge on the set row.
- Also: best set by volume, total volume per session/muscle.

## 3. Set logging detail → Workout module
- Per set: reps, weight, **RIR** (reps in reserve, 0–9.5 in 0.5 steps) or RPE, rest seconds, notes; also the *target* values so "planned vs done" can be shown.
- Session: start/end, notes, **impression** (bad / neutral / good) → add a 3-face rating on the finish screen.
- Weight rounding preference (e.g. 2.5 kg plates) on profile.

## 4. Routines & progression → Module D (plans)
- Routine → days (ordered, can be rest days, "need logs to advance") → slots (supersets = several exercises in one slot) → entries.
- Day types: custom, EMOM, AMRAP, HIIT, Tabata, EDT, RFT (rounds for time), AFAP (as fast as possible) → timer modes for guided workouts.
- **Progression rules** per entry and per week ("iteration"): operation (+, −, replace) × step (absolute or %) with "repeat until changed", and optional requirement "only progress if last session's logged reps/weight met the target". Example: +2.5 kg every week if all reps hit.
- Routine can be a template or public (shareable to the squad), with an option to fit the routine into a calendar week.

## 5. Body measurements → Module B
- User-defined measurement categories (name + unit) with typed defaults: body weight, body fat %, lean mass, height, blood pressure, custom (waist, chest, arm…). Each has a chart.
- Body-weight reminder every N days (→ notifications module).

## 6. Energy maths → Profile / onboarding
- BMI = kg / m².
- BMR (Mifflin–St Jeor): `10·kg + 6.25·cm − 5·age + (5 male | −161 female)`.
- Daily energy = BMR × physical-activity level, where PAL is a weighted average of the day's hours: sleep 0.95, work 1.5/1.8/2.2, sport (weekly hours/7) 4/6/10, free time 1.3/1.9/2.4.
- Use for a "maintenance calories" card and better calorie estimates.

## 7. Nutrition → new Module K (wave 3, optional per squad)
- Plan with goals (kcal, protein, carbs, fat, fiber), meals → items, a diary log (ingredient + amount + time), "logging only" mode.
- Ingredient data: Open Food Facts (free, no key, ODbL data) — barcode lookup `https://world.openfoodfacts.org/api/v2/product/<barcode>.json`, set a generic User-Agent. Show the attribution.
- Macro ring on Home, protein goal as a daily mission.

## 8. Exercise library
- Exercise has primary + secondary muscles, front/back flag (for a body-map highlight SVG), equipment list, variation group (to suggest swaps), aliases (search), images/videos.
- → Exercise detail: muscle map highlight + "swap for a variation" in the session screen.

## Not taken
Gym/trainer management (contracts, admin notes), multi-language translation workflow, mailer cron, PowerSync, Celery.
