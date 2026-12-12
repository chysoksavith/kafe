<script setup lang="ts">
import type { DataTableColumn, DataTableFilter } from '~/components/ui/DataTable.vue';
import type { ApiResponse, PaginationMeta } from '~/types/auth';

interface ActivityLogItem {
  id: string;
  userId: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  summary: string;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
  } | null;
}

interface ActivityStats {
  total: number;
  last24h: number;
  last7d: number;
  uniqueUsers24h: number;
  topAction: string | null;
  dailySeries: { date: string; count: number }[];
  actionBreakdown: { action: string; count: number }[];
  topUsers: { userId: string; name: string; email: string; count: number }[];
}

definePageMeta({ middleware: 'admin', layout: 'admin' });

const api = useApi();
const { user, hasPermission } = useAuth();
const toast = useToast();
const { t } = useI18n();

const logs = ref<ActivityLogItem[]>([]);
const stats = ref<ActivityStats | null>(null);
const meta = ref<PaginationMeta | null>(null);
const loading = ref(false);
const cleaning = ref(false);
const liveMode = ref(false);
const page = ref(1);
const limit = ref(20);
const search = ref('');
const filterValues = ref<Record<string, string>>({});
const selectedLog = ref<ActivityLogItem | null>(null);
let liveTimer: ReturnType<typeof setInterval> | null = null;

const canManage = computed(
  () => user.value?.role?.name === 'super-admin' || hasPermission('activity-log:manage'),
);

const maxDailyCount = computed(() => {
  const counts = stats.value?.dailySeries.map((d) => d.count) ?? [0];
  return Math.max(1, ...counts);
});

const columns = computed<DataTableColumn[]>(() => [
  { key: 'action', label: t('admin.colAction') },
  { key: 'user', label: t('admin.colUser') },
  { key: 'summary', label: t('admin.colSummary') },
  { key: 'createdAt', label: t('admin.colTime') },
  { key: 'actions', label: '', align: 'right' },
]);

const tableFilters = computed<DataTableFilter[]>(() => [
  {
    key: 'action',
    label: t('admin.colAction'),
    placeholder: t('admin.allActions'),
    options: [
      { label: 'AUTH_LOGIN', value: 'AUTH_LOGIN' },
      { label: 'AUTH_REGISTER', value: 'AUTH_REGISTER' },
      { label: 'USER_ROLE_UPDATED', value: 'USER_ROLE_UPDATED' },
      { label: 'USER_STATUS_UPDATED', value: 'USER_STATUS_UPDATED' },
      { label: 'ROLE_CREATED', value: 'ROLE_CREATED' },
      { label: 'ROLE_UPDATED', value: 'ROLE_UPDATED' },
      { label: 'ROLE_DELETED', value: 'ROLE_DELETED' },
      { label: 'CATEGORY_CREATED', value: 'CATEGORY_CREATED' },
      { label: 'CATEGORY_UPDATED', value: 'CATEGORY_UPDATED' },
      { label: 'CATEGORY_DELETED', value: 'CATEGORY_DELETED' },
      { label: 'ERROR_LOGS_CLEANUP', value: 'ERROR_LOGS_CLEANUP' },
      { label: 'ERROR_LOGS_CLEARED', value: 'ERROR_LOGS_CLEARED' },
    ],
  },
]);

/** Fetches paginated activity logs and monitoring stats from the API. */
async function loadDashboard() {
  loading.value = true;
  try {
    const [logsRes, statsRes] = await Promise.all([
      api<ApiResponse<ActivityLogItem[]>>('/activity-logs', {
        query: {
          page: page.value,
          limit: limit.value,
          action: filterValues.value.action || undefined,
          search: search.value.trim() || undefined,
        },
      }),
      api<ApiResponse<ActivityStats>>('/activity-logs/stats'),
    ]);
    logs.value = logsRes.data;
    meta.value = logsRes.meta ?? null;
    stats.value = statsRes.data;
  } catch {
    toast.error(t('admin.failedLoadActivityLogs'));
  } finally {
    loading.value = false;
  }
}

/** Triggers cleanup of old activity logs beyond the retention period. */
async function handleCleanup() {
  cleaning.value = true;
  try {
    const res = await api<ApiResponse<{ deletedCount: number; retentionDays: number }>>(
      '/activity-logs/cleanup',
      { method: 'POST' },
    );
    toast.success(
      t('admin.activityLogsCleaned', {
        count: res.data.deletedCount,
        days: res.data.retentionDays,
      }),
    );
    await loadDashboard();
  } catch {
    toast.error(t('admin.failedCleanupActivityLogs'));
  } finally {
    cleaning.value = false;
  }
}

