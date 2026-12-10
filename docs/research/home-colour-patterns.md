# Home screen: colour, background and layout patterns

Date: 10 Dec 2026. The product owner's brief: Home feels "congested", "just a dashboard", "black + one purple" and "eye-burning". They want mild, settled colours spread across the UI by meaning (as Cult.fit does), light gradients that aren't too dark, generous spacing, an attractive Home, and animated character avatars.

**Ground rules.** We borrow patterns, ratios and principles only. We copy no app's artwork, logos, illustrations, mascots, icons or exact screen compositions, and we downloaded no images. Hex values marked "third-party" were reverse-engineered by outside sites, so treat them as indicative only.

## Sources actually read

- Cult.fit Aurora write-up: https://blog.cult.fit/posts/aurora-design (redirected from blog.cure.fit)
- Curefit redesign results: https://www.storyboard18.com/brand-makers/how-curefit-saw-300-percent-increase-in-engagement-after-redesigning-its-app-1714.htm
- Apple HIG, Activity rings: https://developer.apple.com/design/human-interface-guidelines/activity-rings.md
- Apple HIG, Dark Mode: https://developer.apple.com/design/human-interface-guidelines/dark-mode.md
- Gentler Streak: https://developer.apple.com/news/?id=3m0ht22s · https://sketch.com/blog/gentler-streak · https://screensdesign.com/showcase/workout-tracker-gentler-streak
- Oura redesign: https://ouraring.com/blog/new-oura-app-experience/
- Peloton homescreen: https://www.onepeloton.com/blog/welcome-to-your-new-peloton-homescreen/
- Strava design study (third-party): https://blakecrosley.com/guides/design/strava
- Ladder: https://screensdesign.com/showcase/ladder-strength-training-plans
- Duolingo: https://blog.duolingo.com/core-tabs-redesign · https://blog.duolingo.com/world-character-visemes · https://blakecrosley.com/guides/design/duolingo (third-party)
- Headspace design study (third-party): https://blakecrosley.com/guides/design/headspace
- Calm design tokens (third-party): https://www.webdesignhot.com/design.md/calm/
- Finch: https://ixd.prattsi.org/2026/02/design-critique-finch-self-care-pet-ios-app/ · https://screensdesign.com/showcase/finch-self-care-pet
- Material dark theme (Google Design): https://design.google/library/material-design-dark-theme
- NN/g glassmorphism: https://www.nngroup.com/articles/glassmorphism/
- Calm-UX trend piece: https://raw.studio/blog/the-aesthetics-of-calm-ux-how-blur-and-muted-themes-are-redefining-digital-design/

