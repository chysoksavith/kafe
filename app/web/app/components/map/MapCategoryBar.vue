<script setup lang="ts">
import { PLACE_TAG_OPTIONS } from '~/constants/placeTags';
import type { CategoryItem, PlaceTagSlug } from '~/types/map';

defineProps<{
  categories: CategoryItem[];
  selectedCategorySlug: string | null;
  selectedTags?: PlaceTagSlug[];
  isPanelOpen?: boolean;
}>();

const emit = defineEmits<{
  selectCategory: [slug: string | null];
  toggleTag: [slug: PlaceTagSlug];
}>();

const { t } = useI18n();
const { getCategoryLabel, getCategoryIconClass } = useCategories();
</script>

<template>
  <div
    v-if="categories.length > 0"
    class="pointer-events-none absolute top-3 right-3 left-3 z-10 transition-[left] duration-250 ease-out sm:top-4 sm:right-6"
    :class="isPanelOpen ? 'sm:left-[21.5rem] md:left-[24.5rem]' : 'sm:left-6'"
  >
    <div
      class="scrollbar-thin pointer-events-auto flex w-fit max-w-full items-center gap-2 overflow-x-auto overscroll-x-contain py-1"
    >
      <button
        type="button"
        class="shrink-0 rounded-xl border px-4 py-2 text-sm backdrop-blur-md transition cursor-pointer"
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
        class="flex shrink-0 items-center gap-2 rounded-xl border px-4 py-2 text-sm backdrop-blur-md transition cursor-pointer"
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

    <!-- Lightweight Place Attribute Tag Filter Pills -->
    <div
      class="scrollbar-thin pointer-events-auto mt-1 flex w-fit max-w-full items-center gap-1.5 overflow-x-auto overscroll-x-contain py-0.5"
    >
      <button
        v-for="tag in PLACE_TAG_OPTIONS"
        :key="tag.slug"
        type="button"
        class="flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs backdrop-blur-md transition cursor-pointer"
        :class="
          selectedTags?.includes(tag.slug)
            ? 'border-primary bg-primary text-primary-content font-semibold shadow-sm'
            : 'border-base-300/80 bg-base-100/90 font-medium text-base-content/75 shadow-xs hover:bg-base-100 hover:text-base-content'
        "
        @click="emit('toggleTag', tag.slug)"
      >
        <i :class="tag.icon" class="text-[11px]" />
        <span>{{ t(tag.labelKey) }}</span>
      </button>
    </div>
  </div>
</template>
