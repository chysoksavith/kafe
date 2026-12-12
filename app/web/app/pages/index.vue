<script setup lang="ts">
import { DEFAULT_MAP_CENTER, DEFAULT_MAP_ZOOM, MAP_STYLE_OPTIONS } from '~/constants/mapStyles';
import type { CafeSpot, LngLatTuple, MapStyleId, SpotFilter } from '~/types/map';

const { t } = useI18n();

const {
  spots,
  filteredSpots,
  searchQuery,
  activeFilter,
  selectedCategorySlug,
  selectedSpotId,
  selectedSpot,
  userLocation,
} = useMapSpots();

const { categories, loadCategories } = useCategories();

onMounted(() => {
  loadCategories();
});

const activeStyleId = ref<MapStyleId>('positron');
const mapZoom = ref(DEFAULT_MAP_ZOOM);
const mapBearing = ref(0);
const isLocating = ref(false);
const locationError = ref<string | null>(null);
const isPanelOpen = ref(false);

const savedCount = computed(() => spots.value.filter((spot) => spot.saved).length);

const mapRef = ref<{
  zoomIn: () => void;
  zoomOut: () => void;
  resetNorth: () => void;
  flyTo: (center?: LngLatTuple, zoom?: number) => void;
} | null>(null);

/** Centers the map on the selected spot and closes the drawer on small screens. */
function handleSelectSpot(spotId: string) {
  selectedSpotId.value = spotId;
  const target = filteredSpots.value.find((s) => s.id === spotId);
  if (target) {
    mapRef.value?.flyTo(target.coordinates, Math.max(mapZoom.value, 15));
  }
  if (import.meta.client && window.innerWidth < 640) {
    isPanelOpen.value = false;
  }
}

/** Flies the map to a specific spot from the detail card. */
function handleFocusSpot(spot: CafeSpot) {
  mapRef.value?.flyTo(spot.coordinates, Math.max(mapZoom.value, 16));
}

/** Toggles the saved state of a spot. */
function handleToggleSave(spotId: string) {
  const target = spots.value.find((s) => s.id === spotId);
  if (target) {
    target.saved = !target.saved;
  }
}

/** Removes a custom spot from the list. */
function handleRemoveSpot(spotId: string) {
  spots.value = spots.value.filter((s) => s.id !== spotId);
  if (selectedSpotId.value === spotId) {
    selectedSpotId.value = null;
  }
}

/** Switches the active filter and opens the places panel. */
function selectFilter(filter: SpotFilter) {
  activeFilter.value = filter;
  isPanelOpen.value = true;
  if (filter === 'nearby' && !userLocation.value) {
    handleLocateMe();
  }
}

/** Requests browser geolocation and flies the map to the user's position. */
function handleLocateMe() {
  if (!import.meta.client || !('geolocation' in navigator)) {
    locationError.value = t('map.geolocationUnsupported');
    return;
  }

  isLocating.value = true;
  locationError.value = null;

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const coords: LngLatTuple = [pos.coords.longitude, pos.coords.latitude];
      userLocation.value = coords;
      mapRef.value?.flyTo(coords, 15);
      isLocating.value = false;
    },
    () => {
      locationError.value = t('map.geolocationError');
      isLocating.value = false;
    },
    { enableHighAccuracy: true, timeout: 8000 },
  );
}

/** Resets the map camera back to the default center and zoom. */
function handleResetView() {
  selectedSpotId.value = null;
  mapRef.value?.flyTo(DEFAULT_MAP_CENTER, DEFAULT_MAP_ZOOM);
}
</script>

