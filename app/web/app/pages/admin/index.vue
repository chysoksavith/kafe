<script setup lang="ts">
import type { ChartData, ChartOptions } from 'chart.js';
import type { DataTableColumn } from '~/components/ui/DataTable.vue';
import type {
  AdminUserItem,
  ApiResponse,
  PaginationMeta,
  PlanSummary,
} from '~/types/auth';
import type { CategoryItem, Place } from '~/types/map';

definePageMeta({ middleware: 'admin', layout: 'admin' });

interface DailyPoint {
  date: string;
  count: number;
}

interface ActivityStatsSummary {
  last24h: number;
  last7d: number;
  uniqueUsers24h: number;
  dailySeries: DailyPoint[];
}

interface ErrorStatsSummary {
  last24h: number;
  last7d: number;
  dailySeries: DailyPoint[];
}

const api = useApi();
const { user, hasPermission } = useAuth();
const { planModeEnabled, fetchSettings } = useSettings();
const { t } = useI18n();

const loadingStats = ref(true);
const loadingUsers = ref(false);
const totalUsers = ref<number | null>(null);
const totalPlaces = ref<number | null>(null);
const totalCategories = ref<number | null>(null);
const plans = ref<PlanSummary[]>([]);
const activityStats = ref<ActivityStatsSummary | null>(null);
const errorStats = ref<ErrorStatsSummary | null>(null);
const recentUsers = ref<AdminUserItem[]>([]);
const usersMeta = ref<PaginationMeta | null>(null);
const page = ref(1);
const limit = ref(5);

const canUsers = computed(
  () => user.value?.role?.name === 'super-admin' || hasPermission('user:read'),
);
const canRoles = computed(
  () => user.value?.role?.name === 'super-admin' || hasPermission('role:read'),
);
const canCategories = computed(
  () => user.value?.role?.name === 'super-admin' || hasPermission('category:manage'),
);
const canActivityLogs = computed(
  () => user.value?.role?.name === 'super-admin' || hasPermission('activity-log:read'),
);
const canErrorLogs = computed(
  () => user.value?.role?.name === 'super-admin' || hasPermission('error-log:read'),
);

const userColumns = computed<DataTableColumn[]>(() => [
  { key: 'name', label: t('admin.colUser') },
  { key: 'role', label: t('admin.colRole') },
  { key: 'isActive', label: t('admin.colStatus') },
  { key: 'createdAt', label: t('admin.colJoined'), align: 'right' },
]);

const trendChartData = computed<ChartData<'line'>>(() => {
  const activitySeries = activityStats.value?.dailySeries ?? [];
  const errorMap = new Map(
    (errorStats.value?.dailySeries ?? []).map((point) => [point.date, point.count]),
  );

  const datasets: ChartData<'line'>['datasets'] = [
    {
      label: t('admin.activityLogs'),
      data: activitySeries.map((point) => point.count),
      borderColor: '#6f4e37',
      backgroundColor: 'rgba(111, 78, 55, 0.12)',
      fill: true,
      tension: 0.35,
      pointRadius: 3,
      pointHoverRadius: 5,
    },
  ];

  if (canErrorLogs.value) {
    datasets.push({
      label: t('admin.errorLogs'),
      data: activitySeries.map((point) => errorMap.get(point.date) ?? 0),
      borderColor: '#ef4444',
      backgroundColor: 'rgba(239, 68, 68, 0.08)',
      fill: true,
      tension: 0.35,
      pointRadius: 3,
      pointHoverRadius: 5,
    });
  }

  return {
    labels: activitySeries.map((point) => point.date.slice(5)),
    datasets,
  };
});

const trendChartOptions: ChartOptions<'line'> = {
  interaction: { mode: 'index', intersect: false },
  plugins: {
    legend: {
      position: 'top',
      align: 'end',
      labels: { boxWidth: 10, usePointStyle: true, font: { size: 11 } },
    },
  },
  scales: {
    x: {
      grid: { display: false },
      ticks: { font: { size: 11 } },
    },
    y: {
      beginAtZero: true,
      ticks: { precision: 0, font: { size: 11 } },
      grid: { color: 'rgba(0, 0, 0, 0.06)' },
    },
  },
};

const PLAN_COLORS = ['#6f4e37', '#d97706', '#059669', '#2563eb', '#7c3aed'];

const planChartData = computed<ChartData<'doughnut'>>(() => ({
  labels: plans.value.map((p) => `${p.name} (${p._count?.users ?? 0})`),
  datasets: [
    {
      data: plans.value.map((p) => p._count?.users ?? 0),
      backgroundColor: plans.value.map((_, i) => PLAN_COLORS[i % PLAN_COLORS.length]!),
      borderWidth: 2,
      borderColor: '#ffffff',
    },
  ],
}));

