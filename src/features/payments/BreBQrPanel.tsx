import { Stack, Text } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import QRCode from 'qrcode'
import { useEffect, useRef, useState } from 'react'
import { api } from '../../api/client'
import { getApiErrorMessage } from '../../api/errors'
import { formatMoney } from '../../lib/recipeCost'

const QR_SIZE = 220

type BreBQrResponse = {
  payload: string
}

export function BreBQrPanel({ amount, shares = 1 }: { amount: number; shares?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [debouncedAmount, setDebouncedAmount] = useState(amount)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedAmount(amount), 400)
    return () => window.clearTimeout(timer)
  }, [amount])

  const qrQuery = useQuery({
    queryKey: ['breb-qr', debouncedAmount],
    enabled: debouncedAmount > 0,
    retry: false,
    queryFn: async () => {
      const { data } = await api.post<BreBQrResponse>('/api/Bills/breb-qr', {
        amount: debouncedAmount,
      })
      return data.payload
    },
  })

  useEffect(() => {
    if (!qrQuery.data || !canvasRef.current) return
    QRCode.toCanvas(canvasRef.current, qrQuery.data, {
      width: QR_SIZE,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    }).catch(() => undefined)
  }, [qrQuery.data])

  return (
    <Stack gap={4} align="flex-start">
      <Text size="sm" fw={600}>
        QR de transferencia · {formatMoney(debouncedAmount)}
      </Text>
      {qrQuery.isFetching && <Text size="xs" c="dimmed">Generando QR…</Text>}
      {qrQuery.isError && (
        <Text size="sm" c="orange">
          {getApiErrorMessage(qrQuery.error, 'No se pudo generar el QR.')}
        </Text>
      )}
      {qrQuery.data && (
        <>
          <canvas ref={canvasRef} width={QR_SIZE} height={QR_SIZE} />
          <Text size="xs" c="dimmed">
            {shares > 1
              ? `Este QR vale para las ${shares} partes de este monto. Cada persona lo escanea desde su banco.`
              : 'El cliente escanea este código desde su banco. Registra el pago cuando el dinero haya llegado.'}
          </Text>
        </>
      )}
    </Stack>
  )
}
