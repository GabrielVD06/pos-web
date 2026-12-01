import { ActionIcon, Box, Card, Group, Stack, Text } from '@mantine/core'
import { IconPencil, IconStar, IconStarFilled } from '@tabler/icons-react'
import { useRef, type MouseEvent, type PointerEvent } from 'react'
import type { ProductListItem } from '../../../api/types'
import { formatMoney } from '../../../lib/recipeCost'
import { onProductImageError, resolveProductImageUrl } from '../../../lib/productImage'

const LONG_PRESS_MS = 450

type Props = {
  product: ProductListItem
  showCategory?: boolean
  disabled?: boolean
  isFavorite?: boolean
  onAdd: (product: ProductListItem) => void
  onCustomize: (product: ProductListItem) => void
  onToggleFavorite?: (product: ProductListItem) => void
}

export function MenuProductCard({
  product,
  showCategory,
  disabled,
  isFavorite,
  onAdd,
  onCustomize,
  onToggleFavorite,
}: Props) {
  const timerRef = useRef<number | null>(null)
  const suppressClickRef = useRef(false)

  const clearTimer = () => {
    if (timerRef.current != null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }

  const startPress = () => {
    if (disabled) return
    suppressClickRef.current = false
    clearTimer()
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null
      suppressClickRef.current = true
      onCustomize(product)
    }, LONG_PRESS_MS)
  }

  const endPress = () => {
    clearTimer()
  }

  const stopCardPress = (e: PointerEvent | MouseEvent) => {
    e.stopPropagation()
  }

  return (
    <Card
      padding="sm"
      radius="md"
      withBorder
      className={`menu-product-card${disabled ? ' menu-product-card--busy' : ''}${isFavorite ? ' menu-product-card--favorite' : ''}`}
      onPointerDown={startPress}
      onPointerUp={endPress}
      onPointerCancel={endPress}
      onPointerLeave={endPress}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        if (disabled) return
        if (suppressClickRef.current) {
          suppressClickRef.current = false
          return
        }
        onAdd(product)
      }}
    >
      <Stack gap={6}>
        <Group className="menu-product-toolbar" gap={0} wrap="nowrap" justify="space-between">
          {onToggleFavorite ? (
            <ActionIcon
              className="menu-product-favorite"
              variant="subtle"
              color={isFavorite ? 'yellow' : 'gray'}
              size={28}
              radius="xl"
              aria-label={isFavorite ? `Quitar ${product.name} de favoritos` : `Marcar ${product.name} como favorito`}
              aria-pressed={isFavorite}
              disabled={disabled}
              onPointerDown={stopCardPress}
              onClick={(e) => {
                e.stopPropagation()
                if (!disabled) onToggleFavorite(product)
              }}
            >
              {isFavorite ? <IconStarFilled size={15} stroke={2} /> : <IconStar size={15} stroke={2} />}
            </ActionIcon>
          ) : (
            <span />
          )}
          <ActionIcon
            className="menu-product-customize"
            variant="subtle"
            color="gray"
            size={28}
            radius="xl"
            aria-label={`Personalizar ${product.name}`}
            disabled={disabled}
            onPointerDown={stopCardPress}
            onClick={(e) => {
              e.stopPropagation()
              if (!disabled) onCustomize(product)
            }}
          >
            <IconPencil size={14} stroke={2} />
          </ActionIcon>
        </Group>
        <Box
          component="img"
          src={resolveProductImageUrl(product.imageUrl)}
          alt=""
          draggable={false}
          w={60}
          h={60}
          style={{
            objectFit: 'cover',
            borderRadius: '50%',
            display: 'block',
            flexShrink: 0,
            alignSelf: 'center',
          }}
          onError={onProductImageError}
        />
        <Text size="sm" fw={600} lineClamp={2}>
          {product.name}
        </Text>
        {showCategory && (
          <Text size="xs" c="dimmed" lineClamp={1}>
            {product.productTypeName}
          </Text>
        )}
        <Text size="sm" c="teal" fw={700}>
          {formatMoney(product.unitPrice)}
        </Text>
      </Stack>
    </Card>
  )
}
