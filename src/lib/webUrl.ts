import { Platform } from 'react-native'

/** Public web URL of the app (Vercel). Used for invite links and auth email redirects. */
export function webUrl(): string {
  const configured = process.env.EXPO_PUBLIC_WEB_URL
  if (configured) return configured.replace(/\/$/, '')
  if (Platform.OS === 'web' && typeof window !== 'undefined') return window.location.origin
  return ''
}
