<script setup lang="ts">
import { Map, Marker, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { DEFAULT_MAP_CENTER, DEFAULT_MAP_ZOOM, MAP_STYLE_OPTIONS } from '~/constants/mapStyles'
import type { LngLatTuple, MapBbox, MapStyleId, Place } from '~/types/map'

setWorkerUrl(workerUrl)

const props = withDefaults(
  defineProps<{
    spots?: Place[]
    selectedSpotId?: string | null
    styleId?: MapStyleId
    isDropPinMode?: boolean
    userLocation?: LngLatTuple | null
  }>(),
  {
    spots: () => [],
    selectedSpotId: null,
    styleId: 'positron',
    isDropPinMode: false,
    userLocation: null,
  },
)

const emit = defineEmits<{
  selectSpot: [spotId: string]
  dropPin: [coordinates: LngLatTuple]
  'update:zoom': [zoom: number]
  'update:bearing': [bearing: number]
  'update:bounds': [bbox: MapBbox]
}>()

const mapContainer = ref<HTMLElement | null>(null)
let map: Map | null = null
const spotMarkers = new globalThis.Map<string, Marker>()
let userMarker: Marker | null = null

const resolveStyle = (id: MapStyleId) => {
  return MAP_STYLE_OPTIONS.find((item) => item.id === id)?.style ?? MAP_STYLE_OPTIONS[0]!.style
}

const createSpotMarkerElement = (spot: Place, isSelected: boolean) => {
  const el = document.createElement('button')
  el.type = 'button'
  el.setAttribute('aria-label', spot.name)
  el.className = [
    'group relative flex h-9 w-9 items-center justify-center rounded-full border-2 shadow-md transition-transform duration-150 cursor-pointer',
    isSelected
      ? 'scale-115 border-white bg-primary text-primary-content ring-4 ring-primary/30 z-10'
      : 'border-white bg-white text-primary hover:scale-110 hover:bg-primary/10',
  ].join(' ')

  const icon = document.createElement('i')
  icon.className =
    spot.visibility === 'PRIVATE'
      ? 'fa-solid fa-lock text-xs'
      : 'fa-solid fa-location-dot text-sm'
  el.appendChild(icon)

  if (spot.saved && !isSelected) {
    const dot = document.createElement('span')
    dot.className =
      'absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border border-white bg-primary'
    el.appendChild(dot)
  }

  return el
}

const syncSpotMarkers = () => {
  if (!map) return

  for (const marker of spotMarkers.values()) {
    marker.remove()
  }
  spotMarkers.clear()

  for (const spot of props.spots) {
    const isSelected = spot.id === props.selectedSpotId
    const el = createSpotMarkerElement(spot, isSelected)
    el.addEventListener('click', (event) => {
      event.stopPropagation()
      emit('selectSpot', spot.id)
    })

    const marker = new Marker({ element: el, anchor: 'center' })
      .setLngLat(spot.coordinates)
      .addTo(map)

    spotMarkers.set(spot.id, marker)
  }
}

const syncUserMarker = () => {
  if (!map) return

  userMarker?.remove()
  userMarker = null

  if (!props.userLocation) return

  const wrapper = document.createElement('div')
  wrapper.className = 'relative flex h-5 w-5 items-center justify-center'

  const pulse = document.createElement('span')
  pulse.className = 'absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-75'
  wrapper.appendChild(pulse)

  const core = document.createElement('span')
  core.className = 'relative inline-flex h-3.5 w-3.5 rounded-full border-2 border-white bg-sky-600 shadow'
  wrapper.appendChild(core)

  userMarker = new Marker({ element: wrapper, anchor: 'center' })
    .setLngLat(props.userLocation)
    .addTo(map)
}

const zoomIn = () => map?.zoomIn({ duration: 250 })
const zoomOut = () => map?.zoomOut({ duration: 250 })
const resetNorth = () => map?.easeTo({ bearing: 0, pitch: 0, duration: 300 })
const flyTo = (center: LngLatTuple = DEFAULT_MAP_CENTER, zoom: number = DEFAULT_MAP_ZOOM) => {
  map?.flyTo({ center, zoom, essential: true })
}

defineExpose({ zoomIn, zoomOut, resetNorth, flyTo })

watch(
  () => props.styleId,
  (nextStyleId) => {
    if (!map) return
    map.setStyle(resolveStyle(nextStyleId))
  },
)

watch(
  () => [props.spots, props.selectedSpotId] as const,
  () => {
    syncSpotMarkers()
  },
  { deep: true },
)

watch(
  () => props.userLocation,
  () => {
    syncUserMarker()
  },
)

watch(
  () => props.isDropPinMode,
  (active) => {
    if (!map) return
    map.getCanvas().style.cursor = active ? 'crosshair' : ''
  },
)

onMounted(() => {
  if (!mapContainer.value) return

  map = new Map({
    container: mapContainer.value,
    style: resolveStyle(props.styleId),
    center: DEFAULT_MAP_CENTER,
    zoom: DEFAULT_MAP_ZOOM,
    attributionControl: false,
  })

  const emitCurrentBounds = () => {
    if (!map) return
    const bounds = map.getBounds()
    emit('update:bounds', [
      bounds.getWest(),
      bounds.getSouth(),
      bounds.getEast(),
      bounds.getNorth(),
    ])
  }

  map.on('load', () => {
    syncSpotMarkers()
    syncUserMarker()
    if (map) {
      emit('update:zoom', map.getZoom())
      emit('update:bearing', map.getBearing())
      emitCurrentBounds()
    }
  })

  map.on('moveend', () => {
    emitCurrentBounds()
  })

  map.on('zoom', () => {
    if (map) emit('update:zoom', map.getZoom())
  })

  map.on('rotate', () => {
    if (map) emit('update:bearing', map.getBearing())
  })

  map.on('click', (event) => {
    if (!props.isDropPinMode) return
    emit('dropPin', [event.lngLat.lng, event.lngLat.lat])
  })
})

onBeforeUnmount(() => {
  for (const marker of spotMarkers.values()) {
    marker.remove()
  }
  spotMarkers.clear()
  userMarker?.remove()
  userMarker = null
  map?.remove()
  map = null
})
</script>

<template>
  <div ref="mapContainer" class="h-full w-full" />
</template>
