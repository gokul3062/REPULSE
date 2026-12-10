# REPULSE – Architecture (Phase 1)

> Move. Connect. Conquer. — "Don't just work out. Show up for your squad."

This document answers §17 Step 1 of the master spec: system architecture, database structure, routes and design system. It also tracks module status, so it doubles as the build log.

---

## 1. Stack decision (one consistent path)

| Concern | Spec suggestion | REPULSE choice | Why |
|---|---|---|---|
| Web + mobile UI | Next.js web + separate Expo companion | **One Expo app (Expo Router) → web, Android, iOS** | One codebase; native HealthKit / Health Connect and camera live in the same app; no Xcode / Android Studio needed (EAS cloud builds). |
| Backend / API | NestJS + Prisma + Redis + Socket.IO | **Supabase**: Postgres + Row Level Security, RPC functions, Edge Functions, Realtime, Storage | Spec §8: "don't introduce duplicate backend services". Free tier, no servers to run. |
| REST endpoints (§10) | Express-style routes | Supabase auto REST (PostgREST) for CRUD + Postgres RPCs for business logic + Edge Functions for webhooks/integrations | Same contracts, permissions enforced in the database (§11 "all permissions checked on the backend"). |
| Real-time chat | Socket.IO | Supabase Realtime (Postgres changes) | Built in, free tier. |
| Media | S3 / Supabase Storage | Supabase Storage, private bucket + signed URLs | |
| Web styling | Tailwind + shadcn/ui + Radix | REPULSE component kit (`src/components/ui`) on React Native StyleSheet + design tokens | shadcn/Radix are DOM-only; the kit renders on web and native. |
| Motion | Framer Motion / GSAP | **react-native-reanimated** (entering/layout animations, springs) + confetti on web + haptics on native | Works on all three platforms. |
| Charts | Recharts | Custom SVG/View charts in `src/components/charts` | Recharts is DOM-only. |
| Icons | Lucide | `@expo/vector-icons` (Ionicons) | Bundled with Expo, all platforms. |
| Forms | React Hook Form + Zod | React Hook Form + Zod (added when forms grow – Step 3) | |
| Push | FCM + APNs | Web Push (PWA, iPhone) now; `expo-notifications` (FCM/APNs) when native builds ship | |
| Hosting | Vercel | Vercel (web export `dist/`), EAS for APK / iOS builds | |

Phase 2 (AI) is **not implemented**. Reserved extension point: `src/features/ai/` (empty) and a future `ai_*` schema namespace. No LLM SDKs are installed.

## 2. System architecture

```
 ┌───────────────────────── Expo app (one codebase) ─────────────────────────┐
 │  Web (PWA on Vercel)        Android (EAS APK)          iOS (later, $99/yr)│
 │  src/app  ── routes (Expo Router, file-based)                             │
 │  src/features/<domain> ── screens → hooks (React Query) → api.ts          │
 │  src/lib/supabase.ts  ── the ONLY place that creates the Supabase client  │
 │  health adapters: shortcut (iOS web) · healthkit · health_connect (native)│
 └───────────────▲─────────────────────────────▲──────────────────────────────┘
                 │ HTTPS (PostgREST / RPC)      │ WebSocket (Realtime)
 ┌───────────────┴─────────────────────────────┴──────────────────────────────┐
 │ Supabase                                                                    │
 │  Postgres + RLS policies  ── every read/write permission-checked in the DB │
 │  RPC functions            ── join_squad_by_code, streaks, leaderboards …   │
 │  Storage (private)        ── checkin-photos/{user_id}/…  (signed URLs)     │
 │  Edge Functions           ── send-push (webhook), sync-steps (iOS Shortcut) │
 │  Auth                     ── email/password, OTP-ready                     │
 └─────────────────────────────────────────────────────────────────────────────┘
```

**Code-flow rule:** `screen → hook → api → supabase`. Screens never call Supabase directly; features use each other only through hooks/components, never another feature's `api.ts`. Route files in `src/app` are one-line re-exports of feature screens.

```
src/
  app/                 routes only (Expo Router)
  components/ui        design-system primitives (Text, Button, Card, Input, Segmented, StatTile…)
  components/layout    Screen, PageHeader, Logo
  features/<domain>/   api.ts · hooks.ts · types.ts · components/ · screens/
  lib/                 supabase client, env, dates, image, haptics, celebrate (.web variant)
  providers/           AppProviders, service-worker registration (.web variant)
  theme/               design tokens
supabase/migrations    schema, RLS, RPCs, storage, grants
supabase/functions     Edge Functions (Deno)
```

