<script setup lang="ts">
import { DEFAULT_MAP_CENTER, DEFAULT_MAP_ZOOM, MAP_STYLE_OPTIONS } from '~/constants/mapStyles';
import type { LngLatTuple, MapStyleId } from '~/types/map';

const { t } = useI18n();

const {
  filteredSpots,
  searchQuery,
  selectedSpotId,
  userLocation,
} = useMapSpots();

const activeStyleId = ref<MapStyleId>('positron');
const mapZoom = ref(DEFAULT_MAP_ZOOM);
const mapBearing = ref(0);
const isLocating = ref(false);
const locationError = ref<string | null>(null);

const mapRef = ref<{
  zoomIn: () => void;
  zoomOut: () => void;
  resetNorth: () => void;
  flyTo: (center?: LngLatTuple, zoom?: number) => void;
} | null>(null);

/** Centers the map on the selected spot. */
function handleSelectSpot(spotId: string) {
  selectedSpotId.value = spotId;
  const target = filteredSpots.value.find((s) => s.id === spotId);
  if (target) {
    mapRef.value?.flyTo(target.coordinates, Math.max(mapZoom.value, 15));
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
  <div class="fixed inset-0 h-dvh w-full overflow-hidden bg-base-200">
    <!-- Full-screen Map Layer -->
    <main class="absolute inset-0 h-full w-full">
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
    </main>

    <!-- Clean Floating Header -->
    <header class="pointer-events-none fixed inset-x-0 top-0 z-20 p-3 sm:p-4">
      <div class="mx-auto flex max-w-6xl flex-col gap-2">
        <div
          class="pointer-events-auto flex items-center justify-between gap-2 rounded-2xl border border-base-300/80 bg-base-100/95 px-2.5 py-2 shadow-lg shadow-black/5 backdrop-blur-md sm:gap-3 sm:px-3.5"
        >
          <!-- Brand -->
          <NuxtLink
            to="/"
            class="flex shrink-0 items-center gap-2.5 rounded-xl px-1.5 py-1 transition hover:bg-base-200/60"
          >
            <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <i class="fa-solid fa-mug-hot text-sm" />
            </span>
            <span class="hidden text-base font-bold tracking-tight text-base-content sm:inline">{{ t('brand.name') }}</span>
          </NuxtLink>

          <!-- Search Input -->
          <div class="relative flex-1 md:max-w-md">
            <label
              class="input input-sm h-9 flex w-full items-center gap-2 rounded-xl border-base-300/60 bg-base-200/65 text-base-content transition focus-within:border-primary/50 focus-within:bg-base-100 focus-within:outline-none"
            >
              <i class="fa-solid fa-magnifying-glass text-xs text-base-content/50" />
              <input
                v-model="searchQuery"
                type="search"
                class="grow text-sm placeholder:text-base-content/45"
                :placeholder="t('map.searchPlaceholder')"
                :aria-label="t('map.searchAria')"
              />
              <UiButton
                v-if="searchQuery"
                variant="ghost"
                size="xs"
                circle
                icon="fa-solid fa-xmark text-xs"
                class="text-base-content/50 hover:text-base-content"
                :aria-label="t('common.clearSearch')"
                @click="searchQuery = ''"
              />
            </label>
          </div>

          <!-- Language & Account Menu -->
          <nav class="flex shrink-0 items-center gap-2" :aria-label="t('auth.accountNav')">
            <UiLanguageSwitcher />
            <AuthUserMenu />
          </nav>
        </div>

        <!-- Location Error Notice -->
        <div
          v-if="locationError"
          class="pointer-events-auto mx-auto flex items-center gap-2 rounded-full border border-error/30 bg-base-100/95 px-4 py-1.5 text-xs font-medium text-error shadow-md"
        >
          <i class="fa-solid fa-circle-exclamation" />
          <span>{{ locationError }}</span>
          <UiButton
            variant="ghost"
            size="xs"
            circle
            icon="fa-solid fa-xmark text-xs"
            class="opacity-70 hover:opacity-100"
            :aria-label="t('map.dismissLocationError')"
            @click="locationError = null"
          />
        </div>
      </div>
    </header>

    <!-- Bottom-Left: Map Layer Switcher -->
    <div class="pointer-events-none fixed bottom-6 left-4 z-10 sm:bottom-8 sm:left-6">
      <MapLayerSwitcher
        :styles="MAP_STYLE_OPTIONS"
        :active-style-id="activeStyleId"
        @select="activeStyleId = $event"
      />
    </div>

    <!-- Bottom-Right: Map Controls -->
    <div class="pointer-events-none fixed bottom-6 right-4 z-10 sm:bottom-8 sm:right-6">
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
  </div>
</template>
