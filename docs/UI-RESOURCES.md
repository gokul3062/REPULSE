# UI & animation resources

REPULSE is one Expo (React Native) codebase rendering on web, Android and iOS, so every library must work on all three.

## Installed
| Package | Used for | Where |
|---|---|---|
| `react-native-reanimated` | Entrance animations, press springs, rank-change layout transitions | `components/ui/Button.tsx`, feed, leaderboard, chat |
| `@expo/vector-icons` (Ionicons) | Icons | tab bar, cards, buttons |
| `expo-haptics` | Tap / success feedback on phones | `lib/haptics.ts` |
| `canvas-confetti` | Confetti on web for workouts & streak milestones | `lib/celebrate.web.ts` (native uses a success haptic) |
| `expo-image` | Fast cached images (feed photos, avatars, logo) | |
| `expo-camera`, `expo-image-manipulator` | Live check-in camera, compression | `features/workouts` |

## Brand
- `assets/brand/logo.svg` – source logo (blueprint grid + lightning bolt). App icons, splash, favicon and PWA icons are rendered from it.

## Resources you shared
| Site | Status | Notes |
|---|---|---|
| https://lottiefiles.com/free-animations | Not installed yet | Planned for achievement animations (Step 10) via `lottie-react-native`; download files yourself and put them in `assets/lottie/`. Check each license. |
| https://svgl.app | Not installed | Brand SVG logos (e.g. Apple Health / Google) if needed. |
| https://particles.casberry.in | Not installed | Web-only particle effects – would only apply to the web landing page. |
| https://www.originkit.dev | Not reviewed | Share a specific component to evaluate. |

These sites haven't been opened or reviewed; notes reflect what they're generally known for.

## Guidelines
- Animations ≤ 400 ms, purposeful; respect reduced-motion (Step 15).
- New libraries must support web + iOS + Android, or have a `.web.ts` / native split.
- Add every new library to this file.
