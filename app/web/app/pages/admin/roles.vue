<script setup lang="ts">
import type { ApiResponse, PermissionGroup, RoleItem } from '~/types/auth';

definePageMeta({ middleware: 'admin', layout: 'admin' });

const api = useApi();
const { hasPermission } = useAuth();
const toast = useToast();
const { t } = useI18n();

const roles = ref<RoleItem[]>([]);
const permissionGroups = ref<PermissionGroup[]>([]);
const loading = ref(false);
const saving = ref(false);
const errorMessage = ref('');

const modalOpen = ref(false);
const editingRoleId = ref<string | null>(null);
const permissionSearch = ref('');

const form = reactive({
  name: '',
  label: '',
  description: '',
  isDefault: false,
  permissionIds: [] as string[],
});

const canManage = computed(() => hasPermission('role:manage'));

const allPermissionIds = computed(() =>
  permissionGroups.value.flatMap((group) => group.permissions.map((perm) => perm.id)),
);

const filteredGroups = computed<PermissionGroup[]>(() => {
  const query = permissionSearch.value.trim().toLowerCase();
  if (!query) {
    return permissionGroups.value;
  }
  return permissionGroups.value
    .map((group) => ({
      ...group,
      permissions: group.permissions.filter(
        (perm) =>
          perm.key.toLowerCase().includes(query) ||
          (perm.description ?? '').toLowerCase().includes(query) ||
          group.group.toLowerCase().includes(query),
      ),
    }))
    .filter((group) => group.permissions.length > 0);
});

/** Loads roles and grouped permissions from the API. */
async function loadData() {
  loading.value = true;
  errorMessage.value = '';
  try {
    const [rolesRes, permsRes] = await Promise.all([
      api<ApiResponse<RoleItem[]>>('/roles'),
      api<ApiResponse<PermissionGroup[]>>('/permissions'),
    ]);
    roles.value = rolesRes.data;
    permissionGroups.value = permsRes.data;
  } catch (err: unknown) {
    errorMessage.value =
      (err as { data?: { message?: string } })?.data?.message ?? t('admin.failedLoadRoles');
  } finally {
    loading.value = false;
  }
}

/** Opens the modal in create mode. */
function openCreateModal() {
  editingRoleId.value = null;
  form.name = '';
  form.label = '';
  form.description = '';
  form.isDefault = false;
  form.permissionIds = [];
  permissionSearch.value = '';
  modalOpen.value = true;
}

/** Opens the modal populated with an existing role for editing. */
function openEditModal(role: RoleItem) {
  editingRoleId.value = role.id;
  form.name = role.name;
  form.label = role.label;
  form.description = role.description ?? '';
  form.isDefault = role.isDefault;
  form.permissionIds = role.permissions.map((p) => p.id);
  permissionSearch.value = '';
  modalOpen.value = true;
}

/** Closes the role modal. */
function closeModal() {
  modalOpen.value = false;
}

/** Returns true if every permission in a group is currently selected. */
function isGroupAllSelected(group: PermissionGroup) {
  return group.permissions.length > 0 && group.permissions.every((p) => form.permissionIds.includes(p.id));
}

/** Counts how many permissions in a group are selected. */
function groupSelectedCount(group: PermissionGroup) {
  return group.permissions.filter((p) => form.permissionIds.includes(p.id)).length;
}

/** Toggles all permissions within a single group. */
function toggleGroup(group: PermissionGroup) {
  const groupIds = group.permissions.map((p) => p.id);
  if (isGroupAllSelected(group)) {
    form.permissionIds = form.permissionIds.filter((id) => !groupIds.includes(id));
  } else {
    form.permissionIds = Array.from(new Set([...form.permissionIds, ...groupIds]));
  }
}

/** Selects all available permissions across all groups. */
function selectAllPermissions() {
  form.permissionIds = [...allPermissionIds.value];
}

/** Clears all selected permissions. */
function clearAllPermissions() {
  form.permissionIds = [];
}

