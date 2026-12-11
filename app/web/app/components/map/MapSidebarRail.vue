<script setup lang="ts">
import type { SpotFilter } from '~/types/map';

defineProps<{
  activeFilter: SpotFilter;
  isPanelOpen: boolean;
  savedCount: number;
}>();

const emit = defineEmits<{
  togglePanel: [];
  selectFilter: [filter: SpotFilter];
}>();

const { t, locale, toggleLocale } = useI18n();
</script>

<template>
  <aside
    class="z-30 flex h-full w-14 shrink-0 flex-col items-center border-r border-base-300/80 bg-base-100 py-3 sm:w-16"
  >
    <!-- Brand Logo -->
    <NuxtLink
      to="/"
      class="flex h-10 w-10 items-center justify-center rounded-xl bg-base-200/70 p-1.5 transition hover:bg-base-200"
      :title="t('brand.name')"
      :aria-label="t('brand.name')"
    >
      <img src="/images/favicon.ico" :alt="t('brand.name')" class="h-full w-full rounded-lg object-contain" />
    </NuxtLink>

    <!-- Panel Collapse / Expand Toggle -->
    <button
      type="button"
      class="mt-2 flex h-8 w-8 items-center justify-center rounded-lg text-base-content/60 transition hover:bg-base-200 hover:text-base-content cursor-pointer"
      :title="isPanelOpen ? t('map.collapsePanel') : t('map.openPanel')"
      :aria-label="isPanelOpen ? t('map.collapsePanel') : t('map.openPanel')"
      @click="emit('togglePanel')"
    >
      <i
        class="fa-solid text-xs transition-transform duration-200"
        :class="isPanelOpen ? 'fa-angles-left' : 'fa-angles-right'"
      />
    </button>

    <div class="my-2.5 h-px w-8 bg-base-300/70" />

    <!-- Primary Map Navigation Icons -->
    <nav class="flex flex-1 flex-col items-center gap-1.5" :aria-label="t('map.places')">
      <button
        type="button"
        class="flex h-10 w-10 items-center justify-center rounded-xl transition cursor-pointer"
        :class="
          activeFilter === 'all' && !isPanelOpen
            ? 'bg-primary text-primary-content shadow-xs'
            : 'text-base-content/65 hover:bg-base-200 hover:text-base-content'
        "
        :title="t('map.explore')"
        :aria-label="t('map.explore')"
        @click="emit('selectFilter', 'all')"
      >
        <i class="fa-regular fa-compass text-base" />
      </button>

      <button
        type="button"
        class="flex h-10 w-10 items-center justify-center rounded-xl transition cursor-pointer"
        :class="
          isPanelOpen && activeFilter === 'all'
            ? 'bg-primary text-primary-content shadow-xs'
            : 'text-base-content/65 hover:bg-base-200 hover:text-base-content'
        "
        :title="t('map.searchAria')"
        :aria-label="t('map.searchAria')"
        @click="emit('togglePanel')"
      >
        <i class="fa-solid fa-magnifying-glass text-sm" />
      </button>

      <button
        type="button"
        class="flex h-10 w-10 items-center justify-center rounded-xl transition cursor-pointer"
        :class="
          activeFilter === 'nearby'
            ? 'bg-primary text-primary-content shadow-xs'
            : 'text-base-content/65 hover:bg-base-200 hover:text-base-content'
        "
        :title="t('map.nearby')"
        :aria-label="t('map.nearby')"
        @click="emit('selectFilter', 'nearby')"
      >
        <i class="fa-solid fa-location-dot text-sm" />
      </button>

      <button
        type="button"
        class="relative flex h-10 w-10 items-center justify-center rounded-xl transition cursor-pointer"
        :class="
          activeFilter === 'saved'
            ? 'bg-primary text-primary-content shadow-xs'
            : 'text-base-content/65 hover:bg-base-200 hover:text-base-content'
        "
        :title="t('common.saved')"
        :aria-label="t('common.saved')"
        @click="emit('selectFilter', 'saved')"
      >
        <i class="fa-regular fa-bookmark text-sm" />
        <span
          v-if="savedCount > 0"
          class="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-content ring-2 ring-base-100"
        >
          {{ savedCount }}
        </span>
      </button>
    </nav>

    <!-- Bottom Utilities: Language + Account -->
    <div class="mt-auto flex flex-col items-center gap-2 pt-2">
      <button
        type="button"
        class="flex h-9 w-10 items-center justify-center rounded-xl border border-base-300/80 bg-base-200/60 text-[11px] font-bold text-base-content/80 transition hover:border-primary/40 hover:text-primary cursor-pointer"
        :title="t('common.language')"
        :aria-label="t('common.language')"
        @click="toggleLocale"
      >
        {{ locale === 'en' ? 'EN' : 'ខ្មែរ' }}
      </button>

      <AuthUserMenu placement="sidebar" />
    </div>
  </aside>
</template>
