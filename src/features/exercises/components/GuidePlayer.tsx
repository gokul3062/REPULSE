import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { useVideoPlayer, VideoView } from 'expo-video'
import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { Text } from '@/components/ui'
import { colors, fonts, hueAlpha, hues, radius, space } from '@/theme'

export type Phase = 'ready' | 'lift' | 'lower' | 'done'
const HUE = hues.training

/** A real guide clip (e.g. a licensed 3D loop) – looping, muted, no controls, cached on device. */
function Clip({ uri, playing }: { uri: string; playing: boolean }) {
  const player = useVideoPlayer({ uri, useCaching: true }, (p) => {
    p.loop = true
    p.muted = true
  })
  useEffect(() => {
    if (playing) player.play()
    else player.pause()
  }, [player, playing])
  return <VideoView player={player} nativeControls={false} contentFit="cover" style={StyleSheet.absoluteFill} />
}

/**
 * Frame-motion fallback: the start/end photos morph into each other in time with the tempo (lift = start → end,
 * lower = end → start) with a slight push-in, so the movement reads as one continuous rep.
 */
function FrameMotion({ frames, phase, liftS, lowerS }: { frames: string[]; phase: Phase; liftS: number; lowerS: number }) {
  const t = useSharedValue(0)
  useEffect(() => {
    if (phase === 'lift') t.set(withTiming(1, { duration: liftS * 1000, easing: Easing.inOut(Easing.cubic) }))
    else if (phase === 'lower') t.set(withTiming(0, { duration: lowerS * 1000, easing: Easing.inOut(Easing.sin) }))
    else t.set(withTiming(0, { duration: 400 }))
  }, [phase, liftS, lowerS, t])
  const top = useAnimatedStyle(() => ({ opacity: t.get() }))
  const push = useAnimatedStyle(() => ({ transform: [{ scale: 1 + t.get() * 0.035 }] }))
  const img = { width: '100%', height: '100%' } as const
  if (frames.length === 0) {
    return (
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
        <Ionicons name="barbell-outline" size={56} color={colors.faint} />
      </View>
    )
  }
  return (
    <Animated.View style={[StyleSheet.absoluteFill, push]}>
      <Image source={{ uri: frames[0] }} cachePolicy="memory-disk" contentFit="cover" style={img} />
      {frames[1] && (
        <Animated.View style={[StyleSheet.absoluteFill, top]}>
          <Image source={{ uri: frames[1] }} cachePolicy="memory-disk" contentFit="cover" style={img} />
        </Animated.View>
      )}
    </Animated.View>
  )
}

/** Thin bar that fills over the current phase. Re-keyed per phase/rep so it restarts. */
function PhaseBar({ seconds, running }: { seconds: number; running: boolean }) {
  const w = useSharedValue(0)
  useEffect(() => {
    w.set(0)
    if (running) w.set(withTiming(1, { duration: seconds * 1000, easing: Easing.linear }))
  }, [seconds, running, w])
  const style = useAnimatedStyle(() => ({ width: `${w.get() * 100}%` }))
  return (
    <View style={{ height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' }}>
      <Animated.View style={[{ height: '100%', borderRadius: 2, backgroundColor: '#FFFFFF' }, style]} />
    </View>
  )
}

/**
 * The guide stage: clip or frame-motion, a phase pill ("Lift · 1 s" / "Lower · 3 s") with a live bar, and the rep
 * counter. Timing is owned by the screen (one source of truth for voice, haptics and the cue highlight).
 */
export function GuidePlayer({ frames, video, phase, rep, reps, liftS, lowerS, playing }: { frames: string[]; video: string | null; phase: Phase; rep: number; reps: number; liftS: number; lowerS: number; playing: boolean }) {
  const seconds = phase === 'lift' ? liftS : lowerS
  const label = phase === 'lift' ? 'Lift' : phase === 'lower' ? 'Lower' : phase === 'done' ? 'Set complete' : 'Ready'
  return (
    <View style={{ width: '100%', aspectRatio: 4 / 3.4, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: '#F4F2EF' }}>
      {video ? <Clip uri={video} playing={playing} /> : <FrameMotion frames={frames} phase={phase} liftS={liftS} lowerS={lowerS} />}
      {/* legibility scrims */}
      <LinearGradient colors={['rgba(18,20,24,0.55)', 'rgba(18,20,24,0)']} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 90 }} pointerEvents="none" />
      <LinearGradient colors={['rgba(18,20,24,0)', 'rgba(18,20,24,0.6)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 90 }} pointerEvents="none" />

      <View style={{ position: 'absolute', top: space(3.5), left: space(3.5), right: space(3.5), flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }} pointerEvents="none">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(1.5), paddingHorizontal: space(3), paddingVertical: space(1.5), borderRadius: radius.pill, backgroundColor: phase === 'done' ? HUE : 'rgba(18,20,24,0.55)' }}>
          <Ionicons name={phase === 'lift' ? 'arrow-up' : phase === 'lower' ? 'arrow-down' : phase === 'done' ? 'checkmark' : 'play'} size={13} color={phase === 'done' ? colors.accentText : '#FFFFFF'} />
          <Text variant="captionStrong" style={{ color: phase === 'done' ? colors.accentText : '#FFFFFF' }}>
            {label}
            {phase === 'lift' || phase === 'lower' ? ` · ${seconds}s` : ''}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end', paddingHorizontal: space(3), paddingVertical: space(1), borderRadius: radius.lg, backgroundColor: 'rgba(18,20,24,0.55)' }}>
          <Text variant="label" style={{ color: 'rgba(255,255,255,0.7)', fontSize: 9 }}>Rep</Text>
          <Text style={{ fontFamily: fonts.display, fontSize: 26, lineHeight: 28, color: '#FFFFFF' }}>
            {Math.min(rep, reps)}
            <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: 'rgba(255,255,255,0.6)' }}> / {reps}</Text>
          </Text>
        </View>
      </View>

      <View style={{ position: 'absolute', left: space(3.5), right: space(3.5), bottom: space(3.5), gap: space(2) }} pointerEvents="none">
        <PhaseBar key={`${phase}-${rep}`} seconds={seconds} running={playing && (phase === 'lift' || phase === 'lower')} />
        {!video && frames.length >= 2 && <Text variant="caption" style={{ color: 'rgba(255,255,255,0.75)', fontSize: 11 }}>Start ↔ finish position, in time with your tempo</Text>}
      </View>
      {phase === 'done' && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: hueAlpha(HUE, 0.12) }]} />}
    </View>
  )
}
