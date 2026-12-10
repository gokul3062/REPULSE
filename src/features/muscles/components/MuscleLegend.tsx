import { LinearGradient } from 'expo-linear-gradient'
import { View } from 'react-native'
import { Text } from '@/components/ui'
import { radius, space } from '@/theme'
import { LAST_TRAINED_HORIZON, RAMPS } from '../data'
import type { MuscleMode } from '../types'

const LABELS: Record<MuscleMode, [string, string, string]> = {
  balance: ['No sets', 'Some', 'Most sets'],
  recovery: ['Fatigued', 'Recovering', 'Fresh'],
  last: [`${LAST_TRAINED_HORIZON}d+`, '1 week', 'Today'],
}

/** Gradient bar explaining the body map's colour scale for the current mode. */
export function MuscleLegend({ mode }: { mode: MuscleMode }) {
  const ramp = RAMPS[mode]
  const [lo, mid, hi] = LABELS[mode]
  return (
    <View style={{ gap: space(1.5) }}>
      <LinearGradient
        colors={ramp.colors as unknown as readonly [string, string, ...string[]]}
        locations={ramp.stops as unknown as readonly [number, number, ...number[]]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={{ height: 8, borderRadius: radius.pill }}
      />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text variant="caption" tone="faint">{lo}</Text>
        <Text variant="caption" tone="faint">{mid}</Text>
        <Text variant="caption" tone="faint">{hi}</Text>
      </View>
    </View>
  )
}
