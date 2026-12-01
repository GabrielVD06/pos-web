import { Drawer, Loader, Modal, Stack, Text, TextInput, Title } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { IconChevronRight, IconSearch, IconX } from '@tabler/icons-react'
import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { AppLogo } from '../../../components/shared/AppLogo'
import { publicApi } from '../../../api/publicClient'
import { formatMoney } from '../../../lib/money'
import { onProductImageError, resolveProductImageUrl } from '../../../lib/productImage'
import { resolveTenantLogoUrl } from '../../../lib/tenantLogo'
import type { PublicMenu, PublicMenuCategory, PublicMenuProduct } from '../types'
import '../public-menu.css'

function PublicMenuBrandBar({
  logoUrl,
  tenantName,
}: {
  logoUrl: string | null | undefined
  tenantName: string
}) {
  const tenantLogo = resolveTenantLogoUrl(logoUrl)
  return (
    <div className="public-menu-brand-bar">
      {tenantLogo ? (
        <img
          src={tenantLogo}
          alt={tenantName}
          className="public-menu-tenant-logo"
          style={{ height: 80, maxWidth: 200, objectFit: 'contain', display: 'block' }}
        />
      ) : (
        <AppLogo variant="publicMenuBrand" to={null} />
      )}
    </div>
  )
}

function ProductDetailBody({
  product,
  onClose,
}: {
  product: PublicMenuProduct
  onClose: () => void
}) {
  return (
    <div className="public-menu-detail">
      <div className="public-menu-detail-media">
        <img
          src={resolveProductImageUrl(product.imageUrl)}
          alt=""
          className="public-menu-detail-image"
          onError={onProductImageError}
        />
        <button
          type="button"
          className="public-menu-detail-close"
          aria-label="Cerrar"
          onClick={onClose}
        >
          <IconX size={18} stroke={2.25} />
        </button>
      </div>
      <div className="public-menu-detail-copy">
        <h2 id="public-menu-detail-title" className="public-menu-detail-name">
          {product.name}
        </h2>
        <div className="public-menu-detail-price">{formatMoney(product.unitPrice)}</div>
        {product.description?.trim() ? (
          <p className="public-menu-detail-desc">{product.description.trim()}</p>
        ) : null}
      </div>
    </div>
  )
}

function ProductDetailOverlay({
  product,
  onClose,
}: {
  product: PublicMenuProduct | null
  onClose: () => void
}) {
  const isPhone = useMediaQuery('(max-width: 47.99em)') ?? true
  const isWide = useMediaQuery('(min-width: 64em)') ?? false
  const opened = product !== null
  const overlayProps = { backgroundOpacity: 0.48, blur: 3 } as const

  if (isPhone) {
    return (
      <Drawer
        opened={opened}
        onClose={onClose}
        position="bottom"
        size="auto"
        padding={0}
        withCloseButton={false}
        closeOnEscape
        closeOnClickOutside
        trapFocus
        lockScroll
        title={product?.name ?? 'Producto'}
        classNames={{
          content: 'public-menu-detail-sheet',
          header: 'public-menu-detail-chrome',
          body: 'public-menu-detail-sheet-body',
        }}
        styles={{
          content: {
            flex: '0 0 auto',
            height: 'auto',
            maxHeight: '90dvh',
          },
        }}
        overlayProps={overlayProps}
        transitionProps={{ duration: 220 }}
      >
        {product ? <ProductDetailBody product={product} onClose={onClose} /> : null}
      </Drawer>
    )
  }

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      centered
      padding={0}
      withCloseButton={false}
      closeOnEscape
      closeOnClickOutside
      trapFocus
      lockScroll
      title={product?.name ?? 'Producto'}
      size={isWide ? 720 : 'min(92vw, 480px)'}
      radius="xl"
      classNames={{
        content: 'public-menu-detail-modal',
        header: 'public-menu-detail-chrome',
        body: 'public-menu-detail-sheet-body',
      }}
      overlayProps={overlayProps}
      transitionProps={{ duration: 200 }}
    >
      {product ? <ProductDetailBody product={product} onClose={onClose} /> : null}
    </Modal>
  )
}

function ProductCard({
  product,
  onOpen,
}: {
  product: PublicMenuProduct
  onOpen: (product: PublicMenuProduct) => void
}) {
  return (
    <button
      type="button"
      className="public-menu-product"
      aria-haspopup="dialog"
      aria-label={`Ver detalle de ${product.name}`}
      onClick={() => onOpen(product)}
    >
      <img
        src={resolveProductImageUrl(product.imageUrl)}
        alt=""
        className="public-menu-product-image"
        loading="lazy"
        onError={onProductImageError}
      />
      <span className="public-menu-product-copy">
        <span className="public-menu-product-heading">
          <span className="public-menu-product-name">{product.name}</span>
          <IconChevronRight className="public-menu-product-chevron" size={18} stroke={1.75} aria-hidden />
        </span>
        {product.description ? <span className="public-menu-product-desc">{product.description}</span> : null}
        <span className="public-menu-product-price">{formatMoney(product.unitPrice)}</span>
      </span>
    </button>
  )
}

