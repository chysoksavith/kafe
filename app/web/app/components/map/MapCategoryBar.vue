<script setup lang="ts">
import { PLACE_TAG_OPTIONS } from '~/constants/placeTags';
import type { CategoryItem, PlaceTagSlug } from '~/types/map';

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

const activeTagCount = computed(() => props.selectedTags?.length ?? 0);
const hasActiveFilters = computed(
  () => props.selectedCategorySlug !== null || activeTagCount.value > 0,
);
</script>

<template>
  <div
    v-if="categories.length > 0"
    class="pointer-events-none absolute top-3 right-3 left-3 z-10 transition-[left] duration-250 ease-out sm:top-4 sm:right-6"
    :class="isPanelOpen ? 'sm:left-[21.5rem] md:left-[24.5rem]' : 'sm:left-6'"
  >
    <!-- Primary Category & Filter Controls Row -->
    <div
      class="scrollbar-thin pointer-events-auto flex w-fit max-w-full items-center gap-2 overflow-x-auto overscroll-x-contain py-1"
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

      <span class="h-5 w-px shrink-0 bg-base-300/80" aria-hidden="true" />

      <!-- Collapsible Tag Filters Toggle -->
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
        <span>{{ t('place.form.tags') }}</span>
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
        class="flex shrink-0 items-center gap-1.5 rounded-xl border border-base-300/80 bg-base-100/95 px-3 py-2 text-xs font-semibold text-base-content/70 shadow-sm backdrop-blur-md transition hover:border-error/40 hover:bg-base-100 hover:text-error cursor-pointer"
        @click="emit('clearFilters')"
      >
        <i class="fa-solid fa-rotate-left text-[10px]" />
        <span>{{ t('common.reset') }}</span>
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
        class="scrollbar-thin pointer-events-auto mt-1.5 flex w-fit max-w-full items-center gap-1.5 overflow-x-auto overscroll-x-contain rounded-2xl border border-base-300/80 bg-base-100/95 px-2.5 py-1.5 shadow-md backdrop-blur-md"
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
