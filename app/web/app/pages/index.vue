<script setup lang="ts">
import { DEFAULT_MAP_CENTER, DEFAULT_MAP_ZOOM, MAP_STYLE_OPTIONS } from '~/constants/mapStyles';
import type {
  CreatePlacePayload,
  LngLatTuple,
  MapBbox,
  MapStyleId,
  Place,
  PlaceTagSlug,
  SpotFilter,
  UpdatePlacePayload,
} from '~/types/map';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const { user } = useAuth();
const toast = useToast();

const {
  places,
  filteredPlaces,
  searchQuery,
  activeFilter,
  selectedCategorySlug,
  selectedTags,
  selectedPlaceId,
  selectedPlace,
  userLocation,
  nearbyRadiusKm,
  viewportBbox,
  isLoading,
  isSubmitting,
  loadPlaces,
  getPlaceById,
  scheduleReload,
  createPlace,
  updatePlace,
  deletePlace,
} = usePlaces();

const { toggleSave } = useSavedPlaces(places);
const { reorderPlaceImages } = useAttachments();
const { usage, isPlaceLimitReached, fetchUsage, clearUsage } = useUsage();
const {
  activeCollection,
  openCollection,
  clearActiveCollection,
} = useCollections();

const displayedSpots = computed(() => {
  if (activeFilter.value === 'collections' && activeCollection.value) {
    const query = searchQuery.value.trim().toLowerCase();
    return activeCollection.value.places.filter((place) => {
      if (selectedCategorySlug.value && place.categorySlug !== selectedCategorySlug.value) {
        return false;
      }
      if (
        selectedTags.value.length > 0 &&
        !selectedTags.value.every((tag) => place.tags?.includes(tag))
      ) {
        return false;
      }
      if (!query) {
        return true;
      }
      return (
        place.name.toLowerCase().includes(query) ||
        place.neighborhood.toLowerCase().includes(query) ||
        place.notes.toLowerCase().includes(query)
      );
    });
  }
  return filteredPlaces.value;
});

const effectiveSelectedPlace = computed(() => {
  const fromDisplayed = displayedSpots.value.find((spot) => spot.id === selectedPlaceId.value);
  if (fromDisplayed) {
    return fromDisplayed;
  }
  if (activeFilter.value === 'collections' && activeCollection.value) {
    return null;
  }
  return selectedPlace.value;
});

const { categories, loadCategories } = useCategories();

onMounted(() => {
  void loadCategories();
});

watch(
  () => user.value?.id,
  (userId) => {
    if (userId) {
      void fetchUsage();
    } else {
      clearUsage();
    }
  },
  { immediate: true },
);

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

const selectedPlaceCategory = computed(() => {
  const spot = effectiveSelectedPlace.value;
  if (!spot) {
    return null;
  }
  return (
    categories.value.find(
      (cat) => cat.id === spot.categoryId || cat.slug === spot.categorySlug,
    ) ?? null
  );
});

const mapRef = ref<{
  zoomIn: () => void;
  zoomOut: () => void;
  resetNorth: () => void;
  flyTo: (center?: LngLatTuple, zoom?: number) => void;
} | null>(null);
const isMapReady = ref(false);

const pendingFlyToCoords = ref<LngLatTuple | null>(null);

watch(mapRef, (instance) => {
  if (instance && pendingFlyToCoords.value) {
    instance.flyTo(pendingFlyToCoords.value, Math.max(mapZoom.value, 15));
    pendingFlyToCoords.value = null;
  }
});

/** Opens a deep-linked place from /?spot=<id> or shows a 404 notice if private/removed. */
async function openDeepLinkSpot(spotId: string) {
  try {
    const place = await getPlaceById(spotId);
    selectedPlaceId.value = place.id;
    if (mapRef.value) {
      mapRef.value.flyTo(place.coordinates, Math.max(mapZoom.value, 15));
    } else {
      pendingFlyToCoords.value = place.coordinates;
    }
  } catch {
    toast.warning(t('place.share.spotNotFound'));
    const nextQuery = { ...route.query };
    delete nextQuery.spot;
    void router.replace({ query: nextQuery });
  }
}

