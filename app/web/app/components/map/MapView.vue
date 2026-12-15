<script setup lang="ts">
import type { Feature, FeatureCollection, Point } from 'geojson';
import { type GeoJSONSource, Map, Marker, Popup, setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { DEFAULT_MAP_CENTER, DEFAULT_MAP_ZOOM, MAP_STYLE_OPTIONS } from '~/constants/mapStyles';
import type { CategoryItem, LngLatTuple, MapBbox, MapStyleId, Place } from '~/types/map';
import { createPinSpriteImageData, ensureIconFontLoaded } from '~/utils/mapPinSprites';

setWorkerUrl(workerUrl);

const PLACES_SOURCE_ID = 'kafe-places-source';
const PLACES_LAYER_ID = 'kafe-places-pins';
const CLUSTERS_LAYER_ID = 'kafe-places-clusters';
const CLUSTER_COUNT_LAYER_ID = 'kafe-places-cluster-count';
const DEFAULT_PIN_COLOR = '#0f766e';
const DEFAULT_PIN_ICON = 'fa-solid fa-location-dot';

const props = withDefaults(
  defineProps<{
    spots?: Place[];
    categories?: CategoryItem[];
    selectedSpotId?: string | null;
    styleId?: MapStyleId;
    isDropPinMode?: boolean;
    userLocation?: LngLatTuple | null;
  }>(),
  {
    spots: () => [],
    categories: () => [],
    selectedSpotId: null,
    styleId: 'positron',
    isDropPinMode: false,
    userLocation: null,
  },
);

const emit = defineEmits<{
  loaded: [];
  selectSpot: [spotId: string];
  closePopup: [];
  dropPin: [coordinates: LngLatTuple];
  'update:zoom': [zoom: number];
  'update:bearing': [bearing: number];
  'update:bounds': [bbox: MapBbox];
}>();

const { getCategoryIconClass } = useCategories();

const mapContainer = ref<HTMLElement | null>(null);
const popupHost = ref<HTMLElement | null>(null);
let map: Map | null = null;
let userMarker: Marker | null = null;
let spotPopup: Popup | null = null;
let fontsReady = false;
let styleReady = false;

const selectedSpot = computed(
  () => props.spots.find((spot) => spot.id === props.selectedSpotId) ?? null,
);

const categoryMap = computed(() => {
  const lookup = new globalThis.Map<string, CategoryItem>();
  for (const cat of props.categories) {
    lookup.set(cat.id, cat);
    lookup.set(cat.slug, cat);
  }
  return lookup;
});

/** Resolves a MapLibre style specification for the selected style ID. */
function resolveStyle(id: MapStyleId) {
  return MAP_STYLE_OPTIONS.find((item) => item.id === id)?.style ?? MAP_STYLE_OPTIONS[0]!.style;
}

/** Builds a deterministic sprite image ID and visual metadata for a place pin. */
function resolvePlaceSpriteMeta(spot: Place, isSelected: boolean) {
  const category = categoryMap.value.get(spot.categoryId) ?? categoryMap.value.get(spot.categorySlug);
  const color = category?.color?.trim() || DEFAULT_PIN_COLOR;
  const iconClass = getCategoryIconClass(category?.icon) ?? DEFAULT_PIN_ICON;
  const spriteId = [
    'pin',
    category?.slug ?? 'default',
    color.replace('#', ''),
    iconClass.replace(/\s+/g, '_'),
    isSelected ? 'sel' : 'std',
  ].join('-');

  return { spriteId, color, iconClass, isSelected };
}

/** Ensures all required category pin sprites exist in the active MapLibre style. */
function ensurePinSprites() {
  if (!map || !fontsReady) {
    return;
  }

  for (const spot of props.spots) {
    const isSelected = spot.id === props.selectedSpotId;
    const meta = resolvePlaceSpriteMeta(spot, isSelected);
    if (map.hasImage(meta.spriteId)) {
      continue;
    }

    const { pixelRatio, ...sprite } = createPinSpriteImageData({
      color: meta.color,
      iconClass: meta.iconClass,
      selected: meta.isSelected,
    });

    map.addImage(meta.spriteId, sprite, { pixelRatio });
  }
}

/** Converts places into a GeoJSON FeatureCollection for smooth WebGL rendering. */
function buildPlacesGeoJson(): FeatureCollection<Point> {
  const features: Feature<Point>[] = props.spots.map((spot) => {
    const isSelected = spot.id === props.selectedSpotId;
    const { spriteId } = resolvePlaceSpriteMeta(spot, isSelected);
    return {
      type: 'Feature',
      id: spot.id,
      geometry: {
        type: 'Point',
        coordinates: spot.coordinates,
      },
      properties: {
        id: spot.id,
        name: spot.name,
        iconImage: spriteId,
        sortKey: isSelected ? 2 : 1,
      },
    };
  });

  return {
    type: 'FeatureCollection',
    features,
  };
}

/** Adds or updates the GeoJSON source and WebGL symbol layer for place pins. */
function syncPlacesLayer() {
  if (!map || !styleReady || !fontsReady) {
    return;
  }

  ensurePinSprites();
  const data = buildPlacesGeoJson();

  const existingSource = map.getSource(PLACES_SOURCE_ID) as GeoJSONSource | undefined;
  if (existingSource) {
    existingSource.setData(data);
  } else {
    map.addSource(PLACES_SOURCE_ID, {
      type: 'geojson',
      data,
      cluster: true,
      clusterMaxZoom: 14,
      clusterRadius: 45,
    });
  }

  if (!map.getLayer(CLUSTERS_LAYER_ID)) {
    map.addLayer({
      id: CLUSTERS_LAYER_ID,
      type: 'circle',
      source: PLACES_SOURCE_ID,
      filter: ['has', 'point_count'],
      paint: {
        'circle-color': '#6f4e37',
        'circle-radius': ['step', ['get', 'point_count'], 16, 10, 20, 30, 24],
        'circle-stroke-width': 2.5,
        'circle-stroke-color': '#ffffff',
      },
    });
  }

  if (!map.getLayer(CLUSTER_COUNT_LAYER_ID)) {
    map.addLayer({
      id: CLUSTER_COUNT_LAYER_ID,
      type: 'symbol',
      source: PLACES_SOURCE_ID,
      filter: ['has', 'point_count'],
      layout: {
        'text-field': ['get', 'point_count_abbreviated'],
        'text-size': 12,
        'text-font': ['Noto Sans Bold', 'Open Sans Bold', 'Arial Unicode MS Bold'],
      },
      paint: {
        'text-color': '#ffffff',
      },
    });
  }

  if (!map.getLayer(PLACES_LAYER_ID)) {
    map.addLayer({
      id: PLACES_LAYER_ID,
      type: 'symbol',
      source: PLACES_SOURCE_ID,
      filter: ['!', ['has', 'point_count']],
      layout: {
        'icon-image': ['get', 'iconImage'],
        'icon-anchor': 'center',
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
        'icon-pitch-alignment': 'viewport',
        'icon-rotation-alignment': 'viewport',
        'symbol-sort-key': ['get', 'sortKey'],
      },
    });
  }
}

/** Attaches or removes the native MapLibre popup for the currently selected spot. */
function syncSpotPopup() {
  if (!map || !popupHost.value) {
    return;
  }

  const spot = selectedSpot.value;
  if (!spot) {
    spotPopup?.remove();
    return;
  }

  if (!spotPopup) {
    spotPopup = new Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 26,
      maxWidth: 'none',
      className: 'kafe-map-popup',
    });
  }

  spotPopup.setLngLat(spot.coordinates).setDOMContent(popupHost.value);
  if (!spotPopup.isOpen()) {
    spotPopup.addTo(map);
  }
}

