# UI inspiration: Dribbble study, per screen

> **Superseded colour decision (10 Dec 2026, later the same day):** the owner rejected the violet (and then a coral) accent. The interface is now **neutral** (off-white actions, grey chrome) and colour only carries meaning through per-metric hues – see `src/theme/index.ts` (`hues`) and `docs/research/home-colour-patterns.md`. The layout findings below still apply; the violet token table is historical.

Date: 10 Dec 2026. What the owner asked for: look at Dribbble for every screen we've built, take the best pattern for each, and keep ours where ours is already better. They also asked for a new accent colour ("unique, attracts people") and chose **electric violet**.

**Ground rules.** Dribbble shots are other designers' work, so we only borrowed general patterns: layout structure, hierarchy, spacing rhythm, card styles, and how stats, rings and charts are presented. We copied no artwork, illustrations, icons, branding or exact compositions, and downloaded or committed no Dribbble images.

**Sources.** Two sources fed this document:

- The coordinator browsed Dribbble in Chrome (searches: fitness-app-dark-mode, workout-tracker-app, leaderboard-app-dark, exercise-library-app, social-fitness-feed, fitness-profile-stats-dark, onboarding-fitness-dark, workout-session-timer-app). These are the primary findings.
- About 14 targeted web searches of dribbble.com. Shot links are below.

## 0 · Accent colour and app-wide patterns

