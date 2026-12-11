<script setup lang="ts">
import type { CafeSpot } from '~/types/map'

const { t } = useI18n()

defineProps<{
  spot: CafeSpot
}>()

const emit = defineEmits<{
  close: []
  toggleSave: [spotId: string]
  focusSpot: [spot: CafeSpot]
  removeSpot: [spotId: string]
}>()
</script>

<template>
  <div
    class="pointer-events-auto w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-base-300/80 bg-base-100/95 p-4 shadow-xl shadow-black/10 backdrop-blur-md"
  >
    <div class="flex items-start justify-between gap-2">
      <div class="flex items-center gap-2.5">
        <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <i :class="spot.isCustom ? 'fa-solid fa-location-dot' : 'fa-solid fa-mug-hot'" class="text-sm" />
        </span>
        <div>
          <h2 class="text-sm font-bold leading-snug text-base-content">{{ spot.name }}</h2>
          <p class="text-xs text-base-content/60">{{ spot.neighborhood }}</p>
        </div>
      </div>

      <button
        type="button"
        class="btn btn-ghost btn-xs btn-circle text-base-content/50 hover:text-base-content"
        :aria-label="t('map.closeSpotDetails')"
        @click="emit('close')"
      >
        <i class="fa-solid fa-xmark text-xs" />
      </button>
    </div>

    <p class="mt-3 text-xs leading-relaxed text-base-content/80">
      {{ spot.notes }}
    </p>

    <div class="mt-2.5 flex items-center gap-1.5 text-[11px] font-medium tabular-nums text-base-content/50">
      <i class="fa-solid fa-map-pin text-[10px]" />
      <span>{{ spot.coordinates[1].toFixed(5) }}, {{ spot.coordinates[0].toFixed(5) }}</span>
    </div>

    <div class="mt-3.5 flex items-center justify-between gap-2 border-t border-base-300/60 pt-3">
      <div class="flex items-center gap-1.5">
        <button
          type="button"
          class="btn btn-xs gap-1.5 rounded-lg"
          :class="spot.saved ? 'bg-primary/10 text-primary border-primary/20' : 'btn-ghost text-base-content/70'"
          @click="emit('toggleSave', spot.id)"
        >
          <i :class="spot.saved ? 'fa-solid fa-bookmark' : 'fa-regular fa-bookmark'" class="text-[11px]" />
          {{ spot.saved ? t('common.saved') : t('common.save') }}
        </button>

        <button
          v-if="spot.isCustom"
          type="button"
          class="btn btn-ghost btn-xs gap-1 rounded-lg text-error/80 hover:bg-error/10 hover:text-error"
          @click="emit('removeSpot', spot.id)"
        >
          <i class="fa-regular fa-trash-can text-[11px]" />
          {{ t('common.remove') }}
        </button>
      </div>

      <button
        type="button"
        class="btn btn-primary btn-xs gap-1.5 rounded-lg"
        @click="emit('focusSpot', spot)"
      >
        <i class="fa-solid fa-location-arrow text-[10px]" />
        {{ t('map.center') }}
      </button>
    </div>
  </div>
</template>