/** Saves a new or updated role and refreshes the list. */
async function saveRole() {
  saving.value = true;
  errorMessage.value = '';
  try {
    const wasEditing = Boolean(editingRoleId.value);
    if (editingRoleId.value) {
      await api(`/roles/${editingRoleId.value}`, {
        method: 'PATCH',
        body: {
          label: form.label,
          description: form.description,
          isDefault: form.isDefault,
          permissionIds: form.permissionIds,
        },
      });
    } else {
      await api('/roles', {
        method: 'POST',
        body: {
          name: form.name,
          label: form.label,
          description: form.description || undefined,
          isDefault: form.isDefault,
          permissionIds: form.permissionIds,
        },
      });
    }
    closeModal();
    toast.success(wasEditing ? t('admin.roleUpdated') : t('admin.roleCreated'));
    await loadData();
  } catch (err: unknown) {
    const message =
      (err as { data?: { message?: string } })?.data?.message ?? t('admin.failedSaveRole');
    errorMessage.value = message;
    toast.error(message);
  } finally {
    saving.value = false;
  }
}

/** Deletes a custom role by ID. */
async function removeRole(id: string) {
  errorMessage.value = '';
  try {
    await api(`/roles/${id}`, { method: 'DELETE' });
    toast.success(t('admin.roleDeleted'));
    await loadData();
  } catch (err: unknown) {
    const message =
      (err as { data?: { message?: string } })?.data?.message ?? t('admin.failedDeleteRole');
    errorMessage.value = message;
    toast.error(message);
  }
}

onMounted(loadData);
</script>

