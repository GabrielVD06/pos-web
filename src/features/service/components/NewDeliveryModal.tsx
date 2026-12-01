import { Button, Stack, Switch, Text, TextInput, Textarea } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useMutation } from '@tanstack/react-query'
import axios from 'axios'
import { useEffect, useRef, useState } from 'react'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import type { Customer, SalesOrder } from '../../../api/types'
import { FormDrawer } from '../../../components/crud/FormDrawer'

function fieldValue(e: { currentTarget?: { value: string }; target?: { value: string } } | string) {
  if (typeof e === 'string') return e
  return e.currentTarget?.value ?? e.target?.value ?? ''
}

type Props = {
  opened: boolean
  onClose: () => void
  onStarted: (order: SalesOrder) => void
}

type DeliveryForm = {
  taxId: string
  name: string
  phone: string
  address: string
  email: string
}

const emptyForm = (): DeliveryForm => ({
  taxId: '',
  name: '',
  phone: '',
  address: '',
  email: '',
})

export function NewDeliveryModal({ opened, onClose, onStarted }: Props) {
  const [form, setForm] = useState<DeliveryForm>(emptyForm)
  const [found, setFound] = useState(false)
  const [lookupHint, setLookupHint] = useState<string | null>(null)
  const [oneOff, setOneOff] = useState(false)
  const [oneOffAddress, setOneOffAddress] = useState('')
  const lookupTimer = useRef<number | null>(null)
  const lookupGen = useRef(0)

  const resetSheet = () => {
    setForm(emptyForm())
    setFound(false)
    setLookupHint(null)
    setOneOff(false)
    setOneOffAddress('')
  }

  useEffect(() => {
    if (opened) return
    if (lookupTimer.current != null) window.clearTimeout(lookupTimer.current)
    lookupTimer.current = null
    lookupGen.current += 1
    resetSheet()
  }, [opened])

  const lookupCustomer = (rawTaxId: string) => {
    const digits = rawTaxId.replace(/\D/g, '')
    if (lookupTimer.current != null) window.clearTimeout(lookupTimer.current)
    if (digits.length < 6) {
      setFound(false)
      setLookupHint(null)
      setOneOff(false)
      setOneOffAddress('')
      return
    }

    const gen = ++lookupGen.current
    lookupTimer.current = window.setTimeout(async () => {
      try {
        const { data } = await api.get<Customer>('/api/SalesOrders/delivery-customers', {
          params: { taxId: digits },
        })
        if (gen !== lookupGen.current) return
        setFound(true)
        setOneOff(false)
        setOneOffAddress('')
        setLookupHint(data.isActive === false ? 'Cliente inactivo: se reactivará al continuar.' : null)
        setForm((prev) => ({
          taxId: prev.taxId,
          name: data.name,
          phone: data.phone ?? '',
          address: data.address ?? '',
          email: data.email ?? '',
        }))
      } catch (err) {
        if (gen !== lookupGen.current) return
        setFound(false)
        setOneOff(false)
        setOneOffAddress('')
        if (axios.isAxiosError(err) && err.response?.status === 404) {
          setLookupHint('Cliente nuevo: complete nombre, teléfono y dirección.')
          return
        }
        setLookupHint(getApiErrorMessage(err))
      }
    }, 400)
  }

  const deliveryAddress = found && oneOff ? oneOffAddress : form.address
  const canUseOneOff = found && form.address.trim().length > 0

  const startMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post<SalesOrder>('/api/SalesOrders/delivery', {
        taxId: form.taxId.trim(),
        name: form.name.trim(),
        phone: form.phone.trim(),
        address: deliveryAddress.trim(),
        email: form.email.trim() || null,
        updateProfileAddress: !canUseOneOff || !oneOff,
      })
      return data
    },
    onSuccess: (order) => {
      onStarted(order)
      notifications.show({
        title: 'Domicilio',
        message: found ? 'Cliente cargado. Continúe el pedido.' : 'Cliente guardado. Continúe el pedido.',
        color: 'teal',
      })
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const canSubmit =
    form.taxId.replace(/\D/g, '').length >= 5 &&
    form.name.trim().length > 0 &&
    form.phone.trim().length > 0 &&
    deliveryAddress.trim().length > 0

  return (
    <FormDrawer opened={opened} onClose={onClose} title="Nuevo domicilio">
      <Stack
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          const tag = (e.target as HTMLElement).tagName
          if (tag !== 'TEXTAREA') e.preventDefault()
        }}
      >
        <Text size="sm" c="dimmed">
          Escriba el documento. Si el cliente ya pidió domicilio, se llenan teléfono y dirección.
        </Text>
        <TextInput
          label="Documento"
          placeholder="Cédula o NIT"
          value={form.taxId}
          onChange={(e) => {
            const taxId = fieldValue(e)
            setForm((prev) => ({ ...prev, taxId }))
            lookupCustomer(taxId)
          }}
          autoComplete="off"
          inputMode="numeric"
        />
        {lookupHint && (
          <Text size="sm" c={found ? 'teal' : 'dimmed'}>
            {lookupHint}
          </Text>
        )}
        <TextInput
          label="Nombre"
          value={form.name}
          onChange={(e) => setForm((prev) => ({ ...prev, name: fieldValue(e) }))}
          autoComplete="off"
        />
        <TextInput
          label="Teléfono"
          value={form.phone}
          onChange={(e) => setForm((prev) => ({ ...prev, phone: fieldValue(e) }))}
          autoComplete="off"
          inputMode="tel"
        />
        <Textarea
          label={found ? 'Dirección habitual' : 'Dirección'}
          description={
            found && oneOff
              ? 'Se mantiene en el cliente. Esta entrega usa la dirección de abajo.'
              : found
                ? 'Si corrige esta dirección, se actualiza en Clientes.'
                : undefined
          }
          value={form.address}
          onChange={(e) => setForm((prev) => ({ ...prev, address: fieldValue(e) }))}
          minRows={2}
          maxLength={300}
          disabled={found && oneOff}
        />
        {canUseOneOff && (
          <Switch
            label="Otra dirección, solo este pedido"
            description="No cambia la dirección del cliente. La comanda lleva esta entrega."
            checked={oneOff}
            onChange={(e) => {
              const checked = e.currentTarget.checked
              setOneOff(checked)
              if (!checked) setOneOffAddress('')
            }}
          />
        )}
        {canUseOneOff && oneOff && (
          <Textarea
            label="Dirección de esta entrega"
            placeholder="Ej. casa de mamá"
            value={oneOffAddress}
            onChange={(e) => setOneOffAddress(fieldValue(e))}
            minRows={3}
            maxLength={300}
            required
          />
        )}
        <TextInput
          label="Correo (opcional)"
          type="email"
          value={form.email}
          onChange={(e) => setForm((prev) => ({ ...prev, email: fieldValue(e) }))}
          autoComplete="off"
        />
        <Button
          type="button"
          loading={startMutation.isPending}
          disabled={!canSubmit}
          onClick={() => startMutation.mutate()}
        >
          {found ? 'Usar y tomar pedido' : 'Guardar y tomar pedido'}
        </Button>
      </Stack>
    </FormDrawer>
  )
}
