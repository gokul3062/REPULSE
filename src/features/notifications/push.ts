// Native push (expo-notifications + FCM/APNs) is not wired yet – see docs/ARCHITECTURE.md.
export const isPushSupported = () => false
export async function getPushSubscription(): Promise<null> {
  return null
}
export async function enablePush(_userId: string): Promise<void> {
  throw new Error('Push notifications in the native app are coming soon.')
}
export async function disablePush(): Promise<void> {}
