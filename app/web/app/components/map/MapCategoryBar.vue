<script setup lang="ts">
import { PLACE_TAG_OPTIONS } from '~/constants/placeTags';
import type { CategoryItem, PlaceTagSlug } from '~/types/map';

const SCROLL_STEP_PX = 220;

const props = defineProps<{
  categories: CategoryItem[];
  selectedCategorySlug: string | null;
  selectedTags?: PlaceTagSlug[];
  isPanelOpen?: boolean;
}>();

const emit = defineEmits<{
  selectCategory: [slug: string | null];
  toggleTag: [slug: PlaceTagSlug];
  clearTags: [];
  clearFilters: [];
}>();

const { t } = useI18n();
const { getCategoryLabel, getCategoryIconClass } = useCategories();

const isTagsOpen = ref(false);
const categoryScrollRef = ref<HTMLElement | null>(null);
const canScrollLeft = ref(false);
const canScrollRight = ref(false);

const activeTagCount = computed(() => props.selectedTags?.length ?? 0);
const hasActiveFilters = computed(
  () => props.selectedCategorySlug !== null || activeTagCount.value > 0,
);

/** Recalculates left/right scroll arrow visibility from the rail's scroll bounds. */
function updateScrollButtons() {
  const el = categoryScrollRef.value;
  if (!el) {
    canScrollLeft.value = false;
    canScrollRight.value = false;
    return;
  }
  canScrollLeft.value = el.scrollLeft > 4;
  canScrollRight.value = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
}

/** Smoothly scrolls the category rail left (-1) or right (1). */
function scrollCategories(direction: -1 | 1) {
  const el = categoryScrollRef.value;
  if (!el) {
    return;
  }
  el.scrollBy({ left: direction * SCROLL_STEP_PX, behavior: 'smooth' });
}

let resizeObserver: ResizeObserver | null = null;

onMounted(() => {
  void nextTick(updateScrollButtons);
  if (typeof ResizeObserver !== 'undefined' && categoryScrollRef.value) {
    resizeObserver = new ResizeObserver(updateScrollButtons);
    resizeObserver.observe(categoryScrollRef.value);
  }
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
});

watch(
  [() => props.categories.length, () => props.isPanelOpen],
  () => {
    void nextTick(updateScrollButtons);
  },
);
</script>

