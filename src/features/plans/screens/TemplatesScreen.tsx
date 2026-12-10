import { Screen } from '@/components/layout/Screen'
import { BackHeader } from '../components/BackHeader'
import { TemplateLibrary } from '../components/TemplateLibrary'

/** /workout/templates – browse built-in plans, mine, and squad-shared ones. */
export function TemplatesScreen() {
  return (
    <Screen>
      <BackHeader eyebrow="Plans" title="Workout templates" />
      <TemplateLibrary />
    </Screen>
  )
}
