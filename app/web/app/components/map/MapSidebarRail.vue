<script setup lang="ts">
import type { SpotFilter } from '~/types/map';

const props = defineProps<{
  activeFilter: SpotFilter;
  isPanelOpen: boolean;
  isDropPinMode: boolean;
  savedCount: number;
}>();

const emit = defineEmits<{
  togglePanel: [];
  toggleDropPin: [];
  selectFilter: [filter: SpotFilter];
  openMobileMenu: [];
}>();

const { t, locale, toggleLocale } = useI18n();
const { user, isAdmin, logout } = useAuth();
const toast = useToast();
const { activeTooltip, showTooltip, hideTooltip } = useSidebarTooltip();

const isMobileMenuOpen = ref(false);
let sheetSwitchTimer: ReturnType<typeof setTimeout> | null = null;

const isMoreFilterActive = computed(() =>
  ['mine', 'public', 'shared', 'nearby', 'collections'].includes(props.activeFilter),
);

const userInitials = computed(() => {
  const name = user.value?.name?.trim() || user.value?.email || 'U';
  return name.slice(0, 2).toUpperCase();
});

/** Runs an action immediately, or waits for the More sheet to slide closed first. */
function runAfterMobileMenuClose(action: () => void) {
  if (sheetSwitchTimer) {
    clearTimeout(sheetSwitchTimer);
    sheetSwitchTimer = null;
  }
  if (!isMobileMenuOpen.value) {
    action();
    return;
  }
  isMobileMenuOpen.value = false;
  sheetSwitchTimer = setTimeout(() => {
    sheetSwitchTimer = null;
    action();
  }, 215);
}

/** Toggles the mobile More sheet, closing any open panel/popup smoothly first. */
function handleToggleMobileMenu() {
  if (sheetSwitchTimer) {
    clearTimeout(sheetSwitchTimer);
    sheetSwitchTimer = null;
  }
  if (isMobileMenuOpen.value) {
    isMobileMenuOpen.value = false;
    return;
  }
  if (props.isPanelOpen) {
    emit('openMobileMenu');
    sheetSwitchTimer = setTimeout(() => {
      sheetSwitchTimer = null;
      isMobileMenuOpen.value = true;
    }, 215);
  } else {
    emit('openMobileMenu');
    isMobileMenuOpen.value = true;
  }
}

/** Selects a filter from the mobile bar or sheet with a smooth close-then-open transition. */
function handleMobileSelectFilter(filter: SpotFilter) {
  runAfterMobileMenuClose(() => emit('selectFilter', filter));
}

/** Toggles the places panel from the mobile bar after closing the More sheet if open. */
function handleMobileTogglePanel() {
  runAfterMobileMenuClose(() => emit('togglePanel'));
}

/** Triggers drop-pin mode from the mobile bar and closes the menu sheet if open. */
function handleMobileDropPin() {
  runAfterMobileMenuClose(() => emit('toggleDropPin'));
}

onBeforeUnmount(() => {
  if (sheetSwitchTimer) {
    clearTimeout(sheetSwitchTimer);
  }
});

/** Signs out from the mobile menu sheet. */
async function handleMobileLogout() {
  isMobileMenuOpen.value = false;
  logout();
  toast.info(t('auth.signedOut'));
  await navigateTo('/login');
}
</script>

