import { Alert, Platform } from 'react-native'

/** Cross-platform destructive confirmation (window.confirm on web, native alert elsewhere). */
export function confirmDestructive(message: string, actionLabel: string, onYes: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(message)) onYes()
    return
  }
  Alert.alert(message, undefined, [
    { text: 'Cancel', style: 'cancel' },
    { text: actionLabel, style: 'destructive', onPress: onYes },
  ])
}