<template>
  <div class="fixed inset-0 flex h-dvh w-full overflow-hidden bg-base-200">
    <!-- Left Icon Sidebar Rail -->
    <MapSidebarRail
      :active-filter="activeFilter"
      :is-panel-open="isPanelOpen"
      :saved-count="savedCount"
      @toggle-panel="isPanelOpen = !isPanelOpen"
      @select-filter="selectFilter"
    />

    <!-- Full-Bleed Map Area (No Header) -->
    <main class="relative flex-1 h-full min-w-0 overflow-hidden">
      <!-- Collapsible Places & Search Drawer (overlay inside main so MapLibre never resizes) -->
      <MapPlacesDrawer
        :is-open="isPanelOpen"
        :spots="filteredSpots"
        :categories="categories"
        :search-query="searchQuery"
        :active-filter="activeFilter"
        :selected-category-slug="selectedCategorySlug"
        :selected-spot-id="selectedSpotId"
        @close="isPanelOpen = false"
        @update:search-query="searchQuery = $event"
        @select-filter="selectFilter"
        @select-category="selectedCategorySlug = $event"
        @select-spot="handleSelectSpot"
      />

      <ClientOnly>
        <MapView
          ref="mapRef"
          :spots="filteredSpots"
          :selected-spot-id="selectedSpotId"
          :style-id="activeStyleId"
          :is-drop-pin-mode="false"
          :user-location="userLocation"
          @select-spot="handleSelectSpot"
          @update:zoom="mapZoom = $event"
          @update:bearing="mapBearing = $event"
        />
        <template #fallback>
          <div class="flex h-full w-full items-center justify-center bg-base-100">
            <div class="flex flex-col items-center gap-3 text-base-content/60">
              <span class="loading loading-spinner loading-md text-primary" />
              <span class="text-sm font-medium">{{ t('map.loadingMap') }}</span>
            </div>
          </div>
        </template>
      </ClientOnly>

      <!-- Location Error Notice -->
      <div
        v-if="locationError"
        class="pointer-events-auto absolute top-4 left-1/2 z-20 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2 rounded-full border border-error/30 bg-base-100/95 px-4 py-1.5 text-xs font-medium text-error shadow-md"
      >
        <i class="fa-solid fa-circle-exclamation shrink-0" />
        <span class="truncate">{{ locationError }}</span>
        <UiButton
          variant="ghost"
          size="xs"
          circle
          icon="fa-solid fa-xmark text-xs"
          class="shrink-0 opacity-70 hover:opacity-100"
          :aria-label="t('map.dismissLocationError')"
          @click="locationError = null"
        />
      </div>

      <!-- Selected Spot Detail Card -->
      <Transition
        enter-active-class="transition duration-200 ease-out"
        enter-from-class="translate-y-2 opacity-0 scale-95"
        enter-to-class="translate-y-0 opacity-100 scale-100"
        leave-active-class="transition duration-150 ease-in"
        leave-from-class="translate-y-0 opacity-100 scale-100"
        leave-to-class="translate-y-2 opacity-0 scale-95"
      >
        <div
          v-if="selectedSpot"
          class="pointer-events-none absolute top-4 left-4 right-4 z-10 flex justify-center transition-transform duration-250 ease-out sm:right-auto sm:justify-start"
          :class="isPanelOpen ? 'sm:translate-x-80 md:translate-x-92' : 'translate-x-0'"
        >
          <MapSpotDetailCard
            :spot="selectedSpot"
            @close="selectedSpotId = null"
            @toggle-save="handleToggleSave"
            @focus-spot="handleFocusSpot"
            @remove-spot="handleRemoveSpot"
          />
        </div>
      </Transition>

      <!-- Bottom-Left: Map Layer Switcher -->
      <div
        class="pointer-events-none absolute bottom-4 left-3 z-10 transition-transform duration-250 ease-out sm:bottom-8 sm:left-6"
        :class="isPanelOpen ? 'sm:translate-x-80 md:translate-x-92' : 'translate-x-0'"
      >
        <MapLayerSwitcher
          :styles="MAP_STYLE_OPTIONS"
          :active-style-id="activeStyleId"
          @select="activeStyleId = $event"
        />
      </div>

      <!-- Bottom-Right: Map Controls -->
      <div class="pointer-events-none absolute bottom-4 right-3 z-10 sm:bottom-8 sm:right-6">
        <MapControls
          :bearing="mapBearing"
          :zoom="mapZoom"
          :is-locating="isLocating"
          @zoom-in="mapRef?.zoomIn()"
          @zoom-out="mapRef?.zoomOut()"
          @reset-north="mapRef?.resetNorth()"
          @locate-me="handleLocateMe"
          @reset-view="handleResetView"
        />
      </div>
    </main>
  </div>
</template>
