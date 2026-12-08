import type { MapStyleOption } from '~/types/map'

export const DEFAULT_MAP_CENTER: [number, number] = [104.9282, 11.5564]
export const DEFAULT_MAP_ZOOM = 13

export const MAP_STYLE_OPTIONS: MapStyleOption[] = [
  {
    id: 'positron',
    label: 'Light',
    description: 'Clean minimal map',
    icon: 'fa-solid fa-sun',
    previewClass: 'bg-slate-100 text-slate-700',
    style: 'https://tiles.openfreemap.org/styles/positron',
  },
  {
    id: 'liberty',
    label: 'Streets',
    description: 'Detailed roads & POIs',
    icon: 'fa-solid fa-road',
    previewClass: 'bg-amber-50 text-amber-700',
    style: 'https://tiles.openfreemap.org/styles/liberty',
  },
  {
    id: 'bright',
    label: 'Bright',
    description: 'High-contrast vector',
    icon: 'fa-solid fa-palette',
    previewClass: 'bg-sky-50 text-sky-700',
    style: 'https://tiles.openfreemap.org/styles/bright',
  },
  {
    id: 'satellite',
    label: 'Satellite',
    description: 'ESRI aerial imagery',
    icon: 'fa-solid fa-satellite',
    previewClass: 'bg-emerald-900 text-emerald-100',
    style: {
      version: 8,
      sources: {
        'esri-world-imagery': {
          type: 'raster',
          tiles: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
          ],
          tileSize: 256,
          maxzoom: 19,
          attribution: 'Tiles © Esri — World Imagery',
        },
      },
      layers: [
        {
          id: 'esri-world-imagery-layer',
          type: 'raster',
          source: 'esri-world-imagery',
          minzoom: 0,
          maxzoom: 22,
        },
      ],
    },
  },
]
