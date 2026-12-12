<script setup lang="ts">
import { DEFAULT_MAP_CENTER, DEFAULT_MAP_ZOOM, MAP_STYLE_OPTIONS } from '~/constants/mapStyles';
import type {
  CreatePlacePayload,
  LngLatTuple,
  MapBbox,
  MapStyleId,
  Place,
  SpotFilter,
} from '~/types/map';

const { t } = useI18n();
const { user } = useAuth();
const toast = useToast();

const {
  places,
  filteredPlaces,
  searchQuery,
  activeFilter,
  selectedCategorySlug,
  selectedPlaceId,
  selectedPlace,
  userLocation,
  viewportBbox,
  isSubmitting,
  loadPlaces,
  scheduleReload,
  createPlace,
  updatePlace,
  deletePlace,
} = usePlaces();

const { categories, loadCategories } = useCategories();

onMounted(() => {
  void loadCategories();
});

const activeStyleId = ref<MapStyleId>('positron');
const mapZoom = ref(DEFAULT_MAP_ZOOM);
const mapBearing = ref(0);
const isLocating = ref(false);
const locationError = ref<string | null>(null);
const isPanelOpen = ref(false);
const isDropPinMode = ref(false);
const isPlaceModalOpen = ref(false);
const pendingPinCoords = ref<LngLatTuple | null>(null);
const editingPlace = ref<Place | null>(null);

const savedCount = computed(() => places.value.filter((spot) => spot.saved).length);

const mapRef = ref<{
  zoomIn: () => void;
  zoomOut: () => void;
  resetNorth: () => void;
  flyTo: (center?: LngLatTuple, zoom?: number) => void;
} | null>(null);

watch(searchQuery, () => {
  scheduleReload(300);
});

watch(selectedCategorySlug, () => {
  void loadPlaces();
});

watch(activeFilter, () => {
  if (activeFilter.value !== 'saved') {
    void loadPlaces();
  }
});

/** Updates the viewport bounding box and triggers a debounced places fetch. */
function handleBoundsChange(bbox: MapBbox) {
  viewportBbox.value = bbox;
  scheduleReload(250);
}

/** Toggles drop-pin mode for authenticated users. */
function handleToggleDropPin() {
  if (!user.value) {
    toast.warning(t('place.signInToPin'));
    void navigateTo('/login');
    return;
  }

  isDropPinMode.value = !isDropPinMode.value;
  if (isDropPinMode.value) {
    selectedPlaceId.value = null;
  }
}

/** Opens the Add Place modal with the coordinates clicked on the map. */
function handleDropPin(coords: LngLatTuple) {
  isDropPinMode.value = false;
  editingPlace.value = null;
  pendingPinCoords.value = coords;
  isPlaceModalOpen.value = true;
}

/** Opens the Edit Place modal pre-filled with the selected place. */
function handleOpenEdit(place: Place) {
  editingPlace.value = place;
  pendingPinCoords.value = place.coordinates;
  isPlaceModalOpen.value = true;
}

/** Closes the Add/Edit Place modal and clears draft state. */
function handleClosePlaceModal() {
  isPlaceModalOpen.value = false;
  editingPlace.value = null;
  pendingPinCoords.value = null;
}

/** Submits a new or edited place to the API. */
async function handleSubmitPlace(payload: CreatePlacePayload) {
  try {
    if (editingPlace.value) {
      await updatePlace(editingPlace.value.id, payload);
      toast.success(t('place.toast.updated'));
    } else {
      const created = await createPlace(payload);
      mapRef.value?.flyTo(created.coordinates, Math.max(mapZoom.value, 15));
      toast.success(t('place.toast.created'));
    }
    handleClosePlaceModal();
  } catch {
    toast.error(t('place.toast.saveFailed'));
  }
}

/** Centers the map on the selected place and closes the drawer on small screens. */
function handleSelectSpot(spotId: string) {
  selectedPlaceId.value = spotId;
  const target = filteredPlaces.value.find((s) => s.id === spotId);
  if (target) {
    mapRef.value?.flyTo(target.coordinates, Math.max(mapZoom.value, 15));
  }
  if (import.meta.client && window.innerWidth < 640) {
    isPanelOpen.value = false;
  }
}