/** Syncs the pulsing blue user geolocation marker on the map. */
function syncUserMarker() {
  if (!map) {
    return;
  }

  userMarker?.remove();
  userMarker = null;

  if (!props.userLocation) {
    return;
  }

  const wrapper = document.createElement('div');
  wrapper.className = 'relative flex h-5 w-5 items-center justify-center';

  const pulse = document.createElement('span');
  pulse.className =
    'absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-75';
  wrapper.appendChild(pulse);

  const core = document.createElement('span');
  core.className =
    'relative inline-flex h-3.5 w-3.5 rounded-full border-2 border-white bg-sky-600 shadow';
  wrapper.appendChild(core);

  userMarker = new Marker({ element: wrapper, anchor: 'center' })
    .setLngLat(props.userLocation)
    .addTo(map);
}

const BBOX_PADDING_RATIO = 0.5;

/** Emits an expanded map viewport bounding box clamped to valid WGS84 bounds. */
function emitCurrentBounds() {
  if (!map) {
    return;
  }
  const bounds = map.getBounds();
  const west = bounds.getWest();
  const east = bounds.getEast();
  const south = bounds.getSouth();
  const north = bounds.getNorth();
  const lngPad = Math.max(0, east - west) * BBOX_PADDING_RATIO;
  const latPad = Math.max(0, north - south) * BBOX_PADDING_RATIO;
  const spansWorld = east - west + lngPad * 2 >= 360;

  emit('update:bounds', [
    spansWorld ? -180 : Math.max(-180, Math.min(180, west - lngPad)),
    Math.max(-90, south - latPad),
    spansWorld ? 180 : Math.max(-180, Math.min(180, east + lngPad)),
    Math.min(90, north + latPad),
  ]);
}

