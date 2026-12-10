import { Ionicons } from '@expo/vector-icons'
import { Pressable, View } from 'react-native'
import { Text } from '@/components/ui'
import { colors, radius, space } from '@/theme'
import { categoryIcon, templateMeta } from '../format'
import type { WorkoutTemplate } from '../types'

function Badge({ template, mine }: { template: WorkoutTemplate; mine: boolean }) {
  if (!template.owner_id) return null
  const label = mine ? (template.squad_name ? `Shared · ${template.squad_name}` : 'Private') : `By ${template.owner_name ?? 'squadmate'}`
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Ionicons name={mine && !template.squad_name ? 'lock-closed' : 'people'} size={11} color={colors.faint} />
      <Text variant="caption" tone="faint" numberOfLines={1}>{label}</Text>
    </View>
  )
}

/** List row for a template (icon, name, "6 exercises · 45 min", sharing badge). */
export function TemplateCard({ template, mine, onPress, right }: { template: WorkoutTemplate; mine: boolean; onPress: () => void; right?: React.ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3), borderRadius: radius.lg, backgroundColor: pressed ? colors.surface2 : colors.surface, borderWidth: 1, borderColor: colors.border })}
    >
      <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: colors.accentDim, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={categoryIcon(template.category)} size={20} color={colors.accent} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong" numberOfLines={1}>{template.name}</Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>{template.category} · {templateMeta(template)}</Text>
        <Badge template={template} mine={mine} />
      </View>
      {right ?? <Ionicons name="chevron-forward" size={18} color={colors.faint} />}
    </Pressable>
  )
}

/** Compact square card for horizontal carousels. */
export function TemplateTile({ template, onPress }: { template: WorkoutTemplate; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({ width: 160, minHeight: 132, padding: space(3), borderRadius: radius.lg, justifyContent: 'space-between', gap: space(3), backgroundColor: pressed ? colors.surface2 : colors.surface, borderWidth: 1, borderColor: pressed ? colors.accent : colors.border })}
    >
      <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: colors.accentDim, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={categoryIcon(template.category)} size={18} color={colors.accent} />
      </View>
      <View style={{ gap: 2 }}>
        <Text variant="bodyStrong" numberOfLines={2}>{template.name}</Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>{templateMeta(template)}</Text>
      </View>
    </Pressable>
  )
}