<template>
  <div class="flex flex-col gap-6 w-full">
    <!-- Header -->
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold text-base-content">{{ t('admin.rolesAndPermissions') }}</h1>
        <p class="text-sm text-base-content/70 mt-0.5">
          {{ t('admin.rolesSubtitle') }}
        </p>
      </div>
      <UiButton v-if="canManage" size="sm" @click="openCreateModal">
        <i class="fa-solid fa-plus text-xs" />
        <span>{{ t('admin.createRole') }}</span>
      </UiButton>
    </div>

    <div v-if="errorMessage" class="alert alert-error text-sm py-2.5">
      <span>{{ errorMessage }}</span>
    </div>

    <!-- Roles Grid -->
    <div v-if="loading" class="bg-base-100 rounded-2xl border border-base-300 p-10 text-center text-sm text-base-content/60">
      <span class="loading loading-spinner loading-sm mr-2 align-middle" />
      <span>{{ t('admin.loadingRoles') }}</span>
    </div>

    <div v-else class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      <article
        v-for="role in roles"
        :key="role.id"
        class="bg-base-100 rounded-2xl border border-base-300/80 shadow-xs p-5 flex flex-col justify-between gap-4"
      >
        <div class="flex flex-col gap-3">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <h2 class="font-semibold text-base-content">{{ role.label }}</h2>
                <span v-if="role.isSystem" class="badge badge-xs badge-neutral">{{ t('admin.systemBadge') }}</span>
                <span v-if="role.isDefault" class="badge badge-xs badge-primary">{{ t('admin.defaultBadge') }}</span>
              </div>
              <p class="text-xs text-base-content/55 font-mono mt-0.5">{{ role.name }}</p>
            </div>

            <span class="badge badge-ghost badge-sm shrink-0">
              {{ role._count.users }} {{ role._count.users === 1 ? t('admin.userSingular') : t('admin.userPlural') }}
            </span>
          </div>

          <p v-if="role.description" class="text-sm text-base-content/70">
            {{ role.description }}
          </p>

          <div class="flex flex-wrap gap-1.5">
            <span
              v-if="role.name === 'super-admin'"
              class="badge badge-sm badge-primary badge-soft"
            >
              {{ t('admin.allPermissions') }}
            </span>
            <template v-else-if="role.permissions.length > 0">
              <span
                v-for="perm in role.permissions"
                :key="perm.id"
                class="badge badge-sm badge-outline border-base-300 text-base-content/80"
              >
                {{ perm.key }}
              </span>
            </template>
            <span v-else class="text-xs text-base-content/50">
              {{ t('admin.noPermissionsAssigned') }}
            </span>
          </div>
        </div>

        <div v-if="canManage" class="flex items-center justify-end gap-2 pt-3 border-t border-base-200">
          <UiButton variant="outline" size="xs" @click="openEditModal(role)">
            <i class="fa-regular fa-pen-to-square text-[11px]" />
            <span>{{ t('admin.editPermissions') }}</span>
          </UiButton>
          <UiButton
            v-if="!role.isSystem && role._count.users === 0"
            variant="error"
            outline
            size="xs"
            @click="removeRole(role.id)"
          >
            {{ t('common.delete') }}
          </UiButton>
        </div>
      </article>
    </div>

    <!-- Create / Edit Role Modal -->
    <dialog class="modal" :class="{ 'modal-open': modalOpen }">
      <div class="modal-box max-w-3xl bg-base-100 p-0 overflow-hidden flex flex-col max-h-[90vh]">
        <!-- Modal Header -->
        <div class="px-6 py-4 border-b border-base-200 flex items-center justify-between shrink-0">
          <div>
            <h3 class="text-lg font-bold text-base-content">
              {{ editingRoleId ? t('admin.editRole', { label: form.label }) : t('admin.createRole') }}
            </h3>
            <p class="text-xs text-base-content/60">
              {{ t('admin.configureRoleDetails') }}
            </p>
          </div>
          <button
            type="button"
            class="btn btn-ghost btn-sm btn-square"
            :aria-label="t('admin.closeModal')"
            @click="closeModal"
          >
            <i class="fa-solid fa-xmark" />
          </button>
        </div>

        <!-- Modal Body -->
        <form class="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-5" @submit.prevent="saveRole">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormInput
              v-if="!editingRoleId"
              v-model="form.name"
              :label="t('admin.roleKey')"
              :placeholder="t('admin.roleKeyPlaceholder')"
              required
            />
            <FormInput
              v-model="form.label"
              :label="t('admin.displayLabel')"
              :placeholder="t('admin.displayLabelPlaceholder')"
              required
              :class="editingRoleId ? 'sm:col-span-2' : ''"
            />
            <FormInput
              v-model="form.description"
              :label="t('admin.description')"
              :placeholder="t('admin.descriptionPlaceholder')"
              class="sm:col-span-2"
            />
          </div>

          <FormToggle v-model="form.isDefault" :label="t('admin.defaultRoleToggle')" />

          <!-- Permissions Toolbar -->
          <div class="flex flex-col gap-3 pt-2 border-t border-base-200">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 class="text-sm font-semibold text-base-content">
                  {{ t('admin.permissions') }}
                  <span class="ml-1.5 badge badge-xs badge-primary badge-soft">
                    {{ form.permissionIds.length }} / {{ allPermissionIds.length }}
                  </span>
                </h4>
              </div>
              <div class="flex items-center gap-2">
                <UiButton type="button" variant="ghost" size="xs" @click="selectAllPermissions">
                  {{ t('common.selectAll') }}
                </UiButton>
                <UiButton type="button" variant="ghost" size="xs" @click="clearAllPermissions">
                  {{ t('common.clear') }}
                </UiButton>
              </div>
            </div>

            <FormInput
              v-model="permissionSearch"
              :placeholder="t('admin.filterPermissionsPlaceholder')"
              size="sm"
            />

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div
                v-for="group in filteredGroups"
                :key="group.group"
                class="rounded-xl border border-base-200 bg-base-200/40 p-3.5 flex flex-col gap-2.5"
              >
                <div class="flex items-center justify-between gap-2 pb-1.5 border-b border-base-200">
                  <span class="text-xs font-semibold uppercase tracking-wider text-base-content/75">
                    {{ group.group }}
                  </span>
                  <button
                    type="button"
                    class="text-xs font-medium text-primary hover:underline cursor-pointer"
                    @click="toggleGroup(group)"
                  >
                    {{ isGroupAllSelected(group) ? t('admin.unselectGroup') : t('admin.selectGroup') }}
                    ({{ groupSelectedCount(group) }}/{{ group.permissions.length }})
                  </button>
                </div>

                <FormCheckbox
                  v-for="perm in group.permissions"
                  :key="perm.id"
                  v-model="form.permissionIds"
                  :value="perm.id"
                  :label="`${perm.key}${perm.description ? ` — ${perm.description}` : ''}`"
                  size="sm"
                />
              </div>
            </div>
          </div>

          <!-- Modal Footer -->
          <div class="flex items-center justify-end gap-2 pt-3 border-t border-base-200">
            <UiButton type="button" variant="ghost" size="sm" @click="closeModal">
              {{ t('common.cancel') }}
            </UiButton>
            <UiButton type="submit" size="sm" :loading="saving">
              {{ editingRoleId ? t('admin.saveChanges') : t('admin.createRole') }}
            </UiButton>
          </div>
        </form>
      </div>
      <div class="modal-backdrop bg-black/40" @click="closeModal" />
    </dialog>
  </div>
</template>
