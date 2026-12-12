<script setup lang="ts">
import type { DataTableColumn, DataTableFilter } from '~/components/ui/DataTable.vue';
import type { ApiResponse, PaginationMeta } from '~/types/auth';

interface ErrorLogItem {
  id: string;
  source: 'API' | 'WEB';
  level: string;
  statusCode: number | null;
  method: string | null;
  path: string | null;
  message: string;
  stack: string | null;
  context: Record<string, unknown> | null;
  userId: string | null;
  telegramSent: boolean;
  createdAt: string;
}

interface ErrorLogStats {
  total: number;
  last24h: number;
  last7d: number;
  apiCount: number;
  webCount: number;
  telegramDelivered: number;
  telegramRate: number;
  dailySeries: { date: string; api: number; web: number }[];
  topRoutes: { path: string; source: string; count: number }[];
}

definePageMeta({ middleware: 'admin', layout: 'admin' });

const api = useApi();
const { user, hasPermission } = useAuth();
const toast = useToast();
const { t } = useI18n();

const logs = ref<ErrorLogItem[]>([]);
const stats = ref<ErrorLogStats | null>(null);
const meta = ref<PaginationMeta | null>(null);
const loading = ref(false);
const cleaning = ref(false);
const liveMode = ref(false);
const page = ref(1);
const limit = ref(20);
const search = ref('');
const filterValues = ref<Record<string, string>>({});
const selectedLog = ref<ErrorLogItem | null>(null);
let liveTimer: ReturnType<typeof setInterval> | null = null;

const canManage = computed(
  () => user.value?.role?.name === 'super-admin' || hasPermission('error-log:manage'),
);

const maxDailyTotal = computed(() => {
  const counts = stats.value?.dailySeries.map((d) => d.api + d.web) ?? [0];
  return Math.max(1, ...counts);
});

const columns = computed<DataTableColumn[]>(() => [
  { key: 'source', label: t('admin.colSource') },
  { key: 'message', label: t('admin.colMessage') },
  { key: 'telegramSent', label: t('admin.colTelegram') },
  { key: 'createdAt', label: t('admin.colTime') },
  { key: 'actions', label: '', align: 'right' },
]);

const tableFilters = computed<DataTableFilter[]>(() => [
  {
    key: 'source',
    label: t('admin.colSource'),
    placeholder: t('admin.allSources'),
    options: [
      { label: 'API', value: 'API' },
      { label: 'WEB', value: 'WEB' },
    ],
  },
]);

/** Fetches paginated error logs and monitoring stats from the API. */
async function loadDashboard() {
  loading.value = true;
  try {
    const [logsRes, statsRes] = await Promise.all([
      api<ApiResponse<ErrorLogItem[]>>('/error-logs', {
        query: {
          page: page.value,
          limit: limit.value,
          source: filterValues.value.source || undefined,
          search: search.value.trim() || undefined,
        },
      }),
      api<ApiResponse<ErrorLogStats>>('/error-logs/stats'),
    ]);
    logs.value = logsRes.data;
    meta.value = logsRes.meta ?? null;
    stats.value = statsRes.data;
  } catch {
    toast.error(t('admin.failedLoadErrorLogs'));
  } finally {
    loading.value = false;
  }
}

/** Triggers cleanup of old error logs beyond the retention period. */
async function handleCleanup() {
  cleaning.value = true;
  try {
    const res = await api<ApiResponse<{ deletedCount: number; retentionDays: number }>>(
      '/error-logs/cleanup',
      { method: 'POST' },
    );
    toast.success(
      t('admin.errorLogsCleaned', {
        count: res.data.deletedCount,
        days: res.data.retentionDays,
      }),
    );
    await loadDashboard();
  } catch {
    toast.error(t('admin.failedCleanupErrorLogs'));
  } finally {
    cleaning.value = false;
  }
}

