import { Group, Loader, Paper, Stack, Text, Title } from '@mantine/core'
import type { ReactNode } from 'react'

type ReportChartPanelProps = {
  title: string
  description?: string
  loading?: boolean
  empty?: boolean
  emptyMessage?: string
  children?: ReactNode
}

export function ReportChartPanel({
  title,
  description,
  loading = false,
  empty = false,
  emptyMessage = 'Sin datos para graficar.',
  children,
}: ReportChartPanelProps) {
  return (
    <Paper withBorder p="md" radius="md">
      <Stack gap="md">
        <Stack gap={2}>
          <Title order={5}>{title}</Title>
          {description ? (
            <Text size="sm" c="dimmed">
              {description}
            </Text>
          ) : null}
        </Stack>

        {loading ? (
          <Group justify="center" py="xl">
            <Loader size="sm" />
          </Group>
        ) : empty ? (
          <Text size="sm" c="dimmed" ta="center" py="xl">
            {emptyMessage}
          </Text>
        ) : (
          children
        )}
      </Stack>
    </Paper>
  )
}