## 3. Database structure

Implemented = in `supabase/migrations`. Planned tables are added module by module (each as a new migration).

| Spec entity (§9) | Table | Status |
|---|---|---|
| users / user_profiles | `auth.users` + `profiles` | ✅ (needs username, bio, units, dob, phone – Step 3) |
| squads | `squads` | ✅ (needs description, images, max members, step target, rules, archived_at – Step 4) |
| squad_members | `squad_members` | ✅ |
| squad_invitations | `squad_invitations` (token, expiry, max uses, uses, revoked, invited_by) | ⏳ Step 4 – replaces `squads.invite_code` |
| workouts / workout_media | `workout_checkins` (+ photo in Storage) | ✅ (rename/extend: soft delete, server date) |
| workout_likes / comments / comment_reactions | `checkin_reactions` (+ comments) | 🟡 reactions table only – Step 7 |
| activity_records / daily_activity_summaries | `step_logs` (daily, with source) | 🟡 → normalized `activity_records` (§G JSON shape) – Step 8 |
| streaks / streak_history | computed by RPC (`current_streak`, `squad_streak`) | 🟡 server-side; schedule + rest days + longest streak – Step 9 |
| challenges / challenge_participants | `squad_challenges` (admins create; progress computed by `squad_challenge_progress` / `squad_challenge_list`, never stored) + per-member `monthly_challenges()` + `comeback_status()` | ✅ `20260109000000_challenges.sql`, e2e `scripts/e2e/challenges.mjs` |
| achievements / user_achievements | `achievements` (catalogue) + `user_achievements` (progress, earned_at, context); `evaluate_achievements` via deferred check-in trigger + `my_achievements()` / `member_achievements()` | ✅ `20260109000000_challenges.sql` |
| chat_rooms / chat_messages / chat_reactions | `messages` (one room per squad) | 🟡 text only – Step 11 |
| notifications / notification_preferences | `push_subscriptions` | 🟡 push only – Step 12 |
| health_connections | `sync_tokens` | 🟡 – Step 8 |
| audit_logs / reports | — | ⏳ Step 13 |
| exercise library | `exercises` + library columns (`source_id`, `level`, `category`, `steps[]`, `images[]`, `photo_path`) generated from free-exercise-db by `scripts/gen-exercise-library.mjs`; private `exercise-photos` bucket for custom photos | ✅ `20260118000000_exercise_library.sql`, e2e `scripts/e2e/exercise-library.mjs` |
| engagement (XP, missions, freezes, nudges) | `mission_claims`, `streak_freezes`, `nudges` + RPCs `my_progression`, `daily_missions`, `streak_status`, `use_streak_freeze`, `current_streak_with_freezes`, `squad_pulse`, `send_nudge`, `unread_nudges`, `dismiss_nudges`, `squad_week_goal`, `recovery_insight` | ✅ `20260108000000_engagement.sql`, e2e `scripts/e2e/engagement.mjs`; XP is derived from activity, never client-written |

Conventions: UUID PKs, FKs with explicit `on delete`, `created_at`/`updated_at` in UTC (`timestamptz`), soft delete via `deleted_at` where content is user-generated, RLS on every table, grants explicit.

## 4. Routes

| # | Screen (spec §12) | Route | Status |
|---|---|---|---|
| 1 | Landing page | `/welcome` (web only) | ⏳ |
| 2–3 | Login / Registration | `/login` | ✅ (invite-only registration ⏳ Step 3) |
| 4 | Invitation acceptance | `/join/[code]` | ✅ |
| 5 | Onboarding | `/onboarding` | ⏳ Step 3 |
| 6 | Home dashboard | `/` | ✅ basic (weekly chart, challenges, leaderboard preview ⏳) |
| 7–12 | Squad overview / feed / members / leaderboard / challenges / chat | `/squads/[squadId]` (+ tabs) | 🟡 overview, members, ranks, chat ✅; feed & challenges ⏳ |
| 13–16 | Start workout / camera / preview / posted | `/workout` | ✅ |
| 17–18 | Workout details / history | `/workouts/[id]`, `/profile/history` | ⏳ Step 7 |
| 19–21 | Steps / health settings / streak calendar | `/activity`, `/settings/health`, `/streaks` | 🟡 steps card ✅ |
| 22 | Achievements | `/achievements` (trophy cabinet), `/challenges/[id]` (squad challenge board) | ✅ |
| 23 | Leaderboard | `/ranks` | ✅ (podium, steps vs workouts) |
| 24 | Notifications | `/notifications` | ⏳ |
| 25–27 | Profile / edit / settings | `/profile`, `/profile/edit`, `/settings` | 🟡 |
| 28–32 | Admin dashboard / squads / members / invitations / moderation | `/admin/*` (founder only) | ⏳ Step 13 |
| 33–34 | Weekly / monthly report | `/reports` | ⏳ Step 14 |

