<script setup lang="ts">
import type { DataTableColumn } from '~/components/ui/DataTable.vue';
import type { AdminUserItem, ApiResponse, PaginationMeta, RoleItem } from '~/types/auth';

definePageMeta({ middleware: 'admin', layout: 'admin' });

const api = useApi();
const { user, hasPermission } = useAuth();
const { t } = useI18n();

const loadingStats = ref(true);
const loadingUsers = ref(false);
const totalUsers = ref<number | null>(null);
const totalRoles = ref<number | null>(null);
const recentUsers = ref<AdminUserItem[]>([]);
const usersMeta = ref<PaginationMeta | null>(null);
const page = ref(1);
const limit = ref(10);

const canUsers = computed(
  () => user.value?.role?.name === 'super-admin' || hasPermission('user:read'),
);
const canRoles = computed(
  () => user.value?.role?.name === 'super-admin' || hasPermission('role:read'),
);

const userColumns = computed<DataTableColumn[]>(() => [
  { key: 'name', label: t('admin.colUser') },
  { key: 'role', label: t('admin.colRole') },
  { key: 'isActive', label: t('admin.colStatus') },
  { key: 'createdAt', label: t('admin.colJoined'), align: 'right' },
]);

/** Loads summary KPIs and recent users for the dashboard overview. */
async function loadOverview() {
  loadingStats.value = true;
  if (canUsers.value) {
    loadingUsers.value = true;
  }

  const [usersRes, rolesRes] = await Promise.all([
    canUsers.value
      ? api<ApiResponse<AdminUserItem[]>>('/users', {
          query: { page: page.value, limit: limit.value },
        }).catch(() => null)
      : Promise.resolve(null),
    canRoles.value
      ? api<ApiResponse<RoleItem[]>>('/roles').catch(() => null)
      : Promise.resolve(null),
  ]);

  totalUsers.value = usersRes?.meta?.total ?? null;
  recentUsers.value = usersRes?.data ?? [];
  usersMeta.value = usersRes?.meta ?? null;
  totalRoles.value = rolesRes?.data?.length ?? null;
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
      <div class="flex items-center gap-2">
        <UiButton v-if="canUsers" to="/admin/users" variant="outline" size="sm">
          <i class="fa-solid fa-users text-xs" />
          <span>{{ t('admin.users') }}</span>
        </UiButton>
        <UiButton v-if="canRoles" to="/admin/roles" size="sm">
          <i class="fa-solid fa-shield-halved text-xs" />
          <span>{{ t('admin.roles') }}</span>
        </UiButton>
      </div>
    </div>

    <!-- Clean KPI / Stat Cards -->
    <section v-if="canUsers || canRoles" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <UiStatCard
        v-if="canUsers"
        :title="t('admin.totalUsers')"
        :value="totalUsers ?? '—'"
        icon="fa-solid fa-users"
        icon-bg-class="bg-primary/10 text-primary"
        :loading="loadingStats"
        :subtitle="t('admin.registeredAccounts')"
        :to="'/admin/users'"
        :action-label="t('admin.manage')"
      />

      <UiStatCard
        v-if="canRoles"
        :title="t('admin.configuredRoles')"
        :value="totalRoles ?? '—'"
        icon="fa-solid fa-shield-halved"
        icon-bg-class="bg-secondary/10 text-secondary"
        :loading="loadingStats"
        :subtitle="t('admin.dynamicRbacRoles')"
        :to="'/admin/roles'"
        :action-label="t('admin.configure')"
      />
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
