import {
  Alert,
  Button,
  Group,
  NumberInput,
  Paper,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import type { ProductListItem, TenantSettings } from '../../../api/types'
import { BarcodeCapture } from '../../../components/shared/BarcodeCapture'
import { PageHeader } from '../../../components/shared/PageHeader'
import { EPaymentMethod, PAYMENT_METHODS } from '../../../lib/enums'
import { formatMoney } from '../../../lib/money'

type CartLine = {
  product: ProductListItem
  quantity: number
}

type SaleResult = {
  taxAmount: number
  bill: {
    number: string
    invoiceNumber: string
    total: number
    taxAmount: number
    receiptPdfRelativePath?: string | null
  }
}

const payMethods = PAYMENT_METHODS.filter((m) => m.value !== String(EPaymentMethod.Tiquetera))

function includedTax(gross: number, percent: number) {
  if (gross <= 0 || percent <= 0) return 0
  const base = Math.round((gross / (1 + percent / 100)) * 100) / 100
  return Math.round((gross - base) * 100) / 100
}

export function CounterSalePage() {
  const [scan, setScan] = useState('')
  const [cart, setCart] = useState<CartLine[]>([])
  const [discount, setDiscount] = useState<number | string>(0)
  const [method, setMethod] = useState(String(EPaymentMethod.Cash))
  const [lastSale, setLastSale] = useState<SaleResult | null>(null)

  const shiftQuery = useQuery({
    queryKey: ['cashier-shift', 'my-open'],
    queryFn: async () => {
      const { data } = await api.get('/api/cashier-shifts/my-open')
      return data
    },
    retry: false,
  })

  const settingsQuery = useQuery({
    queryKey: ['tenantSettings'],
    queryFn: async () => {
      const { data } = await api.get<TenantSettings>('/api/tenant/settings')
      return data
    },
    staleTime: 60_000,
  })

  const barcodesEnabled = settingsQuery.data?.barcodesEnabled !== false
  const codeFormat = settingsQuery.data?.productCodeFormat === 1 ? 'qr' : 'barcode'

  const subtotal = cart.reduce(
    (sum, line) => sum + Math.round(line.quantity * line.product.unitPrice * 100) / 100,
    0,
  )
  const discountAmount = Math.min(Math.max(0, Number(discount) || 0), subtotal)
  const share = subtotal <= 0 ? 0 : (subtotal - discountAmount) / subtotal
  const tax = cart.reduce((sum, line) => {
    const gross = Math.round(line.quantity * line.product.unitPrice * 100) / 100
    return sum + includedTax(Math.round(gross * share * 100) / 100, line.product.taxPercent ?? 0)
  }, 0)
  const total = Math.round((subtotal - discountAmount) * 100) / 100

  const addProduct = (product: ProductListItem) => {
    setCart((current) => {
      const existing = current.find((line) => line.product.id === product.id)
      if (!existing) return [...current, { product, quantity: 1 }]
      return current.map((line) =>
        line.product.id === product.id ? { ...line, quantity: line.quantity + 1 } : line,
      )
    })
    setLastSale(null)
  }

  const scanMutation = useMutation({
    mutationFn: async (code: string) => {
      const { data } = await api.get<ProductListItem>(
        `/api/Products/by-barcode/${encodeURIComponent(code)}`,
      )
      return data
    },
    onSuccess: (product) => {
      addProduct(product)
      setScan('')
    },
    onError: (err) =>
      notifications.show({ title: 'No encontrado', message: getApiErrorMessage(err), color: 'red' }),
  })

  const checkoutMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post<SaleResult>('/api/CounterSales/checkout', {
        discountAmount,
        printReceipt: true,
        lines: cart.map((line) => ({ productId: line.product.id, quantity: line.quantity })),
        payments: [{ method: Number(method), amount: total }],
      })
      return data
    },
    onSuccess: (data) => {
      setLastSale(data)
      setCart([])
      setDiscount(0)
      notifications.show({
        title: 'Venta registrada',
        message: `Factura ${data.bill.invoiceNumber || data.bill.number}`,
        color: 'teal',
      })
    },
    onError: (err) =>
      notifications.show({ title: 'No se pudo cobrar', message: getApiErrorMessage(err), color: 'red' }),
  })

  const shiftMissing = shiftQuery.isError
  const canCharge = cart.length > 0 && total >= 0 && !shiftMissing && !checkoutMutation.isPending

  const methodLabel = useMemo(
    () => payMethods.find((m) => m.value === method)?.label ?? 'Pago',
    [method],
  )

  return (
    <Stack gap="md">
      <PageHeader
        title="Venta"
        description="Escanee o busque el producto, cobre e imprima el recibo."
      />

      {shiftMissing ? (
        <Alert color="yellow" title="Caja cerrada">
          Abra un turno antes de cobrar.{' '}
          <Text component={Link} to="/cashier-shift" span c="teal">
            Ir a turno de caja
          </Text>
        </Alert>
      ) : null}

      <Paper withBorder p="md" radius="md">
        <Stack gap="sm">
          {barcodesEnabled ? (
            <BarcodeCapture
              size="md"
              codeFormat={codeFormat}
              disabled={shiftMissing || scanMutation.isPending}
              onCode={(code) => {
                const value = code.trim()
                if (!value) return
                setScan(value)
                scanMutation.mutate(value)
              }}
            />
          ) : null}
          <form
            onSubmit={(event) => {
              event.preventDefault()
              const code = scan.trim()
              if (code) scanMutation.mutate(code)
            }}
          >
            <TextInput
              label={codeFormat === 'qr' ? 'Código QR' : 'Código de barras'}
              description="Use la cámara o un lector USB; también puede escribir el código y pulsar Enter. El formato se define en Configuración."
              placeholder="Escanee y presione Enter"
              value={scan}
              onChange={(event) => setScan(event.currentTarget.value)}
              autoFocus
            />
          </form>
        </Stack>
      </Paper>

      <Table striped highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Producto</Table.Th>
            <Table.Th>Cant.</Table.Th>
            <Table.Th ta="right">Precio</Table.Th>
            <Table.Th ta="right">Total</Table.Th>
            <Table.Th />
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {cart.length === 0 ? (
            <Table.Tr>
              <Table.Td colSpan={5}>
                <Text c="dimmed" size="sm">
                  El ticket está vacío.
                </Text>
              </Table.Td>
            </Table.Tr>
          ) : (
            cart.map((line) => (
              <Table.Tr key={line.product.id}>
                <Table.Td>
                  {line.product.name}
                  <Text size="xs" c="dimmed">
                    IVA {line.product.taxPercent ?? 0}%
                    {line.product.sku ? ` · ${line.product.sku}` : ''}
                  </Text>
                </Table.Td>
                <Table.Td w={110}>
                  <NumberInput
                    min={0.0001}
                    decimalScale={4}
                    value={line.quantity}
                    onChange={(value) =>
                      setCart((current) =>
                        current.map((row) =>
                          row.product.id === line.product.id
                            ? { ...row, quantity: typeof value === 'number' ? value : 1 }
                            : row,
                        ),
                      )
                    }
                  />
                </Table.Td>
                <Table.Td ta="right">{formatMoney(line.product.unitPrice)}</Table.Td>
                <Table.Td ta="right">
                  {formatMoney(Math.round(line.quantity * line.product.unitPrice * 100) / 100)}
                </Table.Td>
                <Table.Td>
                  <Button
                    size="xs"
                    variant="subtle"
                    color="red"
                    onClick={() =>
                      setCart((current) => current.filter((row) => row.product.id !== line.product.id))
                    }
                  >
                    Quitar
                  </Button>
                </Table.Td>
              </Table.Tr>
            ))
          )}
        </Table.Tbody>
      </Table>

      <Group align="flex-end" grow>
        <NumberInput
          label="Descuento"
          min={0}
          max={subtotal}
          decimalScale={2}
          value={discount}
          onChange={setDiscount}
        />
        <Select
          label="Pago"
          data={[...payMethods]}
          value={method}
          onChange={(value) => setMethod(value ?? String(EPaymentMethod.Cash))}
          allowDeselect={false}
        />
      </Group>

      <Stack gap={4}>
        <Text>Subtotal {formatMoney(subtotal)}</Text>
        <Text>IVA incluido {formatMoney(tax)}</Text>
        <Text fw={700} size="lg">
          Total {formatMoney(total)} · {methodLabel}
        </Text>
      </Stack>

      <Button disabled={!canCharge} loading={checkoutMutation.isPending} onClick={() => checkoutMutation.mutate()}>
        Cobrar
      </Button>

      {lastSale ? (
        <Alert color="teal" title="Venta lista">
          Recibo {lastSale.bill.invoiceNumber || lastSale.bill.number}. Total {formatMoney(lastSale.bill.total)}.
        </Alert>
      ) : null}
    </Stack>
  )
}
