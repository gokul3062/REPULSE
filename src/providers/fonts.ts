import { BebasNeue_400Regular } from '@expo-google-fonts/bebas-neue/400Regular'
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular'
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium'
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold'
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold'
import { Inter_800ExtraBold } from '@expo-google-fonts/inter/800ExtraBold'
import { useFonts } from 'expo-font'

/** Loads the REPULSE type families (see theme `fonts`). Returns true once ready (or failed → system fallback). */
export function useAppFonts() {
  const [loaded, error] = useFonts({ BebasNeue_400Regular, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold })
  return loaded || !!error
}
