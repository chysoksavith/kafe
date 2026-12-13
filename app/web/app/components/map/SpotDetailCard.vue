<script setup lang="ts">
import type { CategoryItem, Place } from '~/types/map';

const { t } = useI18n();
const toast = useToast();
const { getCategoryIconClass } = useCategories();
const { copyPlaceLink } = usePlaceShare();

const props = defineProps<{
  spot: Place;
  category?: CategoryItem | null;
}>();

const activeImageIndex = ref(0);

watch(
  () => props.spot.id,
  () => {
    activeImageIndex.value = 0;
  },
);

const spotImages = computed(() => props.spot.images ?? []);
const currentImage = computed(() => spotImages.value[activeImageIndex.value] ?? spotImages.value[0] ?? null);

const directionsUrl = computed(() => {
  const [lng, lat] = props.spot.coordinates;
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
});

/** Advances or rewinds the active photo in the spot gallery. */
function stepImage(delta: number) {
  const total = spotImages.value.length;
  if (total <= 1) {
    return;
  }
  activeImageIndex.value = (activeImageIndex.value + delta + total) % total;
}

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

/** Copies the deep link for the current place to the clipboard. */
async function handleCopyLink() {
  try {
    const copied = await copyPlaceLink(props.spot.id);
    if (copied) {
      toast.success(t('place.share.linkCopied'));
    } else {
      toast.error(t('place.share.copyFailed'));
    }
  } catch {
    toast.error(t('place.share.copyFailed'));
  }
}
</script>

<template>
  <div
    class="w-80 max-w-[calc(100vw-3rem)] rounded-2xl border border-base-300/80 bg-base-100/95 p-3.5 shadow-xl shadow-black/15 backdrop-blur-md"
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

    <div
      v-if="currentImage"
      class="relative mt-2.5 h-36 w-full overflow-hidden rounded-xl border border-base-300/70 bg-base-200"
    >
      <img
        :src="currentImage.url"
        :alt="currentImage.altText ?? spot.name"
        class="h-full w-full object-cover"
      />
      <template v-if="spotImages.length > 1">
        <UiButton
          variant="ghost"
          size="xs"
          circle
          icon="fa-solid fa-chevron-left text-[10px]"
          class="absolute top-1/2 left-1.5 h-6 min-h-6 w-6 -translate-y-1/2 bg-base-100/85 text-base-content shadow"
          :aria-label="t('place.images.previousPhoto')"
          @click="stepImage(-1)"
        />
        <UiButton
          variant="ghost"
          size="xs"
          circle
          icon="fa-solid fa-chevron-right text-[10px]"
          class="absolute top-1/2 right-1.5 h-6 min-h-6 w-6 -translate-y-1/2 bg-base-100/85 text-base-content shadow"
          :aria-label="t('place.images.nextPhoto')"
          @click="stepImage(1)"
        />
        <span
          class="absolute right-1.5 bottom-1.5 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-white"
        >
          {{ activeImageIndex + 1 }} / {{ spotImages.length }}
        </span>
      </template>
    </div>

    <p v-if="spot.notes" class="mt-3 text-xs leading-relaxed text-base-content/80">
      {{ spot.notes }}
    </p>

    <div class="mt-3 flex items-center justify-between gap-2 border-t border-base-300/60 pt-2.5">
      <div class="flex items-center gap-1">
        <a
          :href="directionsUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="btn btn-primary btn-xs gap-1.5"
          :aria-label="t('map.directions')"
        >
          <i class="fa-solid fa-diamond-turn-right text-[11px]" />
          <span>{{ t('map.directions') }}</span>
        </a>

        <UiButton
          variant="ghost"
          size="xs"
          circle
          :icon="spot.saved ? 'fa-solid fa-bookmark text-xs' : 'fa-regular fa-bookmark text-xs'"
          :class="spot.saved ? 'bg-primary/10 text-primary' : 'text-base-content/70'"
          :title="spot.saved ? t('common.saved') : t('common.save')"
          :aria-label="spot.saved ? t('common.saved') : t('common.save')"
          @click="emit('toggleSave', spot.id)"
        />

        <UiButton
          variant="ghost"
          size="xs"
          circle
          icon="fa-solid fa-share-nodes text-xs"
          class="text-base-content/70"
          :title="t('place.share.copyLink')"
          :aria-label="t('place.share.copyLink')"
          @click="handleCopyLink"
        />
      </div>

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
