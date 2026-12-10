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

export const type = {
  display: { fontSize: 34, fontWeight: '800', letterSpacing: -1 },
  title: { fontSize: 26, fontWeight: '800', letterSpacing: -0.6 },
  heading: { fontSize: 18, fontWeight: '700', letterSpacing: -0.2 },
  body: { fontSize: 15, fontWeight: '400' },
  bodyStrong: { fontSize: 15, fontWeight: '600' },
  caption: { fontSize: 13, fontWeight: '400' },
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase' },
} as const

/** Max content width so the web version looks good on desktop too. */
export const MAX_WIDTH = 640