/** Flies the map to a specific place from the detail card. */
function handleFocusSpot(spot: Place) {
  mapRef.value?.flyTo(spot.coordinates, Math.max(mapZoom.value, 16));
}

/** Toggles the local saved state of a spot (persisted in Step 2). */
function handleToggleSave(spotId: string) {
  const target = places.value.find((s) => s.id === spotId);
  if (target) {
    target.saved = !target.saved;
  }
}

/** Deletes a place via the API. */
async function handleRemoveSpot(spotId: string) {
  try {
    await deletePlace(spotId);
    toast.success(t('place.toast.deleted'));
  } catch {
    toast.error(t('place.toast.deleteFailed'));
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
      if (activeFilter.value === 'nearby') {
        void loadPlaces();
      }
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
  selectedPlaceId.value = null;
  mapRef.value?.flyTo(DEFAULT_MAP_CENTER, DEFAULT_MAP_ZOOM);
}
</script>

<template>
  <div class="fixed inset-0 flex h-dvh w-full overflow-hidden bg-base-200">
    <!-- Left Icon Sidebar Rail -->
    <MapSidebarRail
      :active-filter="activeFilter"
      :is-panel-open="isPanelOpen"
      :is-drop-pin-mode="isDropPinMode"
      :saved-count="savedCount"
      @toggle-panel="isPanelOpen = !isPanelOpen"
      @toggle-drop-pin="handleToggleDropPin"
      @select-filter="selectFilter"
    />

    <!-- Full-Bleed Map Area (No Header) -->
    <main class="relative flex-1 h-full min-w-0 overflow-hidden">
      <!-- Collapsible Places & Search Drawer (overlay inside main so MapLibre never resizes) -->
      <MapPlacesDrawer
        :is-open="isPanelOpen"
        :spots="filteredPlaces"
        :categories="categories"
        :search-query="searchQuery"
        :selected-category-slug="selectedCategorySlug"
        :selected-spot-id="selectedPlaceId"
        @close="isPanelOpen = false"
        @update:search-query="searchQuery = $event"
        @select-category="selectedCategorySlug = $event"
        @select-spot="handleSelectSpot"
      />

      <ClientOnly>
        <MapView
          ref="mapRef"
          :spots="filteredPlaces"
          :selected-spot-id="selectedPlaceId"
          :style-id="activeStyleId"
          :is-drop-pin-mode="isDropPinMode"
          :user-location="userLocation"
          @select-spot="handleSelectSpot"
          @drop-pin="handleDropPin"
          @update:zoom="mapZoom = $event"
          @update:bearing="mapBearing = $event"
          @update:bounds="handleBoundsChange"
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

      <!-- Drop Pin Mode Banner -->
      <div
        v-if="isDropPinMode"
        class="pointer-events-auto absolute top-4 left-1/2 z-20 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2.5 rounded-full border border-primary/30 bg-base-100/95 px-4 py-1.5 text-xs font-semibold text-primary shadow-md backdrop-blur-md"
      >
        <i class="fa-solid fa-location-dot shrink-0" />
        <span class="truncate">{{ t('place.dropPinPrompt') }}</span>
        <UiButton variant="ghost" size="xs" @click="isDropPinMode = false">
          {{ t('common.cancel') }}
        </UiButton>
      </div>

      <!-- Location Error Notice -->
      <div
        v-else-if="locationError"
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
          v-if="selectedPlace"
          class="pointer-events-none absolute top-4 left-4 right-4 z-10 flex justify-center transition-transform duration-250 ease-out sm:right-auto sm:justify-start"
          :class="isPanelOpen ? 'sm:translate-x-80 md:translate-x-92' : 'translate-x-0'"
        >
          <MapSpotDetailCard
            :spot="selectedPlace"
            @close="selectedPlaceId = null"
            @toggle-save="handleToggleSave"
            @focus-spot="handleFocusSpot"
            @edit-spot="handleOpenEdit"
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

      <!-- Add / Edit Place Modal -->
      <MapPlaceFormModal
        :is-open="isPlaceModalOpen"
        :coordinates="pendingPinCoords"
        :categories="categories"
        :initial-place="editingPlace"
        :is-submitting="isSubmitting"
        @close="handleClosePlaceModal"
        @submit="handleSubmitPlace"
      />
    </main>
  </div>
</template>
