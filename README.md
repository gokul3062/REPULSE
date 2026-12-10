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
