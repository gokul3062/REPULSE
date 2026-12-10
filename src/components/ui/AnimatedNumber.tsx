import { useEffect, useRef, useState } from 'react'
import type { TextStyle } from 'react-native'
import { Text } from './Text'

type Variant = 'hero' | 'display' | 'number' | 'title' | 'heading'

/** Counts up to `value` with an ease-out curve, so stats feel alive instead of popping in. */
export function AnimatedNumber({
  value,
  variant = 'number',
  duration = 700,
  format = (n: number) => n.toLocaleString(),
  style,
  tone,
}: {
  value: number
  variant?: Variant
  duration?: number
  format?: (n: number) => string
  style?: TextStyle
  tone?: 'default' | 'accent' | 'muted'
}) {
  const [shown, setShown] = useState(0)
  const from = useRef(0)

  useEffect(() => {
    const start = from.current
    let raf = 0
    let t0: number | null = null
    const step = (t: number) => {
      t0 ??= t
      const p = Math.min(1, (t - t0) / duration)
      setShown(Math.round(start + (value - start) * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(step)
      else from.current = value
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value, duration])

  return (
    <Text variant={variant} tone={tone} style={[{ fontVariant: ['tabular-nums'] }, style]}>
      {format(shown)}
    </Text>
  )
}
