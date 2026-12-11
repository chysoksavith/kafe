<script setup lang="ts" generic="T extends Record<string, any>">
export interface DataTableColumn {
  key: string;
  label: string;
  align?: 'left' | 'center' | 'right';
  headerClass?: string;
  cellClass?: string;
}

export interface DataTableFilterOption {
  label: string;
  value: string;
}

export interface DataTableFilter {
  key: string;
  label: string;
  placeholder?: string;
  options: DataTableFilterOption[];
}

const props = withDefaults(
  defineProps<{
    columns: DataTableColumn[];
    data: T[];
    rowKey?: string;
    loading?: boolean;
    emptyText?: string;
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
    pageSizeOptions?: number[];
    showPagination?: boolean;
    searchable?: boolean;
    search?: string;
    searchPlaceholder?: string;
    searchDebounce?: number;
    filters?: DataTableFilter[];
    filterValues?: Record<string, string>;
  }>(),
  {
    rowKey: 'id',
    loading: false,
    emptyText: 'No records found.',
    page: 1,
    limit: 20,
    total: undefined,
    totalPages: undefined,
    pageSizeOptions: () => [10, 20, 50, 100],
    showPagination: true,
    searchable: false,
    search: '',
    searchPlaceholder: 'Search...',
    searchDebounce: 300,
    filters: () => [],
    filterValues: () => ({}),
  },
);

const emit = defineEmits<{
  'update:page': [page: number];
  'update:limit': [limit: number];
  'update:search': [search: string];
  'update:filterValues': [values: Record<string, string>];
}>();

const { t } = useI18n();

const searchInput = ref(props.search);
const filterOpen = ref(false);
const filterContainerRef = ref<HTMLElement | null>(null);
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

/** Closes the filter popover when pressing outside its container. */
function handleDocumentPointerDown(event: MouseEvent) {
  if (!filterOpen.value) {
    return;
  }
  const target = event.target as Node | null;
  if (!target || target instanceof HTMLOptionElement) {
    return;
  }
  if (filterContainerRef.value && !filterContainerRef.value.contains(target)) {
    filterOpen.value = false;
  }
}

onMounted(() => {
  document.addEventListener('mousedown', handleDocumentPointerDown);
});

watch(
  () => props.search,
  (next) => {
    if (next !== searchInput.value) {
      searchInput.value = next;
    }
  },
);

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', handleDocumentPointerDown);
  if (debounceTimer) {
    clearTimeout(debounceTimer);
  }
});

const activeFilterCount = computed(() =>
  props.filters.filter((f) => Boolean(props.filterValues[f.key])).length,
);

const hasToolbar = computed(
  () => props.searchable || props.filters.length > 0 || Boolean(useSlots().toolbar) || Boolean(useSlots()['toolbar-actions']),
);

const resolvedTotal = computed(() => props.total ?? props.data.length);
const resolvedTotalPages = computed(() => {
  if (props.totalPages !== undefined) {
    return Math.max(1, props.totalPages);
  }
  return Math.max(1, Math.ceil(resolvedTotal.value / props.limit));
});

const rangeStart = computed(() => {
  if (resolvedTotal.value === 0) {
    return 0;
  }
  return (props.page - 1) * props.limit + 1;
});

const rangeEnd = computed(() => Math.min(props.page * props.limit, resolvedTotal.value));

/** Builds compact page number buttons with ellipsis gaps. */
const visiblePages = computed<(number | 'ellipsis-left' | 'ellipsis-right')[]>(() => {
  const total = resolvedTotalPages.value;
  const current = props.page;
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }

  const pages: (number | 'ellipsis-left' | 'ellipsis-right')[] = [1];
  if (current > 3) {
    pages.push('ellipsis-left');
  }
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i += 1) {
    pages.push(i);
  }
  if (current < total - 2) {
    pages.push('ellipsis-right');
  }
  pages.push(total);
  return pages;
});

const alignClass: Record<'left' | 'center' | 'right', string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
};

/** Debounces search input and resets to page 1 on change. */
function handleSearchInput(event: Event) {
  const value = (event.target as HTMLInputElement).value;
  searchInput.value = value;
  if (debounceTimer) {
    clearTimeout(debounceTimer);
  }
  debounceTimer = setTimeout(() => {
    emit('update:search', value);
    if (props.page !== 1) {
      emit('update:page', 1);
    }
  }, props.searchDebounce);
}

