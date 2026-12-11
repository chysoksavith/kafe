<script setup lang="ts">
export interface AdminNavItem {
  label: string;
  to: string;
  icon: string;
  badge?: string | number;
}

const props = withDefaults(
  defineProps<{
    items: AdminNavItem[];
    collapsed: boolean;
    activePath: string;
    brandTitle?: string;
    brandSubtitle?: string;
    brandIcon?: string;
    drawerId?: string;
  }>(),
  {
    brandTitle: 'Kafe',
    brandSubtitle: 'Admin Console',
    brandIcon: 'fa-solid fa-mug-hot',
    drawerId: 'admin-drawer',
  },
);

const emit = defineEmits<{
  'update:collapsed': [value: boolean];
}>();

const { t } = useI18n();

const activeTooltip = ref<{ label: string; top: number; left: number } | null>(null);

/** Toggles the desktop sidebar collapsed state. */
function toggleCollapse() {
  activeTooltip.value = null;
  emit('update:collapsed', !props.collapsed);
}

/** Positions a fixed tooltip next to a hovered item when collapsed. */
function showTooltip(event: Event, label: string) {
  if (!props.collapsed) {
    return;
  }
  const target = event.currentTarget as HTMLElement | null;
  if (!target) {
    return;
  }
  const rect = target.getBoundingClientRect();
  activeTooltip.value = {
    label,
    top: rect.top + rect.height / 2,
    left: rect.right + 10,
  };
}

/** Clears the active collapsed-mode tooltip. */
function hideTooltip() {
  activeTooltip.value = null;
}

watch(
  () => props.collapsed,
  (isCollapsed) => {
    if (!isCollapsed) {
      activeTooltip.value = null;
    }
  },
);
</script>

<template>
  <aside
    class="bg-base-100 border-r border-base-300 flex flex-col h-full transition-all duration-200 select-none"
    :class="collapsed ? 'w-[4.5rem]' : 'w-64'"
  >
    <!-- Brand & Collapse Toggle -->
    <div
      class="h-16 flex items-center border-b border-base-300 shrink-0"
      :class="collapsed ? 'justify-center px-2' : 'justify-between px-4'"
    >
      <NuxtLink
        v-if="!collapsed"
        to="/admin"
        class="flex items-center gap-2.5 min-w-0"
      >
        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-base-200/70 p-1">
          <img src="/images/favicon.ico" :alt="brandTitle" class="h-full w-full rounded-md object-contain" />
        </span>
        <div class="leading-tight truncate">
          <p class="font-bold text-base-content truncate">{{ brandTitle === 'Kafe' ? t('brand.name') : brandTitle }}</p>
          <p class="text-[11px] text-base-content/60 truncate">{{ brandSubtitle === 'Admin Console' ? t('admin.console') : brandSubtitle }}</p>
        </div>
      </NuxtLink>

      <button
        type="button"
        class="btn btn-ghost btn-sm btn-square text-base-content/70 hover:text-base-content hidden lg:inline-flex"
        :aria-label="collapsed ? t('admin.expandSidebar') : t('admin.collapseSidebar')"
        @click="toggleCollapse"
        @mouseenter="showTooltip($event, collapsed ? t('admin.expandSidebar') : t('admin.collapseSidebar'))"
        @mouseleave="hideTooltip"
      >
        <i
          class="fa-solid text-xs transition-transform duration-200"
          :class="collapsed ? 'fa-angles-right' : 'fa-angles-left'"
        />
      </button>
    </div>

    <!-- Navigation Links -->
    <nav class="flex-1 p-2.5 flex flex-col gap-1 overflow-y-auto overflow-x-hidden">
      <NuxtLink
        v-for="item in items"
        :key="item.to"
        :to="item.to"
        class="flex items-center rounded-xl text-sm transition-colors duration-150 w-full"
        :class="[
          collapsed ? 'justify-center h-10 px-0' : 'gap-3 px-3 py-2.5',
          activePath === item.to
            ? 'bg-primary text-primary-content font-medium shadow-xs'
            : 'text-base-content/75 hover:bg-base-200 hover:text-base-content',
        ]"
        @mouseenter="showTooltip($event, item.label)"
        @mouseleave="hideTooltip"
        @focus="showTooltip($event, item.label)"
        @blur="hideTooltip"
      >
        <i :class="item.icon" class="w-4 text-center text-sm shrink-0" />
        <span v-if="!collapsed" class="truncate flex-1">{{ item.label }}</span>
        <span
          v-if="!collapsed && item.badge !== undefined"
          class="badge badge-xs"
          :class="activePath === item.to ? 'badge-ghost' : 'badge-neutral'"
        >
          {{ item.badge }}
        </span>
      </NuxtLink>
    </nav>

    <!-- Footer Slot -->
    <div v-if="$slots.footer" class="p-2.5 border-t border-base-300 shrink-0">
      <slot
        name="footer"
        :collapsed="collapsed"
        :show-tooltip="showTooltip"
        :hide-tooltip="hideTooltip"
      />
    </div>

    <!-- Fixed Tooltip Portal (never clipped by drawer/scroll containers) -->
    <Teleport to="body">
      <div
        v-if="collapsed && activeTooltip"
        role="tooltip"
        class="fixed z-50 -translate-y-1/2 pointer-events-none px-2.5 py-1.5 rounded-lg bg-neutral text-neutral-content text-xs font-medium shadow-md whitespace-nowrap"
        :style="{ top: `${activeTooltip.top}px`, left: `${activeTooltip.left}px` }"
      >
        {{ activeTooltip.label }}
      </div>
    </Teleport>
  </aside>
</template>