<template>
  <div
    v-if="categories.length > 0"
    class="pointer-events-none absolute top-3 right-3 left-3 z-10 transition-[left] duration-250 ease-out sm:top-4 sm:right-6"
    :class="isPanelOpen ? 'sm:left-[21.5rem] md:left-[24.5rem]' : 'sm:left-6'"
  >
    <!-- Primary Row: Bounded Category Rail + Arrow Buttons + Pinned Filter Controls -->
    <div class="pointer-events-auto flex w-fit max-w-full items-center gap-2 py-1">
      <!-- Bounded Scrollable Category Rail -->
      <div
        class="relative flex min-w-0 max-w-[calc(100vw-6.5rem)] items-center"
        :class="
          isPanelOpen
            ? 'sm:max-w-md md:max-w-xl lg:max-w-2xl xl:max-w-3xl'
            : 'sm:max-w-lg md:max-w-2xl lg:max-w-3xl xl:max-w-4xl'
        "
      >
        <button
          v-if="canScrollLeft"
          type="button"
          class="mr-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-base-300/80 bg-base-100/95 text-base-content/75 shadow-sm backdrop-blur-md transition hover:border-primary/40 hover:bg-base-100 hover:text-primary cursor-pointer"
          :aria-label="t('map.scrollCategoriesLeft')"
          @click="scrollCategories(-1)"
        >
          <i class="fa-solid fa-chevron-left text-[11px]" />
        </button>

        <div
          ref="categoryScrollRef"
          class="scrollbar-none flex min-w-0 items-center gap-1.5 overflow-x-auto overscroll-x-contain scroll-smooth"
          @scroll.passive="updateScrollButtons"
        >
          <button
            type="button"
            :aria-pressed="selectedCategorySlug === null"
            class="shrink-0 rounded-xl border px-3.5 py-2 text-sm backdrop-blur-md transition cursor-pointer"
            :class="
              selectedCategorySlug === null
                ? 'border-primary bg-base-100 font-semibold text-primary shadow-md'
                : 'border-base-300/80 bg-base-100/95 font-medium text-base-content/80 shadow-sm hover:bg-base-100 hover:text-base-content'
            "
            @click="emit('selectCategory', null)"
          >
            {{ t('map.allCategories') }}
          </button>

          <button
            v-for="cat in categories"
            :key="cat.id"
            type="button"
            :aria-pressed="selectedCategorySlug === cat.slug"
            class="flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-sm backdrop-blur-md transition cursor-pointer"
            :class="
              selectedCategorySlug === cat.slug
                ? 'border-primary bg-base-100 font-semibold text-primary shadow-md'
                : 'border-base-300/80 bg-base-100/95 font-medium text-base-content/80 shadow-sm hover:bg-base-100 hover:text-base-content'
            "
            @click="emit('selectCategory', selectedCategorySlug === cat.slug ? null : cat.slug)"
          >
            <i
              v-if="getCategoryIconClass(cat.icon)"
              :class="getCategoryIconClass(cat.icon)"
              class="text-xs"
              :style="cat.color ? { color: cat.color } : undefined"
            />
            <span
              v-else-if="cat.color"
              class="h-2.5 w-2.5 rounded-full"
              :style="{ backgroundColor: cat.color }"
            />
            <span>{{ getCategoryLabel(cat) }}</span>
          </button>
        </div>

        <button
          v-if="canScrollRight"
          type="button"
          class="ml-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-base-300/80 bg-base-100/95 text-base-content/75 shadow-sm backdrop-blur-md transition hover:border-primary/40 hover:bg-base-100 hover:text-primary cursor-pointer"
          :aria-label="t('map.scrollCategoriesRight')"
          @click="scrollCategories(1)"
        >
          <i class="fa-solid fa-chevron-right text-[11px]" />
        </button>
      </div>

      <!-- Pinned Collapsible Tag Filters Toggle -->
      <button
        type="button"
        :aria-expanded="isTagsOpen"
        :aria-label="t('map.toggleTagFilters')"
        class="flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-sm backdrop-blur-md transition cursor-pointer"
        :class="
          isTagsOpen || activeTagCount > 0
            ? 'border-primary bg-base-100 font-semibold text-primary shadow-md'
            : 'border-base-300/80 bg-base-100/95 font-medium text-base-content/80 shadow-sm hover:bg-base-100 hover:text-base-content'
        "
        @click="isTagsOpen = !isTagsOpen"
      >
        <i class="fa-solid fa-sliders text-xs" />
        <span class="hidden sm:inline">{{ t('place.form.tags') }}</span>
        <span
          v-if="activeTagCount > 0"
          class="flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold tabular-nums text-primary-content"
        >
          {{ activeTagCount }}
        </span>
        <i
          class="fa-solid fa-chevron-down text-[10px] opacity-60 transition-transform duration-150"
          :class="isTagsOpen ? 'rotate-180' : ''"
        />
      </button>

      <!-- One-Click Reset When Any Filter Is Active -->
      <button
        v-if="hasActiveFilters"
        type="button"
        class="flex shrink-0 items-center gap-1.5 rounded-xl border border-base-300/80 bg-base-100/95 px-2.5 py-2 text-xs font-semibold text-base-content/70 shadow-sm backdrop-blur-md transition hover:border-error/40 hover:bg-base-100 hover:text-error cursor-pointer"
        :aria-label="t('common.reset')"
        @click="emit('clearFilters')"
      >
        <i class="fa-solid fa-rotate-left text-[10px]" />
        <span class="hidden md:inline">{{ t('common.reset') }}</span>
      </button>
    </div>

    <!-- Collapsible Place Attribute Tag Filter Pills -->
    <Transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="-translate-y-1 opacity-0"
      enter-to-class="translate-y-0 opacity-100"
      leave-active-class="transition duration-100 ease-in"
      leave-from-class="translate-y-0 opacity-100"
      leave-to-class="-translate-y-1 opacity-0"
    >
      <div
        v-if="isTagsOpen"
        class="pointer-events-auto mt-1.5 flex w-fit max-w-full flex-wrap items-center gap-1.5 rounded-2xl border border-base-300/80 bg-base-100/95 px-2.5 py-2 shadow-md backdrop-blur-md sm:max-w-2xl lg:max-w-3xl"
      >
        <button
          v-for="tag in PLACE_TAG_OPTIONS"
          :key="tag.slug"
          type="button"
          :aria-pressed="selectedTags?.includes(tag.slug)"
          class="flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition cursor-pointer"
          :class="
            selectedTags?.includes(tag.slug)
              ? 'border-primary bg-primary text-primary-content font-semibold shadow-xs'
              : 'border-base-300/80 bg-base-100 font-medium text-base-content/75 hover:border-base-content/30 hover:text-base-content'
          "
          @click="emit('toggleTag', tag.slug)"
        >
          <i :class="tag.icon" class="text-[11px]" />
          <span>{{ t(tag.labelKey) }}</span>
          <i
            v-if="selectedTags?.includes(tag.slug)"
            class="fa-solid fa-check text-[10px]"
          />
        </button>

        <button
          v-if="activeTagCount > 0"
          type="button"
          class="shrink-0 rounded-full px-2 py-1 text-xs font-medium text-base-content/55 transition hover:bg-base-200 hover:text-base-content cursor-pointer"
          @click="emit('clearTags')"
        >
          {{ t('common.clear') }}
        </button>
      </div>
    </Transition>
  </div>
</template>
