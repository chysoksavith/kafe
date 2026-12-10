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

export interface CafeSpot {
  id: string
  name: string
  neighborhood: string
  notes: string
  coordinates: LngLatTuple
  saved: boolean
  isCustom?: boolean
}
