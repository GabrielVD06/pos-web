export type ProductModelFormValues = {
  name: string
  productTypeId: string
  brand: string
  unitOfMeasure: string
  basePrice: number | string
  taxPercent: number | string
  description: string
  isActive: boolean
}

export const EMPTY_MODEL_FORM: ProductModelFormValues = {
  name: '',
  productTypeId: '',
  brand: '',
  unitOfMeasure: 'und',
  basePrice: 0,
  taxPercent: 19,
  description: '',
  isActive: true,
}

export function toModelPayload(values: ProductModelFormValues) {
  return {
    name: values.name.trim(),
    productTypeId: values.productTypeId,
    brand: values.brand.trim() || null,
    unitOfMeasure: values.unitOfMeasure.trim() || 'und',
    basePrice: Number(values.basePrice) || 0,
    taxPercent: Number(values.taxPercent) || 0,
    description: values.description.trim() || null,
    isActive: values.isActive,
  }
}
