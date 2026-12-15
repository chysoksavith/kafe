<script setup lang="ts">
import type { SelectOption } from '~/components/form/Select.vue';
import type { DataTableColumn, DataTableFilter } from '~/components/ui/DataTable.vue';
import type {
  AdminUserItem,
  ApiResponse,
  PaginationMeta,
  PlanSummary,
  RoleItem,
} from '~/types/auth';

definePageMeta({ middleware: 'admin', layout: 'admin' });

const api = useApi();
const { user: currentUser, hasPermission } = useAuth();
const toast = useToast();
const { t } = useI18n();

const users = ref<AdminUserItem[]>([]);
const roles = ref<RoleItem[]>([]);
const plans = ref<PlanSummary[]>([]);
const meta = ref<PaginationMeta | null>(null);
const quotaModalUser = ref<AdminUserItem | null>(null);
const customMaxPlacesInput = ref('');
const customMaxAttachmentsInput = ref('');
const savingQuota = ref(false);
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
const planOptions = computed<SelectOption[]>(() =>
  plans.value.map((plan) => ({
    label: `${plan.name} (${plan.maxPlaces === null ? t('admin.unlimitedShort') : plan.maxPlaces})`,
    value: plan.id,
  })),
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
  { key: 'role', label: t('admin.colRole'), cellClass: 'w-44' },
  { key: 'plan', label: t('admin.colPlan'), cellClass: 'w-64' },
  { key: 'createdAt', label: t('admin.colJoined'), cellClass: 'w-28' },
  { key: 'isActive', label: t('admin.colActive'), align: 'right', cellClass: 'w-24' },
]);