const planChartOptions: ChartOptions<'doughnut'> = {
  cutout: '66%',
  plugins: {
    legend: {
      position: 'bottom',
      labels: { boxWidth: 10, usePointStyle: true, padding: 14, font: { size: 11 } },
    },
  },
};

/** Loads summary KPIs, 7-day trends, plan breakdown, and recent users. */
async function loadOverview() {
  loadingStats.value = true;
  if (canUsers.value) {
    loadingUsers.value = true;
  }

  const [usersRes, placesRes, categoriesRes, plansRes, activityRes, errorRes] =
    await Promise.all([
      canUsers.value
        ? api<ApiResponse<AdminUserItem[]>>('/users', {
            query: { page: page.value, limit: limit.value },
          }).catch(() => null)
        : Promise.resolve(null),
      api<ApiResponse<Place[]>>('/places', { query: { limit: 1 } }).catch(() => null),
      api<ApiResponse<CategoryItem[]>>('/categories').catch(() => null),
      canUsers.value
        ? api<ApiResponse<PlanSummary[]>>('/plans/all').catch(() => null)
        : Promise.resolve(null),
      canActivityLogs.value
        ? api<ApiResponse<ActivityStatsSummary>>('/activity-logs/stats').catch(() => null)
        : Promise.resolve(null),
      canErrorLogs.value
        ? api<ApiResponse<ErrorStatsSummary>>('/error-logs/stats').catch(() => null)
        : Promise.resolve(null),
      fetchSettings(),
    ]);

  totalUsers.value = usersRes?.meta?.total ?? null;
  recentUsers.value = usersRes?.data ?? [];
  usersMeta.value = usersRes?.meta ?? null;
  totalPlaces.value = placesRes?.meta?.total ?? placesRes?.data?.length ?? null;
  totalCategories.value = categoriesRes?.data?.length ?? null;
  plans.value = plansRes?.data ?? [];
  activityStats.value = activityRes?.data ?? null;
  errorStats.value = errorRes?.data ?? null;
  loadingStats.value = false;
  loadingUsers.value = false;
}

/** Reloads the recent users table on page or limit change. */
async function reloadUsers() {
  if (!canUsers.value) {
    return;
  }
  loadingUsers.value = true;
  try {
    const res = await api<ApiResponse<AdminUserItem[]>>('/users', {
      query: { page: page.value, limit: limit.value },
    });
    recentUsers.value = res.data;
    usersMeta.value = res.meta ?? null;
    totalUsers.value = res.meta?.total ?? totalUsers.value;
  } finally {
    loadingUsers.value = false;
  }
}

/** Handles table page changes. */
function handlePageChange(nextPage: number) {
  page.value = nextPage;
  void reloadUsers();
}

/** Handles table rows-per-page changes. */
function handleLimitChange(nextLimit: number) {
  limit.value = nextLimit;
  page.value = 1;
  void reloadUsers();
}

/** Formats ISO date strings into a short readable date. */
function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString();
}

onMounted(loadOverview);
</script>

