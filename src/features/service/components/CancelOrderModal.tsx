import {
  Button,
  Checkbox,
  Group,
  Modal,
  NumberInput,
  Select,
  Stack,
  Text,
  TextInput,
} from '@mantine/core'
import { useMemo, useState } from 'react'
import type { SalesOrderLine } from '../../../api/types'

export const CANCEL_REASON_OPTIONS = [
  { value: 'order_mistake', label: 'Error de toma' },
  { value: 'guest_cancelled', label: 'Cliente canceló' },
  { value: 'unavailable', label: 'Producto no disponible' },
  { value: 'other', label: 'Otro' },
] as const

export type CancelLineSelection = {
  lineId: string
  quantity: number
}

type Props = {
  opened: boolean
  onClose: () => void
  lines: SalesOrderLine[]
  loading?: boolean
  onCancelLines: (payload: {
    lines: CancelLineSelection[]
    reason: string
    reasonDetail?: string
    voidOrderIfEmpty: boolean
    printKitchen?: boolean
  }) => void
  onVoidOrder: (payload: { reason: string; reasonDetail?: string; printKitchen?: boolean }) => void
  askPrint?: boolean
}

export function CancelOrderModal({
  opened,
  onClose,
  lines,
  loading,
  onCancelLines,
  onVoidOrder,
  askPrint = false,
}: Props) {
  const activeLines = useMemo(() => lines.filter((l) => l.quantity > 0), [lines])
  const [mode, setMode] = useState<'lines' | 'order'>('lines')
  const [selected, setSelected] = useState<Record<string, number>>({})
  const [reason, setReason] = useState<string | null>(null)
  const [reasonDetail, setReasonDetail] = useState('')
  const [printKitchen, setPrintKitchen] = useState(true)

  const reset = () => {
    setMode('lines')
    setSelected({})
    setReason(null)
    setReasonDetail('')
    setPrintKitchen(true)
  }

  const handleClose = () => {
    if (loading) return
    reset()
    onClose()
  }

  const toggleLine = (line: SalesOrderLine, checked: boolean) => {
    setSelected((prev) => {
      const next = { ...prev }
      if (checked) next[line.id] = line.quantity
      else delete next[line.id]
      return next
    })
  }

  const selectedItems = Object.entries(selected)
    .filter(([, qty]) => qty > 0)
    .map(([lineId, quantity]) => ({ lineId, quantity }))

  const wouldEmptyOrder =
    mode === 'lines' &&
    selectedItems.length > 0 &&
    activeLines.every((line) => {
      const cancelQty = selected[line.id] ?? 0
      return cancelQty >= line.quantity
    })

  const canSubmit =
    Boolean(reason) &&
    (reason !== 'other' || reasonDetail.trim().length > 0) &&
    (mode === 'order' || selectedItems.length > 0)

  const submit = () => {
    if (!reason || !canSubmit) return
    const detail = reason === 'other' ? reasonDetail.trim() : undefined

    const printFlag = askPrint ? printKitchen : undefined

    if (mode === 'order') {
      onVoidOrder({ reason, reasonDetail: detail, printKitchen: printFlag })
      return
    }

    if (wouldEmptyOrder) {
      const alsoVoid = window.confirm(
        'Se anularán todos los productos del pedido. ¿Desea anular también el pedido y liberar la mesa?',
      )
      onCancelLines({
        lines: selectedItems,
        reason,
        reasonDetail: detail,
        voidOrderIfEmpty: alsoVoid,
        printKitchen: printFlag,
      })
      return
    }

    onCancelLines({
      lines: selectedItems,
      reason,
      reasonDetail: detail,
      voidOrderIfEmpty: false,
      printKitchen: printFlag,
    })
  }

  return (
    <Modal opened={opened} onClose={handleClose} title="Anular productos o pedido" centered size="lg">
      <Stack gap="md">
        <Group gap="xs">
          <Button
            size="xs"
            variant={mode === 'lines' ? 'filled' : 'light'}
            color="orange"
            onClick={() => setMode('lines')}
          >
            Productos
          </Button>
          <Button
            size="xs"
            variant={mode === 'order' ? 'filled' : 'light'}
            color="red"
            onClick={() => setMode('order')}
          >
            Pedido completo
          </Button>
        </Group>

        {mode === 'order' ? (
          <Text size="sm">
            Se anulará todo el pedido, se generará una comanda de anulación para cocina (productos ya
            enviados) y la mesa quedará disponible.
          </Text>
        ) : (
          <Stack gap="sm">
            <Text size="sm" c="dimmed">
              Elija productos y cantidad a anular. Los enviados a cocina generarán comanda de
              anulación.
            </Text>
            {activeLines.length === 0 ? (
              <Text size="sm" c="dimmed">
                No hay productos activos en el pedido.
              </Text>
            ) : (
              activeLines.map((line) => {
                const checked = selected[line.id] != null
                return (
                  <Group key={line.id} justify="space-between" wrap="nowrap" align="flex-start">
                    <Checkbox
                      checked={checked}
                      onChange={(e) => toggleLine(line, e.currentTarget.checked)}
                      label={
                        <Stack gap={2}>
                          <Text size="sm" fw={600}>
                            {line.productName}
                          </Text>
                          <Text size="xs" c="dimmed">
                            {line.sentToKitchenAtUtc ? 'En cocina' : 'Pendiente'} · qty {line.quantity}
                          </Text>
                        </Stack>
                      }
                    />
                    <NumberInput
                      w={90}
                      min={1}
                      max={line.quantity}
                      disabled={!checked}
                      value={selected[line.id] ?? line.quantity}
                      onChange={(v) => {
                        const n = typeof v === 'number' ? v : Number(v)
                        if (!Number.isFinite(n)) return
                        setSelected((prev) => ({
                          ...prev,
                          [line.id]: Math.min(line.quantity, Math.max(1, Math.floor(n))),
                        }))
                      }}
                    />
                  </Group>
                )
              })
            )}
          </Stack>
        )}

        <Select
          label="Motivo"
          placeholder="Seleccione un motivo"
          data={[...CANCEL_REASON_OPTIONS]}
          value={reason}
          onChange={setReason}
          required
        />
        {reason === 'other' && (
          <TextInput
            label="Detalle del motivo"
            value={reasonDetail}
            onChange={(e) => setReasonDetail(e.currentTarget.value)}
            required
          />
        )}

        {askPrint ? (
          <Checkbox
            label="Imprimir comanda de anulación"
            checked={printKitchen}
            onChange={(e) => setPrintKitchen(e.currentTarget.checked)}
          />
        ) : null}

        <Group justify="flex-end">
          <Button variant="default" onClick={handleClose} disabled={loading}>
            Cerrar
          </Button>
          <Button color="red" loading={loading} disabled={!canSubmit} onClick={submit}>
            {mode === 'order' ? 'Anular pedido' : 'Anular productos'}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}
