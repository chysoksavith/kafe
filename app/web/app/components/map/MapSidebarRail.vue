<script setup lang="ts">
import type { SpotFilter } from '~/types/map';

defineProps<{
  activeFilter: SpotFilter;
  isPanelOpen: boolean;
  isDropPinMode: boolean;
  savedCount: number;
}>();

const emit = defineEmits<{
  togglePanel: [];
  toggleDropPin: [];
  selectFilter: [filter: SpotFilter];
}>();

const { t, locale, toggleLocale } = useI18n();
const { activeTooltip, showTooltip, hideTooltip } = useSidebarTooltip();
</script>

<template>
  <aside
    class="z-30 flex h-full w-14 shrink-0 flex-col items-center border-r border-base-300/80 bg-base-100 py-3 sm:w-16"
  >
    <!-- Brand Logo -->
    <NuxtLink
      to="/"
      class="flex h-10 w-10 items-center justify-center rounded-xl bg-base-200/70 p-1.5 transition hover:bg-base-200"
      :aria-label="t('brand.name')"
      @mouseenter="showTooltip($event, t('brand.name'))"
      @mouseleave="hideTooltip"
      @focus="showTooltip($event, t('brand.name'))"
      @blur="hideTooltip"
    >
      <img src="/images/favicon.ico" :alt="t('brand.name')" class="h-full w-full rounded-lg object-contain" />
    </NuxtLink>

    <!-- Panel Collapse / Expand Toggle -->
    <button
      type="button"
      class="mt-2 flex h-8 w-8 items-center justify-center rounded-lg text-base-content/60 transition hover:bg-base-200 hover:text-base-content cursor-pointer"
      :aria-label="isPanelOpen ? t('map.collapsePanel') : t('map.openPanel')"
      @click="emit('togglePanel'); hideTooltip()"
      @mouseenter="showTooltip($event, isPanelOpen ? t('map.collapsePanel') : t('map.openPanel'))"
      @mouseleave="hideTooltip"
      @focus="showTooltip($event, isPanelOpen ? t('map.collapsePanel') : t('map.openPanel'))"
      @blur="hideTooltip"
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
        :aria-label="t('map.explore')"
        @click="emit('selectFilter', 'all')"
        @mouseenter="showTooltip($event, t('map.explore'))"
        @mouseleave="hideTooltip"
        @focus="showTooltip($event, t('map.explore'))"
        @blur="hideTooltip"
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
        :aria-label="t('map.searchAria')"
        @click="emit('togglePanel')"
        @mouseenter="showTooltip($event, t('map.searchAria'))"
        @mouseleave="hideTooltip"
        @focus="showTooltip($event, t('map.searchAria'))"
        @blur="hideTooltip"
      >
        <i class="fa-solid fa-magnifying-glass text-sm" />
      </button>

      <button
        type="button"
        class="flex h-10 w-10 items-center justify-center rounded-xl transition cursor-pointer"
        :class="
          activeFilter === 'mine'
            ? 'bg-primary text-primary-content shadow-xs'
            : 'text-base-content/65 hover:bg-base-200 hover:text-base-content'
        "
        :aria-label="t('map.myPins')"
        @click="emit('selectFilter', 'mine')"
        @mouseenter="showTooltip($event, t('map.myPins'))"
        @mouseleave="hideTooltip"
        @focus="showTooltip($event, t('map.myPins'))"
        @blur="hideTooltip"
      >
        <i class="fa-solid fa-map-pin text-sm" />
      </button>

      <button
        type="button"
        class="flex h-10 w-10 items-center justify-center rounded-xl transition cursor-pointer"
        :class="
          activeFilter === 'public'
            ? 'bg-primary text-primary-content shadow-xs'
            : 'text-base-content/65 hover:bg-base-200 hover:text-base-content'
        "
        :aria-label="t('map.publicPins')"
        @click="emit('selectFilter', 'public')"
        @mouseenter="showTooltip($event, t('map.publicPins'))"
        @mouseleave="hideTooltip"
        @focus="showTooltip($event, t('map.publicPins'))"
        @blur="hideTooltip"
      >
        <i class="fa-solid fa-globe text-sm" />
      </button>

      <button
        type="button"
        class="flex h-10 w-10 items-center justify-center rounded-xl transition cursor-pointer"
        :class="
          activeFilter === 'shared'
            ? 'bg-primary text-primary-content shadow-xs'
            : 'text-base-content/65 hover:bg-base-200 hover:text-base-content'
        "
        :aria-label="t('map.sharedWithMe')"
        @click="emit('selectFilter', 'shared')"
        @mouseenter="showTooltip($event, t('map.sharedWithMe'))"
        @mouseleave="hideTooltip"
        @focus="showTooltip($event, t('map.sharedWithMe'))"
        @blur="hideTooltip"
      >
        <i class="fa-solid fa-user-group text-sm" />
      </button>

      <button
        type="button"
        class="flex h-10 w-10 items-center justify-center rounded-xl transition cursor-pointer"
        :class="
          activeFilter === 'nearby'
            ? 'bg-primary text-primary-content shadow-xs'
            : 'text-base-content/65 hover:bg-base-200 hover:text-base-content'
        "
        :aria-label="t('map.nearby')"
        @click="emit('selectFilter', 'nearby')"
        @mouseenter="showTooltip($event, t('map.nearby'))"
        @mouseleave="hideTooltip"
        @focus="showTooltip($event, t('map.nearby'))"
        @blur="hideTooltip"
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
        :aria-label="t('common.saved')"
        @click="emit('selectFilter', 'saved')"
        @mouseenter="showTooltip($event, t('common.saved'))"
        @mouseleave="hideTooltip"
        @focus="showTooltip($event, t('common.saved'))"
        @blur="hideTooltip"
      >
        <i class="fa-regular fa-bookmark text-sm" />
        <span
          v-if="savedCount > 0"
          class="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-content ring-2 ring-base-100"
        >
          {{ savedCount }}
        </span>
      </button>

      <button
        type="button"
        class="flex h-10 w-10 items-center justify-center rounded-xl transition cursor-pointer"
        :class="
          activeFilter === 'collections'
            ? 'bg-primary text-primary-content shadow-xs'
            : 'text-base-content/65 hover:bg-base-200 hover:text-base-content'
        "
        :aria-label="t('map.collections')"
        @click="emit('selectFilter', 'collections')"
        @mouseenter="showTooltip($event, t('map.collections'))"
        @mouseleave="hideTooltip"
        @focus="showTooltip($event, t('map.collections'))"
        @blur="hideTooltip"
      >
        <i class="fa-solid fa-layer-group text-sm" />
      </button>

      <div class="my-1 h-px w-6 bg-base-300/70" />

      <button
        type="button"
        class="flex h-10 w-10 items-center justify-center rounded-xl transition cursor-pointer"
        :class="
          isDropPinMode
            ? 'bg-primary text-primary-content shadow-xs ring-2 ring-primary/30'
            : 'text-base-content/65 hover:bg-base-200 hover:text-base-content'
        "
        :aria-label="t('place.add')"
        @click="emit('toggleDropPin'); hideTooltip()"
        @mouseenter="showTooltip($event, t('place.add'))"
        @mouseleave="hideTooltip"
        @focus="showTooltip($event, t('place.add'))"
        @blur="hideTooltip"
      >
        <i class="fa-solid fa-plus text-sm" />
      </button>
    </nav>

    <!-- Bottom Utilities: Language + Account -->
    <div class="mt-auto flex flex-col items-center gap-2 pt-2">
      <button
        type="button"
        class="flex h-9 w-10 items-center justify-center rounded-xl border border-base-300/80 bg-base-200/60 text-[11px] font-bold text-base-content/80 transition hover:border-primary/40 hover:text-primary cursor-pointer"
        :aria-label="t('common.language')"
        @click="toggleLocale"
        @mouseenter="showTooltip($event, t('common.language'))"
        @mouseleave="hideTooltip"
        @focus="showTooltip($event, t('common.language'))"
        @blur="hideTooltip"
      >
        {{ locale === 'en' ? 'EN' : 'ខ្មែរ' }}
      </button>

      <AuthUserMenu placement="sidebar" :show-tooltip="showTooltip" :hide-tooltip="hideTooltip" />
    </div>

    <UiSidebarTooltip :tooltip="activeTooltip" />
  </aside>
</template>