/** Clears all recorded activity logs. */
async function handleClearAll() {
  cleaning.value = true;
  try {
    await api('/activity-logs', { method: 'DELETE' });
    toast.success(t('admin.activityLogsCleared'));
    page.value = 1;
    await loadDashboard();
  } catch {
    toast.error(t('admin.failedCleanupActivityLogs'));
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
        <h1 class="text-xl font-bold text-base-content">{{ t('admin.activityLogs') }}</h1>
        <p class="text-sm text-base-content/65">{{ t('admin.activityLogsSubtitle') }}</p>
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
        <p class="text-xs font-medium text-base-content/60">{{ t('admin.eventsLast24h') }}</p>
        <p class="mt-1 text-2xl font-bold text-primary">{{ stats?.last24h ?? 0 }}</p>
        <p class="mt-1 text-xs text-base-content/55">
          {{ t('admin.last7DaysCount', { count: stats?.last7d ?? 0 }) }}
        </p>
      </div>

      <div class="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-xs">
        <p class="text-xs font-medium text-base-content/60">{{ t('admin.activeUsers24h') }}</p>
        <p class="mt-1 text-2xl font-bold text-success">{{ stats?.uniqueUsers24h ?? 0 }}</p>
        <p class="mt-1 text-xs text-base-content/55">{{ t('admin.distinctAccounts') }}</p>
      </div>

      <div class="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-xs">
        <p class="text-xs font-medium text-base-content/60">{{ t('admin.totalEvents') }}</p>
        <p class="mt-1 text-2xl font-bold text-base-content">{{ stats?.total ?? 0 }}</p>
        <p class="mt-1 text-xs text-base-content/55">{{ t('admin.storedInDb') }}</p>
      </div>

      <div class="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-xs">
        <p class="text-xs font-medium text-base-content/60">{{ t('admin.topAction7d') }}</p>
        <p class="mt-2 truncate font-mono text-sm font-bold text-base-content">
          {{ stats?.topAction ?? '—' }}
        </p>
        <p class="mt-1 text-xs text-base-content/55">{{ t('admin.mostFrequentAction') }}</p>
      </div>
    </div>

    <!-- 7-Day Activity Trend + Action Breakdown / Top Users -->
    <div class="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <div class="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-xs">
        <h2 class="mb-3 text-sm font-semibold text-base-content">{{ t('admin.activityTrend7d') }}</h2>
        <div class="flex h-36 items-end gap-2 pt-2">
          <div
            v-for="day in stats?.dailySeries ?? []"
            :key="day.date"
            class="flex flex-1 flex-col items-center gap-1.5"
            :title="`${day.date}: ${day.count}`"
          >
            <span class="text-[11px] font-medium text-base-content/65">{{ day.count }}</span>
            <div class="flex h-24 w-full max-w-9 flex-col justify-end overflow-hidden rounded-t-lg bg-base-200/70">
              <div
                class="w-full bg-primary transition-all"
                :style="{ height: `${Math.round((day.count / maxDailyCount) * 100)}%` }"
              />
            </div>
            <span class="text-[11px] text-base-content/55">{{ day.date.slice(5) }}</span>
          </div>
        </div>
      </div>

      <div class="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-xs">
        <h2 class="mb-3 text-sm font-semibold text-base-content">{{ t('admin.actionBreakdown7d') }}</h2>
        <div v-if="(stats?.actionBreakdown.length ?? 0) === 0" class="py-8 text-center text-xs text-base-content/50">
          {{ t('common.noRecordsFound') }}
        </div>
        <div v-else class="flex flex-wrap gap-2">
          <button
            v-for="item in stats?.actionBreakdown ?? []"
            :key="item.action"
            type="button"
            class="flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs transition cursor-pointer"
            :class="
              filterValues.action === item.action
                ? 'border-primary bg-primary/10 font-semibold text-primary'
                : 'border-base-300 bg-base-100 text-base-content hover:bg-base-200/60'
            "
            @click="
              filterValues = {
                ...filterValues,
                action: filterValues.action === item.action ? '' : item.action,
              };
              page = 1;
            "
          >
            <code>{{ item.action }}</code>
            <span class="badge badge-xs badge-ghost font-semibold">{{ item.count }}</span>
          </button>
        </div>
      </div>

      <div class="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-xs">
        <h2 class="mb-3 text-sm font-semibold text-base-content">{{ t('admin.topActiveUsers7d') }}</h2>
        <div v-if="(stats?.topUsers.length ?? 0) === 0" class="py-8 text-center text-xs text-base-content/50">
          {{ t('common.noRecordsFound') }}
        </div>
        <div v-else class="space-y-2">
          <button
            v-for="actor in stats?.topUsers ?? []"
            :key="actor.userId"
            type="button"
            class="flex w-full items-center justify-between gap-2 rounded-xl border border-base-200 px-3 py-2 text-left text-xs transition hover:bg-base-200/60 cursor-pointer"
            @click="search = actor.email; page = 1"
          >
            <div class="min-w-0">
              <p class="truncate font-medium text-base-content">{{ actor.name }}</p>
              <p class="truncate text-[11px] text-base-content/55">{{ actor.email }}</p>
            </div>
            <span class="badge badge-sm badge-primary badge-soft font-semibold">{{ actor.count }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Filterable Activity Table -->
    <div class="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-xs">
      <UiDataTable
        v-model:search="search"
        v-model:filter-values="filterValues"
        searchable
        :search-placeholder="t('admin.searchActivityLogsPlaceholder')"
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
        <template #cell-action="{ row }">
          <code class="rounded bg-base-200 px-2 py-0.5 text-xs font-semibold text-base-content">
            {{ (row as ActivityLogItem).action }}
          </code>
        </template>

        <template #cell-user="{ row }">
          <div v-if="(row as ActivityLogItem).user">
            <p class="font-medium text-base-content">{{ (row as ActivityLogItem).user?.name }}</p>
            <p class="text-xs text-base-content/60">{{ (row as ActivityLogItem).user?.email }}</p>
          </div>
          <span v-else class="text-xs text-base-content/50">{{ t('admin.systemActor') }}</span>
        </template>

        <template #cell-summary="{ row }">
          <div class="max-w-md">
            <p class="text-sm text-base-content">{{ (row as ActivityLogItem).summary }}</p>
            <p v-if="(row as ActivityLogItem).ipAddress" class="text-xs text-base-content/55">
              IP: {{ (row as ActivityLogItem).ipAddress }}
            </p>
          </div>
        </template>

        <template #cell-createdAt="{ row }">
          <span class="text-xs text-base-content/70">
            {{ new Date((row as ActivityLogItem).createdAt).toLocaleString() }}
          </span>
        </template>

        <template #cell-actions="{ row }">
          <UiButton
            variant="ghost"
            size="xs"
            icon="fa-solid fa-eye"
            @click="selectedLog = row as ActivityLogItem"
          >
            {{ t('admin.viewDetails') }}
          </UiButton>
        </template>
      </UiDataTable>
    </div>

    <!-- Activity Detail Modal -->
    <dialog class="modal" :class="{ 'modal-open': Boolean(selectedLog) }">
      <div v-if="selectedLog" class="modal-box max-w-xl space-y-4">
        <div class="flex items-center justify-between gap-2">
          <code class="rounded bg-base-200 px-2 py-0.5 text-xs font-bold">
            {{ selectedLog.action }}
          </code>
          <span class="text-xs text-base-content/60">
            {{ new Date(selectedLog.createdAt).toLocaleString() }}
          </span>
        </div>

        <div class="space-y-2 text-sm">
          <p class="font-medium text-base-content">{{ selectedLog.summary }}</p>
          <p v-if="selectedLog.user" class="text-xs text-base-content/70">
            {{ selectedLog.user.name }} ({{ selectedLog.user.email }})
          </p>
          <p v-if="selectedLog.targetType || selectedLog.targetId" class="text-xs text-base-content/70">
            {{ selectedLog.targetType }}: <code>{{ selectedLog.targetId }}</code>
          </p>
          <p v-if="selectedLog.ipAddress" class="text-xs text-base-content/70">
            IP: <code>{{ selectedLog.ipAddress }}</code>
          </p>
          <div v-if="selectedLog.metadata" class="space-y-1">
            <p class="text-xs font-semibold text-base-content/70">{{ t('admin.contextData') }}</p>
            <pre class="max-h-48 overflow-auto rounded-xl bg-base-200 p-3 text-xs">{{ JSON.stringify(selectedLog.metadata, null, 2) }}</pre>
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
