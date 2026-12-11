<script setup lang="ts">
import type { SelectOption } from '~/components/form/Select.vue';
import type { DataTableColumn, DataTableFilter } from '~/components/ui/DataTable.vue';
import type { AdminUserItem, ApiResponse, PaginationMeta, RoleItem } from '~/types/auth';

definePageMeta({ middleware: 'admin', layout: 'admin' });

const api = useApi();
const { user: currentUser, hasPermission } = useAuth();
const toast = useToast();
const { t } = useI18n();

const users = ref<AdminUserItem[]>([]);
const roles = ref<RoleItem[]>([]);
const meta = ref<PaginationMeta | null>(null);
const search = ref('');
const filterValues = ref<Record<string, string>>({
  roleId: '',
  isActive: '',
});
const page = ref(1);
const limit = ref(10);
const loading = ref(false);
const errorMessage = ref('');

const canManage = computed(() => hasPermission('user:manage'));
const roleOptions = computed<SelectOption[]>(() =>
  roles.value.map((role) => ({ label: role.label, value: role.id })),
);

const tableFilters = computed<DataTableFilter[]>(() => [
  {
    key: 'roleId',
    label: t('admin.colRole'),
    placeholder: t('admin.allRoles'),
    options: roles.value.map((role) => ({ label: role.label, value: role.id })),
  },
  {
    key: 'isActive',
    label: t('admin.colStatus'),
    placeholder: t('admin.allStatuses'),
    options: [
      { label: t('common.active'), value: 'true' },
      { label: t('common.disabled'), value: 'false' },
    ],
  },
]);

const columns = computed<DataTableColumn[]>(() => [
  { key: 'user', label: t('admin.colUser') },
  { key: 'role', label: t('admin.colRole'), cellClass: 'w-56' },
  { key: 'createdAt', label: t('admin.colJoined'), cellClass: 'w-32' },
  { key: 'isActive', label: t('admin.colActive'), align: 'right', cellClass: 'w-28' },
]);

/** Loads paginated users and available roles. */
async function loadUsers() {
  loading.value = true;
  errorMessage.value = '';
  try {
    const [usersRes, rolesRes] = await Promise.all([
      api<ApiResponse<AdminUserItem[]>>('/users', {
        query: {
          page: page.value,
          limit: limit.value,
          ...(search.value.trim() ? { search: search.value.trim() } : {}),
          ...(filterValues.value.roleId ? { roleId: filterValues.value.roleId } : {}),
          ...(filterValues.value.isActive ? { isActive: filterValues.value.isActive } : {}),
        },
      }),
      roles.value.length > 0
        ? Promise.resolve({ data: roles.value })
        : api<ApiResponse<RoleItem[]>>('/roles'),
    ]);
    users.value = usersRes.data;
    meta.value = usersRes.meta ?? null;
    roles.value = rolesRes.data;
  } catch (err: unknown) {
    errorMessage.value =
      (err as { data?: { message?: string } })?.data?.message ?? t('admin.failedLoadUsers');
  } finally {
    loading.value = false;
  }
}

/** Updates a user's assigned role. */
async function changeRole(userId: string, roleId: string | number | null) {
  if (!roleId) {
    return;
  }
  errorMessage.value = '';
  try {
    await api(`/users/${userId}/role`, {
      method: 'PATCH',
      body: { roleId: String(roleId) },
    });
    toast.success(t('admin.userRoleUpdated'));
    await loadUsers();
  } catch (err: unknown) {
    const message =
      (err as { data?: { message?: string } })?.data?.message ?? t('admin.failedUpdateRole');
    errorMessage.value = message;
    toast.error(message);
    await loadUsers();
  }
}

/** Toggles a user's active status (ban/unban). */
async function toggleStatus(userId: string, isActive: boolean) {
  errorMessage.value = '';
  try {
    await api(`/users/${userId}/status`, {
      method: 'PATCH',
      body: { isActive },
    });
    toast.success(isActive ? t('admin.userActivated') : t('admin.userDisabled'));
    await loadUsers();
  } catch (err: unknown) {
    const message =
      (err as { data?: { message?: string } })?.data?.message ?? t('admin.failedUpdateStatus');
    errorMessage.value = message;
    toast.error(message);
    await loadUsers();
  }
}

watch([search, filterValues], () => {
  void loadUsers();
});

/** Handles table page changes. */
function handlePageChange(nextPage: number) {
  page.value = nextPage;
  void loadUsers();
}

/** Handles table rows-per-page changes. */
function handleLimitChange(nextLimit: number) {
  limit.value = nextLimit;
  page.value = 1;
  void loadUsers();
}

/** Formats ISO date strings into a short readable date. */
function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString();
}

onMounted(loadUsers);
</script>

<template>
  <div class="flex flex-col gap-6 w-full">
    <div>
      <h1 class="text-2xl font-bold text-base-content">{{ t('admin.userManagement') }}</h1>
      <p class="text-sm text-base-content/70">
        {{ t('admin.userManagementSubtitle') }}
      </p>
    </div>

    <div v-if="errorMessage" class="alert alert-error text-sm py-2.5">
      <span>{{ errorMessage }}</span>
    </div>

    <UiDataTable
      v-model:search="search"
      v-model:filter-values="filterValues"
      searchable
      :search-placeholder="t('admin.searchUsersPlaceholder')"
      :filters="tableFilters"
      :columns="columns"
      :data="users"
      :loading="loading"
      :page="page"
      :limit="limit"
      :total="meta?.total ?? 0"
      :total-pages="meta?.totalPages ?? 1"
      :page-size-options="[10, 20, 50, 100]"
      :empty-text="t('admin.noUsersFound')"
      @update:page="handlePageChange"
      @update:limit="handleLimitChange"
    >
      <template #cell-user="{ row }">
        <div class="font-medium text-base-content">{{ row.name }}</div>
        <div class="text-xs text-base-content/60">{{ row.email }}</div>
      </template>

      <template #cell-role="{ row }">
        <FormSelect
          v-if="canManage"
          :model-value="row.role.id"
          :options="roleOptions"
          size="sm"
          @update:model-value="changeRole(row.id, $event)"
        />
        <span v-else class="badge badge-ghost badge-sm">{{ row.role.label }}</span>
      </template>

      <template #cell-createdAt="{ row }">
        <span class="text-xs text-base-content/65">{{ formatDate(row.createdAt) }}</span>
      </template>

      <template #cell-isActive="{ row }">
        <div class="flex justify-end">
          <FormToggle
            v-if="canManage"
            :model-value="row.isActive"
            :disabled="row.id === currentUser?.id"
            size="sm"
            @update:model-value="toggleStatus(row.id, $event)"
          />
          <span v-else class="badge badge-sm" :class="row.isActive ? 'badge-success' : 'badge-error'">
            {{ row.isActive ? t('common.active') : t('common.disabled') }}
          </span>
        </div>
      </template>
    </UiDataTable>
  </div>
</template>
