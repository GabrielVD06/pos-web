const UNIT_LABELS: Record<string, string> = {
  Unit: 'Unidad',
  Kilogram: 'Kilogramo',
  Gram: 'Gramo',
  Liter: 'Litro',
  Milliliter: 'Mililitro',
}

export function formatIngredientUnit(unit: string): string {
  return UNIT_LABELS[unit] ?? unit
}
