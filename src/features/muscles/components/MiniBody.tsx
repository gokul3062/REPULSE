import { memo } from 'react'
import Svg, { G, Path } from 'react-native-svg'
import { colors } from '@/theme'
import { MUSCLE_IDLE } from '../data'
import type { Muscle } from '../types'
import { BACK, FRONT, type BodyFigure } from './bodyPaths'

const BACK_DX = 82
const VB = { x: 11, y: 2, w: BACK_DX + 78, h: 202 }
const SECONDARY = colors.accentDeep

function Fig({ figure, dx, primary, secondary, color }: { figure: BodyFigure; dx: number; primary: Set<Muscle>; secondary: Set<Muscle>; color: string }) {
  return (
    <G transform={`translate(${dx} 0)`}>
      {figure.base.map((d, i) => (
        <Path key={i} d={d} fill={colors.surface2} />
      ))}
      {(Object.entries(figure.muscles) as [Muscle, string][]).map(([m, d]) => (
        <Path key={m} d={d} fill={primary.has(m) ? color : secondary.has(m) ? SECONDARY : MUSCLE_IDLE} />
      ))}
    </G>
  )
}

/**
 * Tiny front + back thumbnail (≈ 32 × 40 at the default size) highlighting the muscles a workout or plan day hits.
 * `size` is the height in px. Use `musclesForExercises()` to build the lists from exercise rows.
 */
export const MiniBody = memo(function MiniBody({
  muscles,
  secondary = [],
  size = 40,
  color = colors.accent,
}: {
  muscles: readonly Muscle[]
  secondary?: readonly Muscle[]
  size?: number
  color?: string
}) {
  const p = new Set(muscles)
  const s = new Set(secondary)
  return (
    <Svg width={(size * VB.w) / VB.h} height={size} viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`} accessibilityLabel="Muscles worked">
      <Fig figure={FRONT} dx={0} primary={p} secondary={s} color={color} />
      <Fig figure={BACK} dx={BACK_DX} primary={p} secondary={s} color={color} />
    </Svg>
  )
})
