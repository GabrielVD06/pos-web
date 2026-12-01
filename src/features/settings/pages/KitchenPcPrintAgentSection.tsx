import {
  ActionIcon,
  Alert,
  Button,
  Card,
  Group,
  MultiSelect,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconPlus, IconTrash } from '@tabler/icons-react'
import { useMutation } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import type { PrinterStation } from '../../../api/types'
import { getApiBaseUrl } from '../../../lib/apiBaseUrl'

const RECEIPT_STATION = { value: 'RECEIPT', label: 'Facturas (RECEIPT)' }

type PcPrinterRow = {
  key: string
  windowsName: string
  stationCodes: string[]
}

type Props = {
  stations: PrinterStation[]
}

function newRow(): PcPrinterRow {
  return {
    key: crypto.randomUUID(),
    windowsName: '',
    stationCodes: [],
  }
}

async function apiErrorMessage(err: unknown): Promise<string> {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const data = (err as { response?: { data?: unknown } }).response?.data
    if (data instanceof Blob) {
      const text = await data.text()
      try {
        const json = JSON.parse(text) as { message?: string; title?: string }
        if (json.message) return json.message
        if (json.title) return json.title
      } catch {
        /* cuerpo no JSON */
      }
    }
  }
  return getApiErrorMessage(err)
}

export function KitchenPcPrintAgentSection({ stations }: Props) {
  const activeStations = useMemo(() => stations.filter((s) => s.isActive), [stations])
  const stationOptions = useMemo(() => {
    const options = activeStations.map((s) => ({ value: s.code, label: `${s.name} (${s.code})` }))
    if (!options.some((option) => option.value.toUpperCase() === RECEIPT_STATION.value))
      options.push(RECEIPT_STATION)
    return options
  }, [activeStations])
  const [rows, setRows] = useState<PcPrinterRow[]>([newRow()])

  const downloadMutation = useMutation({
    mutationFn: async () => {
      const printers = rows
        .map((row) => ({
          windowsPrinterName: row.windowsName.trim(),
          stationCodes: row.stationCodes,
        }))
        .filter((row) => row.windowsPrinterName.length > 0)

      const { data } = await api.post<{ token: string; fileName: string }>(
        '/api/kitchen/printers/pc-agent',
        { printers },
      )
      if (!data.token)
        throw new Error('El API no devolvió el instalador.')

      const anchor = document.createElement('a')
      anchor.href = `${getApiBaseUrl()}/api/kitchen/printers/pc-agent/setup?token=${encodeURIComponent(data.token)}`
      anchor.download = data.fileName || 'HostPrint-Setup.exe'
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
    },
    onSuccess: () =>
      notifications.show({
        title: 'Listo',
        message: 'Abra HostPrint-Setup.exe y permita los cambios. El servicio arranca con Windows.',
        color: 'teal',
      }),
    onError: async (err) =>
      notifications.show({ title: 'Error', message: await apiErrorMessage(err), color: 'red' }),
  })

  const updateRow = (key: string, patch: Partial<PcPrinterRow>) =>
    setRows((prev) => prev.map((row) => (row.key === key ? { ...row, ...patch } : row)))

  return (
    <Card withBorder radius="md" padding="md">
      <Stack gap="md">
        <div>
          <Title order={4}>Agente de impresión en el PC</Title>
          <Text size="sm" c="dimmed">
            Indique el nombre exacto de cada impresora en Windows y qué estaciones imprime. Facturas
            es una estación fija. HOST arma el instalador; en el PC no hay que editar JSON.
          </Text>
        </div>

        <Alert color="gray" title="Cómo instalar">
          1. Descargue <strong>HostPrint-Setup.exe</strong>. 2. Ábralo y acepte el aviso de Windows
          (permitir cambios). 3. El instalador deja el servicio en{' '}
          <Text span ff="monospace">
            C:\Hinova\HostPrint
          </Text>{' '}
          con arranque automático. 4. Los nombres deben coincidir con Windows en ese PC.
        </Alert>

        <Table striped highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Nombre en Windows</Table.Th>
              <Table.Th>Estaciones</Table.Th>
              <Table.Th w={48} />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {rows.map((row) => (
              <Table.Tr key={row.key}>
                <Table.Td>
                  <TextInput
                    placeholder="EPSON TM-T20"
                    value={row.windowsName}
                    onChange={(event) => updateRow(row.key, { windowsName: event.currentTarget.value })}
                  />
                </Table.Td>
                <Table.Td>
                  <MultiSelect
                    placeholder="Estaciones"
                    data={stationOptions}
                    value={row.stationCodes}
                    onChange={(stationCodes) => updateRow(row.key, { stationCodes })}
                    searchable
                  />
                </Table.Td>
                <Table.Td>
                  <ActionIcon
                    variant="subtle"
                    color="red"
                    disabled={rows.length === 1}
                    onClick={() => setRows((prev) => prev.filter((item) => item.key !== row.key))}
                  >
                    <IconTrash size={16} />
                  </ActionIcon>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>

        <Group>
          <Button
            variant="light"
            leftSection={<IconPlus size={16} />}
            onClick={() => setRows((prev) => [...prev, newRow()])}
          >
            Otra impresora
          </Button>
        </Group>

        <Button
          onClick={() => downloadMutation.mutate()}
          loading={downloadMutation.isPending}
          disabled={activeStations.length === 0}
        >
          Descargar HostPrint-Setup.exe
        </Button>
      </Stack>
    </Card>
  )
}
