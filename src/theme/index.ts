/**
 * REPULSE design tokens – dark-first, electric-violet accent.
 * Every colour in the app lives here: never hard-code a hex/rgba in a component — add a token instead.
 */
const ACCENT_RGB = '139, 123, 255' // #8B7BFF

/** The accent at any opacity, e.g. heatmap shades: `accentAlpha(0.5)`. */
export const accentAlpha = (a: number) => `rgba(${ACCENT_RGB}, ${a})`

export const colors = {
  bg: '#090B0D',
  bgElevated: '#121619',
  surface: '#171D20',
  surface2: '#1E2529',
  surface3: '#283035',
  border: '#252D32',
  text: '#FFFFFF',
  muted: '#A3ADB2',
  faint: '#5E686D',
  /** Electric violet. Text on it uses `accentText` (5.96:1). As text on `bg` it is 5.98:1. */
  accent: '#8B7BFF',
  accent2: '#B3A8FF',
  /** Darker violet for ramps and secondary marks (e.g. secondary muscles). */
  accentDeep: '#5B4BC4',
  accentDim: accentAlpha(0.14),
  /** Hairline border for accent-tinted cards and "done" states. */
  accentBorder: accentAlpha(0.35),
  /** Stronger glow/border for the one highlighted element on a screen. */
  accentGlow: accentAlpha(0.5),
  /** Opaque violet-tinted surface (selected cards, highlighted rows). */
  accentSurface: '#16132B',
  accentText: '#0B0820',
  danger: '#FF5555',
  dangerDim: 'rgba(255, 85, 85, 0.14)',
  success: '#5EE0A0',
  successDim: 'rgba(94, 224, 160, 0.14)',
  /** Amber: warnings, warm-up sets, "get ready". */
  warning: '#F5B83D',
  warningDim: 'rgba(245, 184, 61, 0.16)',
  warningBorder: 'rgba(245, 184, 61, 0.35)',
  warningSurface: '#1A1710',
  /** Streak fire. */
  fire: '#FF9F43',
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
  muscleIdle: '#2A2F36',
  muscleLow: '#2C2758',
  muscleMid: '#6253CF',
  silhouette: '#14181C',
  contour: '#323A42',
  /** Modal backdrop. */
  scrim: 'rgba(0, 0, 0, 0.58)',
  /** Subtle white wash for pressed rows on tinted cards. */
  pressed: 'rgba(255, 255, 255, 0.05)',
  pressedStrong: 'rgba(255, 255, 255, 0.09)',
  shadow: '#000000',
} as const

/**
 * Categorical "bento" tile palette: saturated pastels that sit next to the violet accent on dark.
 * Text on a tint is always `onTint` (dark) – never white. The accent stays violet for actions.
 */
export const tints = {
  lilac: '#B3A8FF',
  amber: '#FFC857',
  mint: '#7BE0B0',
  coral: '#FF8A70',
  sky: '#7CC4FF',
} as const
export type Tint = keyof typeof tints
/** Text / icons on a bento tint (≥ 7:1 on every tint) and its secondary shade. */
export const onTint = '#14101F'
export const onTintMuted = 'rgba(20, 16, 31, 0.66)'
/** Small chip on a tint (e.g. the freeze counter). */
export const onTintChip = 'rgba(20, 16, 31, 0.12)'

/** Gradients (expo-linear-gradient `colors`). */
export const gradients = {
  /** Home hero / highlighted cards: violet glow fading into the surface. */
  hero: ['#241C52', colors.surface] as const,
  /** Celebration confetti. */
  confetti: [colors.accent, colors.accent2, '#FFFFFF'],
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
