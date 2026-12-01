import {
  Alert,
  Button,
  FileButton,
  Group,
  List,
  Paper,
  Stack,
  Table,
  Text,
  ThemeIcon,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import {
  IconAlertCircle,
  IconCheck,
  IconDownload,
  IconFileSpreadsheet,
  IconUpload,
} from '@tabler/icons-react'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { getApiErrorMessage } from '../../../api/errors'
import {
  downloadTenantInitialDataTemplate,
  getTenantInitialDataErrors,
  uploadTenantInitialData,
} from '../../../api/platform'
import type { TenantInitialDataError, TenantInitialDataImportResult } from '../../../api/types'
import { PageHeader } from '../../../components/shared/PageHeader'

export function TenantInitialDataPage() {
  const [file, setFile] = useState<File | null>(null)
  const [errors, setErrors] = useState<TenantInitialDataError[]>([])
  const [result, setResult] = useState<TenantInitialDataImportResult | null>(null)

  const downloadMutation = useMutation({
    mutationFn: downloadTenantInitialDataTemplate,
    onSuccess: () => {
      notifications.show({
        title: 'Plantilla descargada',
        message: 'Complete las hojas y súbala en esta misma pantalla.',
        color: 'teal',
      })
    },
    onError: (err) => {
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' })
    },
  })

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error('Seleccione un archivo Excel (.xlsx).')
      return uploadTenantInitialData(file)
    },
    onSuccess: (data) => {
      setErrors([])
      setResult(data)
      setFile(null)
      notifications.show({
        title: 'Tenant creado',
        message: `${data.name} (${data.slug})`,
        color: 'teal',
      })
    },
    onError: (err) => {
      setResult(null)
      const validationErrors = getTenantInitialDataErrors(err)
      setErrors(validationErrors)
      notifications.show({
        title: 'No se pudo importar',
        message:
          validationErrors.length > 0
            ? `${validationErrors.length} error(es) de validación`
            : getApiErrorMessage(err),
        color: 'red',
      })
    },
  })

  return (
    <Stack gap="lg">
      <PageHeader
        title="Carga inicial de tenant"
        description="Descargue la plantilla Excel, complete los datos del nuevo local e impórtelos. Solo Administrator Gral. de plataforma."
      />

      <Paper withBorder p="md" radius="md">
        <Stack gap="md">
          <Group gap="sm" wrap="nowrap">
            <ThemeIcon variant="light" size="lg" radius="md">
              <IconDownload size={18} />
            </ThemeIcon>
            <Stack gap={2} style={{ flex: 1 }}>
              <Text fw={600} size="sm">
                1. Descargar plantilla
              </Text>
              <Text size="sm" c="dimmed">
                Incluye hojas: Tenant, Billing, ProductTypes, Products, Ingredients, Recipes y
                DiningTables, con un ejemplo listo para editar.
              </Text>
            </Stack>
            <Button
              leftSection={<IconDownload size={16} />}
              loading={downloadMutation.isPending}
              onClick={() => downloadMutation.mutate()}
            >
              Descargar plantilla
            </Button>
          </Group>
        </Stack>
      </Paper>

      <Paper withBorder p="md" radius="md">
        <Stack gap="md">
          <Group gap="sm" wrap="nowrap" align="flex-start">
            <ThemeIcon variant="light" size="lg" radius="md">
              <IconUpload size={18} />
            </ThemeIcon>
            <Stack gap={2} style={{ flex: 1 }}>
              <Text fw={600} size="sm">
                2. Subir Excel completado
              </Text>
              <Text size="sm" c="dimmed">
                Si hay errores de validación, no se crea nada. Corrija el archivo y vuelva a
                intentar.
              </Text>
            </Stack>
          </Group>

          <Group gap="sm">
            <FileButton
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(selected) => {
                setFile(selected)
                setErrors([])
                setResult(null)
              }}
            >
              {(props) => (
                <Button {...props} variant="default" leftSection={<IconFileSpreadsheet size={16} />}>
                  Seleccionar archivo
                </Button>
              )}
            </FileButton>
            <Text size="sm" c="dimmed" style={{ flex: 1 }}>
              {file ? file.name : 'Ningún archivo seleccionado'}
            </Text>
            <Button
              leftSection={<IconUpload size={16} />}
              disabled={!file}
              loading={uploadMutation.isPending}
              onClick={() => uploadMutation.mutate()}
            >
              Validar e importar
            </Button>
          </Group>
        </Stack>
      </Paper>

      {errors.length > 0 ? (
        <Alert
          color="red"
          variant="light"
          title="Errores de validación"
          icon={<IconAlertCircle size={16} />}
        >
          <Table striped highlightOnHover withTableBorder mt="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Hoja</Table.Th>
                <Table.Th>Fila</Table.Th>
                <Table.Th>Campo</Table.Th>
                <Table.Th>Mensaje</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {errors.map((error, index) => (
                <Table.Tr key={`${error.sheet}-${error.row}-${error.field}-${index}`}>
                  <Table.Td>{error.sheet || '—'}</Table.Td>
                  <Table.Td>{error.row ?? '—'}</Table.Td>
                  <Table.Td>{error.field ?? '—'}</Table.Td>
                  <Table.Td>{error.message}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Alert>
      ) : null}

      {result ? (
        <Alert color="teal" variant="light" title="Importación exitosa" icon={<IconCheck size={16} />}>
          <Stack gap="xs" mt="xs">
            <Text size="sm">
              Tenant <strong>{result.name}</strong> ({result.slug}) creado correctamente.
            </Text>
            <List size="sm">
              <List.Item>
                Tipos / productos / ingredientes / recetas / mesas:{' '}
                {result.counts.productTypes} / {result.counts.products} /{' '}
                {result.counts.ingredients} / {result.counts.recipes} /{' '}
                {result.counts.diningTables}
              </List.Item>
              <List.Item>Usuarios: {result.usersCreated.join(', ')}</List.Item>
            </List>
            <Text size="sm" c="dimmed">
              Inicie sesión con el slug del nuevo tenant y la contraseña estándar de usuarios
              iniciales.
            </Text>
          </Stack>
        </Alert>
      ) : null}
    </Stack>
  )
}
