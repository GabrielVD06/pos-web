import { Text } from '@mantine/core'
import type { IngredientsReportRow } from '../../../api/types'
import type { ColumnDef } from '../../../components/data-table/types'
import { formatIngredientUnit } from '../../../lib/ingredientUnit'
import { formatUnitCost } from '../../../lib/money'
import { formatQuantity } from '../../../lib/quantity'

export const ingredientsReportColumns: ColumnDef<IngredientsReportRow>[] = [
  {
    key: 'ingredientName',
    header: 'Ingrediente',
    sortKey: 'ingredientName',
    getSortValue: (row) => row.ingredientName,
    render: (row) => (
      <Text size="sm" fw={500}>
        {row.ingredientName}
      </Text>
    ),
  },
  {
    key: 'unitCost',
    header: 'Precio unitario',
    sortKey: 'unitCost',
    align: 'right',
    getSortValue: (row) => row.unitCost,
    render: (row) => (row.unitCost != null ? formatUnitCost(row.unitCost) : '—'),
  },
  {
    key: 'unit',
    header: 'Unidad',
    sortKey: 'unit',
    getSortValue: (row) => row.unit,
    render: (row) => formatIngredientUnit(row.unit),
  },
  {
    key: 'stockQuantity',
    header: 'Cantidad',
    sortKey: 'stockQuantity',
    align: 'right',
    getSortValue: (row) => row.stockQuantity,
    render: (row) => formatQuantity(row.stockQuantity),
  },
]
