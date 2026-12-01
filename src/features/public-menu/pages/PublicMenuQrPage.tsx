import { Button, Card, CopyButton, Group, Paper, Stack, Text, Tooltip } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconCheck, IconCopy, IconDownload, IconExternalLink, IconPrinter, IconQrcode } from '@tabler/icons-react'
import QRCode from 'qrcode'
import { useEffect, useRef } from 'react'
import { PageHeader } from '../../../components/shared/PageHeader'
import { getPublicMenuUrl } from '../../../lib/publicMenuUrl'
import { FeatureCodes } from '../../../lib/permissions'
import { useAuthStore } from '../../../stores/authStore'
import './public-menu-qr.css'

const QR_SIZE = 280

export function PublicMenuQrPage() {
  const { tenantSlug, hasPermission } = useAuthStore()
  const canView = hasPermission(FeatureCodes.catalogPublicMenuQr)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const menuUrl = tenantSlug ? getPublicMenuUrl(tenantSlug) : ''

  useEffect(() => {
    if (!menuUrl || !canvasRef.current) return

    QRCode.toCanvas(canvasRef.current, menuUrl, {
      width: QR_SIZE,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    }).catch(() => {
      notifications.show({
        title: 'Error',
        message: 'No se pudo generar el código QR',
        color: 'red',
      })
    })
  }, [menuUrl])

  const downloadPng = async () => {
    if (!menuUrl) return
    try {
      const dataUrl = await QRCode.toDataURL(menuUrl, {
        width: 1024,
        margin: 2,
        errorCorrectionLevel: 'M',
      })
      const link = document.createElement('a')
      link.href = dataUrl
      link.download = `menu-qr-${tenantSlug || 'negocio'}.png`
      link.click()
    } catch {
      notifications.show({
        title: 'Error',
        message: 'No se pudo descargar la imagen',
        color: 'red',
      })
    }
  }

  const printQr = () => window.print()

  if (!canView) {
    return (
      <Stack gap="lg">
        <PageHeader
          title="Código QR menú"
          description="No tiene permiso para ver el código QR del menú público. Solicite acceso a un administrador."
        />
      </Stack>
    )
  }

  if (!tenantSlug) {
    return (
      <Stack gap="lg">
        <PageHeader title="Código QR menú" description="Inicie sesión en un local para ver su código QR." />
      </Stack>
    )
  }

  return (
    <Stack gap="lg" className="public-menu-qr-page">
      <PageHeader
        title="Código QR menú"
        description="Comparta este código con sus clientes para que vean el menú digital sin iniciar sesión."
        actions={
          <Group gap="xs" className="public-menu-qr-actions">
            <Button variant="default" leftSection={<IconPrinter size={16} />} onClick={printQr}>
              Imprimir
            </Button>
            <Button variant="light" leftSection={<IconDownload size={16} />} onClick={downloadPng}>
              Descargar PNG
            </Button>
          </Group>
        }
      />

      <div className="public-menu-qr-layout">
        <Paper withBorder radius="lg" p="xl" className="public-menu-qr-card" shadow="sm">
          <Stack align="center" gap="md">
            <ThemeIconPlaceholder />
            <Text fw={700} size="lg" ta="center">
              Escanee para ver el menú
            </Text>
            <canvas ref={canvasRef} className="public-menu-qr-canvas" aria-label="Código QR del menú público" />
            <Text size="sm" c="dimmed" ta="center" maw={320}>
              Apunte la cámara del celular al código. Se abrirá el menú en el navegador.
            </Text>
          </Stack>
        </Paper>

        <Stack gap="md" className="public-menu-qr-details">
          <Card withBorder radius="md" padding="md">
            <Stack gap="xs">
              <Text size="xs" tt="uppercase" fw={700} c="dimmed">
                Enlace del menú
              </Text>
              <Text size="sm" ff="monospace" style={{ wordBreak: 'break-all' }}>
                {menuUrl}
              </Text>
              <Group gap="xs" mt="xs">
                <CopyButton value={menuUrl}>
                  {({ copied, copy }) => (
                    <Button
                      variant="light"
                      size="xs"
                      leftSection={copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
                      onClick={copy}
                    >
                      {copied ? 'Copiado' : 'Copiar enlace'}
                    </Button>
                  )}
                </CopyButton>
                <Button
                  component="a"
                  href={menuUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="subtle"
                  size="xs"
                  leftSection={<IconExternalLink size={14} />}
                >
                  Abrir menú
                </Button>
              </Group>
            </Stack>
          </Card>

          <Card withBorder radius="md" padding="md">
            <Stack gap="xs">
              <Text fw={600}>Cómo usarlo</Text>
              <Text size="sm" c="dimmed">
                1. Muestre este QR en la mesa o compártalo desde su celular.
              </Text>
              <Text size="sm" c="dimmed">
                2. El cliente escanea y ve productos agrupados por categoría.
              </Text>
              <Text size="sm" c="dimmed">
                3. Imprima el PNG para dejarlo fijo en el local, o use la vista de impresión.
              </Text>
            </Stack>
          </Card>

          {import.meta.env.DEV ? (
            <Text size="xs" c="orange">
              Desarrollo: en producción configure <code>VITE_PUBLIC_APP_URL</code> con la URL pública del frontend
              para que el QR funcione en celulares de clientes.
            </Text>
          ) : null}
        </Stack>
      </div>
    </Stack>
  )
}

function ThemeIconPlaceholder() {
  return (
    <Tooltip label="Menú digital POS">
      <Group gap={6} c="dimmed">
        <IconQrcode size={18} stroke={1.5} />
        <Text size="sm" fw={600}>
          Menú digital
        </Text>
      </Group>
    </Tooltip>
  )
}
