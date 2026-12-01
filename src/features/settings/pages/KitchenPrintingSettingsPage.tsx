import {
  ActionIcon,
  Alert,
  Button,
  Card,
  Group,
  Modal,
  NumberInput,
  Radio,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { useForm } from '@mantine/form'
import { useDisclosure } from '@mantine/hooks'
import { notifications } from '@mantine/notifications'
import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import type { PrinterStation, ProductTypePrinterRouting, TenantSettings } from '../../../api/types'
import { KitchenTicketPrintMode, ThermalPaperWidthMm } from '../../../lib/enums'
import { PageHeader } from '../../../components/shared/PageHeader'
import { KitchenPcPrintAgentSection } from './KitchenPcPrintAgentSection'

type StationFormValues = {
  name: string
  code: string
  sortOrder: number
}

export function KitchenPrintingSettingsPage() {
  const queryClient = useQueryClient()
  const [stationModal, stationModalHandlers] = useDisclosure(false)
  const [editingStation, setEditingStation] = useState<PrinterStation | null>(null)
  const [routingDraft, setRoutingDraft] = useState<Record<string, string | null>>({})

  const routingQuery = useQuery({
    queryKey: ['kitchenPrinterRouting'],
    queryFn: async () => {
      const { data } = await api.get<ProductTypePrinterRouting>('/api/kitchen/printers/routing')
      return data
    },
  })

  const settingsQuery = useQuery({
    queryKey: ['tenantSettings'],
    queryFn: async () => {
      const { data } = await api.get<TenantSettings>('/api/tenant/settings')
      return data
    },
  })

  const savePrintModeMutation = useMutation({
    mutationFn: async (mode: number) => {
      const current = settingsQuery.data
      if (!current) throw new Error('No se pudo cargar la configuración.')
      const { data } = await api.put<TenantSettings>('/api/tenant/settings', {
        ...current,
        kitchenTicketPrintMode: mode,
        thermalPaperWidthMm: current.thermalPaperWidthMm === 80 ? 80 : 58,
      })
      return data
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['tenantSettings'], data)
      notifications.show({ title: 'Guardado', message: 'Modo de impresión de comandas actualizado', color: 'teal' })
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const savePaperWidthMutation = useMutation({
    mutationFn: async (widthMm: number) => {
      const current = settingsQuery.data
      if (!current) throw new Error('No se pudo cargar la configuración.')
      const { data } = await api.put<TenantSettings>('/api/tenant/settings', {
        ...current,
        thermalPaperWidthMm: widthMm === 80 ? 80 : 58,
      })
      return data
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['tenantSettings'], data)
      notifications.show({
        title: 'Guardado',
        message: 'Ancho de papel actualizado para comandas y facturas',
        color: 'teal',
      })
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const stationForm = useForm<StationFormValues>({
    initialValues: { name: '', code: '', sortOrder: 0 },
    validate: {
      name: (v) => (v.trim().length < 2 ? 'Nombre requerido' : null),
      code: (v) => (/^[A-Za-z0-9]{2,20}$/.test(v.trim()) ? null : 'Código: 2–20 letras o números'),
    },
  })

  const stations = routingQuery.data?.stations ?? []
  const activeStations = useMemo(
    () => stations.filter((s) => s.isActive),
    [stations],
  )

  const stationOptions = useMemo(
    () =>
      activeStations.map((s) => ({
        value: s.id,
        label: `${s.name} (${s.code})`,
      })),
    [activeStations],
  )

  const defaultStation = stations.find((s) => s.isSystemDefault)

  const openCreateStation = () => {
    setEditingStation(null)
    stationForm.setValues({ name: '', code: '', sortOrder: stations.length })
    stationModalHandlers.open()
  }

  const openEditStation = (station: PrinterStation) => {
    setEditingStation(station)
    stationForm.setValues({
      name: station.name,
      code: station.code,
      sortOrder: station.sortOrder,
    })
    stationModalHandlers.open()
  }

  const saveStationMutation = useMutation({
    mutationFn: async (values: StationFormValues) => {
      if (editingStation) {
        const { data } = await api.put<PrinterStation>(
          `/api/kitchen/printers/stations/${editingStation.id}`,
          {
            name: values.name,
            code: editingStation.isSystemDefault ? undefined : values.code,
            isActive: true,
            sortOrder: values.sortOrder,
          },
        )
        return data
      }

      const { data } = await api.post<PrinterStation>('/api/kitchen/printers/stations', values)
      return data
    },
    onSuccess: () => {
      stationModalHandlers.close()
      void queryClient.invalidateQueries({ queryKey: ['kitchenPrinterRouting'] })
      notifications.show({ title: 'Guardado', message: 'Estación actualizada', color: 'teal' })
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const deleteStationMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/api/kitchen/printers/stations/${id}`)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['kitchenPrinterRouting'] })
      notifications.show({ title: 'Eliminada', message: 'Estación desactivada', color: 'gray' })
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const saveRoutingMutation = useMutation({
    mutationFn: async () => {
      const items = (routingQuery.data?.items ?? []).map((item) => ({
        productTypeId: item.productTypeId,
        printerStationId: routingDraft[item.productTypeId] ?? item.printerStationId ?? null,
      }))
      const { data } = await api.put<ProductTypePrinterRouting>('/api/kitchen/printers/routing', {
        items,
      })
      return data
    },
    onSuccess: () => {
      setRoutingDraft({})
      void queryClient.invalidateQueries({ queryKey: ['kitchenPrinterRouting'] })
      notifications.show({ title: 'Guardado', message: 'Enrutamiento actualizado', color: 'teal' })
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const getStationIdForType = (productTypeId: string, item: ProductTypePrinterRouting['items'][0]) =>
    routingDraft[productTypeId] ?? item.printerStationId ?? ''

  return (
    <Stack gap="lg">
      <PageHeader
        title="Impresión de cocina"
        description="Configure estaciones de impresión y enrute cada tipo de producto. Los PDF se generan como {ordenId}_{fecha}_{CÓDIGO}.pdf en una sola carpeta; el servicio local imprime según el sufijo."
      />

      <KitchenPcPrintAgentSection stations={stations} />

      <Alert color="blue" title="Estación DEFAULT">
        Los tipos de producto sin asignación usan la estación{' '}
        <strong>{defaultStation?.name ?? 'DEFAULT'}</strong> (código{' '}
        <strong>DEFAULT</strong>). Un local con una sola impresora puede dejar todo sin mapear.
      </Alert>

      <Card withBorder radius="md" padding="md">
        <Title order={4} mb="xs">
          Cuándo imprimir comandas
        </Title>
        <Text size="sm" c="dimmed" mb="md">
          El pedido siempre se envía. Esto solo controla si se genera el PDF y se manda a la impresora.
          El valor por defecto es imprimir siempre (como hasta ahora).
        </Text>
        <Radio.Group
          value={String(settingsQuery.data?.kitchenTicketPrintMode ?? KitchenTicketPrintMode.Always)}
          onChange={(value) => savePrintModeMutation.mutate(Number(value))}
        >
          <Stack gap="xs">
            <Radio
              value={String(KitchenTicketPrintMode.Always)}
              label="Siempre imprimir"
              description="Igual que hoy: cada envío a cocina genera comanda y trabajo de impresión."
              disabled={savePrintModeMutation.isPending || settingsQuery.isLoading}
            />
            <Radio
              value={String(KitchenTicketPrintMode.Never)}
              label="Nunca imprimir"
              description="No genera PDF ni envía a la impresora. Útil si el local no usa comandas en papel."
              disabled={savePrintModeMutation.isPending || settingsQuery.isLoading}
            />
            <Radio
              value={String(KitchenTicketPrintMode.Ask)}
              label="Preguntar en cada envío"
              description="Al crear el pedido, pregunta si desea imprimir la comanda."
              disabled={savePrintModeMutation.isPending || settingsQuery.isLoading}
            />
          </Stack>
        </Radio.Group>
      </Card>

      <Card withBorder radius="md" padding="md">
        <Title order={4} mb="xs">
          Ancho de papel térmico
        </Title>
        <Text size="sm" c="dimmed" mb="md">
          Aplica a comandas y facturas (PDF y XML de impresión). Elige el rollo de la impresora de este
          local. Los documentos ya generados no cambian.
        </Text>
        <Radio.Group
          value={String(
            settingsQuery.data?.thermalPaperWidthMm === ThermalPaperWidthMm.Mm80
              ? ThermalPaperWidthMm.Mm80
              : ThermalPaperWidthMm.Mm58,
          )}
          onChange={(value) => savePaperWidthMutation.mutate(Number(value))}
        >
          <Stack gap="xs">
            <Radio
              value={String(ThermalPaperWidthMm.Mm58)}
              label="58 mm (angosto / ~60 mm)"
              description="Rollo estrecho. Diseño compacto para aprovechar el papel."
              disabled={savePaperWidthMutation.isPending || settingsQuery.isLoading}
            />
            <Radio
              value={String(ThermalPaperWidthMm.Mm80)}
              label="80 mm"
              description="Rollo ancho. Más espacio para descripción y totales."
              disabled={savePaperWidthMutation.isPending || settingsQuery.isLoading}
            />
          </Stack>
        </Radio.Group>
      </Card>

      <Card withBorder radius="md" padding="md">
        <Group justify="space-between" mb="md">
          <Title order={4}>Estaciones de impresión</Title>
          <Button leftSection={<IconPlus size={16} />} onClick={openCreateStation}>
            Nueva estación
          </Button>
        </Group>

        <Table striped highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Nombre</Table.Th>
              <Table.Th>Código</Table.Th>
              <Table.Th>Orden</Table.Th>
              <Table.Th w={100} />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {stations.map((station) => (
              <Table.Tr key={station.id}>
                <Table.Td>
                  {station.name}
                  {station.isSystemDefault ? (
                    <Text span size="xs" c="dimmed">
                      {' '}
                      (sistema)
                    </Text>
                  ) : null}
                </Table.Td>
                <Table.Td>
                  <Text ff="monospace" size="sm">
                    {station.code}
                  </Text>
                </Table.Td>
                <Table.Td>{station.sortOrder}</Table.Td>
                <Table.Td>
                  <Group gap={4} wrap="nowrap">
                    <ActionIcon variant="subtle" onClick={() => openEditStation(station)}>
                      <IconPencil size={16} />
                    </ActionIcon>
                    {!station.isSystemDefault ? (
                      <ActionIcon
                        variant="subtle"
                        color="red"
                        onClick={() => deleteStationMutation.mutate(station.id)}
                      >
                        <IconTrash size={16} />
                      </ActionIcon>
                    ) : null}
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Card>

      <Card withBorder radius="md" padding="md">
        <Group justify="space-between" mb="md">
          <div>
            <Title order={4}>Enrutamiento por tipo de producto</Title>
            <Text size="sm" c="dimmed">
              Vacío = DEFAULT. Un mismo pedido puede generar varias comandas si hay líneas para distintas
              estaciones.
            </Text>
          </div>
          <Button
            onClick={() => saveRoutingMutation.mutate()}
            loading={saveRoutingMutation.isPending}
            disabled={routingQuery.isLoading}
          >
            Guardar enrutamiento
          </Button>
        </Group>

        <Table striped highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Tipo de producto</Table.Th>
              <Table.Th>Estación</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {(routingQuery.data?.items ?? []).map((item) => (
              <Table.Tr key={item.productTypeId}>
                <Table.Td>
                  {item.productTypeName}
                  {!item.productTypeIsActive ? (
                    <Text span size="xs" c="dimmed">
                      {' '}
                      (inactivo)
                    </Text>
                  ) : null}
                </Table.Td>
                <Table.Td>
                  <Select
                    placeholder="DEFAULT"
                    clearable
                    data={stationOptions}
                    value={getStationIdForType(item.productTypeId, item) || null}
                    onChange={(value) =>
                      setRoutingDraft((prev) => ({
                        ...prev,
                        [item.productTypeId]: value,
                      }))
                    }
                  />
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Card>

      <Modal
        opened={stationModal}
        onClose={stationModalHandlers.close}
        title={editingStation ? 'Editar estación' : 'Nueva estación'}
      >
        <form onSubmit={stationForm.onSubmit((values) => saveStationMutation.mutate(values))}>
          <Stack gap="sm">
            <TextInput label="Nombre" required {...stationForm.getInputProps('name')} />
            <TextInput
              label="Código"
              description="Sufijo del PDF (ej. PARRILLA, BAR). Solo A-Z y 0-9."
              required={!editingStation?.isSystemDefault}
              disabled={editingStation?.isSystemDefault}
              {...stationForm.getInputProps('code')}
            />
            <NumberInput label="Orden" {...stationForm.getInputProps('sortOrder')} />
            <Button type="submit" loading={saveStationMutation.isPending} fullWidth mt="sm">
              Guardar
            </Button>
          </Stack>
        </form>
      </Modal>
    </Stack>
  )
}
