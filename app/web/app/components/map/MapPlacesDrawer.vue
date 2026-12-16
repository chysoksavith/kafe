<script setup lang="ts">
import { getPlaceTagOption } from '~/constants/placeTags';
import type { Place, PlaceTagSlug, SpotFilter, UserUsage } from '~/types/map';

const NEARBY_RADIUS_OPTIONS = [1, 3, 5, 10] as const;

const props = defineProps<{
  isOpen: boolean;
  spots: Place[];
  searchQuery: string;
  selectedSpotId: string | null;
  activeFilter: SpotFilter;
  selectedCategorySlug?: string | null;
  selectedTags?: PlaceTagSlug[];
  nearbyRadiusKm: number;
  hasUserLocation: boolean;
  isLocating?: boolean;
  isLoading?: boolean;
  usage?: UserUsage | null;
}>();

const isLimitReached = computed(
  () =>
    Boolean(
      props.usage &&
        props.usage.maxPlaces !== null &&
        props.usage.usedPlaces >= props.usage.maxPlaces,
    ),
);

const emit = defineEmits<{
  close: [];
  'update:searchQuery': [value: string];
  'update:nearbyRadiusKm': [value: number];
  retryLocation: [];
  selectSpot: [spotId: string];
  clearCategory: [];
  toggleTag: [slug: PlaceTagSlug];
  clearFilters: [];
  openCollection: [collectionId: string];
  closeCollection: [];
}>();

const { t } = useI18n();
const { user } = useAuth();
const toast = useToast();
const { categories, getCategoryLabel, getCategoryIconClass } = useCategories();
const { history, loadHistory, recordSearch, removeHistoryItem, clearHistory } = useSearchHistory();
const {
  collections,
  activeCollection,
  isLoading: isCollectionsLoading,
  loadCollections,
  createCollection,
  updateCollection,
  deleteCollection,
  copyCollectionLink,
} = useCollections();

const isCreatingCollection = ref(false);
const newCollectionName = ref('');
const newCollectionDescription = ref('');
const newCollectionPublic = ref(false);
const isSubmittingCollection = ref(false);

watch(
  [() => props.isOpen, () => props.activeFilter, () => user.value?.id],
  ([open, filter]) => {
    if (open && filter === 'collections' && !activeCollection.value) {
      void loadCollections();
    }
  },
  { immediate: true },
);

/** Creates a new collection from the inline drawer form. */
async function handleCreateCollection() {
  const name = newCollectionName.value.trim();
  if (!name || isSubmittingCollection.value) {
    return;
  }
  isSubmittingCollection.value = true;
  try {
    const created = await createCollection({
      name,
      description: newCollectionDescription.value.trim() || undefined,
      visibility: newCollectionPublic.value ? 'PUBLIC' : 'PRIVATE',
    });
    newCollectionName.value = '';
    newCollectionDescription.value = '';
    newCollectionPublic.value = false;
    isCreatingCollection.value = false;
    toast.success(t('collection.createdToast'));
    emit('openCollection', created.id);
  } catch {
    toast.error(t('place.toast.saveFailed'));
  } finally {
    isSubmittingCollection.value = false;
  }
}

/** Toggles visibility of the active collection between PUBLIC and PRIVATE. */
async function handleToggleCollectionVisibility() {
  if (!activeCollection.value?.isOwner) {
    return;
  }
  const nextVisibility = activeCollection.value.visibility === 'PUBLIC' ? 'PRIVATE' : 'PUBLIC';
  try {
    await updateCollection(activeCollection.value.id, { visibility: nextVisibility });
    toast.success(t('collection.updatedToast'));
  } catch {
    toast.error(t('place.toast.saveFailed'));
  }
}

/** Copies the shareable deep link for the active collection. */
async function handleCopyCollectionLink() {
  if (!activeCollection.value) {
    return;
  }
  try {
    const copied = await copyCollectionLink(activeCollection.value.id);
    if (copied) {
      toast.success(t('place.share.linkCopied'));
    } else {
      toast.error(t('place.share.copyFailed'));
    }
  } catch {
    toast.error(t('place.share.copyFailed'));
  }
}