**Search snippets only (pages not opened):** Whoop home (whoop.com returned 403), Material 2 dark-theme spec (the page didn't render), the Fitbod help centre, Future app reviews, the Memoji/Bitmoji inclusivity articles, and 8pt-grid spacing docs (Material, Homebase, Incode, OVO).

**Couldn't read:** design.cult.fit (timed out twice) and the cure-fit Medium post (403). There's no Medium post called "Meet Aurora"; the Aurora write-up is on blog.cult.fit.

## Per-app findings

### Cult.fit (Aurora)
- The background is a living "northern lights" layer of brand colours that "move gracefully in the background". Motion was tuned over many rounds to be "neither too distracting nor too subtle".
- One system serves 8–10+ products through **4 colour themes**. Hue changes by product or intent, not one accent everywhere. Some products use a "day time" aurora mood (design.cult.fit snippet).
- **Opaque cards on the moving background felt "visually suffocating"**, so they switched to glass (translucent) containers. Neumorphism and flat design were tried and dropped.
- Principles: bold type, **ample negative space** ("the active background makes negative space an asset"), and motion that keeps context instead of decorating.
- Dark base comes from the black walls of their centres, kept "dark yet vibrant".
- **Important for us:** they rebuilt in Flutter partly because **repeated blur effects performed badly on React Native, especially Android**. Fake the glass with translucent fills; don't stack real blurs.
- Reported results: +300% engagement on key app properties, +12% trials.

### Apple Fitness / Activity rings
- Each metric owns one hue, everywhere: Move rgb(250,17,79), Exercise rgb(166,255,0), Stand rgb(0,255,246). **Labels and values for a metric use that metric's colour.**
- The rings sit on black inside a circle, with a clear margin no smaller than the gap between rings. Nothing may crowd them.
- "Never use rings for decoration." Progress visuals carry information only.
- One person per ring set, always labelled with a photo or avatar.
- The Summary tab is a list of cards you can reorder or remove (iOS 18), so people curate it rather than face a fixed dashboard.
- Those ring hues are neon and Apple-reserved. We take the **one hue per metric** rule, not the saturation.

### Apple HIG: Dark Mode
- Dark palettes are "dimmer backgrounds, brighter foregrounds", and colours aren't simple inversions.
- Contrast must be at least 4.5:1, and 7:1 is the aim for custom colours and small text.
- Depth comes from two tiers, **base** (dimmer, recedes) and **elevated** (lighter, advances), not from borders.
- Darken white-background imagery slightly so it doesn't "glow" against the dark UI.

### Material / Google dark theme
- Use dark grey, not pure black (Material base is #121212). Use light-grey text, not #FFFFFF, because pure white "vibrates" and blurs on dark.
- **Desaturate brand hues on dark**: saturated colours cause "optical vibration" and eye strain. Google Calendar keeps its colours expressive by desaturating them and tuning brightness.
- Large surfaces must never use bright colours ("emit too much brightness"). Accents stay small.
- A branded surface is base plus about 8% of the primary colour (#121212 + 8% primary ≈ #1F1B24). Elevation overlays reach about 12% white at the top level.

### Gentler Streak
- Plain language beats numbers: a mascot-voiced daily status tells you how you're doing ("your needs and capabilities are being met").
- The mascot (a heart character) sits at the top of the main tab with that status. It was designed to suit any age, gender, race or body, and users can change its look.
- The Activity Path shows whether you're in, above or below your range, and compares you only to your own history. It "guides but doesn't push".
- Detail is optional, so the default view stays simple. One teardown still flags its main dashboard as "a lot of information at once", the exact trap we're in.
- Tone: "soft, cozy, warm", "motivating without being fake-hyped". It has a sick/injured/break status.

### Oura (2025 redesign)
- Five tabs became three (Today, Vitals, My Health). Today is modelled on a news app's **"Top Stories"**.
- Today, top to bottom: score shortcuts → **one daily highlight that changes with the time of day** → timeline of your day → "Discoveries".
- Parts of the UI **change colour with your biometrics**, so colour signals state rather than decorating.

### Whoop (snippets only)
- Three dials at the top (Sleep, Recovery, Strain), each opening a deep-dive page. Members can choose and hide which metrics appear on Home.
- Coaching lines ("target strain today") sit under the dials. Recovery uses traffic-light colours.

### Peloton (homescreen)
- Home is **a vertical stack of horizontal carousels**, each answering one question: Your Instructors → Daily Picks → Artists → **Work Out With Friends** (what friends are doing now or did recently) → Challenges → Programs → Popular Right Now.
- Social presence is shown as live activity ("taking now"), not as a leaderboard.

### Strava (third-party study)
- The brand orange is reserved for **the one most important line or state** (route, given kudos), and the map is desaturated so it stays the most saturated thing on screen.
- Feed card: avatar, name and time → title → big visual → 3-stat row → kudos and comments.
- **Kudos is one tap**, with a small scale pulse and a haptic. Lots of low-effort cheers beat a few long comments for motivation.

### Ladder
- Team-based app, where each coach has a team and a team chat.
- **"Workout Wall"**: a collage of selfies from members who did the same workout, so you feel the community without live classes.
- Its teardown says the home dashboard "could use clearer prioritisation": too many workout and challenge cards compete.

### Future (snippets)
- The home is coach-centred: a round coach portrait above **one Start button**, with messages from the coach after workouts. A single person-face plus a single action reads as calm and personal.

### Headspace (third-party study)
- No pure black: the night background is deep navy (#1B2838). No pure white (warm #FFF8F0), and no neutral grey (tinted neutrals instead).
- **Coloured shadows** (warm tint at about 12% alpha) instead of black shadows.
- Night mode text is about 90% opacity for primary and about 50% for secondary, with deliberately low contrast.
- Home order: greeting → **one featured card with one big Start** → streak → 2×2 category tiles. The primary action is one tap away.
- Characters are round, with simple dot eyes and a curved mouth, and are always "doing something". Each emotion maps to a palette (calm is blue and sage, joy is coral).
- Motion is slower than standard: 400–600 ms transitions, and a gentle completion scale to 1.02 "with no confetti".

### Calm (third-party tokens)
- Deep navy canvas with **one step lighter for cards** (#0a1f3a → #13294a → #1c3458). The whole palette is tinted, not grey.
- **Gradient as punctuation**: a slow 12 s hue-shifting hero (navy → twilight violet → dawn blue), with other areas flat. A photo overlay reaches 60–70% at most.
- Cards are 16 px radius and 32 px padding on feature cards, on a 4 px base scale (… 24, 32, 40, 48 …).

### Duolingo
- **Each hue has one gamification meaning**: green for success and CTA, orange for streak, gold for XP and rewards, purple for leagues and premium, pink for events, red for mistakes. These are third-party hex values and they're bright, so take the mapping, not the saturation.
- In the core-tabs redesign they explored "Punchy" (solid vivid headers) against "**Soft**" (subtle header gradients, light tinted backgrounds). They **moved from boxed, bordered cards to whitespace between components** and cut header artwork that "took space without adding information".
- The Friends area shows streak counts on top and recent friend activity below, with no borders.
- Characters run in **Rive state machines**: body-pose states plus separate mouth states, idle blinks and nods, and reactions to right or wrong answers. Everything ships as one small runtime file for iOS, Android and web. The streak flame animates faster when the streak is at risk.

### Finch
- Onboarding: choose an **egg colour** → hatch → name → **pronouns** → personality traits. Appearance and identity are separate steps.
- The pet reacts to your progress (more "energy" and adventures). Pause mode protects streaks, which keeps the tone kind.
- Critique: the creation step shows "colours, traits, naming, all at once", and the Quests and Settings screens overload users. The proposed fix is **progressive disclosure, one thing at a time**.

### Avatar identity (Memoji / Bitmoji, snippets)
- Memoji never asks for gender, and no option is locked by another choice.
- Bitmoji Deluxe replaced the up-front binary gender pick with a **body-type** choice.
- Research on inclusive avatars flags binary gender and "idealised" bodies as exclusionary.

### Glass and calm-UX references
- NN/g: use glass sparingly, mainly over gradients you control, and prefer a simple background behind it. Busy background plus low translucency is the classic failure. Check contrast across the whole backdrop.
- Common dark-glass values: 1 px border at 8–12% white, 12–16 px blur. Glass often looks "muddy" in dark mode, so test it there.
- Calm-UX trend piece: desaturated, earthy palettes, no neon gradients, "spa not billboard" spacing, and grain so faint you shouldn't notice it.

## Recommended for REPULSE Home

### Block order (6 blocks max, top to bottom)
1. **Greeting header.** "Good evening, Sam" with the date or a one-line status, the **animated character avatar** on the right (idle blink and breathe, tap → level sheet) and a small streak chip. There's no card here: it sits straight on the aurora glow.
2. **Today hero, one card with one action.** Today's plan name, 1–2 facts (exercises, time) and **one Start pill**. On rest days it becomes a recovery card with a soft "rest well" line. Add a one-line, plain-language status in the character's voice (Gentler Streak / Oura daily highlight). This is the only card that gets a tinted gradient.
3. **Squad row, stories style.** A horizontal scroll of squad characters, 56–64 px circles with a coloured ring when that member trained today (squad sky) and a dimmed ring when they haven't. A small "+N" bubble opens the squad. Tapping a member gives a **one-tap cheer** with a scale pulse and haptic (Strava kudos, Peloton "with friends", Ladder wall). This is Home's social heartbeat, replacing any leaderboard on Home.
4. **This week.** One quiet card: a 7-day strip, plus **at most 3 metric chips** (training coral, steps teal, streak amber), each in its own hue for icon and value. Labels stay neutral.
5. **Missions and challenges carousel.** Horizontal cards, about 82% of the screen wide so the next one peeks. Missions use amber, challenges and celebrations use pink. No more than 3–4 cards.
6. **Optional insight or "for you".** One rotating, time-of-day tip (recovery, a muscle you haven't hit, a squad goal). Drop it if blocks 1–5 already fill the screen.

Move off Home: shortcut grids, stats rows, multiple banners (nudge, streak and recovery stacked together) and level details. They belong in sheets or tabs. Show at most **one** banner, and only when something is urgent (streak at risk).

### Colour usage rules
- **One hue = one meaning, app-wide** (Apple rings, Duolingo). Training is coral `#F2917F`, steps teal `#6FCFC0`, missions and streak amber `#F2C46D`, squad sky `#82B4F0`, level/XP lilac `#A39BEA`, celebrations pink `#EC94BE`.
- **How a hue appears:** full hue only on small things (icons, numbers, ring strokes, 1–2 words). Fills use the same hue at **10–16% alpha** on the surface. A solid pastel fill with dark `onTint` text is allowed on **at most one or two tiles per screen**.
- **Saturation cap:** keep accents at roughly HSL S ≤ 75% and L 65–80% on our dark background. All six current hues already sit in this band and pass ≥ 4.5:1 on `bg`. **The research does not suggest changing their hex values.** The "eye-burning" feeling comes from area and repetition, not the hue values. Don't put the neon Apple or Duolingo values anywhere.
- **Brand lilac** (`#A39BEA`): reserve it for the primary CTA, level/XP and brand moments. Don't use it for generic highlights, section titles, borders or tabs, so purple stops being "everywhere". If lilac stays the CTA colour, XP may share it, but no other meaning may. *(Note: the working tree's `src/theme/index.ts` currently has a neutral `accent` `#ECEDF0` and level as soft green `#9CD38A`. Either way works; the rule is one meaning per hue.)*
- **Neutrals:** `bg #121418` and `surface #1D2026` are fine (Material #121212, not pure black). Keep text `#ECEDF0` (not #FFF). Secondary text is `muted` at about 60–65% luminance. Optionally warm or cool-tint neutrals slightly instead of pure grey (Headspace, Calm).
- **Background glow (aurora):** 2–3 large radial blobs of **different hues** (for example lilac, teal and coral), each at **8–14% alpha (never over 18%)**, confined to the top 35–45% of the screen and fading to `bg` by mid-screen. Drift them slowly (20–40 s loop, or static when Reduce Motion is on). The glow sits behind the header and hero only. Lists stay on flat `bg`.
- **Cards on the glow:** a "glass-lite" fill of **4–7% white** (or `surface` at 80–90% opacity) with a **1 px border at 6–10% white**. Use no real `BlurView` stacks, because Cult.fit left RN over blur performance. Allow one blurred element at most (the tab bar). Cards below the glow use plain `surface`, with no border.
- **Hero gradient:** tint from the day's hue at about 18–24% alpha to `surface`, at a 135–160° angle. Never go from one saturated colour to another.
- **Shadows:** none, or a hue-tinted shadow at ≤ 12%. Never black drop shadows on dark.

### Spacing rules (8 pt grid, 4 pt for fine detail)
- Screen side padding 20. Gap **between Home blocks 32** (28 minimum, 40 before the last block).
- Card padding 20–24, radius 20–24, internal gaps 12. Section title to content 12.
- Horizontal rows: carousel cards about 82% of the width with a 12 gap and the next card peeking. Story avatars 56–64 with a 14–16 gap, about 5 visible.
- Max 3 metric chips per row, and 1 primary button per card. Keep a third or more of the first viewport "air" (glow plus whitespace).
- Motion: entrance stagger 40–60 ms per block, transitions 250–400 ms, completion pulse to 1.02 scale. Use confetti only for real milestones.

### Animated character avatars
- The idle loop is a 3–5 s blink or breathe. Reactions are state-driven: cheer when you finish, sleepy on rest days, worried when the streak is at risk. That's Duolingo's state-machine pattern; Lottie, Reanimated on SVG or Rive all fit, but Rive needs a dev build and the Expo docs should be checked before adding it.
- Use the same character on Home (header), in the Squad row, on the Leaderboard and in Profile, so the squad recognises each other.
- **Appearance flow, one step at a time (Finch critique):** body style → skin → hair → outfit colour (from the metric hues) → name. Never ask for gender up front (Memoji); offer body-type choice instead (Bitmoji Deluxe). Keep pronouns, if wanted, separate from looks. Every option is open to everyone.
- The character speaks the plain-language status in the hero (Gentler Streak). It never shames.

### Do-not rules (anti-congestion)
1. No more than 6 blocks on Home, and no more than one hero. Everything else goes behind a tap.
2. Don't box everything. Separate blocks with whitespace; borders only on glass cards over the glow (Duolingo, Apple elevation).
3. Don't use one accent everywhere. Each hue keeps its meaning, and lilac never decorates.
4. No large saturated fills, no neon, no pure white text, no pure black backgrounds.
5. Don't stack banners. Show one at a time, and only when it's actionable.
6. No dense stat grids on Home; three chips is the ceiling. Numbers go with words ("2 of 4 workouts").
7. Don't stack real blur views or run fast or bright background animation. The glow stays under 18% alpha and drifts slowly.
8. Don't put a leaderboard or ranking on Home. Show presence and cheers instead (who trained today).
