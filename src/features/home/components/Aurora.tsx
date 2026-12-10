import { StyleSheet, View } from 'react-native'
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg'
import { hues } from '@/theme'

const BLOBS = [
  { id: 'a1', color: hues.training, cx: '8%', cy: '0%', r: '70%', o: 0.12 },
  { id: 'a2', color: hues.steps, cx: '100%', cy: '6%', r: '60%', o: 0.1 },
] as const

/**
 * Soft glow behind the top of Home (two radial blobs at ≤ 12 %), full-bleed and fixed behind the scroll
 * content via `Screen backdrop`. Static on purpose: cheap and calm.
 */
export function Aurora({ height = 420 }: { height?: number }) {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { height, bottom: undefined }]}>
      <Svg width="100%" height="100%">
        <Defs>
          {BLOBS.map((b) => (
            <RadialGradient key={b.id} id={b.id} cx={b.cx} cy={b.cy} rx={b.r} ry={b.r} fx={b.cx} fy={b.cy}>
              <Stop offset="0" stopColor={b.color} stopOpacity={b.o} />
              <Stop offset="1" stopColor={b.color} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        {BLOBS.map((b) => (
          <Rect key={b.id} x="0" y="0" width="100%" height="100%" fill={`url(#${b.id})`} />
        ))}
      </Svg>
    </View>
  )
}
