<script setup lang="ts">
import { getPlaceTagOption } from '~/constants/placeTags';
import type { CategoryItem, CollectionSummary, Place, PlaceTagSlug } from '~/types/map';

const { t } = useI18n();
const { user } = useAuth();
const toast = useToast();
const { getCategoryIconClass } = useCategories();
const { copyPlaceLink } = usePlaceShare();
const {
  loadCollections,
  createCollection,
  addPlaceToCollection,
  removePlaceFromCollection,
} = useCollections();

const props = defineProps<{
  spot: Place;
  category?: CategoryItem | null;
  selectedTags?: PlaceTagSlug[];
  sheetMode?: boolean;
}>();

const activeImageIndex = ref(0);
const isListMenuOpen = ref(false);
const isListsLoading = ref(false);
const spotCollections = ref<CollectionSummary[]>([]);
const newListName = ref('');
const isCreatingList = ref(false);

watch(
  () => props.spot.id,
  () => {
    activeImageIndex.value = 0;
    isListMenuOpen.value = false;
  },
);

/** Toggles the inline collection picker and loads the user's collections for this spot. */
async function toggleListMenu() {
  if (!user.value) {
    toast.info(t('collection.signInToSave'));
    return;
  }
  isListMenuOpen.value = !isListMenuOpen.value;
  if (!isListMenuOpen.value) {
    return;
  }
  isListsLoading.value = true;
  try {
    spotCollections.value = await loadCollections({ mine: true, placeId: props.spot.id });
  } catch {
    toast.error(t('place.toast.loadFailed'));
  } finally {
    isListsLoading.value = false;
  }
}

/** Toggles membership of the current spot in one of the user's collections. */
async function handleToggleCollection(collection: CollectionSummary) {
  const previous = Boolean(collection.containsPlace);
  collection.containsPlace = !previous;
  collection.placeCount = Math.max(0, collection.placeCount + (previous ? -1 : 1));
  try {
    if (previous) {
      await removePlaceFromCollection(collection.id, props.spot.id);
      toast.success(t('collection.removedToast', { name: collection.name }));
    } else {
      await addPlaceToCollection(collection.id, props.spot.id);
      toast.success(t('collection.addedToast', { name: collection.name }));
    }
  } catch {
    collection.containsPlace = previous;
    collection.placeCount = Math.max(0, collection.placeCount + (previous ? 1 : -1));
    toast.error(t('place.toast.saveFailed'));
  }
}

/** Creates a new collection and immediately adds the current spot to it. */
async function handleQuickCreateCollection() {
  const name = newListName.value.trim();
  if (!name || isCreatingList.value) {
    return;
  }
  isCreatingList.value = true;
  try {
    const created = await createCollection({ name, visibility: 'PRIVATE' });
    await addPlaceToCollection(created.id, props.spot.id);
    spotCollections.value = [{ ...created, placeCount: 1, containsPlace: true }, ...spotCollections.value];
    newListName.value = '';
    toast.success(t('collection.addedToast', { name: created.name }));
  } catch {
    toast.error(t('place.toast.saveFailed'));
  } finally {
    isCreatingList.value = false;
  }
}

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
  toggleTag: [slug: PlaceTagSlug];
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
    :class="
      sheetMode
        ? 'w-full px-4 pt-0.5 pb-4'
        : 'w-80 max-w-[calc(100vw-3rem)] rounded-2xl border border-base-300/80 bg-base-100/95 p-3.5 shadow-xl shadow-black/15 backdrop-blur-md'
    "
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

    <div v-if="spot.tags?.length" class="mt-2.5 flex flex-wrap gap-1">
      <template v-for="slug in spot.tags" :key="slug">
        <button
          v-if="getPlaceTagOption(slug)"
          type="button"
          :aria-pressed="selectedTags?.includes(slug)"
          class="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition cursor-pointer"
          :class="
            selectedTags?.includes(slug)
              ? 'border-primary bg-primary/15 text-primary'
              : 'border-base-300/80 bg-base-200/70 text-base-content/80 hover:border-primary/40 hover:bg-primary/5'
          "
          @click="emit('toggleTag', slug)"
        >
          <i :class="getPlaceTagOption(slug)!.icon" class="text-[10px] text-primary" />
          <span>{{ t(getPlaceTagOption(slug)!.labelKey) }}</span>
        </button>
      </template>
    </div>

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
          icon="fa-solid fa-layer-group text-xs"
          :class="isListMenuOpen ? 'bg-primary/10 text-primary' : 'text-base-content/70'"
          :title="t('collection.addToList')"
          :aria-label="t('collection.addToList')"
          @click="toggleListMenu"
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

    <div
      v-if="isListMenuOpen"
      class="mt-2.5 overflow-hidden rounded-xl border border-base-300/80 bg-base-100 shadow-xs"
    >
      <div class="flex items-center justify-between border-b border-base-200 bg-base-200/45 px-2.5 py-1.5">
        <span class="flex items-center gap-1.5 text-[11px] font-semibold text-base-content/75">
          <i class="fa-solid fa-layer-group text-[10px] text-primary" />
          {{ t('collection.title') }}
        </span>
        <UiLogoLoader v-if="isListsLoading" size="xs" />
        <UiButton
          v-else
          variant="ghost"
          size="xs"
          circle
          icon="fa-solid fa-xmark text-[10px]"
          class="h-5 min-h-5 w-5 text-base-content/45 hover:text-base-content"
          :aria-label="t('common.close')"
          @click="isListMenuOpen = false"
        />
      </div>

      <div
        v-if="!isListsLoading && spotCollections.length > 0"
        class="max-h-36 divide-y divide-base-200/70 overflow-y-auto"
      >
        <button
          v-for="col in spotCollections"
          :key="col.id"
          type="button"
          class="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs transition hover:bg-base-200/50 cursor-pointer"
          :class="col.containsPlace ? 'bg-primary/5' : ''"
          @click="handleToggleCollection(col)"
        >
          <span class="flex min-w-0 items-center gap-2">
            <i
              class="shrink-0 text-[11px]"
              :class="col.containsPlace ? 'fa-solid fa-folder-open text-primary' : 'fa-regular fa-folder text-base-content/45'"
            />
            <span class="truncate font-medium text-base-content">{{ col.name }}</span>
          </span>
          <span class="flex shrink-0 items-center gap-1.5">
            <span class="text-[10px] tabular-nums text-base-content/45">
              {{ col.placeCount }}
            </span>
            <i
              class="text-xs"
              :class="col.containsPlace ? 'fa-solid fa-circle-check text-primary' : 'fa-regular fa-circle text-base-content/25'"
            />
          </span>
        </button>
      </div>

      <p
        v-else-if="!isListsLoading"
        class="px-3 py-2.5 text-center text-[11px] text-base-content/55"
      >
        {{ t('collection.empty') }}
      </p>

      <form
        class="flex items-center gap-1.5 border-t border-base-200 bg-base-200/30 p-2"
        @submit.prevent="handleQuickCreateCollection"
      >
        <div class="min-w-0 flex-1 [&_.fieldset]:py-0">
          <FormInput
            v-model="newListName"
            size="sm"
            input-class="h-8 min-h-8 text-xs"
            :placeholder="t('collection.namePlaceholder')"
          />
        </div>
        <UiButton
          type="submit"
          variant="primary"
          size="sm"
          class="h-8 min-h-8 shrink-0 whitespace-nowrap"
          :loading="isCreatingList"
          :disabled="!newListName.trim()"
        >
          {{ t('common.add') }}
        </UiButton>
      </form>
    </div>
  </div>
</template>