/** Loads paginated users, available roles, and pricing plans. */
async function loadUsers() {
  loading.value = true;
  errorMessage.value = '';
  try {
    const [usersRes, rolesRes, plansRes] = await Promise.all([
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
      plans.value.length > 0
        ? Promise.resolve({ data: plans.value })
        : api<ApiResponse<PlanSummary[]>>('/users/plans'),
    ]);
    users.value = usersRes.data;
    meta.value = usersRes.meta ?? null;
    roles.value = rolesRes.data;
    plans.value = plansRes.data;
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

/** Updates a user's assigned plan. */
async function changePlan(userId: string, planId: string | number | null) {
  if (!planId) {
    return;
  }
  errorMessage.value = '';
  try {
    await api(`/users/${userId}/plan`, {
      method: 'PATCH',
      body: { planId: String(planId) },
    });
    toast.success(t('admin.userPlanUpdated'));
    await loadUsers();
  } catch (err: unknown) {
    const message =
      (err as { data?: { message?: string } })?.data?.message ?? t('admin.failedUpdatePlan');
    errorMessage.value = message;
    toast.error(message);
    await loadUsers();
  }
}

/** Opens the custom quota override modal for a user. */
function openQuotaModal(userRow: AdminUserItem) {
  quotaModalUser.value = userRow;
  customMaxPlacesInput.value =
    userRow.customMaxPlaces !== null ? String(userRow.customMaxPlaces) : '';
  customMaxAttachmentsInput.value =
    userRow.customMaxAttachmentsPerPlace !== null
      ? String(userRow.customMaxAttachmentsPerPlace)
      : '';
}

/** Saves custom quota overrides for the selected user. */
async function saveCustomQuota() {
  if (!quotaModalUser.value) {
    return;
  }
  const fallbackPlanId =
    quotaModalUser.value.plan?.id ?? plans.value.find((p) => p.isDefault)?.id ?? plans.value[0]?.id;
  if (!fallbackPlanId) {
    return;
  }

  savingQuota.value = true;
  try {
    const parsedPlaces = customMaxPlacesInput.value.trim()
      ? Number(customMaxPlacesInput.value.trim())
      : null;
    const parsedAttachments = customMaxAttachmentsInput.value.trim()
      ? Number(customMaxAttachmentsInput.value.trim())
      : null;

    await api(`/users/${quotaModalUser.value.id}/plan`, {
      method: 'PATCH',
      body: {
        planId: fallbackPlanId,
        customMaxPlaces: parsedPlaces,
        customMaxAttachmentsPerPlace: parsedAttachments,
      },
    });
    toast.success(t('admin.userPlanUpdated'));
    quotaModalUser.value = null;
    await loadUsers();
  } catch (err: unknown) {
    const message =
      (err as { data?: { message?: string } })?.data?.message ?? t('admin.failedUpdatePlan');
    toast.error(message);
  } finally {
    savingQuota.value = false;
  }
}

/** Checks whether a user has any custom quota override active. */
function hasCustomQuota(userRow: AdminUserItem): boolean {
  return userRow.customMaxPlaces !== null || userRow.customMaxAttachmentsPerPlace !== null;
}

/** Clears custom quota inputs so the user falls back to plan defaults on save. */
function resetCustomQuotaInputs() {
  customMaxPlacesInput.value = '';
  customMaxAttachmentsInput.value = '';
}

/** Formats a user's current used/max places label. */
function formatUserQuota(userRow: AdminUserItem): string {
  const used = userRow._count?.places ?? 0;
  const max = userRow.customMaxPlaces ?? (userRow.plan ? userRow.plan.maxPlaces : 100);
  return max === null ? `${used} / ∞` : `${used} / ${max}`;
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

      <template #cell-plan="{ row }">
        <div class="flex items-center gap-2">
          <div class="w-36 shrink-0">
            <FormSelect
              v-if="canManage"
              :model-value="row.plan?.id ?? ''"
              :options="planOptions"
              size="sm"
              @update:model-value="changePlan(row.id, $event)"
            />
            <span v-else class="badge badge-ghost badge-sm">
              {{ row.plan?.name ?? 'Free' }}
            </span>
          </div>

          <button
            v-if="canManage"
            type="button"
            class="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium tabular-nums transition cursor-pointer"
            :class="
              hasCustomQuota(row)
                ? 'border-primary/40 bg-primary/10 text-primary hover:bg-primary/15'
                : 'border-base-300 bg-base-100 text-base-content/75 hover:border-base-content/30 hover:bg-base-200/60'
            "
            :title="t('admin.editQuota')"
            @click="openQuotaModal(row)"
          >
            <span>{{ formatUserQuota(row) }}</span>
            <i class="fa-solid fa-sliders text-[10px] opacity-70" />
          </button>
          <span v-else class="text-xs text-base-content/65 tabular-nums">
            {{ formatUserQuota(row) }}
          </span>
        </div>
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

    <!-- Custom Quota Override Modal -->
    <div
      v-if="quotaModalUser"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]"
      @click.self="quotaModalUser = null"
    >
      <div class="w-full max-w-sm rounded-2xl border border-base-300/80 bg-base-100 p-5 shadow-2xl">
        <div class="flex items-center justify-between border-b border-base-200 pb-3">
          <h2 class="text-base font-bold text-base-content">
            {{ t('admin.editQuotaTitle', { name: quotaModalUser.name }) }}
          </h2>
          <UiButton
            variant="ghost"
            size="xs"
            circle
            icon="fa-solid fa-xmark text-xs"
            :aria-label="t('common.close')"
            @click="quotaModalUser = null"
          />
        </div>

        <form class="mt-4 flex flex-col gap-3" @submit.prevent="saveCustomQuota">
          <div class="flex items-center justify-between rounded-xl bg-base-200/70 px-3 py-2 text-xs text-base-content/75">
            <span>
              {{
                t('admin.quotaCurrentSummary', {
                  plan: quotaModalUser.plan?.name ?? 'Free',
                  used: quotaModalUser._count?.places ?? 0,
                })
              }}
            </span>
          </div>

          <FormInput
            v-model="customMaxPlacesInput"
            type="number"
            min="0"
            :placeholder="quotaModalUser.plan?.maxPlaces === null ? t('admin.unlimitedShort') : String(quotaModalUser.plan?.maxPlaces ?? 100)"
            :label="t('admin.customMaxPlaces')"
            :hint="t('admin.quotaOverrideHint')"
            size="sm"
          />
          <FormInput
            v-model="customMaxAttachmentsInput"
            type="number"
            min="0"
            :placeholder="String(quotaModalUser.plan?.maxAttachmentsPerPlace ?? 2)"
            :label="t('admin.customMaxAttachments')"
            :hint="t('admin.quotaOverrideHint')"
            size="sm"
          />
          <div class="mt-2 flex items-center justify-between gap-2 border-t border-base-200 pt-3">
            <UiButton
              v-if="customMaxPlacesInput || customMaxAttachmentsInput"
              variant="ghost"
              size="xs"
              @click="resetCustomQuotaInputs"
            >
              {{ t('admin.resetToDefault') }}
            </UiButton>
            <span v-else />
            <div class="flex items-center gap-2">
              <UiButton variant="ghost" size="sm" @click="quotaModalUser = null">
                {{ t('common.cancel') }}
              </UiButton>
              <UiButton type="submit" variant="primary" size="sm" :loading="savingQuota">
                {{ t('common.save') }}
              </UiButton>
            </div>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>
