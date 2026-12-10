# REPULSE roadmap — every request, tracked

Status: ✅ done · 🔨 in progress · ⏳ queued. Updated as each module merges.

## Requests from the product owner (in the order they were asked)

| # | Request | Status | Where |
|---|---|---|---|
| 1 | Private squad fitness app (REPULSE), free tiers only (Supabase, Vercel) | ✅ | whole repo |
| 2 | Mobile-first; iPhone via installable PWA; one Expo codebase for web/Android/iOS | ✅ | `app.json`, `public/`, PWA post-export |
| 3 | Logo like the reference (bolt on dark tile; violet since #41) | ✅ | `assets/brand/` |
| 4 | Latest-standard dark, interactive, animated UI — not "AI-looking" | 🔨 | Bebas/Inter type, glow, counters, skeletons, Lottie; screen-by-screen pass ongoing |
| 5 | Use the sent resources (LottieFiles, svgl, particles.casberry, originkit) | 🔨 | Lottie ✅ (`assets/lottie/CREDITS.md`); svgl brand icons ⏳; particles/originkit are web-only → effects rebuilt natively |
| 6 | Rich multi-step onboarding after sign-up | ✅ | `src/features/onboarding` |
| 7 | Skip on onboarding steps so people aren't frustrated | ✅ | Skip on optional steps, "Set up later", editable from Profile |
| 8 | Centre content on choice steps for focus | ✅ | onboarding layout |
| 9 | Complete workout module (calories, sets, timer, like typical fitness apps) | ✅ | live session, 51 exercises, rest timer, MET calories |
| 10 | Test everything myself with multiple test accounts (local Supabase) | ✅ | `npm run test:e2e` (67 checks) + per-module `scripts/e2e/*.mjs` |
| 11 | Check every screen at iPhone size; fix clipped content / tab bar | ✅ | custom tab bar; ongoing per module |
| 12 | Commit + push after tasks when >100 changes | ✅ | standing rule |
| 13 | Run DB migrations myself | ✅ | hosted is current through migration 18 (exercise library, applied in 7 parts and verified on 2026-12-10); each new wave migration gets applied after it merges |
| 22 | Plan screen like the openGym reference (schedule/routines, fixed week/rotation, weekday rows, rest rows, mini muscle figures, share) | 🔨 | D builds the screen; M's MiniBody wired into rows at merge; AI "Coach" deferred to Phase 2 (spec: no AI in Phase 1) |
| 23 | Floating pill tab bar + seasonal decorations (December lights, festival themes; can be turned off) | ⏳ | polish pass after wave 1 merges |
| 24 | Exercise library like the reference: hundreds of exercises with pictures, body-part chips, by-muscle, progressions ("ladders"), create-your-own with photo | ✅ / ⏳ | module X: 880 free-exercise-db exercises (Unlicense) at `/exercises` — search, body-part chips, filter sheet, 2-col picture grid, detail with moving start/end frames + steps + history + related, create-your-own with photo; session/template picker uses it. Ladders ⏳ |
| 25 | One login to test everything | ✅ | `npm run seed:demo` → Coach account with a month of data (local only) |
| 26 | Clear create-account flow | ✅ | "Create account" button on login → invite code/link → register; test invite `wolves-test` (local) |
| 27 | Softer, less bright lime accent | ✅ → superseded by #41 | was `#A3D64F` |
| 28 | Squad invite list: no need to show every invite | ✅ | active invites only; used/expired/revoked collapsed |
| 29 | Commit + push only once >100 files have changed | ✅ | standing rule |
| 30 | Automated UI/UX regression check | ✅ | `npm run test:ui` — headless Chrome at 375/320 px, console errors, overflow, screenshot diff vs baseline |
| 31 | Ranks squad selector broke / segmented tabs left dead space at the end | ✅ | Segmented: equal-width for short labels, scrolling pills that still fill the bar for long ones |
| 32 | Ranks tab and squad Ranks looked the same → build properly, then: replace the Ranks tab with a new useful module | ✅ | ranks live only inside each squad (full board + Effort/Totals + Hall of fame); tab slot is now the **Progress hub** (owner's pick) with Muscle map / Records / Badges doors |
| 33 | Feed post too big; demo posts missing | ✅ | compact 16:10 photo (max 240 px), broken photos collapse; e2e tests now use their own admin + throwaway squads so test posts never reach the demo account |
| 34 | Home top too congested; more space between header and content | ✅ | smaller greeting/avatar/ring, extra header gap |
| 35 | Home like Cult's layout: simple, spacious, progressive | ✅ | few well-spaced sections (Today → missions → squad → week → challenges → 3-post activity preview with "See more"), swipeable round shortcuts, today's plan folded into the hero |
| 36 | No outer ring/glow on the + tab button | ✅ | flat solid accent button |
| 37 | Streak card flame squeezed the text | ✅ | Lottie renders in a fixed, non-shrinking box (all animations) |
| 38 | Weight form: label wrapping misaligned inputs, blue focus ring | ✅ | single-line labels, accent focus border, no browser outline |
| 39 | Whole app looks congested → redesign spacing | ✅ / 🔨 | wider page padding (20 px), larger section gaps, roomier cards, smaller display/number/title type; ongoing screen-by-screen polish |
| 40 | Study Dribbble for every screen; adopt the better pattern per screen, keep ours where it's better | ✅ | `docs/research/ui-inspiration.md` (patterns only, no shots copied) |
| 41 | Lime isn't a settled colour → unique accent that attracts people | ✅ | electric violet `#8B7BFF`; every colour now a token in `src/theme`; logo, icons, success Lottie recoloured |
| 42 | Home: move the main content below the profile (LV badge touched the hero card) | ✅ | bigger header gap |
| 43 | Remove unwanted files from the repo | ✅ | dead components/assets and merged agent worktrees/branches removed; downloaded data lives in gitignored `.data/` |
| 44 | Colour: mild, settled, not eye-burning; no single accent painted everywhere; colourful like Cult (purple rejected, coral tried) | ✅ | neutral chrome (off-white actions, grey UI); colour only carries meaning – coral week, teal steps, amber missions/streak, blue squad, green level (`hues` in `src/theme`); soft-charcoal base, glow ≤ 12 %; logo/icons recoloured coral |
| 45 | Home is congested and looks like a dashboard → interactive, attractive, spacious | ✅ | researched ~16 apps (`docs/research/home-colour-patterns.md`); Home is now a short story: greeting + streak + level avatar → Today card (mood mesh gradient, my animated character, one action) → week rings → squad stories row (tap ✋ to nudge) → missions carousel → challenges → activity. Shortcuts/stat grid moved off Home; steps logging moved to Progress |
| 46 | Animated avatars, based on gender, in the places that matter | ✅ | DiceBear "Micah" (owner's pick from an 8-style comparison), generated on-device; Woman / Man / Neutral looks + "More looks" in Profile → Your avatar (`avatar_url = avatar:<f|m|n>:<seed>`, no schema change); blink + float (+ sway on Home); everyone without a pick gets a seeded neutral look |
| 47 | Lyfta-style premium exercise guide | ✅ | `/exercises/guide/[id]`: tempo-synced motion (start↔end frames; plays a licensed clip automatically when an exercise gets one – `expo-video`), phase + rep counter, voice count (`expo-speech`), cue highlight, rotating muscle figure, add to workout |
| 48 | Rotatable body as the hero of the muscle sheet | ✅ | `BodyTurntable` – drag/tap to turn front ↔ back (3D flip), intro spin, multi-muscle highlight |
| 49 | Muscle map was hidden → easy to reach; browse by muscle | ✅ | Library Grid/Body switch (recovery-tinted body + every muscle), Home “Ready to train”, “Train by muscle” on the + screen, muscle sheet: tap rows, + to add, “Train <muscle> now”; new muscle-map hero header |
| 50 | Guide brand-new gym members | ✅ | `/start-here`: starter plan, six key moves (+ easier/machine swaps) → guided sets, gym basics, glossary; shown on Home for beginners, on the + screen and in Library body view |
| 51 | Background step counting with consent | ✅ | opt-in Profile switch → iPhone Motion & Fitness (`expo-sensors`) / Android Health Connect (`react-native-health-connect` 5.x) + `expo-background-task` sync (≥30 min) and on app open; never lowers a bigger manual count; web keeps the iPhone Shortcut guide |
| 52 | Squads page too simple | ✅ | today-across-squads hero (who showed up + nudge the rest), live squad cards (goal ring, my rank, faces, per-member segments), join/create tiles |
| 53 | APK to try on the phone | ⏳ | `eas.json` preview profile (APK) ready; waiting for the owner's `eas login` |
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
| C · Challenges & achievements | squad challenges, badges, trophy cabinet, monthly challenges, comeback mode, "10 min counts" | ✅ merged (91/91 e2e) |
| F · Chat extras | replies, reactions, images, read receipts, typing | ⏳ wave 2 |
| G · GPS & maps | run/walk/ride route tracking, pace/splits, free map tiles | ⏳ wave 2 |
| W · Session pro | last-time prefill, −/+ steppers, RIR, inline PR badges, sticky rest bar ±15s, warm-up sets, plate math, timed sets, keep-awake, edit saved session, volume bar, 3-face session rating | ✅ merged (40/40 e2e; warm-ups also excluded from the muscle map) |
| M · Muscle map | own front/back body SVG; balance (volume), fatigue/recovery, days since trained; recovery card on Home | ✅ merged (39/39 e2e) |
| R · Squad sessions & history | buddy pairs, "gym together" sessions + RSVP, squad history archive, Squad Wrapped recap | 🔨 started early (standalone) |
| P · Fair play & wellbeing | effort-normalised leaderboard, sick/injury pause, rank opt-out, per-field privacy, EXIF strip, block/mute, kind-only squads, hall of fame | ✅ merged (106/106 e2e); BreakChip on Home pulse rows still to wire |
| E2 · Engagement follow-ups | comeback mode, "10 min counts" minimum check-in | ✅ shipped inside C |
| D2 · Beginner track | 4-week starter programme, form cue cards, "machine busy" swaps | ⏳ wave 2 |
| A11y · Accessibility | Dynamic Type, labels, reduced motion, colour-blind-safe palette, adaptive tags | ⏳ polish |
| X · Exercise library | 800+ public-domain exercises with images, body-part/equipment filters, grid/list, by-muscle, ladders, custom exercise photo | ✅ built (52/52 e2e `scripts/e2e/exercise-library.mjs`); 48 built-ins enriched in place, 832 new rows; ladders still ⏳ |
| K · Nutrition | macro goals, food diary, Open Food Facts barcode lookup, BMR/TDEE (Mifflin–St Jeor) | ⏳ wave 3 |
| N · Notifications | in-app centre, preferences, triggers, push | ⏳ wave 3 |
| H · Admin | users, squads, reports moderation, settings, stats | ⏳ wave 3 |
| S · Settings & landing | settings screens, account, privacy, landing page, health connect adapters | ⏳ wave 3 |