| Pattern seen | Where | Decision |
|---|---|---|
| Near-black background, cards one step lighter, **separation by fill, not outlines**. Very few borders. | Most dark fitness shots ([dark-fitness-app tag](https://dribbble.com/tags/dark-fitness-app), [fitness-dark-mode search](https://dribbble.com/search/fitness-dark-mode), [tubik dark/light](https://dribbble.com/shots/9836543-Fitness-App-Dark-and-Light)) | **Adopted.** `Card`'s 1px border is now transparent by default, so callers can still colour it for warning or selected states without the layout shifting. Borders stay on inputs and selectable cards. The same applies to the template cards, chat panel, plan rows, skeletons and badge tiles. |
| **Pill-shaped primary buttons** and pill segmented controls | Same | **Adopted.** `Button` and `Segmented` use `radius.pill`. Secondary buttons are a filled `surface3` with no outline. |
| Violet as the action colour on dark, with warm yellow as the second colour | [Purrweb workout app](https://dribbble.com/shots/20558345-Workout-Mobile-IOS-App), Anuar D.'s "Stats + Leaderboard" (dark, violet CTA) | **Adopted.** Accent `#8B7BFF`, `accent2` `#B3A8FF`. Amber (`warning` `#F5B83D`) is the warm second colour, used for the last 10 s of rest, warm-up sets and "get ready". |
| **Colourful bento stat tiles**: pastel fill, dark text, small icon at top-left, big number, one-line caption | The most-viewed stats and leaderboard shots (Michael Wang, strangehelix "Achievements") | **Adopted** as `BentoTile`, with the theme tokens `tints.{lilac, amber, mint, coral, sky}` and text in `onTint`. Every tint has ≥ 8:1 contrast with its dark text. |
| Disabled CTA: muted grey pill, not a faded brand colour | Login shots ([LOGIN SCREENS – DARK](https://dribbble.com/shots/6827912-LOGIN-SCREENS-DARK), [Gym App – Login](https://dribbble.com/shots/5716868-Gym-App-Login-Screen)) | **Adopted.** A disabled primary `Button` is a `surface2` pill with faint text. It used to be a muddy, half-transparent accent. |

### Colour tokens (`src/theme/index.ts`)

| Token | Value | Notes |
|---|---|---|
| `accent` / `accent2` / `accentDeep` | `#8B7BFF` / `#B3A8FF` / `#5B4BC4` | 5.98:1 on `bg`, 5.17:1 on `surface` |
| `accentDim` / `accentBorder` / `accentGlow` | violet at 14 % / 35 % / 50 % (`accentAlpha(a)`) | tints, hairlines, the one highlighted element |
| `accentSurface` / `accentText` | `#16132B` / `#0B0820` | selected cards / text on the accent (5.96:1) |
| `success` | `#5EE0A0` | re-tuned mint; sits well next to violet |
| `warning`, `fire`, `ice`, `bronze/silver/gold/platinum`, `scrim`, `pressed`, `muscle*` | — | every hard-coded colour that used to live in components is now a token |
| `tints.*`, `onTint`, `onTintMuted`, `onTintChip` | lilac `#B3A8FF`, amber `#FFC857`, mint `#7BE0B0`, coral `#FF8A70`, sky `#7CC4FF` | bento palette |
| `gradients.hero` / `gradients.confetti` | `#241C52 → surface` / violet, lilac, white | Home hero card / celebrations |

The logo (`assets/brand/logo.svg` and the PNG tiles), the app, PWA and Android icons, the favicon, the splash icon and the `success` Lottie were recoloured from lime to violet. The splash and PWA backgrounds were already near-black, so they didn't change.

## 1 · Login / Register / Welcome

- **Patterns:** brand mark on top, a short headline, stacked inputs, one full-width CTA, and a secondary "create account" link. Some shots use leading icons inside the inputs. ([fitness-app-login-screen search](https://dribbble.com/search/fitness-app-login-screen), [Gym App – Login](https://dribbble.com/shots/5716868-Gym-App-Login-Screen), [Kennect login/OTP](https://dribbble.com/search/fitness-register))
- **Ours:** already this exact structure, with a clear invite-only note. The weak spot was the disabled "Sign in" button, which looked muddy.
- **Decision: keep ours.** We adopted the grey disabled pill and the pill CTA through the global `Button` change, and the logo is now violet.

## 2 · Onboarding

- **Patterns:** one question per screen, large option cards (the selected one gets an accent border and a check), a ruler picker for weight and height, a full-width pill CTA pinned at the bottom, Skip at the top right, a thin progress bar, and an "analysis complete ✓" screen at the end. ([fitness-onboarding tag](https://dribbble.com/tags/fitness-onboarding), [goal-based onboarding](https://dribbble.com/shots/10835025-Goal-based-onboarding), [interest selection](https://dribbble.com/shots/20532849-Onboarding-Interest-Selection-Screen))
- **Ours:** already one step per screen, with `OptionCard` (accent border and check), a pinned CTA, Skip on optional steps, a progress bar and a "done" summary.
- **Decision: keep ours.** Small adoptions: a thinner 4 px progress bar and pill CTAs. We skipped the ruler picker: typed numbers are faster and accessible at 320 px.

## 3 · Home (`src/features/home`)

- **Patterns:** bento stat tiles for the week ("Steps / Minutes / kcal" in pastel tiles), and a hero card with a soft brand-tinted gradient. ([fitness-dashboard search](https://dribbble.com/search/fitness-dashboard), [Keitoto dashboard components](https://dribbble.com/shots/14986966-Fitness-Tracker-Dashboard-and-Mobile-UI-Component))
- **Ours:** the recent Cult-like layout is calm and spacious. We kept the direction and didn't restructure it.
- **Decision: improve, don't restructure.** "Your week" (`StatsRow`) is now three bento tiles: lilac streak, mint active minutes, amber kcal, with the freeze counter as a small chip on the tile. The hero gradient is now violet (`gradients.hero`).

## 4 · Workout start

- **Patterns:** a list of categories and routines with icon chips, plus a carousel of featured plans. ([workout-tracker tag](https://dribbble.com/tags/workout-tracker), [FitFusion](https://dribbble.com/shots/22591830-FitFusion-Fitness-Application))
- **Ours:** "Plan your week", a popular-plans carousel, guided workouts and a type grid. It already covers the pattern.
- **Decision: keep ours.** It gets borderless cards through `Card`. This file was also left alone because the exercise-library agent is adding an "Exercises" link to it.

## 5 · Live session

- **Patterns:** one big timer number centred in a **thick ring track with a rounded progress arc**, a round pause button flanked by small skip and back buttons, and violet paired with a warm yellow second colour. ([Fitness App Timer, two-ring](https://dribbble.com/shots/3944766-Fitness-App-Timer), [Purrweb workout app](https://dribbble.com/shots/20558345-Workout-Mobile-IOS-App), [Logging a workout](https://dribbble.com/shots/4615938-UI-Logging-a-Workout))
- **Ours:** the rest bar had a big number and a 3 px line on top.
- **Decision: adopt the ring.** In `RestBar`, the countdown now sits inside a 6 px progress ring. The arc is violet and turns amber for the last 10 s. The −15s/+15s buttons are pills, and the border is a soft violet hairline. The flow is unchanged, and `SessionHeader` (pager dots, sets, volume) was already clear, so we **kept** it.

## 6 · Workout finish / check-in

- **Patterns:** a summary screen with a celebration moment, key stats and a share action. ([Workout complete animation](https://dribbble.com/shots/4128458-Workout-complete-animation), [workout-summary tag](https://dribbble.com/tags/workout-summary))
- **Ours:** a success ring, a summary, the 3-face feel picker and a photo step.
- **Decision: keep ours.** It inherits the violet success Lottie, confetti and pill buttons.

## 7 · Feed post card (`CheckinCard`) and workout detail

- **Patterns:** an avatar row, a big rounded photo, a compact stats row and light metadata. ([A fitness app social feed](https://dribbble.com/shots/23616806-A-fitness-app-social-feed), [Fitness Social App](https://dribbble.com/shots/15191571-Fitness-Social-App), [FitBuddy](https://dribbble.com/shots/24196482-FitBuddy))
- **Ours:** already close.
- **Decision: mostly keep.** The photo corner is now `radius.lg`, padding is roomier, and the stats row is quieter (faint icons, muted values), so the photo and the caption carry the card. We skipped the stories-style avatar row because the squad pulse on Home already does that job.

## 8 · Squads list

- **Patterns:** group rows with a strong per-group identity (colour tile or monogram) and a chevron. ([group-chat tag](https://dribbble.com/tags/group-chat), [Chatties dark](https://dribbble.com/shots/20062727-Chatties-Chatting-App-Dark-Mode))
- **Ours:** every squad had the same green "people" icon.
- **Decision: adopt.** Each squad gets its own tinted tile with a big monogram, cycling through the bento palette, so squads are recognisable at a glance.

## 9 · Squad screen (Overview / Feed / Chat / Ranks)

- **Patterns:** a compact group header with a small status pill, then tabs, then content. Admin tools sit behind a single "Invite" action, not inline forms. ([Networking & private communities](https://dribbble.com/tags/group_chat_and_social_app), [Fitness Community app](https://dribbble.com/shots/22288717-Fitness-Community-Mobile-iOS-App))
- **Ours:** a full-width streak card above the tabs, and the whole invitation form (expiry and usage chips) open on Overview.
- **Decision: adopt.** The squad streak is now a compact pill in the header row. On Overview, invitations fold behind an **"Invite people"** button (progressive disclosure), and members get a "Members · N" heading. The Feed and Chat tabs are kept.

## 10 · Leaderboard and Hall of fame (`src/features/leaderboard`)

- **Patterns:** a compact pill toggle at the top (Friends | Global), and a **top-3 podium with avatars above stepped blocks** (1st in the centre and taller). Plain list rows follow: rank, avatar, name, a small caption, value right-aligned. Then a **"my rank" card** and one full-width violet CTA, "Invite more friends". ([leaderboard tag](https://dribbble.com/tags/leaderboard), [podium tag](https://dribbble.com/tags/podium), [rank-ranking-podium search](https://dribbble.com/search/rank-ranking-podium), [Streak – Gamification (top 30 + your own rank)](https://dribbble.com/shots/24849094-Streak-Gamification-in-Hood), Anuar D.'s "Stats + Leaderboard")
- **Ours:** three stacked full-width segmented controls (Effort/Totals, the Steps/Workouts metric, the period) plus a paragraph of explanation, which was crowded. The podium had a full green block.
- **Decision: adopt.**
  - "Leaderboard" title with a compact **Effort | Totals** `PillToggle` in the same row.
  - The Steps | Workouts metric is a small pill switch; the period stays the single full-width control.
  - The explanation collapses to one line with "How it works" (tap to expand).
  - The podium has **medal rings** (gold, silver and bronze) around the avatars, with the name and value under them and the place number on the stepped block.
  - A **"Your rank #N · of M ranked"** card, then the list.
  - **"Invite more friends"** at the bottom for squad admins (it opens the invite tools).
  - Hall of fame shows the last 3 weeks, with **"See all 8 weeks"**.

## 11 · Progress tab (Overview / Body / Lifts / Effort and hub links)

- **Patterns:** a 2×2 **bento** of key stats, and a **weekly chart with rounded pill bars, all muted grey except ONE highlighted bar** (today or the best day) in the accent with a soft glow, day letters underneath. ([fitness-stats tag](https://dribbble.com/tags/fitness-stats), [Fitness Activity Tracker – Cuberto](https://dribbble.com/shots/5299700-Fitness-Activity-Tracker-Dashboard-2), [Sport/Fitness statistic](https://dribbble.com/shots/21617245-Dashboard-Sport-or-Fitness-Statistic))
- **Ours:** four identical dark tiles, and bars that were all bright accent.
- **Decision: adopt both.**
  - **Bento tiles:** Overview's mini-stats are now lilac Total workouts, amber This month, a weight tile and sky Min this month. The weight tile is mint when the trend is on track and coral when it's off track: the colour carries the verdict.
  - **Bar chart:** `BarChart` now draws pill bars, all grey, with one violet bar and a glow behind it (today, or the best bar when today is empty).
  - **Steps chart:** today is violet, days at goal are 45 % violet and the rest are grey.
  - The hub links and the "Lifted in total" hero are kept.

## 12 · Muscle map

- **Patterns:** front and back body heatmap, a colour ramp legend, tap a muscle for details. ([Muscles Condition Heatmap](https://dribbble.com/shots/15347180-Muscles-Condition-Heatmap), [Statistics & heat map](https://dribbble.com/shots/2383050-Fitness-App-Statistics-and-Heat-Map))
- **Ours:** the same pattern, already well executed.
- **Decision: keep ours.** The ramps were recoloured: balance and last-trained run from grey to deep violet to the violet accent. Recovery runs red → amber → mint, because the traffic-light meaning matters more than the brand colour. Secondary muscles are `accentDeep`.

## 13 · Achievements / trophy cabinet

- **Patterns:** a hero number with a progress bar, then **"Your next badge" rows with a small circular progress ring on the right** ("10-day streak · 60 %"), then a badge grid. ([Badge Award UI](https://dribbble.com/shots/21056966-Badge-Award-UI-Gamification), [achievement_badge tag](https://dribbble.com/tags/achievement_badge), strangehelix "Achievements")
- **Ours:** a hero card with a single "next up" line, and a grid that only fitted **2 of 3 columns** at 375 px, leaving dead space on the right. The tile width assumed the old 16 px page padding.
- **Decision: adopt.** There is now a **"Your next badges"** list: the top 3 closest badges, each with a 40 px progress ring. The grid measures its real width, so 3 (or 4 on wide screens) tiles always fill the row edge to edge. Badge tiles are borderless.

## 14 · Profile

- **Patterns:** a centred avatar with a level or streak badge, the name, a **2×2 stats grid**, then the rest as a grouped settings list. Some shots end with an "invite friends" block. ([user-profile-screen tag](https://dribbble.com/tags/user-profile-screen), [User Profile & Stats](https://dribbble.com/shots/2602414-User-Profile-Stats), [Profile Settings Dark](https://dribbble.com/shots/6838935-Profile-Settings-Dark-Mode))
- **Ours:** an identity card, then the name and goal form always open, then a stack of full-width buttons.
- **Decision: adopt.**
  - **Identity:** a centred `LevelAvatar` (level ring and pill, tap for level details), the name, the email and a "Grinder · 749 XP to level 7" line.
  - **Stats:** a **bento 2×2**: workouts, day streak, active minutes, total XP.
  - The trophy strip is kept.
  - **Settings** are one grouped list (Edit profile, which expands the name and goal form inline; Training profile; Privacy & wellbeing). Push, step sync and a quiet Sign out follow.
  - The invite block was left out: only admins can create invitations, and that already lives on the squad screen.

## 15 · Privacy settings

- **Patterns:** a grouped list of toggles with a one-line explanation each, and sections with small uppercase labels. ([privacy_settings tag](https://dribbble.com/tags/privacy_settings), [Privacy Settings](https://dribbble.com/shots/7119934-Privacy-Settings), [settings-screen tag](https://dribbble.com/tags/settings-screen))
- **Ours:** exactly that already.
- **Decision: keep ours.** It inherits the borderless cards and violet toggles.

## 16 · Tab bar

- **Patterns:** a centre action button, with the active tab shown by a **soft pill behind the icon** rather than a thin line. ([Tab Bar with FAB](https://dribbble.com/shots/22257564-Tab-Bar-with-FAB), [floating-button-menu-tab-bar search](https://dribbble.com/search/floating-button-menu-tab-bar))
- **Ours:** a 3 px line at the top edge of the active tab, and a flat + button.
- **Decision: adopt the pill indicator.** The active icon now sits on a violet-tinted pill. The + button stays flat with no ring or glow, as the owner asked.

## 17 · Exercise library (another agent owns it — notes only)

- **Patterns:** hero image cards on soft lilac or violet backgrounds, a "Library" tab with category chips, list rows with a thumbnail on the left plus the name and a "45s" caption, and small level badges.
- **Decision:** none from us. These patterns were forwarded to the exercise-library agent. Their screens inherit violet through the theme tokens.