/** Opens a deep-linked collection from /?collection=<id> or shows a 404 notice if private/removed. */
async function handleOpenCollection(collectionId: string) {
  try {
    const detail = await openCollection(collectionId);
    activeFilter.value = 'collections';
    isPanelOpen.value = true;
    const firstPlace = detail.places[0];
    if (firstPlace) {
      if (mapRef.value) {
        mapRef.value.flyTo(firstPlace.coordinates, Math.max(mapZoom.value, 14));
      } else {
        pendingFlyToCoords.value = firstPlace.coordinates;
      }
    }
  } catch {
    toast.warning(t('collection.notFound'));
    const nextQuery = { ...route.query };
    delete nextQuery.collection;
    void router.replace({ query: nextQuery });
  }
}

watch(
  () => route.query.collection,
  (collectionParam) => {
    if (typeof collectionParam === 'string' && collectionParam.trim()) {
      void handleOpenCollection(collectionParam.trim());
    }
  },
  { immediate: true },
);

watch(
  () => route.query.spot,
  (spotParam) => {
    if (typeof spotParam === 'string' && spotParam.trim()) {
      void openDeepLinkSpot(spotParam.trim());
    }
  },
  { immediate: true },
);

watch(searchQuery, () => {
  if (activeFilter.value !== 'collections' || !activeCollection.value) {
    scheduleReload(300);
  }
});

watch([selectedCategorySlug, selectedTags], () => {
  if (activeFilter.value !== 'collections' || !activeCollection.value) {
    void loadPlaces();
  }
}, { deep: true });

watch(activeFilter, (nextFilter) => {
  if (nextFilter !== 'collections') {
    clearActiveCollection();
    void loadPlaces();
  }
});

