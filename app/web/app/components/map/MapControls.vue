<script setup lang="ts">
const { t } = useI18n();

defineProps<{
  bearing?: number
  zoom?: number
  isLocating?: boolean
}>()

const emit = defineEmits<{
  zoomIn: []
  zoomOut: []
  resetNorth: []
  locateMe: []
  resetView: []
}>()
</script>

<template>
  <div class="pointer-events-auto flex flex-col items-end gap-2">
    <!-- Locate Me Button -->
    <button
      type="button"
      class="btn btn-square btn-sm h-10 w-10 rounded-xl border border-base-300/80 bg-base-100/95 text-base-content shadow-lg shadow-black/5 backdrop-blur-md transition hover:border-primary/40 hover:bg-base-100 hover:text-primary"
      :title="t('map.myLocation')"
      :aria-label="t('map.locatePosition')"
      :disabled="isLocating"
      @click="emit('locateMe')"
    >
      <span v-if="isLocating" class="loading loading-spinner loading-xs text-primary" />
      <i v-else class="fa-solid fa-location-crosshairs text-sm" />
    </button>

    <!-- Redesigned Zoom + Compass + Home Dock -->
    <div
      class="flex flex-col overflow-hidden rounded-2xl border border-base-300/80 bg-base-100/95 shadow-lg shadow-black/5 backdrop-blur-md"
    >
      <button
        type="button"
        class="flex h-10 w-10 items-center justify-center text-base-content/80 transition hover:bg-base-200/80 hover:text-base-content active:scale-95"
        :title="t('map.zoomIn')"
        :aria-label="t('map.zoomIn')"
        @click="emit('zoomIn')"
      >
        <i class="fa-solid fa-plus text-xs" />
      </button>

      <div class="mx-2 h-px bg-base-300/70" />

      <button
        type="button"
        class="flex h-10 w-10 items-center justify-center text-base-content/80 transition hover:bg-base-200/80 hover:text-base-content active:scale-95"
        :title="t('map.zoomOut')"
        :aria-label="t('map.zoomOut')"
        @click="emit('zoomOut')"
      >
        <i class="fa-solid fa-minus text-xs" />
      </button>

      <div class="mx-2 h-px bg-base-300/70" />

      <button
        type="button"
        class="flex h-10 w-10 items-center justify-center text-base-content/80 transition hover:bg-base-200/80 hover:text-primary active:scale-95"
        :title="t('map.resetBearing')"
        :aria-label="t('map.resetBearing')"
        @click="emit('resetNorth')"
      >
        <i
          class="fa-regular fa-compass text-sm transition-transform duration-150"
          :style="{ transform: `rotate(${-(bearing ?? 0)}deg)` }"
        />
      </button>

      <div class="mx-2 h-px bg-base-300/70" />

      <button
        type="button"
        class="flex h-10 w-10 items-center justify-center text-base-content/80 transition hover:bg-base-200/80 hover:text-primary active:scale-95"
        :title="t('map.resetDefaultView')"
        :aria-label="t('map.resetDefaultView')"
        @click="emit('resetView')"
      >
        <i class="fa-solid fa-house text-xs" />
      </button>
    </div>

    <!-- Subtle Zoom Level Pill -->
    <div
      v-if="zoom !== undefined"
      class="rounded-lg border border-base-300/70 bg-base-100/90 px-2 py-0.5 text-[11px] font-medium tabular-nums text-base-content/60 shadow-xs backdrop-blur-md"
    >
      {{ t('map.zoomLabel', { zoom: zoom.toFixed(1) }) }}
    </div>
  </div>
</template>