/** Deletes the active collection after user confirmation. */
async function handleDeleteActiveCollection() {
  if (!activeCollection.value?.isOwner) {
    return;
  }
  if (!window.confirm(t('collection.deleteConfirm'))) {
    return;
  }
  try {
    await deleteCollection(activeCollection.value.id);
    toast.success(t('collection.deletedToast'));
    emit('closeCollection');
  } catch {
    toast.error(t('place.toast.deleteFailed'));
  }
}

const isSearchFocused = ref(false);

watch(
  [() => props.isOpen, () => user.value?.id],
  ([open]) => {
    if (open) {
      void loadHistory();
    }
  },
  { immediate: true },
);

/** Applies a saved search query from history. */
function handleSelectHistory(query: string) {
  emit('update:searchQuery', query);
  isSearchFocused.value = false;
  void recordSearch(query);
}

/** Records the current search term when pressing Enter. */
function handleSearchEnter() {
  if (props.searchQuery.trim()) {
    void recordSearch(props.searchQuery);
  }
  isSearchFocused.value = false;
}

/** Selects a place card and saves active search query to history. */
function handleSelectSpotCard(spotId: string) {
  if (props.searchQuery.trim()) {
    void recordSearch(props.searchQuery);
  }
  emit('selectSpot', spotId);
}

const categoryBySlug = computed(() => {
  const map = new Map<string, (typeof categories.value)[number]>();
  for (const cat of categories.value) {
    map.set(cat.slug, cat);
  }
  return map;
});

/** Returns the category metadata for a place card. */
function getSpotCategory(slug: string) {
  return categoryBySlug.value.get(slug) ?? null;
}

const activeCategory = computed(() =>
  props.selectedCategorySlug ? getSpotCategory(props.selectedCategorySlug) : null,
);

const hasCategoryOrTagFilters = computed(
  () => Boolean(props.selectedCategorySlug) || (props.selectedTags?.length ?? 0) > 0,
);

const hasAnyFilter = computed(
  () => Boolean(props.searchQuery.trim()) || hasCategoryOrTagFilters.value,
);

const isMobileViewport = ref(false);

/** Syncs mobile viewport state so bottom-sheet drag styles apply only below sm breakpoint. */
function syncViewportMode() {
  if (import.meta.client) {
    isMobileViewport.value = window.innerWidth < 640;
  }
}

onMounted(() => {
  syncViewportMode();
  window.addEventListener('resize', syncViewportMode, { passive: true });
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', syncViewportMode);
});

const {
  sheetStyle: mobileSheetStyle,
  onHandlePointerDown,
  onHandlePointerMove,
  onHandlePointerUp,
} = useBottomSheet({
  isOpen: toRef(props, 'isOpen'),
  snapPoints: ref([42, 72, 86]),
  initialSnap: 1,
  onClose: () => emit('close'),
});

/** Formats a kilometer distance into meters or kilometers for display. */
function formatDistance(distanceKm: number): string {
  if (distanceKm < 1) {
    return t('map.distanceMeters', { distance: Math.round(distanceKm * 1000) });
  }
  return t('map.distanceKm', { distance: distanceKm.toFixed(1) });
}
</script>