watch(nearbyRadiusKm, () => {
  if (activeFilter.value === 'nearby' && userLocation.value) {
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

  if (isPlaceLimitReached.value && usage.value?.maxPlaces !== null && usage.value?.maxPlaces !== undefined) {
    toast.warning(t('place.toast.limitReached', { limit: usage.value.maxPlaces }));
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

/** Submits a new or edited place to the API, including image ordering. */
async function handleSubmitPlace(payload: CreatePlacePayload | UpdatePlacePayload) {
  try {
    if (editingPlace.value) {
      const { orderedAttachmentIds, ...updateBody } = payload as UpdatePlacePayload;
      let updated = await updatePlace(editingPlace.value.id, updateBody);

      const currentOrder = updated.images.map((img) => img.attachmentId);
      if (
        orderedAttachmentIds &&
        orderedAttachmentIds.length === currentOrder.length &&
        orderedAttachmentIds.some((id, idx) => id !== currentOrder[idx])
      ) {
        updated = await reorderPlaceImages(updated.id, orderedAttachmentIds);
        places.value = places.value.map((item) => (item.id === updated.id ? updated : item));
      }

      toast.success(t('place.toast.updated'));
    } else {
      const created = await createPlace(payload as CreatePlacePayload);
      mapRef.value?.flyTo(created.coordinates, Math.max(mapZoom.value, 15));
      toast.success(t('place.toast.created'));
      void fetchUsage();
    }
    handleClosePlaceModal();
  } catch (err) {
    const errorData = (err as { data?: { code?: string; details?: { limit?: number } } })?.data;
    if (errorData?.code === 'PLACE_LIMIT_REACHED') {
      void fetchUsage();
      toast.warning(
        t('place.toast.limitReached', {
          limit: errorData.details?.limit ?? usage.value?.maxPlaces ?? 100,
        }),
      );
      return;
    }
    if (errorData?.code === 'ATTACHMENT_LIMIT_REACHED') {
      toast.warning(
        t('place.images.limitReached', {
          limit: errorData.details?.limit ?? usage.value?.maxAttachmentsPerPlace ?? 2,
        }),
      );
      return;
    }
    toast.error(t('place.toast.saveFailed'));
  }
}

/** Centers the map on the selected place and smoothly hands off to the spot sheet on mobile. */
function handleSelectSpot(spotId: string) {
  const target = displayedSpots.value.find((s) => s.id === spotId);
  if (target) {
    mapRef.value?.flyTo(target.coordinates, Math.max(mapZoom.value, 15));
  }

  const isMobile = import.meta.client && window.innerWidth < 640;
  if (isMobile && isPanelOpen.value) {
    clearPanelTransitionTimer();
    isPanelOpen.value = false;
    panelTransitionTimer = setTimeout(() => {
      panelTransitionTimer = null;
      selectedPlaceId.value = spotId;
    }, 215);
    return;
  }

  selectedPlaceId.value = spotId;
}

/** Toggles the saved state of a spot via the API with optimistic UI rollback. */
async function handleToggleSave(spotId: string) {
  if (!user.value) {
    toast.warning(t('place.signInToSave'));
    void navigateTo('/login');
    return;
  }

  try {
    await toggleSave(spotId);
  } catch {
    toast.error(t('place.toast.bookmarkFailed'));
  }
}

/** Deletes a place via the API. */
async function handleRemoveSpot(spotId: string) {
  try {
    await deletePlace(spotId);
    toast.success(t('place.toast.deleted'));
    void fetchUsage();
  } catch {
    toast.error(t('place.toast.deleteFailed'));
  }
}

/** Toggles a tag slug in the active map filter list. */
function toggleTagFilter(slug: PlaceTagSlug) {
  if (selectedTags.value.includes(slug)) {
    selectedTags.value = selectedTags.value.filter((tag) => tag !== slug);
  } else {
    selectedTags.value = [...selectedTags.value, slug];
  }
}

/** Clears active category and tag filters without touching the search query. */
function clearCategoryAndTags() {
  selectedCategorySlug.value = null;
  selectedTags.value = [];
}

/** Clears search, category, and tag filters together from the drawer. */
function clearAllFilters() {
  searchQuery.value = '';
  selectedCategorySlug.value = null;
  selectedTags.value = [];
}

let panelTransitionTimer: ReturnType<typeof setTimeout> | null = null;

/** Cancels any pending mobile sheet handoff timer. */
function clearPanelTransitionTimer() {
  if (panelTransitionTimer) {
    clearTimeout(panelTransitionTimer);
    panelTransitionTimer = null;
  }
}

/** Toggles the places panel, smoothly closing any open mobile spot sheet first. */
function handleTogglePanel() {
  clearPanelTransitionTimer();
  const isMobile = import.meta.client && window.innerWidth < 640;

  if (isPanelOpen.value) {
    isPanelOpen.value = false;
    return;
  }

  if (isMobile && selectedPlaceId.value) {
    selectedPlaceId.value = null;
    panelTransitionTimer = setTimeout(() => {
      panelTransitionTimer = null;
      isPanelOpen.value = true;
    }, 215);
    return;
  }

  isPanelOpen.value = true;
}

/** Closes the places panel and spot sheet when the mobile More sheet opens. */
function handleOpenMobileMenu() {
  clearPanelTransitionTimer();
  isPanelOpen.value = false;
  selectedPlaceId.value = null;
}

/** Switches the active filter with a smooth close-then-open sheet transition on mobile. */
function selectFilter(filter: SpotFilter) {
  if ((filter === 'saved' || filter === 'mine' || filter === 'shared') && !user.value) {
    toast.warning(
      filter === 'saved'
        ? t('place.signInToSave')
        : filter === 'shared'
          ? t('place.signInToViewShared')
          : t('place.signInToViewMyPins'),
    );
    void navigateTo('/login');
    return;
  }

  clearPanelTransitionTimer();

  const isMobile = import.meta.client && window.innerWidth < 640;
  const shouldOpenPanel = filter !== 'all';
  const wasPanelOpen = isPanelOpen.value;
  const hadMobileSpotOpen = isMobile && Boolean(selectedPlaceId.value);

  if (filter === 'all') {
    activeFilter.value = 'all';
    isPanelOpen.value = false;
    if (isMobile) {
      selectedPlaceId.value = null;
    }
    return;
  }

  // Smoothly close current mobile sheet before opening the newly selected one
  if (isMobile && (hadMobileSpotOpen || (wasPanelOpen && activeFilter.value !== filter))) {
    selectedPlaceId.value = null;
    isPanelOpen.value = false;
    panelTransitionTimer = setTimeout(() => {
      panelTransitionTimer = null;
      activeFilter.value = filter;
      isPanelOpen.value = shouldOpenPanel;
      if (filter === 'nearby' && !userLocation.value) {
        handleLocateMe();
      }
    }, 215);
    return;
  }

  if (isMobile) {
    selectedPlaceId.value = null;
  }
  activeFilter.value = filter;
  isPanelOpen.value = shouldOpenPanel;
  if (filter === 'nearby' && !userLocation.value) {
    handleLocateMe();
  }
}

onBeforeUnmount(clearPanelTransitionTimer);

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
    <!-- Left Icon Sidebar Rail (Desktop) / Bottom Nav Bar (Mobile) -->
    <MapSidebarRail
      :active-filter="activeFilter"
      :is-panel-open="isPanelOpen"
      :is-drop-pin-mode="isDropPinMode"
      :saved-count="savedCount"
      @toggle-panel="handleTogglePanel"
      @toggle-drop-pin="handleToggleDropPin"
      @select-filter="selectFilter"
      @open-mobile-menu="handleOpenMobileMenu"
    />

    <!-- Full-Bleed Map Area (No Header) -->
    <main class="relative flex-1 h-full min-w-0 overflow-hidden">
      <!-- Collapsible Places & Search Drawer (overlay inside main so MapLibre never resizes) -->
      <MapPlacesDrawer
        :is-open="isPanelOpen"
        :spots="displayedSpots"
        :search-query="searchQuery"
        :selected-spot-id="selectedPlaceId"
        :active-filter="activeFilter"
        :selected-category-slug="selectedCategorySlug"
        :selected-tags="selectedTags"
        :nearby-radius-km="nearbyRadiusKm"
        :has-user-location="Boolean(userLocation)"
        :is-locating="isLocating"
        :is-loading="isLoading"
        :usage="usage"
        @close="isPanelOpen = false"
        @update:search-query="searchQuery = $event"
        @update:nearby-radius-km="nearbyRadiusKm = $event"
        @retry-location="handleLocateMe"
        @select-spot="handleSelectSpot"
        @clear-category="selectedCategorySlug = null"
        @toggle-tag="toggleTagFilter"
        @clear-filters="clearAllFilters"
        @open-collection="handleOpenCollection"
        @close-collection="clearActiveCollection"
      />

      <!-- Floating Top Category Filter Bar -->
      <MapCategoryBar
        :categories="categories"
        :selected-category-slug="selectedCategorySlug"
        :selected-tags="selectedTags"
        :is-panel-open="isPanelOpen"
        @select-category="selectedCategorySlug = $event"
        @toggle-tag="toggleTagFilter"
        @clear-tags="selectedTags = []"
        @clear-filters="clearCategoryAndTags"
      />

      <ClientOnly>
        <MapView
          ref="mapRef"
          :spots="displayedSpots"
          :categories="categories"
          :selected-spot-id="selectedPlaceId"
          :style-id="activeStyleId"
          :is-drop-pin-mode="isDropPinMode"
          :user-location="userLocation"
          @loaded="isMapReady = true"
          @select-spot="handleSelectSpot"
          @close-popup="selectedPlaceId = null"
          @drop-pin="handleDropPin"
          @update:zoom="mapZoom = $event"
          @update:bearing="mapBearing = $event"
          @update:bounds="handleBoundsChange"
        >
          <template #popup="{ spot }">
            <MapSpotDetailCard
              :spot="spot"
              :category="selectedPlaceCategory"
              :selected-tags="selectedTags"
              @close="selectedPlaceId = null"
              @toggle-save="handleToggleSave"
              @toggle-tag="toggleTagFilter"
              @edit-spot="handleOpenEdit"
              @remove-spot="handleRemoveSpot"
            />
          </template>
        </MapView>
        <template #fallback>
          <div
            class="relative flex h-full w-full items-center justify-center overflow-hidden bg-base-200/75"
          >
            <!-- Subtle Map Grid Backdrop -->
            <div
              class="pointer-events-none absolute inset-0 opacity-45"
              style="
                background-image:
                  linear-gradient(to right, rgb(0 0 0 / 0.05) 1px, transparent 1px),
                  linear-gradient(to bottom, rgb(0 0 0 / 0.05) 1px, transparent 1px);
                background-size: 48px 48px;
              "
            />

            <!-- Ambient Skeleton Pin Markers -->
            <span
              class="skeleton absolute top-1/4 left-1/4 h-7 w-7 rounded-full opacity-60"
            />
            <span
              class="skeleton absolute top-1/3 right-1/4 h-6 w-6 rounded-full opacity-50"
            />
            <span
              class="skeleton absolute bottom-1/3 left-1/3 h-6 w-6 rounded-full opacity-50"
            />

            <!-- Centered Loading Indicator -->
            <div class="relative z-10 flex flex-col items-center gap-3">
              <div class="relative flex h-11 w-11 items-center justify-center">
                <span
                  class="absolute inline-flex h-full w-full animate-ping rounded-2xl bg-primary/20"
                />
                <span
                  class="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-base-100/90 shadow-sm ring-1 ring-base-300/70"
                >
                  <img
                    src="/images/favicon.ico"
                    :alt="t('brand.name')"
                    class="h-7 w-7 rounded-lg object-contain"
                  />
                </span>
              </div>
              <span class="text-sm font-semibold text-base-content">{{ t('map.loadingMap') }}</span>
              <progress class="progress progress-primary h-1 w-32" />
            </div>
          </div>
        </template>
      </ClientOnly>

      <!-- Initial Map Loading Overlay (stays visible until MapLibre finishes loading) -->
      <Transition
        leave-active-class="transition-opacity duration-300 ease-out"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0"
      >
        <div
          v-if="!isMapReady"
          class="absolute inset-0 z-30 flex h-full w-full items-center justify-center overflow-hidden bg-base-200/85 backdrop-blur-xs"
        >
          <div
            class="pointer-events-none absolute inset-0 opacity-45"
            style="
              background-image:
                linear-gradient(to right, rgb(0 0 0 / 0.05) 1px, transparent 1px),
                linear-gradient(to bottom, rgb(0 0 0 / 0.05) 1px, transparent 1px);
              background-size: 48px 48px;
            "
          />
          <span class="skeleton absolute top-1/4 left-1/4 h-7 w-7 rounded-full opacity-60" />
          <span class="skeleton absolute top-1/3 right-1/4 h-6 w-6 rounded-full opacity-50" />
          <span class="skeleton absolute bottom-1/3 left-1/3 h-6 w-6 rounded-full opacity-50" />
          <div class="relative z-10 flex flex-col items-center gap-3">
            <div class="relative flex h-11 w-11 items-center justify-center">
              <span class="absolute inline-flex h-full w-full animate-ping rounded-2xl bg-primary/20" />
              <span class="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-base-100/90 shadow-sm ring-1 ring-base-300/70">
                <img
                  src="/images/favicon.ico"
                  :alt="t('brand.name')"
                  class="h-7 w-7 rounded-lg object-contain"
                />
              </span>
            </div>
            <span class="text-sm font-semibold text-base-content">{{ t('map.loadingMap') }}</span>
            <progress class="progress progress-primary h-1 w-32" />
          </div>
        </div>
      </Transition>

      <!-- Drop Pin Mode Banner -->
      <div
        v-if="isDropPinMode"
        class="pointer-events-auto absolute top-18 left-1/2 z-20 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2.5 rounded-full border border-primary/30 bg-base-100/95 px-4 py-1.5 text-xs font-semibold text-primary shadow-md backdrop-blur-md"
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
        class="pointer-events-auto absolute top-18 left-1/2 z-20 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2 rounded-full border border-error/30 bg-base-100/95 px-4 py-1.5 text-xs font-medium text-error shadow-md"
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

      <!-- Bottom-Left: Map Layer Switcher -->
      <div
        class="pointer-events-none absolute bottom-20 left-3 z-10 transition-transform duration-250 ease-out sm:bottom-8 sm:left-6"
        :class="isPanelOpen ? 'sm:translate-x-80 md:translate-x-92' : 'translate-x-0'"
      >
        <MapLayerSwitcher
          :styles="MAP_STYLE_OPTIONS"
          :active-style-id="activeStyleId"
          @select="activeStyleId = $event"
        />
      </div>

      <!-- Bottom-Right: Map Controls -->
      <div class="pointer-events-none absolute right-3 bottom-20 z-10 sm:right-6 sm:bottom-8">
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

      <!-- Mobile Resizable Spot Detail Bottom Sheet (< sm) -->
      <UiBottomSheet
        :is-open="Boolean(effectiveSelectedPlace)"
        :snap-points="[40, 68, 86]"
        :initial-snap="0"
        :show-backdrop="false"
        z-index-class="z-30"
        @close="selectedPlaceId = null"
      >
        <div
          v-if="effectiveSelectedPlace"
          class="scrollbar-thin flex-1 overflow-y-auto overscroll-y-contain"
        >
          <MapSpotDetailCard
            :spot="effectiveSelectedPlace"
            :category="selectedPlaceCategory"
            :selected-tags="selectedTags"
            sheet-mode
            @close="selectedPlaceId = null"
            @toggle-save="handleToggleSave"
            @toggle-tag="toggleTagFilter"
            @edit-spot="handleOpenEdit"
            @remove-spot="handleRemoveSpot"
          />
        </div>
      </UiBottomSheet>

      <!-- Add / Edit Place Modal -->
      <MapPlaceFormModal
        :is-open="isPlaceModalOpen"
        :coordinates="pendingPinCoords"
        :categories="categories"
        :initial-place="editingPlace"
        :is-submitting="isSubmitting"
        :usage="usage"
        @close="handleClosePlaceModal"
        @submit="handleSubmitPlace"
      />
    </main>
  </div>
</template>