export function PublicMenuPage() {
  const { tenantSlug = 'demo-bistro' } = useParams()
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null)
  const [nameQuery, setNameQuery] = useState('')
  const [detail, setDetail] = useState<PublicMenuProduct | null>(null)

  const menuQuery = useQuery({
    queryKey: ['public-menu', tenantSlug],
    queryFn: async () => {
      const { data } = await publicApi.get<PublicMenu>(`/api/public/menu/${tenantSlug}`)
      return data
    },
    retry: false,
  })

  const filteredCategories = useMemo((): PublicMenuCategory[] => {
    const menu = menuQuery.data
    if (!menu) return []

    const normalizedQuery = nameQuery.trim().toLowerCase()

    return menu.categories
      .filter((category) => selectedCategoryId === null || category.id === selectedCategoryId)
      .map((category) => ({
        ...category,
        products: category.products.filter((product) => {
          if (!normalizedQuery) return true
          return product.name.toLowerCase().includes(normalizedQuery)
        }),
      }))
      .filter((category) => category.products.length > 0)
  }, [menuQuery.data, nameQuery, selectedCategoryId])

  if (menuQuery.isLoading) {
    return (
      <div className="public-menu-page">
        <PublicMenuBrandBar logoUrl={null} tenantName="" />
        <div className="public-menu-state">
          <Stack align="center" gap="sm">
            <Loader color="blue" />
            <Text c="dimmed">Cargando menú…</Text>
          </Stack>
        </div>
      </div>
    )
  }

  if (menuQuery.isError || !menuQuery.data) {
    return (
      <div className="public-menu-page">
        <PublicMenuBrandBar logoUrl={null} tenantName="" />
        <div className="public-menu-state">
          <Stack align="center" gap="xs" maw={360}>
            <Title order={3}>Menú no disponible</Title>
            <Text c="dimmed" ta="center">
              No encontramos un menú público para este local. Verifique el enlace del código QR.
            </Text>
          </Stack>
        </div>
      </div>
    )
  }

  const menu = menuQuery.data
  const productCount = menu.categories.reduce((sum, c) => sum + c.products.length, 0)
  const visibleProductCount = filteredCategories.reduce((sum, c) => sum + c.products.length, 0)
  const hasActiveFilters = selectedCategoryId !== null || nameQuery.trim().length > 0

  return (
    <div className="public-menu-page">
      <PublicMenuBrandBar logoUrl={menu.logoUrl} tenantName={menu.tenantName} />

      <header className="public-menu-hero">
        <div className="public-menu-hero-badge">Menú digital</div>
        <h1 className="public-menu-hero-title">{menu.tenantName}</h1>
        <p className="public-menu-hero-subtitle">
          {hasActiveFilters ? (
            <>
              {visibleProductCount} de {productCount}{' '}
              {productCount === 1 ? 'producto' : 'productos'} · precios en {menu.currencyCode}
            </>
          ) : (
            <>
              {productCount} {productCount === 1 ? 'producto disponible' : 'productos disponibles'} · precios en{' '}
              {menu.currencyCode}
            </>
          )}
        </p>
      </header>

      <div className="public-menu-filters">
        <TextInput
          className="public-menu-search"
          placeholder="Buscar por nombre…"
          value={nameQuery}
          onChange={(e) => setNameQuery(e.currentTarget.value)}
          leftSection={<IconSearch size={18} stroke={1.5} />}
          size="md"
          aria-label="Buscar producto por nombre"
        />
        <div className="public-menu-category-chips" role="tablist" aria-label="Filtrar por categoría">
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategoryId === null}
            className={`public-menu-chip${selectedCategoryId === null ? ' public-menu-chip--active' : ''}`}
            onClick={() => setSelectedCategoryId(null)}
          >
            Todas
          </button>
          {menu.categories.map((category) => (
            <button
              key={category.id}
              type="button"
              role="tab"
              aria-selected={selectedCategoryId === category.id}
              className={`public-menu-chip${selectedCategoryId === category.id ? ' public-menu-chip--active' : ''}`}
              onClick={() => setSelectedCategoryId(category.id)}
            >
              {category.name}
            </button>
          ))}
        </div>
      </div>

      <main className="public-menu-content">
        {filteredCategories.length === 0 ? (
          <div className="public-menu-empty">
            <Text fw={600}>Sin resultados</Text>
            <Text size="sm" c="dimmed" ta="center">
              No hay productos que coincidan con su búsqueda. Pruebe otra categoría o nombre.
            </Text>
          </div>
        ) : (
          filteredCategories.map((category) => (
            <section key={category.id} className="public-menu-category" aria-labelledby={`cat-${category.id}`}>
              <h2 id={`cat-${category.id}`} className="public-menu-category-title">
                {category.name}
              </h2>
              {category.description ? (
                <p className="public-menu-category-desc">{category.description}</p>
              ) : null}
              <div className="public-menu-product-grid">
                {category.products.map((product) => (
                  <ProductCard key={product.id} product={product} onOpen={setDetail} />
                ))}
              </div>
            </section>
          ))
        )}
      </main>

      <footer className="public-menu-footer">
        <Text size="xs" c="dimmed">
          Menú informativo · consulte disponibilidad con su mesero
        </Text>
      </footer>

      <ProductDetailOverlay product={detail} onClose={() => setDetail(null)} />
    </div>
  )
}
