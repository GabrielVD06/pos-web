import {
  Box,
  Button,
  CopyButton,
  Divider,
  FileInput,
  Group,
  Modal,
  NumberInput,
  Select,
  Stack,
  Switch,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { useForm } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import { IconPdf } from '@tabler/icons-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import { buildListUrl, optionsListQuery, type PagedResult } from '../../../api/paging'
import type { ProductListItem, TenantSettings } from '../../../api/types'
import { PageHeader } from '../../../components/shared/PageHeader'
import { downloadProductBarcodeSheetPdf } from '../../../lib/productBarcodeSheet'
import {
  removeTenantLogo,
  resolveTenantLogoUrl,
  uploadTenantLogo,
} from '../../../lib/tenantLogo'

const emptyBilling = {
  tradeName: '',
  legalName: '',
  taxRegime: 'Régimen Simplificado',
  taxId: '',
  legalRepresentative: '',
  addressLine: '',
  city: '',
  country: 'Colombia',
  postalCode: '',
  phone: '',
  dianResolutionNumber: '',
  dianResolutionFrom: 1,
  dianResolutionTo: 1,
  invoiceNumberPrefix: '',
  impoconsumoPercent: 8,
  showOperationalSalesPanel: true,
  inventoryEnabled: true,
  stockControlMode: '0',
  autoGeneratePurchaseBillNumbers: false,
  kitchenTicketPrintMode: 0,
  thermalPaperWidthMm: 58,
  separateVitrinaCafeSales: false,
  requirePriorDayCloseBeforeNewShift: false,
  tiqueterasEnabled: false,
  barcodesEnabled: true,
  productCodeFormat: '0',
  breBKey: '',
  breBKeyType: null as string | null,
}

const PRODUCT_CODE_FORMAT_OPTIONS = [
  {
    value: '0',
    label: 'Código de barras (1D)',
  },
  {
    value: '1',
    label: 'Código QR',
  },
]

const BREB_KEY_TYPES = [
  { value: '1', label: 'Identificación' },
  { value: '2', label: 'Celular' },
  { value: '3', label: 'Correo' },
  { value: '4', label: 'Alfanumérica' },
  { value: '5', label: 'Código de comercio' },
]

const STOCK_CONTROL_OPTIONS = [
  {
    value: '0',
    label: 'Ingredientes (recetas)',
  },
  {
    value: '1',
    label: 'Sin control de stock',
  },
  {
    value: '2',
    label: 'Unidades de producto',
  },
]

export function TenantSettingsPage() {
  const queryClient = useQueryClient()
  const [stockModeConfirm, setStockModeConfirm] = useState<string | null>(null)
  const [logoFile, setLogoFile] = useState<File | null>(null)

  const settingsQuery = useQuery({
    queryKey: ['tenantSettings'],
    queryFn: async () => {
      const { data } = await api.get<TenantSettings>('/api/tenant/settings')
      return data
    },
  })

  const logoSrc = resolveTenantLogoUrl(settingsQuery.data?.logoUrl)
  const logoPreviewSrc = useMemo(() => {
    if (!logoFile) return null
    return URL.createObjectURL(logoFile)
  }, [logoFile])

  useEffect(() => {
    if (!logoPreviewSrc) return
    return () => URL.revokeObjectURL(logoPreviewSrc)
  }, [logoPreviewSrc])

  const logoRemoveMutation = useMutation({
    mutationFn: () => removeTenantLogo(),
    onSuccess: (data) => {
      queryClient.setQueryData(['tenantSettings'], data)
      setLogoFile(null)
      notifications.show({ title: 'Logo eliminado', message: 'Se quitó el logo del local', color: 'teal' })
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const form = useForm({
    initialValues: {
      maxDiscountPercent: 10,
      operationalDayCutoffHour: 4,
      ...emptyBilling,
    },
  })

  useEffect(() => {
    if (settingsQuery.data) {
      const s = settingsQuery.data
      form.setValues({
        maxDiscountPercent: s.maxDiscountPercent,
        operationalDayCutoffHour: s.operationalDayCutoffHour,
        tradeName: s.tradeName,
        legalName: s.legalName,
        taxRegime: s.taxRegime,
        taxId: s.taxId,
        legalRepresentative: s.legalRepresentative ?? '',
        addressLine: s.addressLine,
        city: s.city,
        country: s.country,
        postalCode: s.postalCode ?? '',
        phone: s.phone ?? '',
        dianResolutionNumber: s.dianResolutionNumber ?? '',
        dianResolutionFrom: s.dianResolutionFrom || 1,
        dianResolutionTo: s.dianResolutionTo || 1,
        invoiceNumberPrefix: s.invoiceNumberPrefix ?? '',
        impoconsumoPercent: s.impoconsumoPercent,
        showOperationalSalesPanel: s.showOperationalSalesPanel ?? true,
        inventoryEnabled: s.inventoryEnabled ?? true,
        stockControlMode:
          s.stockControlMode === 1 || s.stockControlMode === 2
            ? String(s.stockControlMode)
            : s.inventoryEnabled === false
              ? '1'
              : '0',
        autoGeneratePurchaseBillNumbers: s.autoGeneratePurchaseBillNumbers === true,
        kitchenTicketPrintMode: s.kitchenTicketPrintMode ?? 0,
        thermalPaperWidthMm: s.thermalPaperWidthMm === 80 ? 80 : 58,
        separateVitrinaCafeSales: s.separateVitrinaCafeSales === true,
        requirePriorDayCloseBeforeNewShift: s.requirePriorDayCloseBeforeNewShift === true,
        tiqueterasEnabled: s.tiqueterasEnabled === true,
        barcodesEnabled: s.barcodesEnabled !== false,
        productCodeFormat: s.productCodeFormat === 1 ? '1' : '0',
        breBKey: s.breBKey ?? '',
        breBKeyType: s.breBKeyType != null ? String(s.breBKeyType) : null,
      })
    }
  }, [settingsQuery.data])

  const saveMutation = useMutation({
    mutationFn: async () => {
      const breBKey = form.values.breBKey.trim()
      if (breBKey && !form.values.breBKeyType) {
        throw new Error('Elige el tipo de la llave Bre-B.')
      }
      const { data } = await api.put<TenantSettings>('/api/tenant/settings', {
        maxDiscountPercent: form.values.maxDiscountPercent,
        operationalDayCutoffHour: form.values.operationalDayCutoffHour,
        tradeName: form.values.tradeName,
        legalName: form.values.legalName,
        taxRegime: form.values.taxRegime,
        taxId: form.values.taxId,
        legalRepresentative: form.values.legalRepresentative || null,
        addressLine: form.values.addressLine,
        city: form.values.city,
        country: form.values.country,
        postalCode: form.values.postalCode || null,
        phone: form.values.phone || null,
        dianResolutionNumber: form.values.dianResolutionNumber || null,
        dianResolutionFrom: form.values.dianResolutionFrom,
        dianResolutionTo: form.values.dianResolutionTo,
        invoiceNumberPrefix: form.values.invoiceNumberPrefix || null,
        impoconsumoPercent: form.values.impoconsumoPercent,
        showOperationalSalesPanel: form.values.showOperationalSalesPanel,
        stockControlMode: Number(form.values.stockControlMode),
        inventoryEnabled: form.values.stockControlMode === '0',
        autoGeneratePurchaseBillNumbers: form.values.autoGeneratePurchaseBillNumbers,
        kitchenTicketPrintMode: form.values.kitchenTicketPrintMode ?? 0,
        thermalPaperWidthMm: form.values.thermalPaperWidthMm === 80 ? 80 : 58,
        separateVitrinaCafeSales: form.values.separateVitrinaCafeSales === true,
        requirePriorDayCloseBeforeNewShift: form.values.requirePriorDayCloseBeforeNewShift === true,
        tiqueterasEnabled: form.values.tiqueterasEnabled === true,
        barcodesEnabled: form.values.barcodesEnabled === true,
        productCodeFormat: Number(form.values.productCodeFormat) === 1 ? 1 : 0,
        breBKey: form.values.breBKey.trim() || null,
        breBKeyType: form.values.breBKey.trim()
          ? form.values.breBKeyType
            ? Number(form.values.breBKeyType)
            : null
          : null,
      })
      // Logo is selected in the form preview but stored via a separate upload endpoint.
      if (logoFile) {
        const withLogo = await uploadTenantLogo(logoFile)
        return {
          ...withLogo,
          productBarcodesAssigned: data.productBarcodesAssigned ?? 0,
        }
      }
      return data
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['tenantSettings'], data)
      setLogoFile(null)
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      void queryClient.invalidateQueries({ queryKey: ['products'] })
      const assigned = data.productBarcodesAssigned ?? 0
      notifications.show({
        title: 'Guardado',
        message:
          assigned > 0
            ? `Configuración actualizada. Se generaron ${assigned} código${assigned === 1 ? '' : 's'} para productos sin etiqueta.`
            : 'Configuración actualizada',
        color: 'teal',
      })
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const nextConsecutive = settingsQuery.data?.dianNextConsecutive

  const labelsPdfMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.get<PagedResult<ProductListItem>>(
        buildListUrl('/api/Products', {
          ...optionsListQuery('name'),
          pageSize: 500,
          includeInactive: false,
        }),
      )
      const items = data.items
        .filter((p) => p.isActive && Boolean(p.barcode?.trim()))
        .map((p) => ({ name: p.name, barcode: p.barcode!.trim() }))
      await downloadProductBarcodeSheetPdf(items, { filenameBase: 'etiquetas-productos' })
      return items.length
    },
    onSuccess: (count) => {
      notifications.show({
        title: 'PDF listo',
        message: `${count} etiqueta${count === 1 ? '' : 's'} · hoja 6×4 (A4)`,
        color: 'teal',
      })
    },
    onError: (err) =>
      notifications.show({
        title: 'No se pudo generar el PDF',
        message: err instanceof Error ? err.message : getApiErrorMessage(err),
        color: 'red',
      }),
  })

  return (
    <Stack gap="lg" maw={640}>
      <PageHeader
        title="Configuración del local"
        description="Operación, facturación y numeración DIAN"
      />

      <Text size="sm" c="dimmed">
        El descuento máximo se aplica en <strong>Pagos</strong>. Los datos de facturación aparecen en
        cada factura PDF/XML al cobrar. Configure la{' '}
        <Text component={Link} to="/settings/kitchen-printing" span fw={600}>
          impresión de cocina
        </Text>{' '}
        para enrutar comandas por estación.
      </Text>

      <Title order={4}>Identidad del local</Title>
      {settingsQuery.data?.tenantId ? (
        <Group gap="xs" wrap="wrap" align="center">
          <Text size="sm" c="dimmed">
            Identificador del local
          </Text>
          <Text size="sm" ff="monospace" style={{ wordBreak: 'break-all' }}>
            {settingsQuery.data.tenantId}
          </Text>
          <CopyButton value={settingsQuery.data.tenantId}>
            {({ copied, copy }) => (
              <Button variant="subtle" size="compact-xs" onClick={copy}>
                {copied ? 'Copiado' : 'Copiar'}
              </Button>
            )}
          </CopyButton>
        </Group>
      ) : null}
      <Text size="sm" c="dimmed">
        Elige una imagen y pulsa Guardar al final. Aparece en el encabezado y en el menú público QR.
        Cada local tiene su propio archivo.
      </Text>
      <Group align="flex-start" gap="md" wrap="wrap">
        <Box
          w={96}
          h={96}
          style={{
            borderRadius: 12,
            border: '1px solid var(--mantine-color-default-border)',
            background: 'var(--mantine-color-body)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            flexShrink: 0,
          }}
        >
          {logoPreviewSrc || logoSrc ? (
            <Box
              component="img"
              src={logoPreviewSrc ?? logoSrc!}
              alt="Logo del local"
              maw="100%"
              mah="100%"
              style={{ objectFit: 'contain' }}
            />
          ) : (
            <Text size="xs" c="dimmed" ta="center" px="xs">
              Sin logo
            </Text>
          )}
        </Box>
        <Stack gap="xs" style={{ flex: '1 1 220px' }}>
          <FileInput
            label="Logo del local"
            description="PNG, JPEG, WebP o GIF. Máx. 5 MB. Preferible fondo transparente. Se guarda con el botón Guardar."
            accept="image/png,image/jpeg,image/webp,image/gif"
            value={logoFile}
            onChange={setLogoFile}
            clearable
          />
          {logoSrc && !logoFile ? (
            <Button
              type="button"
              size="xs"
              variant="light"
              color="red"
              w="fit-content"
              loading={logoRemoveMutation.isPending}
              onClick={() => logoRemoveMutation.mutate()}
            >
              Quitar logo
            </Button>
          ) : null}
        </Stack>
      </Group>
      <TextInput label="Nombre comercial" {...form.getInputProps('tradeName')} />
      <TextInput label="Razón social / sucursal" {...form.getInputProps('legalName')} />

      <Divider />

      <Title order={4}>Operación</Title>
      <NumberInput
        label="Descuento máximo (%)"
        min={0}
        max={100}
        decimalScale={2}
        value={form.values.maxDiscountPercent}
        onChange={(v) => form.setFieldValue('maxDiscountPercent', Number(v) || 0)}
      />
      <NumberInput
        label="Corte del día operativo (hora)"
        min={0}
        max={23}
        value={form.values.operationalDayCutoffHour}
        onChange={(v) => form.setFieldValue('operationalDayCutoffHour', Number(v) || 0)}
      />
      <Switch
        label="Exigir cierre del día anterior al abrir un turno"
        description="Si el personal no cerró el día operativo, no podrá abrir un turno en un día nuevo hasta cerrar las fechas anteriores con movimiento de caja. Los días sin ventas no bloquean. El cierre voluntario en Cierre diario sigue igual."
        checked={form.values.requirePriorDayCloseBeforeNewShift}
        onChange={(e) =>
          form.setFieldValue('requirePriorDayCloseBeforeNewShift', e.currentTarget.checked)
        }
      />
      <Switch
        label="Mostrar panel de ventas del día / turno"
        description="En el Panel principal, lista las facturas del turno actual o del día operativo. Desactívelo si este local no lo necesita."
        checked={form.values.showOperationalSalesPanel}
        onChange={(e) => form.setFieldValue('showOperationalSalesPanel', e.currentTarget.checked)}
      />
      <Select
        label="Control de stock"
        description="Unidades de producto: la compra suma existencias y la venta las resta. Ingredientes queda del modelo anterior. Sin control: solo vende."
        data={STOCK_CONTROL_OPTIONS}
        value={form.values.stockControlMode}
        onChange={(value) => {
          if (value == null || value === form.values.stockControlMode) return
          setStockModeConfirm(value)
        }}
      />
      <Switch
        label="Numerar compras automáticamente"
        description="Si está activo, puede dejar el número de factura vacío y el sistema asigna COMPRA-fecha-0001. Si el proveedor entrega factura, puede escribirla igual. Desactívelo para exigir el número del proveedor (comportamiento por defecto)."
        checked={form.values.autoGeneratePurchaseBillNumbers}
        onChange={(e) =>
          form.setFieldValue('autoGeneratePurchaseBillNumbers', e.currentTarget.checked)
        }
      />
      <Stack id="barcodes" gap="xs">
        <Title order={5}>Códigos de barras / QR</Title>
        <Switch
          label="Habilitar códigos de producto"
          description="Muestra el campo en Productos y el escáner en Venta. Al activar o guardar, se generan códigos solo para productos que aún no tienen (no se cambian los ya impresos)."
          checked={form.values.barcodesEnabled}
          onChange={(e) => form.setFieldValue('barcodesEnabled', e.currentTarget.checked)}
        />
        {form.values.barcodesEnabled ? (
          <>
            <Select
              label="Formato de escaneo"
              description="Define el tipo de código y el recuadro de la cámara: barras = rectángulo horizontal; QR = cuadrado."
              data={PRODUCT_CODE_FORMAT_OPTIONS}
              value={form.values.productCodeFormat}
              onChange={(value) => form.setFieldValue('productCodeFormat', value ?? '0')}
            />
            <Button
              type="button"
              variant="light"
              leftSection={<IconPdf size={16} stroke={1.75} />}
              loading={labelsPdfMutation.isPending}
              onClick={() => labelsPdfMutation.mutate()}
              style={{ alignSelf: 'flex-start', minHeight: 44 }}
            >
              Descargar etiquetas PDF (6×4)
            </Button>
          </>
        ) : null}
      </Stack>

      <Divider />

      <Title order={4}>Datos de facturación (encabezado)</Title>
      <TextInput label="Régimen tributario" {...form.getInputProps('taxRegime')} />
      <TextInput label="NIT" {...form.getInputProps('taxId')} />
      <TextInput label="Representante legal" {...form.getInputProps('legalRepresentative')} />
      <TextInput label="Dirección" {...form.getInputProps('addressLine')} />
      <TextInput label="Ciudad" {...form.getInputProps('city')} />
      <TextInput label="País" {...form.getInputProps('country')} />
      <TextInput label="Código postal" {...form.getInputProps('postalCode')} />
      <TextInput label="Teléfono" {...form.getInputProps('phone')} />

      <Divider />

      <Title order={4}>Transferencia Bre-B</Title>
      <Text size="sm" c="dimmed">
        Si al cobrar se elige transferencia, se muestra un QR por ese monto. El pago se registra con el mismo botón de siempre.
      </Text>
      <TextInput
        label="Llave Bre-B"
        description="Celular, correo, documento, alias o código de comercio. Vacío deja la transferencia como está."
        {...form.getInputProps('breBKey')}
      />
      <Select
        label="Tipo de llave"
        placeholder="Elige el tipo"
        clearable
        data={BREB_KEY_TYPES}
        value={form.values.breBKeyType}
        onChange={(value) => form.setFieldValue('breBKeyType', value)}
      />

      <Divider />

      <Title order={4}>Resolución DIAN y consecutivos</Title>
      <TextInput
        label="Número de resolución DIAN"
        {...form.getInputProps('dianResolutionNumber')}
      />
      <NumberInput
        label="Consecutivo autorizado desde"
        min={1}
        value={form.values.dianResolutionFrom}
        onChange={(v) => form.setFieldValue('dianResolutionFrom', Number(v) || 1)}
      />
      <NumberInput
        label="Consecutivo autorizado hasta"
        min={1}
        value={form.values.dianResolutionTo}
        onChange={(v) => form.setFieldValue('dianResolutionTo', Number(v) || 1)}
      />
      {nextConsecutive != null && nextConsecutive > 0 && (
        <Text size="sm" c="teal">
          Próximo consecutivo a emitir: <strong>{nextConsecutive}</strong>
        </Text>
      )}
      <TextInput
        label="Prefijo opcional en factura"
        description='Ej. "ABC-" → factura ABC-5000. Vacío = solo el número.'
        {...form.getInputProps('invoiceNumberPrefix')}
      />

      <Divider />

      <Title order={4}>Impuestos</Title>
      <NumberInput
        label="Impuesto extra del local (%)"
        description="Déjelo en 0. El IVA de cada producto va en su ficha y ya está incluido en el precio."
        min={0}
        max={100}
        decimalScale={2}
        value={form.values.impoconsumoPercent}
        onChange={(v) => form.setFieldValue('impoconsumoPercent', Number(v) || 0)}
      />

      <Button loading={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
        Guardar
      </Button>

      <Modal
        opened={stockModeConfirm !== null}
        onClose={() => setStockModeConfirm(null)}
        title="Cambiar control de stock"
        centered
      >
        <Stack gap="md">
          <Text size="sm">
            {stockModeConfirm === '0'
              ? 'Al usar ingredientes, el costo vuelve a calcularse desde la receta o el combo. Revise reventas y preparados sin receta: hasta vincular ingredientes, el stock no se descontará en esas ventas.'
              : stockModeConfirm === '2'
                ? 'Al usar unidades de producto, registre producción para aumentar el stock y las ventas lo descontarán. Las recetas de ingredientes dejan de controlar disponibilidad. El costo puede seguir siendo manual o de receta según el producto.'
                : 'Sin control de stock no se descuenta inventario ni se exige receta. El costo de cada producto será el valor que indique en Productos (opcional; vacío equivale a 0).'}
          </Text>
          <Text size="sm" c="dimmed">
            El cambio se aplica al guardar esta pantalla.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setStockModeConfirm(null)}>
              Cancelar
            </Button>
            <Button
              color={stockModeConfirm === '1' ? 'red' : 'orange'}
              onClick={() => {
                if (stockModeConfirm == null) return
                form.setFieldValue('stockControlMode', stockModeConfirm)
                form.setFieldValue('inventoryEnabled', stockModeConfirm === '0')
                setStockModeConfirm(null)
              }}
            >
              Confirmar
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  )
}