<template>
  <!-- Mobile Backdrop -->
  <Transition
    enter-active-class="transition-opacity duration-200 ease-out"
    enter-from-class="opacity-0"
    enter-to-class="opacity-100"
    leave-active-class="transition-opacity duration-150 ease-in"
    leave-from-class="opacity-100"
    leave-to-class="opacity-0"
  >
    <div
      v-if="isOpen"
      class="fixed inset-0 bottom-16 z-20 bg-black/25 backdrop-blur-[1px] sm:hidden"
      @click="emit('close')"
    />
  </Transition>

  <!-- GPU-Accelerated Overlay Drawer (resizable bottom sheet on mobile, left panel on desktop) -->
  <Transition name="kafe-drawer">
    <aside
      v-if="isOpen"
      class="fixed inset-x-0 bottom-16 z-30 flex w-full flex-col overflow-hidden rounded-t-3xl border-t border-base-300/80 bg-base-100 shadow-2xl will-change-transform sm:absolute sm:inset-y-0 sm:right-auto sm:bottom-0 sm:left-0 sm:h-full sm:w-80 sm:rounded-none sm:border-t-0 sm:border-r sm:shadow-xl md:w-92"
      :style="isMobileViewport ? mobileSheetStyle : undefined"
    >
      <!-- Mobile Draggable Grab Handle -->
      <div
        class="flex shrink-0 touch-none select-none items-center justify-center py-3 cursor-grab active:cursor-grabbing sm:hidden"
        @pointerdown="onHandlePointerDown"
        @pointermove="onHandlePointerMove"
        @pointerup="onHandlePointerUp"
        @pointercancel="onHandlePointerUp"
      >
        <span class="h-1.5 w-11 rounded-full bg-base-300" />
      </div>
      <!-- Search Bar -->
      <div class="flex flex-col gap-3 border-b border-base-200 p-3.5">
        <div class="flex items-center gap-2">
          <label
            class="input input-sm h-9 flex w-full items-center gap-2 rounded-xl border-base-300/80 bg-base-200/60 text-base-content focus-within:border-primary/50 focus-within:bg-base-100 focus-within:outline-none"
          >
            <i class="fa-solid fa-magnifying-glass text-xs text-base-content/50" />
            <input
              :value="searchQuery"
              type="text"
              class="grow text-sm placeholder:text-base-content/45"
              :placeholder="t('map.searchPlaceholder')"
              :aria-label="t('map.searchAria')"
              @focus="isSearchFocused = true"
              @blur="isSearchFocused = false"
              @keydown.enter.prevent="handleSearchEnter"
              @input="emit('update:searchQuery', ($event.target as HTMLInputElement).value)"
            />
            <UiButton
              v-if="searchQuery"
              variant="ghost"
              size="xs"
              circle
              icon="fa-solid fa-xmark text-xs"
              class="text-base-content/50 hover:text-base-content"
              :aria-label="t('common.clearSearch')"
              @click="emit('update:searchQuery', '')"
            />
          </label>

          <UiButton
            variant="ghost"
            size="sm"
            circle
            icon="fa-solid fa-angles-left text-xs"
            class="shrink-0 text-base-content/60"
            :aria-label="t('map.collapsePanel')"
            @click="emit('close')"
          />
        </div>

        <!-- Recent Search History -->
        <div
          v-if="isSearchFocused && !searchQuery.trim() && history.length > 0"
          class="rounded-xl border border-base-300/70 bg-base-200/40 p-2"
        >
          <div class="mb-1 flex items-center justify-between px-1">
            <span class="text-[11px] font-semibold text-base-content/55">
              {{ t('map.recentSearches') }}
            </span>
            <button
              type="button"
              class="text-[11px] font-medium text-base-content/50 hover:text-primary cursor-pointer"
              @mousedown.prevent="clearHistory"
            >
              {{ t('map.clearHistory') }}
            </button>
          </div>
          <div class="flex flex-col gap-0.5">
            <div
              v-for="item in history"
              :key="item.id"
              class="flex items-center justify-between gap-1 rounded-lg px-1.5 py-1 hover:bg-base-100"
            >
              <button
                type="button"
                class="flex min-w-0 flex-1 items-center gap-2 text-left text-xs text-base-content/80 cursor-pointer"
                @mousedown.prevent="handleSelectHistory(item.query)"
              >
                <i class="fa-solid fa-clock-rotate-left shrink-0 text-[10px] text-base-content/40" />
                <span class="truncate">{{ item.query }}</span>
              </button>
              <button
                type="button"
                class="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-base-content/40 hover:bg-base-200 hover:text-base-content cursor-pointer"
                :aria-label="t('common.delete')"
                @mousedown.prevent="removeHistoryItem(item.id)"
              >
                <i class="fa-solid fa-xmark text-[10px]" />
              </button>
            </div>
          </div>
        </div>

        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5">
            <p class="text-xs font-medium text-base-content/55">
              {{ t('map.resultsCount', { count: spots.length }) }}
            </p>
            <UiLogoLoader
              v-if="isLoading && spots.length > 0"
              size="xs"
            />
          </div>
          <span
            v-if="usage"
            class="rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums"
            :class="
              isLimitReached
                ? 'bg-warning/15 text-warning-content'
                : 'bg-base-200 text-base-content/70'
            "
          >
            {{
              usage.maxPlaces === null
                ? t('place.quota.unlimited', { used: usage.usedPlaces })
                : t('place.quota.usedOfMax', { used: usage.usedPlaces, max: usage.maxPlaces })
            }}
          </span>
        </div>

        <!-- Active Category & Tag Filter Chips -->
        <div
          v-if="hasCategoryOrTagFilters"
          class="flex flex-wrap items-center gap-1.5"
        >
          <button
            v-if="activeCategory"
            type="button"
            class="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary transition hover:bg-primary/15 cursor-pointer"
            @click="emit('clearCategory')"
          >
            <i
              v-if="getCategoryIconClass(activeCategory.icon)"
              :class="getCategoryIconClass(activeCategory.icon)"
              class="text-[10px]"
              :style="activeCategory.color ? { color: activeCategory.color } : undefined"
            />
            <span>{{ getCategoryLabel(activeCategory) }}</span>
            <i class="fa-solid fa-xmark text-[10px] opacity-70" />
          </button>

          <template v-for="slug in selectedTags" :key="slug">
            <button
              v-if="getPlaceTagOption(slug)"
              type="button"
              class="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary transition hover:bg-primary/15 cursor-pointer"
              @click="emit('toggleTag', slug)"
            >
              <i :class="getPlaceTagOption(slug)!.icon" class="text-[10px]" />
              <span>{{ t(getPlaceTagOption(slug)!.labelKey) }}</span>
              <i class="fa-solid fa-xmark text-[10px] opacity-70" />
            </button>
          </template>

          <button
            type="button"
            class="ml-auto text-[11px] font-medium text-base-content/55 transition hover:text-error cursor-pointer"
            @click="emit('clearFilters')"
          >
            {{ t('common.reset') }}
          </button>
        </div>

        <!-- Nearby Radius Selector -->
        <div
          v-if="activeFilter === 'nearby'"
          class="flex items-center justify-between gap-2 rounded-xl bg-base-200/60 px-2.5 py-1.5"
        >
          <span class="text-xs font-medium text-base-content/65">
            {{ t('map.nearbyRadius') }}
          </span>
          <div class="flex items-center gap-1">
            <button
              v-for="radius in NEARBY_RADIUS_OPTIONS"
              :key="radius"
              type="button"
              class="rounded-lg px-2 py-0.5 text-xs font-medium transition cursor-pointer"
              :class="
                nearbyRadiusKm === radius
                  ? 'bg-primary text-primary-content shadow-xs'
                  : 'text-base-content/70 hover:bg-base-100'
              "
              @click="emit('update:nearbyRadiusKm', radius)"
            >
              {{ t('map.distanceKm', { distance: radius }) }}
            </button>
          </div>
        </div>

        <p
          v-if="isLimitReached && usage?.maxPlaces !== null && usage?.maxPlaces !== undefined"
          class="rounded-xl border border-warning/40 bg-warning/10 px-2.5 py-1.5 text-[11px] leading-snug text-warning-content"
        >
          {{ t('place.quota.limitNotice', { limit: usage.maxPlaces, plan: usage.plan.name }) }}
        </p>
      </div>

      <!-- Active Collection Header -->
      <div
        v-if="activeFilter === 'collections' && activeCollection"
        class="flex flex-col gap-2 border-b border-base-200 bg-base-200/35 px-3.5 py-2.5"
      >
        <div class="flex items-center justify-between gap-2">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline cursor-pointer"
            @click="emit('closeCollection')"
          >
            <i class="fa-solid fa-arrow-left text-[10px]" />
            <span>{{ t('collection.backToLists') }}</span>
          </button>

          <div class="flex items-center gap-1">
            <UiButton
              v-if="activeCollection.isOwner"
              variant="ghost"
              size="xs"
              :icon="activeCollection.visibility === 'PUBLIC' ? 'fa-solid fa-globe text-[11px]' : 'fa-solid fa-lock text-[11px]'"
              class="text-base-content/75"
              @click="handleToggleCollectionVisibility"
            >
              {{
                activeCollection.visibility === 'PUBLIC'
                  ? t('collection.makePrivate')
                  : t('collection.makePublic')
              }}
            </UiButton>

            <UiButton
              variant="ghost"
              size="xs"
              circle
              icon="fa-solid fa-share-nodes text-xs"
              class="text-base-content/70"
              :title="t('place.share.copyLink')"
              :aria-label="t('place.share.copyLink')"
              @click="handleCopyCollectionLink"
            />

            <UiButton
              v-if="activeCollection.isOwner"
              variant="ghost"
              size="xs"
              circle
              icon="fa-regular fa-trash-can text-xs"
              class="text-error/80 hover:bg-error/10 hover:text-error"
              :aria-label="t('common.delete')"
              @click="handleDeleteActiveCollection"
            />
          </div>
        </div>

        <div>
          <div class="flex items-center gap-1.5">
            <h2 class="text-sm font-bold text-base-content">{{ activeCollection.name }}</h2>
            <span
              class="badge badge-xs border-base-300 bg-base-200 text-[10px] font-semibold text-base-content/70"
            >
              {{
                activeCollection.visibility === 'PUBLIC'
                  ? t('collection.publicBadge')
                  : t('place.privateBadge')
              }}
            </span>
          </div>
          <p v-if="activeCollection.description" class="mt-0.5 text-xs text-base-content/65">
            {{ activeCollection.description }}
          </p>
        </div>
      </div>

      <!-- Collections Overview List -->
      <div
        v-if="activeFilter === 'collections' && !activeCollection"
        class="scrollbar-thin flex-1 space-y-2.5 overflow-y-auto overscroll-y-contain p-3"
      >
        <div class="flex items-center justify-between">
          <h2 class="text-xs font-bold uppercase tracking-wide text-base-content/60">
            {{ t('collection.title') }}
          </h2>
          <UiButton
            v-if="user"
            variant="primary"
            size="sm"
            icon="fa-solid fa-plus text-xs"
            @click="isCreatingCollection = !isCreatingCollection"
          >
            {{ t('collection.newCollection') }}
          </UiButton>
        </div>

        <form
          v-if="isCreatingCollection"
          class="space-y-2.5 rounded-2xl border border-base-300/80 bg-base-200/40 p-3"
          @submit.prevent="handleCreateCollection"
        >
          <FormInput
            v-model="newCollectionName"
            size="sm"
            :placeholder="t('collection.namePlaceholder')"
            required
          />
          <FormInput
            v-model="newCollectionDescription"
            size="sm"
            :placeholder="t('collection.descriptionPlaceholder')"
          />
          <FormToggle
            v-model="newCollectionPublic"
            size="sm"
            :label="t('collection.publicToggle')"
          />
          <div class="flex justify-end gap-2 pt-0.5">
            <UiButton
              type="button"
              variant="ghost"
              size="sm"
              @click="isCreatingCollection = false"
            >
              {{ t('common.cancel') }}
            </UiButton>
            <UiButton
              type="submit"
              variant="primary"
              size="sm"
              :loading="isSubmittingCollection"
              :disabled="!newCollectionName.trim()"
            >
              {{ t('collection.createSubmit') }}
            </UiButton>
          </div>
        </form>

        <div v-if="isCollectionsLoading && collections.length === 0" class="flex justify-center py-8">
          <UiLogoLoader size="md" />
        </div>

        <div
          v-else-if="collections.length === 0"
          class="rounded-2xl border border-dashed border-base-300 p-6 text-center text-xs text-base-content/60"
        >
          {{ t('collection.empty') }}
        </div>

        <div v-else class="flex flex-col gap-2">
          <button
            v-for="col in collections"
            :key="col.id"
            type="button"
            class="group flex flex-col rounded-xl border border-base-300/70 bg-base-100 px-3.5 py-3 text-left transition-colors hover:border-base-content/25 hover:bg-base-200/35 cursor-pointer"
            @click="emit('openCollection', col.id)"
          >
            <div class="flex items-baseline justify-between gap-3">
              <span class="truncate text-[13.5px] font-semibold text-base-content">
                {{ col.name }}
              </span>
              <span class="shrink-0 text-xs font-medium tabular-nums text-base-content/50">
                {{ t('collection.spotCount', { count: col.placeCount }) }}
              </span>
            </div>
            <p
              v-if="col.description"
              class="mt-1 line-clamp-2 text-xs leading-relaxed text-base-content/60"
            >
              {{ col.description }}
            </p>
            <div class="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-base-content/50">
              <span class="truncate">{{ col.author.name }}</span>
              <span class="shrink-0">
                {{
                  col.visibility === 'PUBLIC'
                    ? t('collection.publicBadge')
                    : t('place.privateBadge')
                }}
              </span>
            </div>
          </button>
        </div>
      </div>

      <!-- Places List -->
      <div
        v-else
        class="scrollbar-thin flex-1 overflow-y-auto overscroll-y-contain p-3"
      >
        <div
          v-if="activeFilter === 'nearby' && !hasUserLocation"
          class="flex h-full flex-col items-center justify-center gap-3 px-4 text-center text-base-content/60"
        >
          <UiLogoLoader
            v-if="isLocating"
            size="md"
          />
          <i
            v-else
            class="fa-solid fa-location-crosshairs text-2xl text-primary/60"
          />
          <p class="text-sm font-medium">
            {{ isLocating ? t('map.locatingYou') : t('map.nearbyNeedsLocation') }}
          </p>
          <UiButton
            v-if="!isLocating"
            variant="primary"
            size="sm"
            icon="fa-solid fa-location-crosshairs text-xs"
            @click="emit('retryLocation')"
          >
            {{ t('map.retryLocation') }}
          </UiButton>
        </div>

        <div v-else-if="isLoading && spots.length === 0" class="flex flex-col gap-2.5" aria-busy="true">
          <div
            v-for="n in 4"
            :key="n"
            class="flex items-stretch gap-3 rounded-2xl border border-base-300/70 bg-base-100 p-2.5"
          >
            <div class="flex min-w-0 flex-1 flex-col gap-2">
              <div class="flex items-center justify-between gap-2">
                <div class="skeleton h-4 w-16 rounded-md" />
                <div class="skeleton h-3.5 w-10 rounded-md" />
              </div>
              <div class="skeleton h-4 w-3/4 rounded-md" />
              <div class="skeleton h-3 w-1/2 rounded-md" />
              <div class="skeleton h-3 w-full rounded-md" />
            </div>
            <div class="skeleton h-20 w-20 shrink-0 self-center rounded-xl" />
          </div>
        </div>

        <div
          v-else-if="spots.length === 0"
          class="flex h-full flex-col items-center justify-center gap-2.5 px-4 text-center text-base-content/55"
        >
          <i
            :class="
              hasAnyFilter
                ? 'fa-solid fa-filter-circle-xmark text-xl text-primary/45'
                : 'fa-solid fa-map-pin text-xl text-primary/40'
            "
          />
          <p class="text-sm font-medium">
            {{ hasAnyFilter ? t('map.noMatchingPlaces') : t('map.noPlacesYet') }}
          </p>
          <UiButton
            v-if="hasAnyFilter"
            variant="outline"
            size="xs"
            icon="fa-solid fa-rotate-left text-[10px]"
            @click="emit('clearFilters')"
          >
            {{ t('map.clearFilters') }}
          </UiButton>
        </div>

        <div v-else class="flex flex-col gap-2.5">
          <button
            v-for="spot in spots"
            :key="spot.id"
            type="button"
            class="group flex items-stretch gap-3 rounded-2xl border p-2.5 text-left transition cursor-pointer"
            :class="
              spot.id === selectedSpotId
                ? 'border-primary bg-primary/5 shadow-sm'
                : 'border-base-300/70 bg-base-100 hover:border-base-300 hover:bg-base-200/40 hover:shadow-xs'
            "
            @click="handleSelectSpotCard(spot.id)"
          >
            <!-- Left: Details -->
            <div class="flex min-w-0 flex-1 flex-col gap-1">
              <div class="flex items-center justify-between gap-1.5">
                <div class="flex min-w-0 items-center gap-1.5">
                  <span
                    v-if="getSpotCategory(spot.categorySlug)"
                    class="inline-flex max-w-full items-center gap-1 truncate rounded-md bg-base-200/80 px-1.5 py-0.5 text-[11px] font-medium text-base-content/75"
                  >
                    <i
                      v-if="getCategoryIconClass(getSpotCategory(spot.categorySlug)?.icon)"
                      :class="getCategoryIconClass(getSpotCategory(spot.categorySlug)?.icon)"
                      class="text-[10px]"
                      :style="
                        getSpotCategory(spot.categorySlug)?.color
                          ? { color: getSpotCategory(spot.categorySlug)?.color ?? undefined }
                          : undefined
                      "
                    />
                    <span class="truncate">
                      {{ getCategoryLabel(getSpotCategory(spot.categorySlug)!) }}
                    </span>
                  </span>
                  <span
                    v-if="spot.visibility === 'PRIVATE'"
                    class="shrink-0 rounded-md border border-base-300 bg-base-200 px-1.5 py-0.5 text-[10px] font-semibold text-base-content/70"
                  >
                    {{ t('place.privateBadge') }}
                  </span>
                </div>

                <div class="flex shrink-0 items-center gap-1.5">
                  <span
                    v-if="spot.distanceKm !== undefined"
                    class="rounded-md bg-primary/10 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-primary"
                  >
                    {{ formatDistance(spot.distanceKm) }}
                  </span>
                  <i
                    v-if="spot.saved"
                    class="fa-solid fa-bookmark text-xs text-primary"
                  />
                </div>
              </div>

              <h3 class="truncate text-sm font-bold leading-snug text-base-content">
                {{ spot.name }}
              </h3>

              <p
                v-if="spot.neighborhood"
                class="flex items-center gap-1 truncate text-xs text-base-content/60"
              >
                <i class="fa-solid fa-location-dot shrink-0 text-[10px] text-base-content/45" />
                <span class="truncate">{{ spot.neighborhood }}</span>
              </p>

              <p
                v-if="spot.notes"
                class="line-clamp-2 text-xs leading-relaxed text-base-content/65"
              >
                {{ spot.notes }}
              </p>

              <div v-if="spot.tags?.length" class="mt-0.5 flex flex-wrap items-center gap-1">
                <template v-for="slug in spot.tags.slice(0, 3)" :key="slug">
                  <span
                    v-if="getPlaceTagOption(slug)"
                    class="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium"
                    :class="
                      selectedTags?.includes(slug)
                        ? 'bg-primary/12 text-primary font-semibold'
                        : 'bg-base-200/80 text-base-content/65'
                    "
                  >
                    <i :class="getPlaceTagOption(slug)!.icon" class="text-[9px]" />
                    <span>{{ t(getPlaceTagOption(slug)!.labelKey) }}</span>
                  </span>
                </template>
                <span
                  v-if="spot.tags.length > 3"
                  class="rounded-full bg-base-200/80 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-base-content/55"
                >
                  +{{ spot.tags.length - 3 }}
                </span>
              </div>
            </div>

            <!-- Right: Thumbnail or Category Placeholder -->
            <div
              class="relative h-20 w-20 shrink-0 self-center overflow-hidden rounded-xl border border-base-300/70 bg-base-200/70"
            >
              <template v-if="spot.images?.length">
                <img
                  :src="spot.images[0]!.url"
                  :alt="spot.images[0]!.altText ?? spot.name"
                  class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <span
                  v-if="spot.images.length > 1"
                  class="absolute right-1 bottom-1 rounded-md bg-black/65 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white"
                >
                  +{{ spot.images.length - 1 }}
                </span>
              </template>
              <div
                v-else
                class="flex h-full w-full items-center justify-center text-base-content/35"
                :style="
                  getSpotCategory(spot.categorySlug)?.color
                    ? {
                        backgroundColor: `${getSpotCategory(spot.categorySlug)!.color}16`,
                        color: getSpotCategory(spot.categorySlug)!.color ?? undefined,
                      }
                    : undefined
                "
              >
                <i
                  :class="
                    getCategoryIconClass(getSpotCategory(spot.categorySlug)?.icon) ??
                    'fa-solid fa-location-dot'
                  "
                  class="text-xl opacity-80"
                />
              </div>
            </div>
          </button>
        </div>
      </div>
    </aside>
  </Transition>
</template>
