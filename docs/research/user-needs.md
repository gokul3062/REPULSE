# What squad-fitness users need, and what other apps get wrong

Web review on 2026-12-10, drawing on app-store reviews quoted in the press, the Apple/Fitbit/Trainerize forums, the 2025 UCL study of negative fitness-app posts, Stanford's step-competition paper, Berkeley's buddy study and Gymshark's 2025 gym-anxiety survey. Reddit was barely reachable from search. Source URLs are in the session notes; the main ones are cited inline below.

## What users need most
1. **Accountability from real friends.** Training with a buddy raised gym visits by about 35%, and the less active partner gained most (Berkeley Haas).
2. **Fair competition between fitness levels.** Raw-total leaderboards feel rigged. People prefer being scored against their own goal (complaints about Apple rings; Fitbit "Goal Day").
3. **A guilt-free pause when sick or injured.** Users asked for this for years before watchOS 11 added it.
4. **Control over what friends see.** Fitbit users complained that friends could see their weight.
5. **Fast logging that shows last time's numbers.**
6. **Logging that works without signal.** Many gyms are dead zones.
7. **Confidence for beginners.** 88% of women surveyed reported gym anxiety (Gymshark 2025).

## Things to avoid
- **Shaming copy and too many notifications.** The UCL 2025 study and the Fortune Apple Watch piece both describe this.
- **Putting free features behind a paywall later.** Strava did it with Year in Sport, MyFitnessPal with the barcode scanner, Strong with routines and Hevy with history.
- **Leaving people in last place.** Stanford found it makes them *less* active.
- **Leaking location.** The Strava heatmap revealed home addresses, and women don't feel safe.
- **Letting a lost streak push people away.** Some people quit after a long streak resets.
- **Removing features or history.** Fitbit's removal of Challenges caused a long protest thread.

## Our principles
1. Be supportive, never shaming.
2. Reward consistency over raw intensity, measured against each person's own baseline.
3. Private by default: the squad is the audience.
4. Free means free, permanently.
5. Fast and calm: few taps, works offline, few notifications. Old data is never taken away.

## Gap features → modules
| # | Feature | Module | Effort |
|---|---|---|---|
| 1 | Effort-normalised leaderboard: score against your own weekly goal, with a minimum goal so nobody can game it. Toggle between "Effort" and "Totals" | P · Fair play & wellbeing | M |
| 2 | Sick/injury pause (1–30+ days): streak and goal protected, hidden from rankings, no nudges | P | S |
| 3 | Per-field privacy for weight, measurements and photos: private, squad, or show progress % only | P | M |
| 4 | Strip EXIF metadata from photos; GPS privacy zones (hide the first and last ~200 m); maps visible to the squad only | P + G | S |
| 5 | Notification budget: quiet hours, a daily digest, a per-sender nudge cap, automatic mute while paused | N | S |
| 6 | Offline-first logging queue that syncs later | W · Session pro | M |
| 7 | Comeback mode: "best 4 of the last 6 weeks", a comeback badge, a squad welcome-back | E follow-up / C | S |
| 8 | A "10 minutes counts" minimum check-in for bad days | E follow-up | S |
| 9 | Opt out of rankings while still counting toward the squad goal | P | S |
| 10 | Buddy pairs and "gym together" sessions with RSVP | R · Squad sessions | M |
| 11 | Full export (CSV/JSON) and one-tap account deletion | S | S |
| 12 | Apple Health / Health Connect: write workouts, read steps and weight (dev build) | S | M |
| 13 | Free monthly/yearly "Squad Wrapped" recap, shareable | R | M |
| 14 | Squad history archive: past weekly winners and standings | R | S |
| 15 | Beginner starter track: a 4-week first programme, form cue cards, "machine busy" swaps | D follow-up | M |
| 16 | Block and mute; squad "kind-only" mode (positive reactions only, optional no body photos) | P + A | S |
| 17 | Accessibility: Dynamic Type, screen-reader labels, reduced motion, colour-blind-safe heatmap, seated/adaptive tags | polish | M |
| 18 | One-tap "repeat last session" with last numbers inline; quick-start from Home | W | S |
| 19 | Public "No ads. No paywall. Ever." promise on the landing page and in Settings | S | S |
