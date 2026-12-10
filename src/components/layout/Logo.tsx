import { Image } from 'expo-image'

export function Logo({ size = 96 }: { size?: number }) {
  return <Image source={require('@/assets/brand/logo-tile-512.png')} style={{ width: size, height: size }} contentFit="contain" />
}
