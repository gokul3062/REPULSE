# openGym (opengym.ch): what we took (ideas only)

Reviewed in the browser on 2026-12-10, covering the landing page, the feature list and the "Five screens" section. openGym is AGPL-licensed, so we took **no code, assets or exact visuals**. We take UX patterns and re-implement them in REPULSE's own design language.

## Screens and the patterns worth adopting

### Home
- A **week strip with prev/next week arrows** and "2 of 3 left this week".
- A "Today: Pull Day [Start]" card with mini muscle figures, plus "Choose a different workout".
- A **Recovery insight card**, e.g. "Your back hasn’t had any work in 7 days. Today’s plan takes care of that." It can be dismissed.
- **This month’s challenges**: 3 progress bars ("14 workouts this month 10/14", "Lift 110 t", "Log your weight on 10 days"), collapsible.
- Tab bar: Home · Plan · **Start (centre FAB)** · Stats · Exercises. REPULSE already has a centre FAB.

### Workout session (the biggest gap vs REPULSE)
- Header: an exercise pager (1 2 3 4 5), elapsed time, "2/17 sets", **total volume bar** (1,400 kg) and Finish.
- Per exercise: muscle and equipment chips, "Best: 65 kg", "Plan: 4 × 10" and **"Last time: 65×10 (RIR 3.5)…"**.
- **Progression hint** ("Linear progression · Every rep last time. 5 kg more."), with the targets pre-filled.
- Set rows have **−/+ steppers** for weight and reps, an RIR field, a tick to complete, and an arrow-up marker when the target was raised.
- An **inline PR badge** under a set ("Record! Heaviest yet · Best e1RM · Biggest set"), plus a soft hint before lifting: "Heavier than ever. No pressure. Beats your best e1RM".
- A **sticky rest bar** at the bottom: big countdown, −15s / +15s, pause, Skip.
- Warm-up sets are excluded from 1RM and progression. **Plate math**, e.g. "Bar 20 kg · 30 kg per side".
- Timed sets for planks and carries. Supersets can be paired mid-session. **The screen stays awake** (expo-keep-awake).
- Sessions can be edited afterwards (sets, weights, date, duration, photos).

### Stats
- Tabs: Overview · Body · Lifts · Effort.
- Overview tiles: workouts, this month, weight 30d (coloured by goal direction).
- **Lifted in total: 307,450 kg**, "About 2× a blue whale", plus a fun equivalence.
- A **week streak** (weeks with ≥1 workout) with **medals at 4/12/26/52/104 weeks**, a level with "105 points to level 4", "Next badge at 26 weeks", and banked **freezes** ("Freezes full. A missed week uses one, no harm done."), plus "How streaks work".
- A year **heatmap** shaded by duration.
- A **muscle map** read three ways: Balance (where volume went), Fatigue (what is still recovering, weighted by effort) and Strength (days since trained plus e1RM).
- Structural-balance ratios between lifts (advanced, optional).
- A body-weight chart with a **goal line**; each change is coloured by whether it moved toward the goal.

### Plan
- Schedule / Routines tabs, with "How you train": **Fixed week vs Rotation**.
- A list of weekdays, each with a routine (mini muscle figure, number of exercises) or "Rest day · Tap to plan something". Any single day can be moved without editing the plan.
- The first day of the week is configurable (Mon/Sun). A plan can be shared as a file or a printable PDF.

### Exercises
- Library with search that tolerates typos, filters (body part, equipment you own, type), "By muscle", "Ladders" (progressions), and "Create your own exercise" with a photo.

### Other
- Optional AI coach using the user's own key (Phase 2 for us, since the spec says no AI in Phase 1).
- Import history from Strong, Hevy and FitNotes as CSV.
- Passkeys.

## Where each lands in REPULSE
| Pattern | Module |
|---|---|
| Session pro: last time, steppers, inline PR, sticky rest bar ±15s, plate math, warm-ups, RIR, keep-awake, edit session, total volume | **W · Session pro** (wave 2, after D merges) |
| Week streak medals, level, freezes, volume equivalence, goal-line weight chart, Stats tabs | B (progress) + E (engagement) |
| Fixed week / rotation, per-weekday plan, move a day | D (plans) |
| Monthly challenges on Home, Recovery card | C (challenges) + E (Home) |
| Muscle map (balance / fatigue / last trained); our own SVG body | **M · Muscle map** (wave 2) |
| Exercise library filters, custom exercise photo, swaps | W / D |
| CSV import from Strong/Hevy | S (settings, wave 3) |
