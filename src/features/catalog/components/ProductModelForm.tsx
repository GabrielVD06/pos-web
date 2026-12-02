import { Button, NumberInput, Select, Stack, Switch, Textarea, TextInput } from '@mantine/core'
import { useForm } from '@mantine/form'
import { useEffect } from 'react'
import { MoneyInput } from '../../../components/shared/MoneyInput'
import { formDrawerSelectComboboxProps } from '../../../lib/formDrawerSelect'
import type { ProductModelFormValues } from '../lib/productModelForm'

type Props = {
  initialValues: ProductModelFormValues
  typeOptions: { value: string; label: string }[]
  isEdit: boolean
  lockCategory: boolean
  saving: boolean
  onSubmit: (values: ProductModelFormValues) => void
}

export function ProductModelForm({ initialValues, typeOptions, isEdit, lockCategory, saving, onSubmit }: Props) {
  const form = useForm<ProductModelFormValues>({
    initialValues,
    validate: {
      name: (v) => (v.trim() ? null : 'Obligatorio'),
      productTypeId: (v) => (v ? null : 'Elija una categoría'),
    },
  })

  useEffect(() => {
    form.setValues(initialValues)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialValues])

  return (
    <form onSubmit={form.onSubmit(onSubmit)}>
      <Stack gap="sm">
        <TextInput label="Nombre del modelo" placeholder="Camisa Oxford manga larga" required {...form.getInputProps('name')} />
        <Select
          label="Categoría"
          description={
            lockCategory
              ? 'No se puede cambiar: el modelo ya tiene variantes.'
              : 'La categoría define los atributos de variante (Color × Talla, Medida × Material…).'
          }
          data={typeOptions}
          required
          searchable
          disabled={lockCategory}
          comboboxProps={formDrawerSelectComboboxProps}
          {...form.getInputProps('productTypeId')}
        />
        <TextInput label="Marca" {...form.getInputProps('brand')} />
        <MoneyInput
          label="Precio base"
          description="Lo usan todas las variantes que no tengan precio propio."
          {...form.getInputProps('basePrice')}
        />
        <NumberInput label="IVA incluido (%)" min={0} max={100} decimalScale={2} {...form.getInputProps('taxPercent')} />
        <TextInput label="Unidad" placeholder="und, par, m, kg" {...form.getInputProps('unitOfMeasure')} />
        <Textarea label="Descripción" minRows={2} {...form.getInputProps('description')} />
        {isEdit ? (
          <Switch
            label="Activo (al desactivar, se desactivan todas sus variantes)"
            {...form.getInputProps('isActive', { type: 'checkbox' })}
          />
        ) : null}
        <Button type="submit" fullWidth loading={saving}>
          Guardar
        </Button>
      </Stack>
    </form>
  )
}
