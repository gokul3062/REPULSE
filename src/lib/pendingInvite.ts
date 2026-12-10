import AsyncStorage from '@react-native-async-storage/async-storage'

// Remembers an invite code while a signed-out user logs in, so joining resumes afterwards.
const KEY = 'repulse:pending-invite'

export const pendingInvite = {
  set: (code: string) => AsyncStorage.setItem(KEY, code),
  get: () => AsyncStorage.getItem(KEY),
  clear: () => AsyncStorage.removeItem(KEY),
}
