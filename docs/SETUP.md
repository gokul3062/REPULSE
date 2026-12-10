# REPULSE – step-by-step setup

Everything here uses free tiers. Do the parts in order and tick each box.
Items marked **➡ GIVE CLAUDE** are safe to paste into the chat. Items marked **🔒 KEEP SECRET** must never be shared or committed.

| Part | What | Time | Required? |
|---|---|---|---|
| 1 | Supabase project + database | 10 min | Yes |
| 2 | Run the app locally | 5 min | Yes |
| 3 | GitHub | 2 min | Yes |
| 4 | Vercel deploy | 5 min | Yes |
| 5 | Install on your phone | 2 min | Yes |
| 6 | Push notifications | 15 min | Optional |
| 7 | iPhone auto steps | 10 min | Optional |
| 8 | Keep Supabase awake | 5 min | Recommended |

> Dashboard links with `<ref>` need your project ref (the `xxxx` in `https://xxxx.supabase.co`). Menu names can shift slightly; if a deep link 404s, open the project and use the left sidebar.

---

## Part 1 – Supabase (database, login, chat, photos)

### 1.1 Create the account and project
- [ ] Go to **https://supabase.com/dashboard** → sign in (GitHub login is easiest).
- [ ] Click **New project** (https://supabase.com/dashboard/new).
  - Name: `repulse`
  - Database password: click **Generate**, then save it in your password manager. 🔒 KEEP SECRET
  - Region: **South Asia (Mumbai)** if you're in India, otherwise the closest one.
  - Plan: **Free**.
- [ ] Wait ~2 minutes until the project finishes setting up.

### 1.2 Copy the API values
- [ ] Open **https://supabase.com/dashboard/project/`<ref>`/settings/api** (Project Settings → API).
- [ ] Copy **Project URL** → **➡ GIVE CLAUDE**
- [ ] Copy the **anon / public** key → **➡ GIVE CLAUDE** (it is designed to be public; our database rules protect the data)
- [ ] Note your **project ref** → **➡ GIVE CLAUDE**
- [ ] Do **not** copy the `service_role` key anywhere. 🔒 KEEP SECRET

### 1.3 Turn off email confirmation (internal app)
- [ ] Open **https://supabase.com/dashboard/project/`<ref>`/auth/providers** → **Email**.
- [ ] Switch **Confirm email** **off** → **Save**.
  (Otherwise sign-ups wait on confirmation emails, which are heavily rate-limited on the free plan.)

### 1.4 Create the tables
- [ ] Open the SQL editor: **https://supabase.com/dashboard/project/`<ref>`/sql/new**.
- [ ] Open the file `supabase/migrations/20260101000000_init.sql` in VS Code → select all → copy.
- [ ] Paste into the SQL editor → click **Run**. You should see "Success. No rows returned".
- [ ] Check **Table Editor** (left sidebar): you should see `profiles`, `squads`, `squad_members`, `workout_checkins`, `step_logs`, `messages`, and more.
- [ ] Check **Storage**: a private bucket named `checkin-photos` should exist.
- If it errors, copy the error text to Claude – the migration has not been run against a real database yet, so a small fix may be needed.

### 1.5 Sign up yourself FIRST
- [ ] After Part 2 (or Part 4), create the **first account yourself** on the login screen.
  The first account becomes the **platform admin** and is the only one who can create squads. Everyone else joins through invite links.

---

## Part 2 – Run the app on your Mac

- [ ] In the project folder, create your env file:
  ```bash
  cd /Users/gokularasann/work-out-ap
  cp .env.example .env
  ```
- [ ] Open `.env` and fill in:
  ```
  EXPO_PUBLIC_SUPABASE_URL=<Project URL from 1.2>
  EXPO_PUBLIC_SUPABASE_KEY=<publishable / anon key from 1.2>
  ```
- [ ] Start it:
  ```bash
  npm install
  npm run web
  ```
- [ ] Open **http://localhost:8081** → **Create account** (this is your admin account, see 1.5).
- [ ] Go to **Squad** → create your first squad → copy the invite link from the squad page.

> Camera and install features need HTTPS. `localhost` works for testing on your Mac; to test on your phone, use the Vercel URL from Part 4 – or the **Expo Go** app (see Part 5).

---

## Part 3 – GitHub

The folder is already linked to `https://github.com/gokul3062/REPULSE.git` but nothing has been committed or pushed yet.

- [ ] Make sure the repo exists: **https://github.com/gokul3062/REPULSE** (create it at https://github.com/new if not; keep it **Private**).
- [ ] Make sure this Mac can push: easiest is to install GitHub Desktop (https://desktop.github.com) or run `brew install gh && gh auth login`.
- [ ] Tell Claude **"commit it"** – Claude makes the first commit. Then push (Claude will ask before pushing, or you can run `git push -u origin main`).
- Never commit `.env` – it's already in `.gitignore`.

---

## Part 4 – Vercel (hosting)

- [ ] Go to **https://vercel.com/signup** → **Continue with GitHub** (Hobby plan, free).
- [ ] **https://vercel.com/new** → **Import** the `REPULSE` repo (grant GitHub access if asked).
- [ ] Framework Preset: **Other**. Build settings come from `vercel.json` (`npm run build:web`, output `dist`).
- [ ] Open **Environment Variables** and add:
  | Name | Value |
  |---|---|
  | `EXPO_PUBLIC_SUPABASE_URL` | Project URL from 1.2 |
  | `EXPO_PUBLIC_SUPABASE_KEY` | publishable / anon key from 1.2 |
  | `EXPO_PUBLIC_WEB_URL` | your Vercel URL (used in invite links) – add after first deploy |
  | `EXPO_PUBLIC_VAPID_PUBLIC_KEY` | add later in Part 6 (can be empty now) |
- [ ] Click **Deploy**. When it finishes, copy your production URL (like `https://repulse-xxxx.vercel.app`) → **➡ GIVE CLAUDE**
- [ ] Back in Supabase: **https://supabase.com/dashboard/project/`<ref>`/auth/url-configuration**
  - **Site URL** → your Vercel URL
  - **Redirect URLs** → add your Vercel URL and `http://localhost:8081`
  - Save.
- Every `git push` to `main` now redeploys automatically.

---

## Part 5 – Install on your phone

Open your Vercel URL on the phone, then:

- **iPhone** (must be **Safari**): tap **Share** → **Add to Home Screen** → **Add**.
- **Android** (Chrome): tap **⋮** → **Install app** (or **Add to Home screen**).

Open REPULSE from the new icon. When you post a workout, allow **camera access**.

**Android native app (optional, free):** `npm run build:android` builds an APK in Expo's cloud (needs a free Expo account: `npx eas-cli@latest login`). Download the APK link on the phone and install it (allow "install unknown apps").

**Live development preview on your phone:** install **Expo Go** from the App Store / Play Store, run `npm start` on the Mac, and scan the QR code (phone and Mac on the same Wi-Fi).

---

## Part 6 – Push notifications (optional)

iPhone needs **iOS 16.4+** and the app opened from the Home Screen icon.

### 6.1 Generate keys
- [ ] In the project folder: `npm run push:keys` → it prints a **Public Key** and a **Private Key**.
- [ ] Public key → add to `.env` as `EXPO_PUBLIC_VAPID_PUBLIC_KEY` **and** to Vercel (Project → **Settings → Environment Variables**), then **Redeploy**.
- [ ] Private key 🔒 KEEP SECRET – only goes into Supabase secrets (below).

### 6.2 Log in to the Supabase CLI (you do this part)
- [ ] `npx supabase login` (opens a browser to authorise).
- [ ] `npx supabase link --project-ref <ref>` (asks for the DB password from 1.1).

### 6.3 Set secrets and deploy the functions
- [ ] ```bash
  npx supabase secrets set \
    VAPID_PUBLIC_KEY=<public key> \
    VAPID_PRIVATE_KEY=<private key> \
    VAPID_SUBJECT=mailto:you@example.com
  npm run fn:deploy
  ```
- [ ] Check **https://supabase.com/dashboard/project/`<ref>`/functions** – you should see `send-push` and `sync-steps`.

### 6.4 Create two database webhooks
Open **https://supabase.com/dashboard/project/`<ref>`/database/hooks** (Database → Webhooks) → **Create a new hook**, twice:

| Name | Table | Events | Type |
|---|---|---|---|
| `push_on_checkin` | `workout_checkins` | Insert | Supabase Edge Functions → `send-push` |
| `push_on_message` | `messages` | Insert | Supabase Edge Functions → `send-push` |

### 6.5 Turn it on in the app
- [ ] Profile → **Notifications** → **Turn on notifications** → allow.

---

## Part 7 – iPhone automatic steps (optional)

**Phone app (APK / iOS build):** you don't need this – turn on **Profile → Automatic step tracking** (iPhone: Motion & Fitness; Android: Health Connect, synced in the background with your permission). This Shortcut is for using the **web app** on an iPhone; the app walks you through it under **Profile → Auto-sync steps from iPhone Health**.

- [ ] Finish **6.3** first (it deploys the `sync-steps` function used here).
- [ ] In REPULSE: **Profile → Automatic steps → Generate sync token**. Copy the **endpoint** and the **token** (shown once). 🔒 KEEP SECRET
- [ ] On the iPhone open **Shortcuts** → **Automation** tab → **+** → **Time of Day** → pick e.g. 9:00 PM, Daily → **Next**.
- [ ] Add these actions in order (exact names vary a little by iOS version):
  1. **Find Health Samples** – Type: **Steps**, filter: Start Date is **today**.
  2. **Calculate Statistics** – **Sum** of the samples.
  3. **Get Contents of URL** – URL: the endpoint; Method: **POST**; Headers: add `x-sync-token` = your token; Request Body: **JSON** with key `steps` (Number) = the Sum.
- [ ] Choose **Run Immediately** → **Done**.
- [ ] Tap the automation's **Run** once; today's steps should show in the app within seconds.
  Apple may prompt for Health access the first time – allow it.

---

## Part 8 – Keep the free Supabase project awake (recommended)

Free projects pause after about a week with no activity. Either open the app at least weekly, or ask Claude to add a scheduled GitHub Action that pings the database daily (needs the anon key stored as a GitHub secret).

If it does pause: **https://supabase.com/dashboard** → your project → **Restore project**.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Blank page / "Missing EXPO_PUBLIC_…" | `.env` (or Vercel variables) missing or wrong; restart `npm run web` after editing. |
| "new row violates row-level security policy" when creating a squad | Only the first account (admin) can create squads. |
| Can't log in after signing up | Part 1.3 – "Confirm email" still on. |
| Camera doesn't open | Needs HTTPS (use the Vercel URL) and camera permission for the site. |
| No push on iPhone | iOS 16.4+, opened from Home Screen icon, Part 6 completed. |
| Invite link says invalid | An admin regenerated or disabled it – get a fresh link from the squad page. |

## What to send Claude

| ➡ Safe to share | 🔒 Never share |
|---|---|
| Supabase Project URL | `service_role` key |
| Supabase anon key | Database password |
| Project ref | VAPID **private** key |
| Vercel production URL | Your sync token |
| Any error message text | Your account passwords |

## Claude vs. you

| Claude can | Only you can |
|---|---|
| Write/modify code, SQL, docs, CI files | Create the Supabase / Vercel / GitHub accounts |
| Run typecheck/build locally | Enter passwords, DB password, secrets |
| Commit locally (on your go-ahead) | Log in to GitHub / Supabase CLI |
| Draft the Shortcut steps | Set up the Shortcut on your iPhone |
