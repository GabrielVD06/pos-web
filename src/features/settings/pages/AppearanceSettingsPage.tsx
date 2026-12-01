import { Paper, Stack } from '@mantine/core'
import { AppearanceControls } from '../../../components/theme/AppearanceControls'
import { PageHeader } from '../../../components/shared/PageHeader'

export function AppearanceSettingsPage() {
  return (
    <Stack gap="lg">
      <PageHeader
        title="Apariencia"
        description="Personalice el tema de marca y el modo claro u oscuro. Sus preferencias se guardan en su cuenta y se aplican en todos sus dispositivos."
      />
      <Paper withBorder radius="md" p="lg">
        <AppearanceControls variant="full" />
      </Paper>
    </Stack>
  )
}
