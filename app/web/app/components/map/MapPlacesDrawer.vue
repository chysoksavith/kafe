<script setup lang="ts">
import type { CafeSpot, CategoryItem, SpotFilter } from '~/types/map';

defineProps<{
  isOpen: boolean;
  spots: CafeSpot[];
  categories: CategoryItem[];
  searchQuery: string;
  activeFilter: SpotFilter;
  selectedCategorySlug: string | null;
  selectedSpotId: string | null;
}>();

const emit = defineEmits<{
  close: [];
  'update:searchQuery': [value: string];
  selectFilter: [filter: SpotFilter];
  selectCategory: [slug: string | null];
  selectSpot: [spotId: string];
}>();

const { t } = useI18n();
const { getCategoryLabel, getCategoryIconClass } = useCategories();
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
      <!-- Search Bar + Filter Pills -->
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

        <!-- Filter Segmented Tabs -->
        <div class="grid grid-cols-3 gap-1 rounded-xl bg-base-200/80 p-1">
          <button
            type="button"
            class="flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs transition cursor-pointer"
            :class="
              activeFilter === 'all'
                ? 'bg-primary font-semibold text-primary-content shadow-xs'
                : 'font-medium text-base-content/65 hover:bg-base-100/60 hover:text-base-content'
            "
            @click="emit('selectFilter', 'all')"
          >
            <i class="fa-regular fa-compass text-[11px]" />
            <span>{{ t('map.allPlaces') }}</span>
          </button>
          <button
            type="button"
            class="flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs transition cursor-pointer"
            :class="
              activeFilter === 'nearby'
                ? 'bg-primary font-semibold text-primary-content shadow-xs'
                : 'font-medium text-base-content/65 hover:bg-base-100/60 hover:text-base-content'
            "
            @click="emit('selectFilter', 'nearby')"
          >
            <i class="fa-solid fa-location-dot text-[11px]" />
            <span>{{ t('map.nearby') }}</span>
          </button>
          <button
            type="button"
            class="flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs transition cursor-pointer"
            :class="
              activeFilter === 'saved'
                ? 'bg-primary font-semibold text-primary-content shadow-xs'
                : 'font-medium text-base-content/65 hover:bg-base-100/60 hover:text-base-content'
            "
            @click="emit('selectFilter', 'saved')"
          >
            <i class="fa-regular fa-bookmark text-[11px]" />
            <span>{{ t('common.saved') }}</span>
          </button>
        </div>

        <!-- Dynamic Category Filter Pills -->
        <div v-if="categories.length > 0" class="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            class="shrink-0 rounded-full border px-2.5 py-1 text-xs transition cursor-pointer"
            :class="
              selectedCategorySlug === null
                ? 'border-primary bg-primary/10 font-semibold text-primary'
                : 'border-base-300 bg-base-100 font-medium text-base-content/70 hover:bg-base-200/70'
            "
            @click="emit('selectCategory', null)"
          >
            {{ t('map.allCategories') }}
          </button>
          <button
            v-for="cat in categories"
            :key="cat.id"
            type="button"
            class="flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition cursor-pointer"
            :class="
              selectedCategorySlug === cat.slug
                ? 'border-primary bg-primary/10 font-semibold text-primary'
                : 'border-base-300 bg-base-100 font-medium text-base-content/70 hover:bg-base-200/70'
            "
            @click="emit('selectCategory', selectedCategorySlug === cat.slug ? null : cat.slug)"
          >
            <i
              v-if="getCategoryIconClass(cat.icon)"
              :class="getCategoryIconClass(cat.icon)"
              class="text-[11px]"
              :style="cat.color ? { color: cat.color } : undefined"
            />
            <span
              v-else-if="cat.color"
              class="h-2 w-2 rounded-full"
              :style="{ backgroundColor: cat.color }"
            />
            <span>{{ getCategoryLabel(cat) }}</span>
          </button>
        </div>

        <p class="text-xs font-medium text-base-content/55">
          {{ t('map.resultsCount', { count: spots.length }) }}
        </p>
      </div>

      <!-- Places List -->
      <div class="flex-1 overflow-y-auto p-3">
        <div
          v-if="spots.length === 0"
          class="flex h-full flex-col items-center justify-center gap-2 text-center text-base-content/50"
        >
          <i class="fa-solid fa-map-pin text-xl text-primary/40" />
          <p class="text-sm font-medium">{{ t('map.noPlacesYet') }}</p>
        </div>

        <div v-else class="flex flex-col gap-2">
          <button
            v-for="spot in spots"
            :key="spot.id"
            type="button"
            class="flex flex-col gap-1 rounded-xl border p-3 text-left transition cursor-pointer"
            :class="
              spot.id === selectedSpotId
                ? 'border-primary bg-primary/5'
                : 'border-base-300/70 bg-base-100 hover:border-base-300 hover:bg-base-200/40'
            "
            @click="emit('selectSpot', spot.id)"
          >
            <div class="flex items-start justify-between gap-2">
              <span class="text-sm font-semibold text-base-content">{{ spot.name }}</span>
              <i
                v-if="spot.saved"
                class="fa-solid fa-bookmark text-xs text-primary"
              />
            </div>
            <span class="text-xs text-base-content/60">{{ spot.neighborhood }}</span>
            <p v-if="spot.notes" class="line-clamp-2 text-xs text-base-content/75">
              {{ spot.notes }}
            </p>
          </button>
        </div>
      </div>
    </aside>
  </Transition>
</template>