/** Clears all recorded error logs. */
async function handleClearAll() {
  cleaning.value = true;
  try {
    await api('/error-logs', { method: 'DELETE' });
    toast.success(t('admin.errorLogsCleared'));
    page.value = 1;
    await loadDashboard();
  } catch {
    toast.error(t('admin.failedCleanupErrorLogs'));
  } finally {
    cleaning.value = false;
  }
}

watch(liveMode, (enabled) => {
  if (liveTimer) {
    clearInterval(liveTimer);
    liveTimer = null;
  }
  if (enabled) {
    liveTimer = setInterval(() => {
      void loadDashboard();
    }, 15_000);
  }
});

watch([page, limit, search, filterValues], () => {
  loadDashboard();
});

onMounted(() => {
  loadDashboard();
});

onUnmounted(() => {
  if (liveTimer) {
    clearInterval(liveTimer);
  }
});
</script>

<template>
  <div class="space-y-5">
    <!-- Header & Monitoring Controls -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold text-base-content">{{ t('admin.errorLogs') }}</h1>
        <p class="text-sm text-base-content/65">{{ t('admin.errorLogsSubtitle') }}</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <UiButton
          :variant="liveMode ? 'primary' : 'outline'"
          size="sm"
          @click="liveMode = !liveMode"
        >
          <span
            class="h-2 w-2 rounded-full"
            :class="liveMode ? 'animate-pulse bg-success' : 'bg-base-content/40'"
          />
          <span>{{ liveMode ? t('admin.liveOn') : t('admin.liveOff') }}</span>
        </UiButton>
        <UiButton
          variant="outline"
          size="sm"
          icon="fa-solid fa-rotate"
          :loading="loading"
          @click="loadDashboard"
        >
          {{ t('admin.refresh') }}
        </UiButton>
        <template v-if="canManage">
          <UiButton
            variant="outline"
            size="sm"
            icon="fa-solid fa-broom"
            :loading="cleaning"
            @click="handleCleanup"
          >
            {{ t('admin.cleanupOldLogs') }}
          </UiButton>
          <UiButton
            variant="ghost"
            size="sm"
            icon="fa-solid fa-trash"
            class="text-error"
            :loading="cleaning"
            @click="handleClearAll"
          >
            {{ t('admin.clearAllLogs') }}
          </UiButton>
        </template>
      </div>
    </div>

    <!-- KPI Cards -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div class="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-xs">
        <p class="text-xs font-medium text-base-content/60">{{ t('admin.errorsLast24h') }}</p>
        <p class="mt-1 text-2xl font-bold text-error">{{ stats?.last24h ?? 0 }}</p>
        <p class="mt-1 text-xs text-base-content/55">
          {{ t('admin.last7DaysCount', { count: stats?.last7d ?? 0 }) }}
        </p>
      </div>

      <div class="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-xs">
        <p class="text-xs font-medium text-base-content/60">{{ t('admin.totalErrors') }}</p>
        <p class="mt-1 text-2xl font-bold text-base-content">{{ stats?.total ?? 0 }}</p>
        <p class="mt-1 text-xs text-base-content/55">{{ t('admin.storedInDb') }}</p>
      </div>

      <div class="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-xs">
        <p class="text-xs font-medium text-base-content/60">{{ t('admin.apiVsWeb') }}</p>
        <div class="mt-1 flex items-baseline gap-2">
          <span class="text-2xl font-bold text-base-content">{{ stats?.apiCount ?? 0 }}</span>
          <span class="text-xs text-base-content/50">API</span>
          <span class="text-base-content/30">/</span>
          <span class="text-2xl font-bold text-warning">{{ stats?.webCount ?? 0 }}</span>
          <span class="text-xs text-base-content/50">WEB</span>
        </div>
        <p class="mt-1 text-xs text-base-content/55">{{ t('admin.sourceBreakdown') }}</p>
      </div>

      <div class="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-xs">
        <p class="text-xs font-medium text-base-content/60">{{ t('admin.telegramDelivery') }}</p>
        <p class="mt-1 text-2xl font-bold text-success">{{ stats?.telegramRate ?? 100 }}%</p>
        <p class="mt-1 text-xs text-base-content/55">
          {{ t('admin.alertsDelivered', { count: stats?.telegramDelivered ?? 0 }) }}
        </p>
      </div>
    </div>

    <!-- 7-Day Trend + Top Failing Routes -->
    <div class="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <div class="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-xs lg:col-span-2">
        <div class="mb-3 flex items-center justify-between">
          <h2 class="text-sm font-semibold text-base-content">{{ t('admin.errorTrend7d') }}</h2>
          <div class="flex items-center gap-3 text-xs text-base-content/70">
            <span class="flex items-center gap-1.5">
              <span class="h-2.5 w-2.5 rounded-xs bg-error" /> API
            </span>
            <span class="flex items-center gap-1.5">
              <span class="h-2.5 w-2.5 rounded-xs bg-warning" /> WEB
            </span>
          </div>
        </div>
        <div class="flex h-36 items-end gap-2 pt-2">
          <div
            v-for="day in stats?.dailySeries ?? []"
            :key="day.date"
            class="flex flex-1 flex-col items-center gap-1.5"
            :title="`${day.date}: ${day.api} API, ${day.web} WEB`"
          >
            <span class="text-[11px] font-medium text-base-content/65">
              {{ day.api + day.web }}
            </span>
            <div class="flex h-24 w-full max-w-10 flex-col justify-end overflow-hidden rounded-t-lg bg-base-200/70">
              <div
                class="w-full bg-warning transition-all"
                :style="{ height: `${Math.round((day.web / maxDailyTotal) * 100)}%` }"
              />
              <div
                class="w-full bg-error transition-all"
                :style="{ height: `${Math.round((day.api / maxDailyTotal) * 100)}%` }"
              />
            </div>
            <span class="text-[11px] text-base-content/55">{{ day.date.slice(5) }}</span>
          </div>
        </div>
      </div>

      <div class="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-xs">
        <h2 class="mb-3 text-sm font-semibold text-base-content">{{ t('admin.topFailingRoutes') }}</h2>
        <div v-if="(stats?.topRoutes.length ?? 0) === 0" class="py-8 text-center text-xs text-base-content/50">
          {{ t('common.noRecordsFound') }}
        </div>
        <div v-else class="space-y-2">
          <button
            v-for="route in stats?.topRoutes ?? []"
            :key="`${route.source}:${route.path}`"
            type="button"
            class="flex w-full items-center justify-between gap-2 rounded-xl border border-base-200 px-3 py-2 text-left text-xs transition hover:bg-base-200/60 cursor-pointer"
            @click="search = route.path; page = 1"
          >
            <div class="flex min-w-0 items-center gap-2">
              <span
                class="badge badge-xs font-semibold"
                :class="route.source === 'API' ? 'badge-error badge-soft' : 'badge-warning badge-soft'"
              >
                {{ route.source }}
              </span>
              <code class="truncate text-base-content">{{ route.path }}</code>
            </div>
            <span class="badge badge-sm badge-ghost font-semibold">{{ route.count }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Filterable Logs Table -->
    <div class="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-xs">
      <UiDataTable
        v-model:search="search"
        v-model:filter-values="filterValues"
        searchable
        :search-placeholder="t('admin.searchErrorLogsPlaceholder')"
        :filters="tableFilters"
        :columns="columns"
        :data="logs"
        :loading="loading"
        :page="page"
        :limit="limit"
        :total="meta?.total ?? 0"
        :total-pages="meta?.totalPages ?? 1"
        :empty-text="t('common.noRecordsFound')"
        @update:page="page = $event"
        @update:limit="limit = $event"
      >
        <template #cell-source="{ row }">
          <span
            class="badge badge-sm font-semibold"
            :class="
              (row as ErrorLogItem).source === 'API'
                ? 'badge-error badge-soft'
                : 'badge-warning badge-soft'
            "
          >
            {{ (row as ErrorLogItem).source }}
          </span>
        </template>

        <template #cell-message="{ row }">
          <div class="max-w-md">
            <p class="truncate font-medium text-base-content">
              {{ (row as ErrorLogItem).message }}
            </p>
            <p v-if="(row as ErrorLogItem).path" class="truncate text-xs text-base-content/60">
              {{ [(row as ErrorLogItem).method, (row as ErrorLogItem).path].filter(Boolean).join(' ') }}
              <span v-if="(row as ErrorLogItem).statusCode">
                · {{ (row as ErrorLogItem).statusCode }}
              </span>
            </p>
          </div>
        </template>

        <template #cell-telegramSent="{ row }">
          <span
            class="badge badge-sm"
            :class="(row as ErrorLogItem).telegramSent ? 'badge-success badge-soft' : 'badge-ghost'"
          >
            {{ (row as ErrorLogItem).telegramSent ? t('admin.telegramSent') : t('admin.telegramPending') }}
          </span>
        </template>

        <template #cell-createdAt="{ row }">
          <span class="text-xs text-base-content/70">
            {{ new Date((row as ErrorLogItem).createdAt).toLocaleString() }}
          </span>
        </template>

        <template #cell-actions="{ row }">
          <UiButton
            variant="ghost"
            size="xs"
            icon="fa-solid fa-eye"
            @click="selectedLog = row as ErrorLogItem"
          >
            {{ t('admin.viewDetails') }}
          </UiButton>
        </template>
      </UiDataTable>
    </div>

    <!-- Error Detail Modal -->
    <dialog class="modal" :class="{ 'modal-open': Boolean(selectedLog) }">
      <div v-if="selectedLog" class="modal-box max-w-2xl space-y-4">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span
              class="badge badge-sm font-semibold"
              :class="selectedLog.source === 'API' ? 'badge-error badge-soft' : 'badge-warning badge-soft'"
            >
              {{ selectedLog.source }}
            </span>
            <h3 class="text-base font-bold">{{ t('admin.errorDetails') }}</h3>
          </div>
          <span class="text-xs text-base-content/60">
            {{ new Date(selectedLog.createdAt).toLocaleString() }}
          </span>
        </div>

        <div class="space-y-2 text-sm">
          <p class="font-medium text-base-content">{{ selectedLog.message }}</p>
          <p v-if="selectedLog.path" class="text-xs text-base-content/70">
            <code>{{ [selectedLog.method, selectedLog.path].filter(Boolean).join(' ') }}</code>
            <span v-if="selectedLog.statusCode"> · HTTP {{ selectedLog.statusCode }}</span>
          </p>
          <div v-if="selectedLog.stack" class="space-y-1">
            <p class="text-xs font-semibold text-base-content/70">{{ t('admin.stackTrace') }}</p>
            <pre class="max-h-56 overflow-auto rounded-xl bg-base-200 p-3 text-xs">{{ selectedLog.stack }}</pre>
          </div>
          <div v-if="selectedLog.context" class="space-y-1">
            <p class="text-xs font-semibold text-base-content/70">{{ t('admin.contextData') }}</p>
            <pre class="max-h-40 overflow-auto rounded-xl bg-base-200 p-3 text-xs">{{ JSON.stringify(selectedLog.context, null, 2) }}</pre>
          </div>
        </div>

        <div class="modal-action">
          <UiButton type="button" variant="ghost" @click="selectedLog = null">
            {{ t('common.close') }}
          </UiButton>
        </div>
      </div>
      <form method="dialog" class="modal-backdrop" @click="selectedLog = null">
        <button type="button">{{ t('common.close') }}</button>
      </form>
    </dialog>
  </div>
</template>
