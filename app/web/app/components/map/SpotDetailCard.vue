<script setup lang="ts">
import type { CategoryItem, Place } from '~/types/map';

const { t } = useI18n();
const { getCategoryIconClass } = useCategories();

const props = defineProps<{
  spot: Place;
  category?: CategoryItem | null;
}>();

const iconClass = computed(
  () => getCategoryIconClass(props.category?.icon) ?? 'fa-solid fa-location-dot',
);

const iconStyle = computed(() => {
  const color = props.category?.color?.trim();
  return color ? { backgroundColor: `${color}1a`, color } : undefined;
});

const emit = defineEmits<{
  close: [];
  toggleSave: [spotId: string];
  editSpot: [spot: Place];
  removeSpot: [spotId: string];
}>();
</script>

<template>
  <div
    class="w-72 max-w-[calc(100vw-3rem)] rounded-2xl border border-base-300/80 bg-base-100/95 p-3.5 shadow-xl shadow-black/15 backdrop-blur-md"
  >
    <div class="flex items-start justify-between gap-2">
      <div class="flex items-center gap-2.5">
        <span
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
          :style="iconStyle"
        >
          <i :class="iconClass" class="text-sm" />
        </span>
        <div>
          <div class="flex items-center gap-1.5">
            <h2 class="text-sm font-bold leading-snug text-base-content">{{ spot.name }}</h2>
            <span
              v-if="spot.visibility === 'PRIVATE'"
              class="badge badge-xs border-base-300 bg-base-200 text-[10px] font-semibold text-base-content/70"
            >
              {{ t('place.privateBadge') }}
            </span>
          </div>
          <p v-if="spot.neighborhood" class="text-xs text-base-content/60">
            {{ spot.neighborhood }}
          </p>
        </div>
      </div>

      <UiButton
        variant="ghost"
        size="xs"
        circle
        icon="fa-solid fa-xmark text-xs"
        class="text-base-content/50 hover:text-base-content"
        :aria-label="t('map.closeSpotDetails')"
        @click="emit('close')"
      />
    </div>

    <p v-if="spot.notes" class="mt-3 text-xs leading-relaxed text-base-content/80">
      {{ spot.notes }}
    </p>

    <div
      class="mt-2.5 flex items-center justify-between gap-2 text-[11px] font-medium text-base-content/50"
    >
      <span class="flex items-center gap-1.5 tabular-nums">
        <i class="fa-solid fa-map-pin text-[10px]" />
        {{ spot.coordinates[1].toFixed(5) }}, {{ spot.coordinates[0].toFixed(5) }}
      </span>
      <span class="truncate">{{ spot.author.name }}</span>
    </div>

    <div class="mt-3 flex items-center justify-between gap-2 border-t border-base-300/60 pt-2.5">
      <UiButton
        variant="ghost"
        size="xs"
        :icon="spot.saved ? 'fa-solid fa-bookmark text-[11px]' : 'fa-regular fa-bookmark text-[11px]'"
        :class="spot.saved ? 'bg-primary/10 text-primary' : 'text-base-content/70'"
        @click="emit('toggleSave', spot.id)"
      >
        {{ spot.saved ? t('common.saved') : t('common.save') }}
      </UiButton>

      <div v-if="spot.canEdit || spot.canDelete" class="flex items-center gap-1">
        <UiButton
          v-if="spot.canEdit"
          variant="ghost"
          size="xs"
          icon="fa-regular fa-pen-to-square text-[11px]"
          class="text-base-content/70"
          :aria-label="t('common.edit')"
          @click="emit('editSpot', spot)"
        />

        <UiButton
          v-if="spot.canDelete"
          variant="ghost"
          size="xs"
          icon="fa-regular fa-trash-can text-[11px]"
          class="text-error/80 hover:bg-error/10 hover:text-error"
          :aria-label="t('common.delete')"
          @click="emit('removeSpot', spot.id)"
        />
      </div>
    </div>
  </div>
</template>
