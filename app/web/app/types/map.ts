import type { StyleSpecification } from 'maplibre-gl'

export type LngLatTuple = [number, number]

export type MapStyleId = 'positron' | 'liberty' | 'satellite'

export interface MapStyleOption {
  id: MapStyleId
  label: string
  description: string
  previewImage: string
  style: string | StyleSpecification
}

export type SpotFilter = 'all' | 'nearby' | 'saved'

export interface CategoryItem {
  id: string
  slug: string
  nameEn: string
  nameKm: string
  icon: string | null
  color: string | null
  sortOrder: number
  isDefault: boolean
  isActive: boolean
}

export interface CafeSpot {
  id: string
  name: string
  neighborhood: string
  notes: string
  coordinates: LngLatTuple
  saved: boolean
  categoryId?: string
  categorySlug?: string
  isCustom?: boolean
}
