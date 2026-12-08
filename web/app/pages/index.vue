<script setup lang="ts">
import { DEFAULT_MAP_CENTER, DEFAULT_MAP_ZOOM, MAP_STYLE_OPTIONS } from '~/constants/mapStyles'
import type { CafeSpot, LngLatTuple, MapStyleId } from '~/types/map'

const {
  filteredSpots,
  searchQuery,
  activeFilter,
  selectedSpotId,
  selectedSpot,
  userLocation,
  toggleSaved,
  addCustomSpot,
  removeCustomSpot,
} = useMapSpots()

const activeStyleId = ref<MapStyleId>('positron')
const isDropPinMode = ref(false)
const pendingPinCoords = ref<LngLatTuple | null>(null)
const pendingPinName = ref('')
const pendingPinNotes = ref('')

const mapZoom = ref(DEFAULT_MAP_ZOOM)
const mapBearing = ref(0)
const isLocating = ref(false)
const locationError = ref<string | null>(null)

const mapRef = ref<{
  zoomIn: () => void
  zoomOut: () => void
  resetNorth: () => void
  flyTo: (center?: LngLatTuple, zoom?: number) => void
} | null>(null)

const searchMatches = computed(() => {
  if (!searchQuery.value.trim()) return []
  return filteredSpots.value.slice(0, 5)
})

const handleSelectSpot = (spotId: string) => {
  selectedSpotId.value = spotId
  const target = filteredSpots.value.find((s) => s.id === spotId)
  if (target) {
    mapRef.value?.flyTo(target.coordinates, Math.max(mapZoom.value, 15))
  }
}

const handleFocusSpot = (spot: CafeSpot) => {
  mapRef.value?.flyTo(spot.coordinates, 16)
}

const handleDropPin = (coordinates: LngLatTuple) => {
  pendingPinCoords.value = coordinates
  pendingPinName.value = ''
  pendingPinNotes.value = ''
  isDropPinMode.value = false
}

const confirmDropPin = () => {
  if (!pendingPinCoords.value) return
  const spot = addCustomSpot({
    name: pendingPinName.value || 'Pinned Café',
    neighborhood: 'Custom Location',
    notes: pendingPinNotes.value || 'Pinned on map',
    coordinates: pendingPinCoords.value,
  })
  pendingPinCoords.value = null
  mapRef.value?.flyTo(spot.coordinates, Math.max(mapZoom.value, 15))
}

const cancelDropPin = () => {
  pendingPinCoords.value = null
  isDropPinMode.value = false
}

const handleLocateMe = () => {
  if (!import.meta.client || !('geolocation' in navigator)) {
    locationError.value = 'Geolocation is not supported by this browser.'
    return
  }

  isLocating.value = true
  locationError.value = null

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const coords: LngLatTuple = [pos.coords.longitude, pos.coords.latitude]
      userLocation.value = coords
      mapRef.value?.flyTo(coords, 15)
      isLocating.value = false
    },
    () => {
      locationError.value = 'Unable to access your location.'
      isLocating.value = false
    },
    { enableHighAccuracy: true, timeout: 8000 },
  )
}

const handleResetView = () => {
  selectedSpotId.value = null
  mapRef.value?.flyTo(DEFAULT_MAP_CENTER, DEFAULT_MAP_ZOOM)
}
</script>

