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
| 21 | Web review of what squad-fitness users need / what apps lack (user reviews) → plan → build | 🔨 | research running; results become wave 2/3 items |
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
| A · Feed social | likes/reactions, comments, reports, pagination, workout detail, squad feed | 🔨 wave 1 |
| B · Progress | charts, streak stats (rest-aware), heatmap calendar, PRs, body weight, steps history | 🔨 wave 1 |
| D · Plans | templates, weekly plan, guided home workouts, exercise instructions | 🔨 wave 1 |
| E · Engagement (Home) | XP & levels, daily missions, streak-at-risk, squad pulse + nudges, squad weekly goal, rank gap | 🔨 wave 1 |
| C · Challenges & achievements | squad challenges, badges, trophy cabinet | ⏳ wave 2 |
| F · Chat extras | replies, reactions, images, read receipts, typing | ⏳ wave 2 |
| G · GPS & maps | run/walk/ride route tracking, pace/splits, free map tiles | ⏳ wave 2 |
| W · Session pro | last-time prefill, −/+ steppers, RIR, inline PR badges, sticky rest bar ±15s, warm-up sets, plate math, timed sets, keep-awake, edit saved session, volume bar, 3-face session rating | ⏳ wave 2 |
| M · Muscle map | own front/back body SVG; balance (volume), fatigue/recovery, days since trained; recovery card on Home | 🔨 started early (standalone) |
| K · Nutrition | macro goals, food diary, Open Food Facts barcode lookup, BMR/TDEE (Mifflin–St Jeor) | ⏳ wave 3 |
| N · Notifications | in-app centre, preferences, triggers, push | ⏳ wave 3 |
| H · Admin | users, squads, reports moderation, settings, stats | ⏳ wave 3 |
| S · Settings & landing | settings screens, account, privacy, landing page, health connect adapters | ⏳ wave 3 |