<template>
  <div class="flex flex-col gap-6 w-full">
    <!-- Header -->
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold text-base-content">{{ t('admin.overview') }}</h1>
        <p class="text-sm text-base-content/65 mt-0.5">
          {{ t('admin.welcomeBack', { name: user?.name ?? '' }) }}
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <UiButton v-if="canUsers" to="/admin/users" variant="outline" size="sm">
          <i class="fa-solid fa-users text-xs" />
          <span>{{ t('admin.users') }}</span>
        </UiButton>
        <UiButton v-if="canCategories" to="/admin/categories" variant="outline" size="sm">
          <i class="fa-solid fa-tags text-xs" />
          <span>{{ t('admin.categories') }}</span>
        </UiButton>
        <UiButton v-if="canRoles" to="/admin/roles" size="sm">
          <i class="fa-solid fa-shield-halved text-xs" />
          <span>{{ t('admin.roles') }}</span>
        </UiButton>
      </div>
    </div>

    <!-- 4-Column KPI Stat Cards -->
    <section class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <UiStatCard
        v-if="canUsers"
        :title="t('admin.totalUsers')"
        :value="totalUsers ?? '—'"
        icon="fa-solid fa-users"
        icon-bg-class="bg-primary/10 text-primary"
        :loading="loadingStats"
        :subtitle="t('admin.registeredAccounts')"
        to="/admin/users"
        :action-label="t('admin.manage')"
      />

      <UiStatCard
        :title="t('admin.totalPlaces')"
        :value="totalPlaces ?? '—'"
        icon="fa-solid fa-location-dot"
        icon-bg-class="bg-success/10 text-success"
        :loading="loadingStats"
        :subtitle="t('admin.totalPlacesSubtitle')"
        to="/"
        :action-label="t('common.viewMap')"
      />

      <UiStatCard
        :title="t('admin.activeCategories')"
        :value="totalCategories ?? '—'"
        icon="fa-solid fa-tags"
        icon-bg-class="bg-secondary/10 text-secondary"
        :loading="loadingStats"
        :subtitle="t('admin.activeCategoriesSubtitle')"
        :to="canCategories ? '/admin/categories' : undefined"
        :action-label="canCategories ? t('admin.configure') : undefined"
      />

      <UiStatCard
        v-if="canActivityLogs || canErrorLogs"
        :title="canActivityLogs ? t('admin.eventsLast24h') : t('admin.errorsLast24h')"
        :value="canActivityLogs ? (activityStats?.last24h ?? 0) : (errorStats?.last24h ?? 0)"
        :icon="canActivityLogs ? 'fa-solid fa-bolt' : 'fa-solid fa-bug'"
        :icon-bg-class="canActivityLogs ? 'bg-info/10 text-info' : 'bg-error/10 text-error'"
        :loading="loadingStats"
        :subtitle="
          canActivityLogs
            ? t('admin.last7DaysCount', { count: activityStats?.last7d ?? 0 })
            : t('admin.last7DaysCount', { count: errorStats?.last7d ?? 0 })
        "
        :to="canActivityLogs ? '/admin/activity-logs' : '/admin/error-logs'"
        :action-label="t('admin.viewDetails')"
      />
    </section>

    <!-- Chart.js Analytics Row -->
    <section
      v-if="canActivityLogs || (canUsers && plans.length > 0)"
      class="grid grid-cols-1 lg:grid-cols-3 gap-4"
    >
      <!-- 7-Day Activity vs Errors Line Chart -->
      <div
        v-if="canActivityLogs"
        class="lg:col-span-2 rounded-2xl border border-base-300 bg-base-100 p-5 shadow-xs space-y-3"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-sm font-semibold text-base-content">
              {{ t('admin.activityAndErrors7d') }}
            </h2>
            <p class="text-xs text-base-content/60">
              {{ t('admin.activeUsers24h') }}: {{ activityStats?.uniqueUsers24h ?? 0 }}
            </p>
          </div>
        </div>

        <UiChart
          type="line"
          :data="trendChartData"
          :options="trendChartOptions"
          height-class="h-56"
        />
      </div>

      <!-- Plan Distribution Doughnut Chart -->
      <div
        v-if="canUsers && plans.length > 0"
        class="rounded-2xl border border-base-300 bg-base-100 p-5 shadow-xs flex flex-col justify-between gap-3"
      >
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-sm font-semibold text-base-content">
            {{ t('admin.planDistribution') }}
          </h2>
          <NuxtLink
            to="/admin/plans"
            class="badge badge-xs cursor-pointer"
            :class="planModeEnabled ? 'badge-success badge-soft' : 'badge-ghost'"
          >
            {{ t('admin.planModeStatus') }}:
            {{ planModeEnabled ? t('common.active') : t('common.disabled') }}
          </NuxtLink>
        </div>

        <UiChart
          type="doughnut"
          :data="planChartData"
          :options="planChartOptions"
          height-class="h-56"
        />
      </div>
    </section>

    <!-- Paginated Recent Users Table -->
    <section v-if="canUsers" class="flex flex-col gap-3">
      <UiDataTable
        :columns="userColumns"
        :data="recentUsers"
        :loading="loadingUsers"
        :page="page"
        :limit="limit"
        :total="usersMeta?.total ?? 0"
        :total-pages="usersMeta?.totalPages ?? 1"
        :page-size-options="[5, 10, 20]"
        :empty-text="t('admin.noUsersFound')"
        @update:page="handlePageChange"
        @update:limit="handleLimitChange"
      >
        <template #toolbar>
          <div>
            <h2 class="text-base font-semibold text-base-content">{{ t('admin.accounts') }}</h2>
            <p class="text-xs text-base-content/60">{{ t('admin.accountsSubtitle') }}</p>
          </div>
          <UiButton to="/admin/users" variant="ghost" size="xs">
            {{ t('admin.openUserManagement') }}
            <i class="fa-solid fa-arrow-right text-[10px]" />
          </UiButton>
        </template>

        <template #cell-name="{ row }">
          <div class="font-medium text-base-content">{{ row.name }}</div>
          <div class="text-xs text-base-content/60">{{ row.email }}</div>
        </template>

        <template #cell-role="{ row }">
          <span class="badge badge-ghost badge-sm">{{ row.role.label }}</span>
        </template>

        <template #cell-isActive="{ row }">
          <span
            class="badge badge-sm"
            :class="row.isActive ? 'badge-success badge-soft' : 'badge-error badge-soft'"
          >
            {{ row.isActive ? t('common.active') : t('common.disabled') }}
          </span>
        </template>

        <template #cell-createdAt="{ row }">
          <span class="text-xs text-base-content/65">{{ formatDate(row.createdAt) }}</span>
        </template>
      </UiDataTable>
    </section>
  </div>
</template>