<template>
  <div class="relative h-screen w-screen overflow-hidden bg-base-200">
    <!-- Full-screen Map Layer -->
    <main class="absolute inset-0 h-full w-full">
      <ClientOnly>
        <MapView
          ref="mapRef"
          :spots="filteredSpots"
          :selected-spot-id="selectedSpotId"
          :style-id="activeStyleId"
          :is-drop-pin-mode="isDropPinMode"
          :user-location="userLocation"
          @select-spot="handleSelectSpot"
          @drop-pin="handleDropPin"
          @update:zoom="mapZoom = $event"
          @update:bearing="mapBearing = $event"
        />
        <template #fallback>
          <div class="flex h-full w-full items-center justify-center bg-base-100">
            <div class="flex flex-col items-center gap-3 text-base-content/60">
              <span class="loading loading-spinner loading-md text-amber-600" />
              <span class="text-sm font-medium">Loading map…</span>
            </div>
          </div>
        </template>
      </ClientOnly>
    </main>

    <!-- Clean Floating Header -->
    <header class="pointer-events-none fixed inset-x-0 top-0 z-20 p-3 sm:p-4">
      <div class="mx-auto flex max-w-6xl flex-col gap-2">
        <div
          class="pointer-events-auto flex items-center justify-between gap-2.5 rounded-2xl border border-base-300/80 bg-base-100/95 px-3 py-2 shadow-lg shadow-black/5 backdrop-blur-md sm:gap-4 sm:px-4"
        >
          <!-- Brand -->
          <NuxtLink
            to="/"
            class="flex shrink-0 items-center gap-2.5 rounded-xl px-1 py-0.5 transition hover:opacity-85"
          >
            <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700 shadow-xs">
              <i class="fa-solid fa-mug-hot text-base" />
            </span>
            <span class="hidden text-lg font-bold tracking-tight text-base-content sm:inline">Kafe</span>
          </NuxtLink>

          <!-- Search Input + Results -->
          <div class="relative flex-1 md:max-w-md">
            <label
              class="input input-sm sm:input-md flex w-full items-center gap-2.5 rounded-xl border-transparent bg-base-200/75 text-base-content transition focus-within:border-amber-500/40 focus-within:bg-base-100 focus-within:outline-none"
            >
              <i class="fa-solid fa-magnifying-glass text-xs text-base-content/50" />
              <input
                v-model="searchQuery"
                type="search"
                class="grow text-sm placeholder:text-base-content/45"
                placeholder="Search cafés, neighborhoods…"
                aria-label="Search cafés"
              />
              <button
                v-if="searchQuery"
                type="button"
                class="btn btn-ghost btn-xs btn-circle text-base-content/50 hover:text-base-content"
                aria-label="Clear search"
                @click="searchQuery = ''"
              >
                <i class="fa-solid fa-xmark text-xs" />
              </button>
            </label>

            <!-- Search Suggestions Dropdown -->
            <div
              v-if="searchMatches.length > 0"
              class="absolute inset-x-0 top-full mt-2 overflow-hidden rounded-2xl border border-base-300/80 bg-base-100/95 p-1.5 shadow-xl shadow-black/10 backdrop-blur-md"
            >
              <button
                v-for="spot in searchMatches"
                :key="spot.id"
                type="button"
                class="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition hover:bg-base-200/70"
                @click="handleSelectSpot(spot.id)"
              >
                <div class="flex items-center gap-2.5">
                  <i class="fa-solid fa-mug-hot text-xs text-amber-600" />
                  <div>
                    <p class="text-xs font-semibold text-base-content">{{ spot.name }}</p>
                    <p class="text-[11px] text-base-content/55">{{ spot.neighborhood }}</p>
                  </div>
                </div>
                <i class="fa-solid fa-arrow-right text-[10px] text-base-content/40" />
              </button>
            </div>
          </div>

          <!-- Filters & Pin Action -->
          <nav class="flex shrink-0 items-center gap-1.5 sm:gap-2" aria-label="Map filters and actions">
            <div class="hidden items-center gap-1 rounded-xl bg-base-200/70 p-1 md:flex">
              <button
                type="button"
                class="btn btn-xs rounded-lg border-none font-medium"
                :class="activeFilter === 'all' ? 'bg-base-100 text-base-content shadow-xs' : 'btn-ghost text-base-content/70'"
                @click="activeFilter = 'all'"
              >
                All
              </button>
              <button
                type="button"
                class="btn btn-xs gap-1.5 rounded-lg border-none font-medium"
                :class="activeFilter === 'nearby' ? 'bg-base-100 text-base-content shadow-xs' : 'btn-ghost text-base-content/70'"
                @click="activeFilter = 'nearby'"
              >
                <i class="fa-solid fa-location-arrow text-[10px]" />
                Nearby
              </button>
              <button
                type="button"
                class="btn btn-xs gap-1.5 rounded-lg border-none font-medium"
                :class="activeFilter === 'saved' ? 'bg-base-100 text-base-content shadow-xs' : 'btn-ghost text-base-content/70'"
                @click="activeFilter = 'saved'"
              >
                <i class="fa-regular fa-bookmark text-[10px]" />
                Saved
              </button>
            </div>

            <button
              type="button"
              class="btn btn-sm gap-2 rounded-xl border-none shadow-xs transition"
              :class="
                isDropPinMode
                  ? 'bg-slate-900 text-white hover:bg-slate-800'
                  : 'bg-amber-600 text-white hover:bg-amber-700'
              "
              @click="isDropPinMode = !isDropPinMode"
            >
              <i :class="isDropPinMode ? 'fa-solid fa-xmark' : 'fa-solid fa-map-pin'" class="text-xs" />
              <span class="hidden sm:inline">{{ isDropPinMode ? 'Cancel Pin' : 'Pin Location' }}</span>
            </button>
          </nav>
        </div>

        <!-- Drop Pin Mode Banner -->
        <div
          v-if="isDropPinMode"
          class="pointer-events-auto mx-auto flex items-center gap-2 rounded-full border border-amber-300 bg-amber-50/95 px-4 py-1.5 text-xs font-medium text-amber-900 shadow-md backdrop-blur-md"
        >
          <i class="fa-solid fa-crosshairs text-amber-600" />
          <span>Click anywhere on the map to drop a pin</span>
        </div>

        <!-- Location Error Notice -->
        <div
          v-if="locationError"
          class="pointer-events-auto mx-auto flex items-center gap-2 rounded-full border border-error/30 bg-base-100/95 px-4 py-1.5 text-xs font-medium text-error shadow-md"
        >
          <i class="fa-solid fa-circle-exclamation" />
          <span>{{ locationError }}</span>
          <button type="button" class="ml-1 opacity-70 hover:opacity-100" @click="locationError = null">
            <i class="fa-solid fa-xmark" />
          </button>
        </div>
      </div>
    </header>

    <!-- Bottom-Left: Map Layer Switcher (Light, Streets, Bright, Satellite) -->
    <div class="pointer-events-none fixed bottom-6 left-4 z-10 sm:bottom-8 sm:left-6">
      <MapLayerSwitcher
        :styles="MAP_STYLE_OPTIONS"
        :active-style-id="activeStyleId"
        @select="activeStyleId = $event"
      />
    </div>

    <!-- Bottom-Center: Selected Spot Detail Card -->
    <div
      v-if="selectedSpot"
      class="pointer-events-none fixed inset-x-0 bottom-20 z-10 flex justify-center px-4 sm:bottom-8"
    >
      <MapSpotDetailCard
        :spot="selectedSpot"
        @close="selectedSpotId = null"
        @toggle-save="toggleSaved"
        @focus-spot="handleFocusSpot"
        @remove-spot="removeCustomSpot"
      />
    </div>

    <!-- Bottom-Right: Redesigned Map Controls -->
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

    <!-- Drop Pin Form Modal -->
    <div
      v-if="pendingPinCoords"
      class="fixed inset-0 z-30 flex items-center justify-center bg-black/25 p-4 backdrop-blur-xs"
    >
      <form
        class="w-full max-w-sm rounded-2xl border border-base-300 bg-base-100 p-5 shadow-2xl"
        @submit.prevent="confirmDropPin"
      >
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2.5">
            <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <i class="fa-solid fa-map-pin text-sm" />
            </span>
            <h3 class="text-base font-bold text-base-content">Save Pin Location</h3>
          </div>
          <button
            type="button"
            class="btn btn-ghost btn-xs btn-circle"
            aria-label="Cancel"
            @click="cancelDropPin"
          >
            <i class="fa-solid fa-xmark" />
          </button>
        </div>

        <p class="mt-2 text-xs tabular-nums text-base-content/55">
          {{ pendingPinCoords[1].toFixed(5) }}, {{ pendingPinCoords[0].toFixed(5) }}
        </p>

        <div class="mt-4 space-y-3">
          <label class="block">
            <span class="mb-1 block text-xs font-medium text-base-content/75">Spot Name</span>
            <input
              v-model="pendingPinName"
              type="text"
              class="input input-sm input-bordered w-full rounded-xl"
              placeholder="e.g. Corner Pour Over"
              autofocus
            />
          </label>

          <label class="block">
            <span class="mb-1 block text-xs font-medium text-base-content/75">Notes</span>
            <textarea
              v-model="pendingPinNotes"
              rows="2"
              class="textarea textarea-bordered w-full rounded-xl text-xs"
              placeholder="Great iced latte, quiet patio…"
            />
          </label>
        </div>

        <div class="mt-5 flex justify-end gap-2">
          <button type="button" class="btn btn-ghost btn-sm rounded-xl" @click="cancelDropPin">
            Cancel
          </button>
          <button
            type="submit"
            class="btn btn-sm gap-1.5 rounded-xl border-none bg-amber-600 text-white hover:bg-amber-700"
          >
            <i class="fa-solid fa-check text-xs" />
            Save Pin
          </button>
        </div>
      </form>
    </div>
  </div>
</template>