<template>
  <!-- Desktop Left Sidebar Rail (sm+) -->
  <aside
    class="z-30 hidden h-full w-16 shrink-0 flex-col items-center border-r border-base-300/80 bg-base-100 py-3 sm:flex"
  >
    <!-- Brand Logo -->
    <NuxtLink
      to="/"
      class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-base-200/70 p-1.5 transition hover:bg-base-200"
      :aria-label="t('brand.name')"
      @mouseenter="showTooltip($event, t('brand.name'))"
      @mouseleave="hideTooltip"
      @focus="showTooltip($event, t('brand.name'))"
      @blur="hideTooltip"
    >
      <img src="/images/favicon.ico" :alt="t('brand.name')" class="h-full w-full rounded-lg object-contain" />
    </NuxtLink>

    <div class="my-2.5 h-px w-8 shrink-0 bg-base-300/70" />

    <!-- Primary Map Navigation Icons -->
    <nav
      class="scrollbar-none flex flex-1 flex-col items-center gap-1.5 overflow-y-auto py-0.5"
      :aria-label="t('map.places')"
    >
      <button
        type="button"
        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition cursor-pointer"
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
        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition cursor-pointer"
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
        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition cursor-pointer"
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
        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition cursor-pointer"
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
        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition cursor-pointer"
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
        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition cursor-pointer"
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
        class="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition cursor-pointer"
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
        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition cursor-pointer"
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

      <div class="my-1 h-px w-6 shrink-0 bg-base-300/70" />

      <button
        type="button"
        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition cursor-pointer"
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
    <div class="mt-auto flex shrink-0 flex-col items-center gap-2 pt-2">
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

  <!-- Mobile Resizable More Bottom Sheet -->
  <UiBottomSheet
    :is-open="isMobileMenuOpen"
    :snap-points="[52, 78]"
    :initial-snap="0"
    z-index-class="z-30"
    @close="isMobileMenuOpen = false"
  >
    <div class="scrollbar-thin flex-1 overflow-y-auto overscroll-y-contain px-4 pb-4">
      <!-- User / Brand Header -->
      <div class="mb-3 flex items-center justify-between gap-3 rounded-2xl bg-base-200/60 px-3 py-2.5">
        <div class="flex min-w-0 items-center gap-2.5">
          <div
            v-if="user?.avatarUrl"
            class="h-9 w-9 shrink-0 overflow-hidden rounded-full border border-base-300/80"
          >
            <img :src="user.avatarUrl" :alt="user.name" class="h-full w-full object-cover" />
          </div>
          <div
            v-else-if="user"
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-content"
          >
            {{ userInitials }}
          </div>
          <div
            v-else
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-base-100 p-1.5 shadow-xs"
          >
            <img src="/images/favicon.ico" :alt="t('brand.name')" class="h-full w-full object-contain" />
          </div>
          <div class="min-w-0">
            <p class="truncate text-sm font-bold text-base-content">
              {{ user ? user.name : t('brand.name') }}
            </p>
            <p class="truncate text-xs text-base-content/60">
              {{ user ? user.email : t('brand.tagline') }}
            </p>
          </div>
        </div>

        <button
          type="button"
          class="flex h-8 shrink-0 items-center justify-center rounded-xl border border-base-300/80 bg-base-100 px-2.5 text-xs font-bold text-base-content/80 cursor-pointer"
          :aria-label="t('common.language')"
          @click="toggleLocale"
        >
          {{ locale === 'en' ? 'EN' : 'ខ្មែរ' }}
        </button>
      </div>

      <!-- Filter Shortcuts Grid -->
      <div class="grid grid-cols-2 gap-2">
        <button
          type="button"
          class="flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left text-xs font-semibold transition cursor-pointer"
          :class="
            activeFilter === 'nearby'
              ? 'border-primary bg-primary/10 text-primary'
              : 'border-base-300/70 bg-base-100 text-base-content/80'
          "
          @click="handleMobileSelectFilter('nearby')"
        >
          <i class="fa-solid fa-location-dot w-4 text-center text-sm" />
          <span class="truncate">{{ t('map.nearby') }}</span>
        </button>

        <button
          type="button"
          class="flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left text-xs font-semibold transition cursor-pointer"
          :class="
            activeFilter === 'mine'
              ? 'border-primary bg-primary/10 text-primary'
              : 'border-base-300/70 bg-base-100 text-base-content/80'
          "
          @click="handleMobileSelectFilter('mine')"
        >
          <i class="fa-solid fa-map-pin w-4 text-center text-sm" />
          <span class="truncate">{{ t('map.myPins') }}</span>
        </button>

        <button
          type="button"
          class="flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left text-xs font-semibold transition cursor-pointer"
          :class="
            activeFilter === 'public'
              ? 'border-primary bg-primary/10 text-primary'
              : 'border-base-300/70 bg-base-100 text-base-content/80'
          "
          @click="handleMobileSelectFilter('public')"
        >
          <i class="fa-solid fa-globe w-4 text-center text-sm" />
          <span class="truncate">{{ t('map.publicPins') }}</span>
        </button>

        <button
          type="button"
          class="flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left text-xs font-semibold transition cursor-pointer"
          :class="
            activeFilter === 'shared'
              ? 'border-primary bg-primary/10 text-primary'
              : 'border-base-300/70 bg-base-100 text-base-content/80'
          "
          @click="handleMobileSelectFilter('shared')"
        >
          <i class="fa-solid fa-user-group w-4 text-center text-sm" />
          <span class="truncate">{{ t('map.sharedWithMe') }}</span>
        </button>

        <button
          type="button"
          class="col-span-2 flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left text-xs font-semibold transition cursor-pointer"
          :class="
            activeFilter === 'collections'
              ? 'border-primary bg-primary/10 text-primary'
              : 'border-base-300/70 bg-base-100 text-base-content/80'
          "
          @click="handleMobileSelectFilter('collections')"
        >
          <i class="fa-solid fa-layer-group w-4 text-center text-sm" />
          <span class="truncate">{{ t('map.collections') }}</span>
        </button>
      </div>

      <!-- Account Links -->
      <div class="mt-3 flex flex-col gap-1 border-t border-base-200 pt-2.5">
        <template v-if="user">
          <NuxtLink
            to="/profile"
            class="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-base-content/80 hover:bg-base-200"
            @click="isMobileMenuOpen = false"
          >
            <i class="fa-regular fa-user w-4 text-center text-xs text-base-content/60" />
            <span>{{ t('auth.profile') }}</span>
          </NuxtLink>
          <NuxtLink
            v-if="isAdmin"
            to="/admin"
            class="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-base-content/80 hover:bg-base-200"
            @click="isMobileMenuOpen = false"
          >
            <i class="fa-solid fa-gauge-high w-4 text-center text-xs text-base-content/60" />
            <span>{{ t('auth.adminDashboard') }}</span>
          </NuxtLink>
          <button
            type="button"
            class="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-error hover:bg-error/10 cursor-pointer"
            @click="handleMobileLogout"
          >
            <i class="fa-solid fa-right-from-bracket w-4 text-center text-xs" />
            <span>{{ t('auth.signOut') }}</span>
          </button>
        </template>
        <NuxtLink
          v-else
          to="/login"
          class="flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-content"
          @click="isMobileMenuOpen = false"
        >
          <i class="fa-solid fa-right-to-bracket text-xs" />
          <span>{{ t('auth.signIn') }}</span>
        </NuxtLink>
      </div>
    </div>
  </UiBottomSheet>

  <!-- Mobile Bottom Navigation Bar (< sm) -->
  <nav
    class="fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t border-base-300/80 bg-base-100/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-md sm:hidden"
    :aria-label="t('map.places')"
  >
    <button
      type="button"
      class="flex min-w-14 flex-col items-center justify-center gap-0.5 rounded-xl py-1 transition cursor-pointer"
      :class="
        activeFilter === 'all' && !isPanelOpen && !isMobileMenuOpen
          ? 'text-primary'
          : 'text-base-content/60'
      "
      @click="handleMobileSelectFilter('all')"
    >
      <i class="fa-regular fa-compass text-lg" />
      <span class="text-[10px] font-semibold leading-tight">{{ t('map.explore') }}</span>
    </button>

    <button
      type="button"
      class="flex min-w-14 flex-col items-center justify-center gap-0.5 rounded-xl py-1 transition cursor-pointer"
      :class="
        isPanelOpen && !isMobileMenuOpen
          ? 'text-primary'
          : 'text-base-content/60'
      "
      @click="handleMobileTogglePanel"
    >
      <i class="fa-solid fa-magnifying-glass text-base" />
      <span class="text-[10px] font-semibold leading-tight">{{ t('map.places') }}</span>
    </button>

    <!-- Prominent Center Drop-Pin Button -->
    <button
      type="button"
      class="flex h-11 w-11 items-center justify-center rounded-2xl shadow-md transition active:scale-95 cursor-pointer"
      :class="
        isDropPinMode
          ? 'bg-primary text-primary-content ring-4 ring-primary/25'
          : 'bg-primary text-primary-content'
      "
      :aria-label="t('place.add')"
      @click="handleMobileDropPin"
    >
      <i :class="isDropPinMode ? 'fa-solid fa-xmark text-base' : 'fa-solid fa-plus text-base'" />
    </button>

    <button
      type="button"
      class="relative flex min-w-14 flex-col items-center justify-center gap-0.5 rounded-xl py-1 transition cursor-pointer"
      :class="
        activeFilter === 'saved' && !isMobileMenuOpen
          ? 'text-primary'
          : 'text-base-content/60'
      "
      @click="handleMobileSelectFilter('saved')"
    >
      <span class="relative">
        <i class="fa-regular fa-bookmark text-base" />
        <span
          v-if="savedCount > 0"
          class="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-content ring-2 ring-base-100"
        >
          {{ savedCount }}
        </span>
      </span>
      <span class="text-[10px] font-semibold leading-tight">{{ t('common.saved') }}</span>
    </button>

    <button
      type="button"
      class="flex min-w-14 flex-col items-center justify-center gap-0.5 rounded-xl py-1 transition cursor-pointer"
      :class="
        isMobileMenuOpen || isMoreFilterActive
          ? 'text-primary'
          : 'text-base-content/60'
      "
      @click="handleToggleMobileMenu"
    >
      <i :class="isMobileMenuOpen ? 'fa-solid fa-xmark text-base' : 'fa-solid fa-bars text-base'" />
      <span class="text-[10px] font-semibold leading-tight">{{ t('common.more') }}</span>
    </button>
  </nav>
</template>