const zoomIn = () => map?.zoomIn({ duration: 250 });
const zoomOut = () => map?.zoomOut({ duration: 250 });
const resetNorth = () => map?.easeTo({ bearing: 0, pitch: 0, duration: 300 });
const flyTo = (center: LngLatTuple = DEFAULT_MAP_CENTER, zoom: number = DEFAULT_MAP_ZOOM) => {
  map?.flyTo({ center, zoom, essential: true });
};

defineExpose({ zoomIn, zoomOut, resetNorth, flyTo });

watch(
  () => props.styleId,
  (nextStyleId) => {
    if (!map) {
      return;
    }
    styleReady = false;
    map.setStyle(resolveStyle(nextStyleId));
  },
);

watch(
  () => [props.spots, props.selectedSpotId, props.categories] as const,
  () => {
    syncPlacesLayer();
    syncSpotPopup();
  },
  { deep: true },
);

watch(
  () => props.userLocation,
  () => {
    syncUserMarker();
  },
);

watch(
  () => props.isDropPinMode,
  (active) => {
    if (!map) {
      return;
    }
    map.getCanvas().style.cursor = active ? 'crosshair' : '';
  },
);

onMounted(() => {
  if (!mapContainer.value) {
    return;
  }

  popupHost.value = document.createElement('div');

  map = new Map({
    container: mapContainer.value,
    style: resolveStyle(props.styleId),
    center: DEFAULT_MAP_CENTER,
    zoom: DEFAULT_MAP_ZOOM,
    attributionControl: false,
  });

  // Explicitly load Font Awesome webfont before rasterizing category pin sprites.
  void ensureIconFontLoaded().then(() => {
    fontsReady = true;
    syncPlacesLayer();
  });

  map.on('style.load', () => {
    styleReady = true;
    syncPlacesLayer();
  });

  map.on('load', () => {
    styleReady = true;
    syncPlacesLayer();
    syncUserMarker();
    syncSpotPopup();
    if (map) {
      emit('update:zoom', map.getZoom());
      emit('update:bearing', map.getBearing());
      emitCurrentBounds();
    }
    emit('loaded');
  });

  map.on('moveend', () => {
    emitCurrentBounds();
  });

  map.on('zoom', () => {
    if (map) {
      emit('update:zoom', map.getZoom());
    }
  });

  map.on('rotate', () => {
    if (map) {
      emit('update:bearing', map.getBearing());
    }
  });

  map.on('mouseenter', PLACES_LAYER_ID, () => {
    if (map && !props.isDropPinMode) {
      map.getCanvas().style.cursor = 'pointer';
    }
  });

  map.on('mouseleave', PLACES_LAYER_ID, () => {
    if (map) {
      map.getCanvas().style.cursor = props.isDropPinMode ? 'crosshair' : '';
    }
  });

  map.on('mouseenter', CLUSTERS_LAYER_ID, () => {
    if (map && !props.isDropPinMode) {
      map.getCanvas().style.cursor = 'pointer';
    }
  });

  map.on('mouseleave', CLUSTERS_LAYER_ID, () => {
    if (map) {
      map.getCanvas().style.cursor = props.isDropPinMode ? 'crosshair' : '';
    }
  });

  map.on('click', (event) => {
    if (!map) {
      return;
    }

    if (props.isDropPinMode) {
      emit('dropPin', [event.lngLat.lng, event.lngLat.lat]);
      return;
    }

    if (map.getLayer(CLUSTERS_LAYER_ID)) {
      const clusterFeatures = map.queryRenderedFeatures(event.point, {
        layers: [CLUSTERS_LAYER_ID],
      });
      const cluster = clusterFeatures[0];
      const clusterId = cluster?.properties?.cluster_id;
      if (typeof clusterId === 'number' && cluster.geometry.type === 'Point') {
        const coords = cluster.geometry.coordinates as [number, number];
        const source = map.getSource(PLACES_SOURCE_ID) as GeoJSONSource | undefined;
        if (source) {
          void source.getClusterExpansionZoom(clusterId).then((zoom) => {
            map?.easeTo({ center: coords, zoom, duration: 300 });
          });
        }
        return;
      }
    }

    if (map.getLayer(PLACES_LAYER_ID)) {
      const features = map.queryRenderedFeatures(event.point, {
        layers: [PLACES_LAYER_ID],
      });
      const spotId = features[0]?.properties?.id;
      if (typeof spotId === 'string') {
        emit('selectSpot', spotId);
        return;
      }
    }

    if (props.selectedSpotId) {
      emit('closePopup');
    }
  });
});

onBeforeUnmount(() => {
  spotPopup?.remove();
  spotPopup = null;
  popupHost.value = null;
  userMarker?.remove();
  userMarker = null;
  map?.remove();
  map = null;
});
</script>

<template>
  <div ref="mapContainer" class="h-full w-full" />
  <Teleport v-if="popupHost && selectedSpot" :to="popupHost">
    <slot name="popup" :spot="selectedSpot" />
  </Teleport>
</template>
