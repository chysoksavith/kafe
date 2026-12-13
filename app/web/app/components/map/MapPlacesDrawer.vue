<script setup lang="ts">
import type { Place, SpotFilter, UserUsage } from '~/types/map';

const NEARBY_RADIUS_OPTIONS = [1, 3, 5, 10] as const;

const props = defineProps<{
  isOpen: boolean;
  spots: Place[];
  searchQuery: string;
  selectedSpotId: string | null;
  activeFilter: SpotFilter;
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
}>();

const { t } = useI18n();
const { user } = useAuth();
const { categories, getCategoryLabel, getCategoryIconClass } = useCategories();
const { history, loadHistory, recordSearch, removeHistoryItem, clearHistory } = useSearchHistory();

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
      class="fixed inset-y-0 left-14 right-0 z-20 bg-black/25 backdrop-blur-[1px] sm:hidden"
      @click="emit('close')"
    />
  </Transition>

  <!-- GPU-Accelerated Overlay Drawer (never resizes the MapLibre canvas) -->
  <Transition
    enter-active-class="transition-[transform,opacity] duration-250 ease-out will-change-transform"
    enter-from-class="-translate-x-full opacity-0"
    enter-to-class="translate-x-0 opacity-100"
    leave-active-class="transition-[transform,opacity] duration-200 ease-in will-change-transform"
    leave-from-class="translate-x-0 opacity-100"
    leave-to-class="-translate-x-full opacity-0"
  >
    <aside
      v-if="isOpen"
      class="absolute inset-y-0 left-0 z-20 flex h-full w-full max-w-sm flex-col border-r border-base-300/80 bg-base-100 shadow-xl sm:w-80 md:w-92"
    >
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
            <span
              v-if="isLoading && spots.length > 0"
              class="loading loading-spinner loading-xs text-primary/60"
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

      <!-- Places List -->
      <div class="scrollbar-thin flex-1 overflow-y-auto overscroll-y-contain p-3">
        <div
          v-if="activeFilter === 'nearby' && !hasUserLocation"
          class="flex h-full flex-col items-center justify-center gap-3 px-4 text-center text-base-content/60"
        >
          <span
            v-if="isLocating"
            class="loading loading-spinner loading-md text-primary"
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
          class="flex h-full flex-col items-center justify-center gap-2 text-center text-base-content/50"
        >
          <i class="fa-solid fa-map-pin text-xl text-primary/40" />
          <p class="text-sm font-medium">{{ t('map.noPlacesYet') }}</p>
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