/** Immediately clears the search input and emits an empty search. */
function clearSearch() {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
  }
  searchInput.value = '';
  emit('update:search', '');
  if (props.page !== 1) {
    emit('update:page', 1);
  }
}

/** Updates a single filter dropdown value and resets to page 1. */
function handleFilterChange(key: string, event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  emit('update:filterValues', {
    ...props.filterValues,
    [key]: value,
  });
  if (props.page !== 1) {
    emit('update:page', 1);
  }
}

/** Resets all active dropdown filters back to empty. */
function resetFilters() {
  const cleared: Record<string, string> = {};
  for (const filter of props.filters) {
    cleared[filter.key] = '';
  }
  emit('update:filterValues', cleared);
  if (props.page !== 1) {
    emit('update:page', 1);
  }
}

/** Emits a valid target page change. */
function goToPage(nextPage: number) {
  if (nextPage < 1 || nextPage > resolvedTotalPages.value || nextPage === props.page) {
    return;
  }
  emit('update:page', nextPage);
}

/** Handles rows-per-page selector changes. */
function handleLimitChange(event: Event) {
  const nextLimit = Number((event.target as HTMLSelectElement).value);
  if (!Number.isNaN(nextLimit) && nextLimit > 0) {
    emit('update:limit', nextLimit);
  }
}
</script>

