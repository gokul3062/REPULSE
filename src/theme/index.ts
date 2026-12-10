/**
 * REPULSE design tokens – soft-charcoal dark theme with a NEUTRAL interface (off-white actions, grey chrome).
 * There is no app-wide secondary colour: colour only carries meaning – each metric owns one mild hue (`hues`),
 * bento tiles use soft pastels (`tints`), and avatars bring their own colour. Never paint chrome with a hue.
 * Every colour in the app lives here: never hard-code a hex/rgba in a component — add a token instead.
 */
const ACCENT_RGB = '236, 237, 240' // #ECEDF0 – neutral

/** The accent at any opacity, e.g. heatmap shades: `accentAlpha(0.5)`. */
export const accentAlpha = (a: number) => `rgba(${ACCENT_RGB}, ${a})`

export const colors = {
  bg: '#121418',
  bgElevated: '#181B20',
  surface: '#1D2026',
  surface2: '#24282F',
  surface3: '#2E333B',
  border: '#2A2F37',
  /** Off-white: easier on the eyes than pure white on dark. */
  text: '#ECEDF0',
  muted: '#A0A6AE',
  faint: '#646B74',
  /** Neutral off-white for actions, selection and focus (primary buttons are light pills with dark text). */
  accent: '#ECEDF0',
  accent2: '#FFFFFF',
  /** Mid grey for secondary marks (e.g. secondary muscles). */
  accentDeep: '#7D848D',
  accentDim: accentAlpha(0.09),
  /** Hairline border for accent-tinted cards and "done" states. */
  accentBorder: accentAlpha(0.2),
  /** Stronger glow/border for the one highlighted element on a screen. */
  accentGlow: accentAlpha(0.34),
  /** Opaque lifted surface (selected cards, highlighted rows). */
  accentSurface: '#262A31',
  accentText: '#15171B',
  danger: '#EC6F6F',
  dangerDim: 'rgba(236, 111, 111, 0.14)',
  success: '#6FCFA2',
  successDim: 'rgba(111, 207, 162, 0.14)',
  /** Amber: warnings, warm-up sets, "get ready". */
  warning: '#E9B65A',
  warningDim: 'rgba(245, 184, 61, 0.16)',
  warningBorder: 'rgba(245, 184, 61, 0.35)',
  warningSurface: '#1A1710',
  /** Streak fire. */
  fire: '#F2A25C',
  fireBorder: 'rgba(255, 159, 67, 0.4)',
  fireSurface: '#1E140A',
  /** Streak freeze / rest. */
  ice: '#7FD3FF',
  iceDim: 'rgba(127, 211, 255, 0.12)',
  iceBorder: 'rgba(127, 211, 255, 0.32)',
  iceSurface: '#0F1A20',
  /** Medal tiers. */
  bronze: '#D08B5B',
  silver: '#C9D1D6',
  gold: '#F5C84B',
  platinum: '#9EE6E0',
  /** Muscle map (hex only – interpolated). Volume ramp: idle → low → mid → accent. */
  muscleIdle: '#30353D',
  muscleLow: '#3E2E2D',
  muscleMid: '#B8705E',
  silhouette: '#1A1D22',
  contour: '#383E47',
  /** Modal backdrop. */
  scrim: 'rgba(8, 9, 12, 0.55)',
  /** Subtle white wash for pressed rows on tinted cards. */
  pressed: 'rgba(255, 255, 255, 0.05)',
  pressedStrong: 'rgba(255, 255, 255, 0.09)',
  shadow: '#000000',
} as const

/**
 * Categorical "bento" tile palette: soft pastels on dark.
 * Text on a tint is always `onTint` (dark) – never white.
 */
export const tints = {
  peach: '#F7BCA9',
  amber: '#EFCB82',
  mint: '#9ED9BC',
  coral: '#EFA593',
  sky: '#A3CDEE',
} as const
export type Tint = keyof typeof tints
/** Text / icons on a bento tint (≥ 7:1 on every tint) and its secondary shade. */
export const onTint = '#1A1411'
export const onTintMuted = 'rgba(26, 20, 17, 0.66)'
/** Small chip on a tint (e.g. the freeze counter). */
export const onTintChip = 'rgba(26, 20, 17, 0.12)'

/**
 * Metric hues – each kind of progress owns one soft colour (Cult-style: colour is spread across meaning,
 * not one accent everywhere). Mild on dark: mid-lightness, low saturation, never neon.
 */
export const hues = {
  training: '#F4927C', // coral – workouts / week goal
  steps: '#6FCFC0', // teal – steps / movement
  missions: '#F2C46D', // amber – daily missions / streak
  squad: '#82B4F0', // sky – squad / social
  level: '#9CD38A', // soft green – XP / level
  rose: '#EC94BE', // pink – celebrations / challenges
} as const
export type Hue = keyof typeof hues
/** A hue at any opacity (soft chip fills, ring tracks, aurora blobs). */
export const hueAlpha = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`
}

/** Glass surfaces that sit on top of the aurora (translucent fill + hairline). */
export const glass = {
  fill: 'rgba(255, 255, 255, 0.045)',
  fillStrong: 'rgba(255, 255, 255, 0.07)',
  border: 'rgba(255, 255, 255, 0.07)',
} as const

/** Palette for the illustrated character avatars (src/components/avatar). */
export const characterPalette = {
  skin: ['#F6D7C3', '#EDBB94', '#D9A07A', '#B97A52', '#8E5A3B', '#6B4430'],
  hair: ['#2B2120', '#4A3128', '#7A4A2E', '#B07A45', '#D9B77A', '#2B2120', '#C26A3D'],
  shirt: ['#FFFFFF', '#2B2F36', '#F4927C', '#6FCFC0', '#82B4F0', '#F2C46D', '#E8E3DA'],
  /** Soft pastel circles behind avatars – the metric hues, so a squad row reads colourful but calm. */
  bg: ['#F4927C', '#6FCFC0', '#F2C46D', '#82B4F0', '#9CD38A', '#EC94BE'],
} as const

/** Gradients (expo-linear-gradient `colors`). */
export const gradients = {
  /** Home hero / highlighted cards: a light neutral lift fading into the surface. */
  hero: ['#282B32', colors.surface] as const,
  /** Celebration confetti. */
  confetti: ['#F4927C', '#6FCFC0', '#F2C46D', '#82B4F0', '#9CD38A', '#EC94BE'],
}

/** 4-pt spacing scale: space(4) === 16 */
export const space = (n: number) => n * 4

export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const

/** Font families (loaded in src/providers/fonts.ts). Custom fonts use one family per weight – never fontWeight. */
export const fonts = {
  display: 'BebasNeue_400Regular', // condensed athletic face for headlines & big numbers
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
} as const

export const type = {
  hero: { fontFamily: fonts.display, fontSize: 52, lineHeight: 52, letterSpacing: 0.5 },
  display: { fontFamily: fonts.display, fontSize: 36, lineHeight: 38, letterSpacing: 0.4 },
  number: { fontFamily: fonts.display, fontSize: 30, lineHeight: 32, letterSpacing: 0.5 },
  title: { fontFamily: fonts.extrabold, fontSize: 22, lineHeight: 28, letterSpacing: -0.5 },
  heading: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22, letterSpacing: -0.2 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  captionStrong: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fonts.bold, fontSize: 11, lineHeight: 14, letterSpacing: 1.4, textTransform: 'uppercase' },
} as const

/** Max content width so the web version looks good on desktop too. */
export const MAX_WIDTH = 640
