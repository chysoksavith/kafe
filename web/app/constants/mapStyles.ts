import type { MapStyleOption } from '~/types/map'

export const DEFAULT_MAP_CENTER: [number, number] = [104.9282, 11.5564]
export const DEFAULT_MAP_ZOOM = 13

export const MAP_STYLE_OPTIONS: MapStyleOption[] = [
  {
    id: 'positron',
    label: 'Light',
    description: 'Clean minimal map',
    previewImage: '/images/layers/light.jpeg',
    style: 'https://tiles.openfreemap.org/styles/positron',
  },
  {
    id: 'liberty',
    label: 'Street',
    description: 'Detailed roads & POIs',
    previewImage: '/images/layers/Street.jpeg',
    style: 'https://tiles.openfreemap.org/styles/liberty',
  },
  {
    id: 'satellite',
    label: 'Satellite',
    description: 'ESRI aerial imagery',
    previewImage: '/images/layers/Satellite.jpeg',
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
