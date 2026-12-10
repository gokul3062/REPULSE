import { useProfile } from '@/features/profile/hooks'

/** Unit helpers based on the member's preference. Everything is stored in kg / km. */
export function useUnits() {
  const { data: profile } = useProfile()
  const metric = (profile?.units ?? 'metric') === 'metric'
  return {
    metric,
    weightUnit: metric ? 'kg' : 'lb',
    distanceUnit: metric ? 'km' : 'mi',
    toKg: metric ? 1 : 0.453592,
    toKm: metric ? 1 : 1.60934,
    weightKg: profile?.weight_kg ?? null,
  }
}