<template>
  <div class="bg-base-100 rounded-2xl border border-base-300/80 shadow-xs flex flex-col">
    <!-- Toolbar (Custom Left Slot + Right-Aligned Auto Search & Filter Dropdown) -->
    <div
      v-if="hasToolbar"
      class="px-5 py-3.5 border-b border-base-200 flex flex-wrap items-center justify-between gap-3"
    >
      <div class="flex flex-wrap items-center gap-2.5 min-w-0">
        <slot name="toolbar" />
      </div>

      <div class="flex flex-wrap items-center justify-end gap-2.5 ml-auto w-full sm:w-auto">
        <!-- Auto-debounced Search Input -->
        <label
          v-if="searchable"
          class="input input-sm flex items-center gap-2 w-full sm:w-72"
        >
          <i class="fa-solid fa-magnifying-glass text-xs text-base-content/50" />
          <input
            :value="searchInput"
            type="text"
            class="grow min-w-0"
            :placeholder="searchPlaceholder === 'Search...' ? t('common.search') : searchPlaceholder"
            @input="handleSearchInput"
          />
          <button
            v-if="searchInput"
            type="button"
            class="btn btn-ghost btn-xs btn-circle h-5 w-5 min-h-0 text-base-content/50 hover:text-base-content"
            :aria-label="t('common.clearSearch')"
            @click="clearSearch"
          >
            <i class="fa-solid fa-xmark text-[10px]" />
          </button>
        </label>

        <!-- Dropdown Filter Menu -->
        <div v-if="filters.length > 0" ref="filterContainerRef" class="relative">
          <button
            type="button"
            class="btn btn-sm bg-base-100 border border-base-300 text-base-content hover:bg-base-200 hover:border-base-300 gap-2 font-medium shadow-none"
            :class="{ 'border-primary text-primary bg-primary/5': activeFilterCount > 0 || filterOpen }"
            @click="filterOpen = !filterOpen"
          >
            <i class="fa-solid fa-filter text-xs" />
            <span>{{ t('common.filter') }}</span>
            <span
              v-if="activeFilterCount > 0"
              class="badge badge-xs badge-primary"
            >
              {{ activeFilterCount }}
            </span>
          </button>

          <div
            v-if="filterOpen"
            class="absolute right-0 top-full z-30 mt-2 w-72 rounded-2xl bg-base-100 border border-base-300 shadow-xl p-4 flex flex-col gap-3"
          >
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold uppercase tracking-wider text-base-content/60">
                {{ t('common.filters') }}
              </span>
              <button
                v-if="activeFilterCount > 0"
                type="button"
                class="text-xs font-medium text-primary hover:underline cursor-pointer"
                @click="resetFilters"
              >
                {{ t('common.reset') }}
              </button>
            </div>

            <label
              v-for="filter in filters"
              :key="filter.key"
              class="flex flex-col gap-1"
            >
              <span class="text-xs font-medium text-base-content/80">{{ filter.label }}</span>
              <select
                :value="filterValues[filter.key] ?? ''"
                class="select select-sm w-full"
                @change="handleFilterChange(filter.key, $event)"
              >
                <option value="">{{ filter.placeholder ?? `All ${filter.label}` }}</option>
                <option
                  v-for="opt in filter.options"
                  :key="opt.value"
                  :value="opt.value"
                >
                  {{ opt.label }}
                </option>
              </select>
            </label>
          </div>
        </div>

        <slot name="toolbar-actions" />
      </div>
    </div>

    <!-- Table Wrapper -->
    <div class="overflow-x-auto w-full">
      <table class="table w-full">
        <thead>
          <tr class="bg-base-200/50 border-b border-base-200 text-xs font-semibold uppercase tracking-wider text-base-content/60">
            <th
              v-for="col in columns"
              :key="col.key"
              :class="[alignClass[col.align ?? 'left'], col.headerClass]"
            >
              {{ col.label }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading">
            <td :colspan="columns.length" class="py-12 text-center text-sm text-base-content/60">
              <span class="loading loading-spinner loading-sm mr-2 align-middle" />
              <span>{{ t('common.loading') }}</span>
            </td>
          </tr>

          <tr v-else-if="data.length === 0">
            <td :colspan="columns.length" class="py-12 text-center text-sm text-base-content/60">
              <slot name="empty">{{ emptyText === 'No records found.' ? t('common.noRecordsFound') : emptyText }}</slot>
            </td>
          </tr>

          <tr
            v-for="(row, index) in data"
            v-else
            :key="String(row[rowKey] ?? index)"
            class="border-b border-base-200/70 last:border-b-0 hover:bg-base-200/35 transition-colors"
          >
            <td
              v-for="col in columns"
              :key="col.key"
              :class="[alignClass[col.align ?? 'left'], col.cellClass]"
            >
              <slot
                :name="`cell-${col.key}`"
                :row="row"
                :value="row[col.key]"
                :index="index"
              >
                {{ row[col.key] }}
              </slot>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Pagination Footer -->
    <div
      v-if="showPagination"
      class="px-5 py-3.5 border-t border-base-200 bg-base-100 rounded-b-2xl flex flex-wrap items-center justify-between gap-4 text-sm"
    >
      <div class="flex items-center gap-4 text-base-content/70">
        <span>
          {{ t('common.showingRange', { start: rangeStart, end: rangeEnd, total: resolvedTotal }) }}
        </span>

        <label class="flex items-center gap-2 text-xs">
          <span>{{ t('common.rows') }}</span>
          <select
            :value="limit"
            class="select select-xs w-18"
            :aria-label="t('common.rowsPerPage')"
            @change="handleLimitChange"
          >
            <option v-for="size in pageSizeOptions" :key="size" :value="size">
              {{ size }}
            </option>
          </select>
        </label>
      </div>

      <div class="flex items-center gap-1">
        <UiButton
          size="xs"
          variant="outline"
          :disabled="page <= 1 || loading"
          :aria-label="t('common.previousPage')"
          @click="goToPage(page - 1)"
        >
          <i class="fa-solid fa-chevron-left text-[10px]" />
          <span class="hidden sm:inline">{{ t('common.prev') }}</span>
        </UiButton>

        <template v-for="item in visiblePages" :key="item">
          <span
            v-if="item === 'ellipsis-left' || item === 'ellipsis-right'"
            class="px-2 text-base-content/50 select-none"
          >
            &hellip;
          </span>
          <button
            v-else
            type="button"
            class="btn btn-xs min-w-7"
            :class="item === page ? 'btn-primary' : 'btn-ghost text-base-content/75'"
            :disabled="loading"
            @click="goToPage(item)"
          >
            {{ item }}
          </button>
        </template>

        <UiButton
          size="xs"
          variant="outline"
          :disabled="page >= resolvedTotalPages || loading"
          :aria-label="t('common.nextPage')"
          @click="goToPage(page + 1)"
        >
          <span class="hidden sm:inline">{{ t('common.next') }}</span>
          <i class="fa-solid fa-chevron-right text-[10px]" />
        </UiButton>
      </div>
    </div>
  </div>
</template>