Navigation: mobile bottom tabs Home · Squad · **Workout (raised centre action)** · Ranks · Profile. Desktop sidebar is added in Step 2.

## 5. Design system

Tokens: `src/theme/index.ts`.

| Token | Value | Use |
|---|---|---|
| bg | `#090B0D` | app background |
| bgElevated | `#121619` | tab bar, sheets |
| surface | `#171D20` | cards |
| surface2 / surface3 | `#1E2529` / `#283035` | inputs, chips, tracks |
| border | `#252D32` | restrained 1px borders |
| accent / accent2 | `#8B7BFF` / `#B3A8FF` (electric violet) | primary actions, highlights, logo |
| accentDim / accentBorder / accentGlow | violet at 14 % / 35 % / 50 % (`accentAlpha(a)`) | tints, hairlines, the one highlighted element |
| accentSurface / accentText | `#16132B` / `#0B0820` | selected cards / text on accent (5.96 : 1) |
| warning / fire / ice / bronze·silver·gold·platinum | amber, streak orange, freeze blue, medal tiers | semantic states |
| gradients.hero | `#241C52` → surface | Home hero card |
| text / muted / faint | `#FFFFFF` / `#A3ADB2` / `#5E686D` | typography |
| danger / success | `#FF5555` / `#5EE0A0` | states |

Never hard-code a colour in a component — add a token to `src/theme` (the accent was swapped from lime to violet in one file this way).

Type scale: display 34 · title 26 · heading 18 · body 15 · caption 13 · label 11 (uppercase, tracked).
Spacing: 4-pt scale `space(n)`. Radius: 10 / 14 / 20 / 28 / pill.
Motion: entrance `FadeInDown` (≤ 400 ms, staggered ≤ 5 items), springs on press, layout transitions on rank changes; confetti/haptics only on achievements. Reduced-motion support is planned for Step 15.
Brand: `assets/brand/logo.svg` (blueprint-grid violet lightning bolt). Light theme: tokens are structured for it; implementation is planned for Step 2.

## 6. Module plan (§17) and status

| Step | Module | Status |
|---|---|---|
| 1 | Architecture & design system | ✅ this doc, tokens, UI kit, logo |
| 2 | Landing page & responsive shell (desktop sidebar, light theme) | ⏳ next |
| 3 | Auth: invite-only registration, onboarding, forgot/reset password, founder role | 🟡 login/signup/session/protected routes ✅ |
| 4 | Squads & invitations (expiry, usage limits, revoke, stats, WhatsApp share) | 🟡 create/join/regenerate/disable ✅ |
| 5 | Profiles & dashboard | 🟡 |
| 6 | Workout camera & posting | ✅ live camera, preview/retake, categories, compression, signed URLs |
| 7 | Feed & social (likes, comments, reactions, report, delete, pagination) | ⏳ |
| 8 | Health integration & steps (adapters, demo data labelled, history charts) | 🟡 manual + iOS Shortcut |
| 9 | Streak engine & leaderboards (schedule, rest days, longest, calendar) | 🟡 |
| 10 | Challenges & achievements | ✅ trophies, monthly + squad challenges, comeback mode, "10 minutes counts" |
| 11 | Real-time chat (reactions, replies, images, read receipts) | 🟡 text + realtime ✅ |
| 12 | Notifications (in-app centre + preferences + push) | 🟡 web push |
| 13 | Admin dashboard | ⏳ |
| 14 | Weekly / monthly analytics | ⏳ |
| 15 | Testing, security, performance | ⏳ |

A feature is only marked ✅ when it is wired to real data, handles empty/error states, and has been exercised in the running app.
