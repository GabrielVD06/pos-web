export type PublicMenuProduct = {
  id: string
  name: string
  description: string | null
  unitPrice: number
  imageUrl: string | null
}

export type PublicMenuCategory = {
  id: string
  name: string
  description: string | null
  products: PublicMenuProduct[]
}

export type PublicMenu = {
  tenantName: string
  tenantSlug: string
  logoUrl?: string | null
  currencyCode: string
  categories: PublicMenuCategory[]
}
