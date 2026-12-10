# REPULSE

**Move. Connect. Conquer.** A private, squad-based fitness accountability app: squads by invitation, live-photo workout check-ins, streaks, steps, leaderboards and squad chat.

One **Expo** codebase → installable web app (PWA, for iPhone today), Android APK, and iOS later. Backend: **Supabase** (free tier).

## Quick start
```bash
npm install
cp .env.example .env     # fill in Supabase values – docs/SETUP.md
npm run web              # http://localhost:8081
npm start                # QR code for the Expo Go app on your phone
npm run typecheck
npm run build:web        # static PWA in dist/ (what Vercel deploys)
```

## Docs
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) – system design, database, routes, design system, module status
- [docs/SETUP.md](docs/SETUP.md) – step-by-step accounts and configuration
- [docs/UI-RESOURCES.md](docs/UI-RESOURCES.md) – UI libraries and assets
- [AGENTS.md](AGENTS.md) – Expo SDK notes for AI coding agents

## Credits
- Exercise library (names, steps, start/end pictures): [free-exercise-db](https://github.com/yuhonas/free-exercise-db) by yuhonas and contributors — released under the [Unlicense](https://github.com/yuhonas/free-exercise-db/blob/main/LICENSE) (public domain). Pictures are served from jsDelivr, pinned to one upstream commit. Regenerate the migration with `node scripts/gen-exercise-library.mjs <path-to-exercises.json>`.
- Avatars: generated on-device with [DiceBear](https://www.dicebear.com) (code MIT) using the **Micah** style ("Avatar Illustration System" by [Micah Lanier](https://dribbble.com/micahlanier)), licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Animation (float, blink, sway) is ours.
