# REPULSE roadmap — every request, tracked

Status: ✅ done · 🔨 in progress · ⏳ queued. Updated as each module merges.

## Requests from the product owner (in the order they were asked)

| # | Request | Status | Where |
|---|---|---|---|
| 1 | Private squad fitness app (REPULSE), free tiers only (Supabase, Vercel) | ✅ | whole repo |
| 2 | Mobile-first; iPhone via installable PWA; one Expo codebase for web/Android/iOS | ✅ | `app.json`, `public/`, PWA post-export |
| 3 | Logo like the reference (lime bolt on dark tile) | ✅ | `assets/brand/` |
| 4 | Latest-standard dark, interactive, animated UI — not "AI-looking" | 🔨 | Bebas/Inter type, glow, counters, skeletons, Lottie; screen-by-screen pass ongoing |
| 5 | Use the sent resources (LottieFiles, svgl, particles.casberry, originkit) | 🔨 | Lottie ✅ (`assets/lottie/CREDITS.md`); svgl brand icons ⏳; particles/originkit are web-only → effects rebuilt natively |
| 6 | Rich multi-step onboarding after sign-up | ✅ | `src/features/onboarding` |
| 7 | Skip on onboarding steps so people aren't frustrated | ✅ | Skip on optional steps, "Set up later", editable from Profile |
| 8 | Centre content on choice steps for focus | ✅ | onboarding layout |
| 9 | Complete workout module (calories, sets, timer, like typical fitness apps) | ✅ | live session, 51 exercises, rest timer, MET calories |
| 10 | Test everything myself with multiple test accounts (local Supabase) | ✅ | `npm run test:e2e` (67 checks) + per-module `scripts/e2e/*.mjs` |
| 11 | Check every screen at iPhone size; fix clipped content / tab bar | ✅ | custom tab bar; ongoing per module |
| 12 | Commit + push after tasks when >100 changes | ✅ | standing rule |
| 13 | Run DB migrations myself | ✅ | 1–4 applied to hosted (4 on 2026-12-10, owner asked); each new wave migration gets applied after it merges |
| 22 | Plan screen like the openGym reference (schedule/routines, fixed week/rotation, weekday rows, rest rows, mini muscle figures, share) | 🔨 | D builds the screen; M's MiniBody wired into rows at merge; AI "Coach" deferred to Phase 2 (spec: no AI in Phase 1) |
| 23 | Floating pill tab bar + seasonal decorations (December lights, festival themes; can be turned off) | ⏳ | polish pass after wave 1 merges |
| 24 | Exercise library like the reference: hundreds of exercises with pictures, body-part chips, by-muscle, progressions ("ladders"), create-your-own with photo | ⏳ | X module; needs owner OK to import the public-domain free-exercise-db (~1 MB JSON, images via CDN) |
| 25 | One login to test everything | ✅ | `npm run seed:demo` → Coach account with a month of data (local only) |
| 26 | Clear create-account flow | ✅ | "Create account" button on login → invite code/link → register; test invite `wolves-test` (local) |
| 21 | Web review of what squad-fitness users need / what apps lack (user reviews) → plan → build | 🔨 | research ✅ `docs/research/user-needs.md`; 19 gap features mapped to modules P, R, W, N, S, E/D follow-ups |
| 14 | GitHub: different account for this repo | ✅ | repo-local remote + keychain per path |
| 15 | Ideas from open-source fitness apps (Feeel, LiftLog, wger, MediLog, Flexify) | 🔨 | PRs, plans/templates, guided workouts, body weight (in build) |
| 16 | Build the complete product — every feature in the master spec, no pauses | 🔨 | waves below |
| 17 | Use free-tier services incl. maps | ⏳ | GPS route tracking + free map tiles (wave 2) |
| 18 | Home must be innovative and (good) addictive — make people come back daily | 🔨 | Engagement module (wave 1) |
| 19 | Study wger (GitHub), extract every useful feature/flow, delete the clone | ✅ | `docs/research/wger.md`; clone deleted; ideas fed to B/D, trophies → C, nutrition → K |
| 20 | Study opengym.ch in the browser, incl. its app screens; build the whole app | ✅ / 🔨 | `docs/research/opengym.md`; patterns fed to B/D/E; new modules W (session pro) and M (muscle map) |

## Build waves

| Module | Scope | Status |
|---|---|---|
| A · Feed social | likes/reactions, comments, reports, pagination, workout detail, squad feed | ✅ merged (76/76 e2e) |
| B · Progress | charts, streak stats (rest-aware), heatmap calendar, PRs, body weight, steps history | ✅ merged (55/55 e2e) |
| D · Plans | templates, weekly plan, guided home workouts, exercise instructions | ✅ merged (67/67 e2e) |
| E · Engagement (Home) | XP & levels, daily missions, streak-at-risk, squad pulse + nudges, squad weekly goal, rank gap | ✅ merged (96/96 e2e) |
| C · Challenges & achievements | squad challenges, badges, trophy cabinet | ⏳ wave 2 |
| F · Chat extras | replies, reactions, images, read receipts, typing | ⏳ wave 2 |
| G · GPS & maps | run/walk/ride route tracking, pace/splits, free map tiles | ⏳ wave 2 |
| W · Session pro | last-time prefill, −/+ steppers, RIR, inline PR badges, sticky rest bar ±15s, warm-up sets, plate math, timed sets, keep-awake, edit saved session, volume bar, 3-face session rating | ⏳ wave 2 |
| M · Muscle map | own front/back body SVG; balance (volume), fatigue/recovery, days since trained; recovery card on Home | ✅ merged (39/39 e2e) |
| R · Squad sessions & history | buddy pairs, "gym together" sessions + RSVP, squad history archive, Squad Wrapped recap | 🔨 started early (standalone) |
| P · Fair play & wellbeing | effort-normalised leaderboard, sick/injury pause, rank opt-out, per-field privacy, EXIF strip, block/mute, kind-only squads | ⏳ wave 2 (after E + leaderboard merge) |
| E2 · Engagement follow-ups | comeback mode, "10 min counts" minimum check-in | ⏳ wave 2 |
| D2 · Beginner track | 4-week starter programme, form cue cards, "machine busy" swaps | ⏳ wave 2 |
| A11y · Accessibility | Dynamic Type, labels, reduced motion, colour-blind-safe palette, adaptive tags | ⏳ polish |
| X · Exercise library | 800+ public-domain exercises with images, body-part/equipment filters, grid/list, by-muscle, ladders, custom exercise photo | ⏳ wave 2 |
| K · Nutrition | macro goals, food diary, Open Food Facts barcode lookup, BMR/TDEE (Mifflin–St Jeor) | ⏳ wave 3 |
| N · Notifications | in-app centre, preferences, triggers, push | ⏳ wave 3 |
| H · Admin | users, squads, reports moderation, settings, stats | ⏳ wave 3 |
| S · Settings & landing | settings screens, account, privacy, landing page, health connect adapters | ⏳ wave 3 |
