/** REPULSE design tokens – dark-first, electric-lime accent (from the master spec, section 4). */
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
  accent: '#B7F34A',
  accent2: '#D4FF72',
  accentDim: 'rgba(183, 243, 74, 0.14)',
  accentText: '#0A0C08',
  danger: '#FF5555',
  dangerDim: 'rgba(255, 85, 85, 0.14)',
  success: '#75D99B',
} as const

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
  hero: { fontFamily: fonts.display, fontSize: 64, lineHeight: 60, letterSpacing: 0.5 },
  display: { fontFamily: fonts.display, fontSize: 44, lineHeight: 44, letterSpacing: 0.4 },
  number: { fontFamily: fonts.display, fontSize: 34, lineHeight: 36, letterSpacing: 0.5 },
  title: { fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 30, letterSpacing: -0.6 },
  heading: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  captionStrong: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fonts.bold, fontSize: 11, lineHeight: 14, letterSpacing: 1.4, textTransform: 'uppercase' },
} as const

/** Max content width so the web version looks good on desktop too. */
export const MAX_WIDTH = 640
