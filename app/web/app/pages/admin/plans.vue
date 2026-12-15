<script setup lang="ts">
import type { DataTableColumn } from '~/components/ui/DataTable.vue';
import type { ApiResponse, PlanSummary } from '~/types/auth';

definePageMeta({ middleware: 'admin', layout: 'admin' });

const api = useApi();
const { hasPermission, user } = useAuth();
const { planModeEnabled, fetchSettings, updateSettings } = useSettings();
const toast = useToast();
const { t } = useI18n();

const plans = ref<PlanSummary[]>([]);
const loading = ref(false);
const saving = ref(false);
const togglingPlanMode = ref(false);
const errorMessage = ref('');
const modalOpen = ref(false);
const editingId = ref<string | null>(null);

const form = reactive({
  name: '',
  slug: '',
  priceCents: 0,
  unlimitedPlaces: false,
  maxPlaces: 100,
  maxAttachmentsPerPlace: 2,
  isDefault: false,
  isActive: true,
});

const canManage = computed(
  () => user.value?.role?.name === 'super-admin' || hasPermission('user:manage'),
);

const columns = computed<DataTableColumn[]>(() => [
  { key: 'name', label: t('admin.planName') },
  { key: 'slug', label: t('admin.colSlug') },
  { key: 'priceCents', label: t('admin.colPrice') },
  { key: 'maxPlaces', label: t('admin.colMaxPlaces') },
  { key: 'maxAttachmentsPerPlace', label: t('admin.colMaxPhotos') },
  { key: 'users', label: t('admin.colUsers') },
  { key: 'isActive', label: t('admin.colStatus') },
  { key: 'actions', label: '', align: 'right' },
]);

/** Formats plan price in cents into a human-readable monthly label. */
function formatPlanPrice(priceCents = 0): string {
  if (priceCents <= 0) {
    return t('admin.planFree');
  }
  const formatted = `$${(priceCents / 100).toFixed(priceCents % 100 === 0 ? 0 : 2)}`;
  return t('admin.planPerMonth', { price: formatted });
}

/** Loads all plans including inactive tiers for admin management. */
async function loadPlans() {
  loading.value = true;
  errorMessage.value = '';
  try {
    const res = await api<ApiResponse<PlanSummary[]>>('/plans/all');
    plans.value = res.data;
  } catch (err: unknown) {
    errorMessage.value =
      (err as { data?: { message?: string } })?.data?.message ?? t('admin.failedLoadPlans');
  } finally {
    loading.value = false;
  }
}

/** Opens the modal in create mode. */
function openCreateModal() {
  editingId.value = null;
  form.name = '';
  form.slug = '';
  form.priceCents = 0;
  form.unlimitedPlaces = false;
  form.maxPlaces = 25;
  form.maxAttachmentsPerPlace = 5;
  form.isDefault = false;
  form.isActive = true;
  errorMessage.value = '';
  modalOpen.value = true;
}

/** Opens the modal populated with an existing plan for editing. */
function openEditModal(plan: PlanSummary) {
  editingId.value = plan.id;
  form.name = plan.name;
  form.slug = plan.slug;
  form.priceCents = plan.priceCents ?? 0;
  form.unlimitedPlaces = plan.maxPlaces === null;
  form.maxPlaces = plan.maxPlaces ?? 100;
  form.maxAttachmentsPerPlace = plan.maxAttachmentsPerPlace;
  form.isDefault = Boolean(plan.isDefault);
  form.isActive = plan.isActive ?? true;
  errorMessage.value = '';
  modalOpen.value = true;
}

/** Creates or updates a pricing plan via the API. */
async function handleSubmit() {
  saving.value = true;
  errorMessage.value = '';
  try {
    const payload = {
      name: form.name.trim(),
      ...(form.slug.trim() ? { slug: form.slug.trim().toLowerCase() } : {}),
      priceCents: Math.max(0, Number(form.priceCents) || 0),
      maxPlaces: form.unlimitedPlaces ? null : Math.max(1, Number(form.maxPlaces) || 1),
      maxAttachmentsPerPlace: Math.max(1, Number(form.maxAttachmentsPerPlace) || 1),
      isDefault: form.isDefault,
      isActive: form.isActive,
    };

    if (editingId.value) {
      await api(`/plans/${editingId.value}`, { method: 'PATCH', body: payload });
      toast.success(t('admin.planUpdated'));
    } else {
      await api('/plans', { method: 'POST', body: payload });
      toast.success(t('admin.planCreated'));
    }

    modalOpen.value = false;
    await loadPlans();
  } catch (err: unknown) {
    errorMessage.value =
      (err as { data?: { message?: string } })?.data?.message ?? t('admin.failedSavePlan');
  } finally {
    saving.value = false;
  }
}

/** Deletes an unused non-default plan after confirmation. */
async function handleDelete(plan: PlanSummary) {
  if (!window.confirm(t('admin.confirmDeletePlan', { name: plan.name }))) {
    return;
  }
  try {
    await api(`/plans/${plan.id}`, { method: 'DELETE' });
    toast.success(t('admin.planDeleted'));
    await loadPlans();
  } catch (err: unknown) {
    toast.error(
      (err as { data?: { message?: string } })?.data?.message ?? t('admin.failedDeletePlan'),
    );
  }
}

/** Toggles global Plan & Quota Mode on or off. */
async function handleTogglePlanMode(nextValue: boolean) {
  if (!canManage.value || togglingPlanMode.value) {
    return;
  }
  togglingPlanMode.value = true;
  try {
    const updated = await updateSettings({ planModeEnabled: nextValue });
    toast.success(
      updated.planModeEnabled
        ? t('admin.planModeEnabledUpdated')
        : t('admin.planModeDisabledUpdated'),
    );
  } catch (err: unknown) {
    toast.error(
      (err as { data?: { message?: string } })?.data?.message ?? t('admin.failedUpdateSettings'),
    );
  } finally {
    togglingPlanMode.value = false;
  }
}

onMounted(() => {
  void Promise.all([loadPlans(), fetchSettings(true)]);
});
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold text-base-content">{{ t('admin.plans') }}</h1>
        <p class="text-sm text-base-content/60">{{ t('admin.plansSubtitle') }}</p>
      </div>
      <div class="flex items-center gap-2">
        <UiButton to="/admin/users" variant="outline" size="sm" icon="fa-solid fa-users">
          {{ t('admin.users') }}
        </UiButton>
        <UiButton v-if="canManage" variant="primary" size="sm" icon="fa-solid fa-plus" @click="openCreateModal">
          {{ t('admin.createPlan') }}
        </UiButton>
      </div>
    </div>

    <p class="text-xs text-base-content/60">
      {{ t('admin.assignUsersHint') }}
    </p>

    <!-- Global Plan Mode Feature Toggle -->
    <div class="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
      <div class="space-y-0.5 max-w-xl">
        <div class="flex items-center gap-2">
          <h2 class="text-sm font-semibold text-base-content">{{ t('admin.planModeTitle') }}</h2>
          <span
            class="badge badge-xs"
            :class="planModeEnabled ? 'badge-success badge-soft' : 'badge-ghost'"
          >
            {{ planModeEnabled ? t('common.active') : t('common.disabled') }}
          </span>
        </div>
        <p class="text-xs text-base-content/65">{{ t('admin.planModeDesc') }}</p>
      </div>
      <FormToggle
        v-if="canManage"
        :model-value="planModeEnabled"
        :disabled="togglingPlanMode"
        @update:model-value="handleTogglePlanMode"
      />
    </div>

    <div v-if="errorMessage && !modalOpen" class="alert alert-error text-sm">
      <i class="fa-solid fa-circle-exclamation" />
      <span>{{ errorMessage }}</span>
    </div>

    <div class="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-xs">
      <UiDataTable
        :columns="columns"
        :data="plans"
        :loading="loading"
        :show-pagination="false"
        row-key="id"
      >
        <template #cell-name="{ row }">
          <div class="flex items-center gap-2">
            <span class="font-medium text-base-content">{{ (row as PlanSummary).name }}</span>
            <span v-if="(row as PlanSummary).isDefault" class="badge badge-xs badge-primary">
              {{ t('admin.defaultBadge') }}
            </span>
          </div>
        </template>

        <template #cell-slug="{ row }">
          <code class="rounded bg-base-200 px-1.5 py-0.5 text-xs">{{ (row as PlanSummary).slug }}</code>
        </template>

        <template #cell-priceCents="{ row }">
          <span class="text-sm font-medium tabular-nums">
            {{ formatPlanPrice((row as PlanSummary).priceCents ?? 0) }}
          </span>
        </template>

        <template #cell-maxPlaces="{ row }">
          <span class="tabular-nums">
            {{
              (row as PlanSummary).maxPlaces === null
                ? t('admin.unlimitedShort')
                : (row as PlanSummary).maxPlaces
            }}
          </span>
        </template>

        <template #cell-maxAttachmentsPerPlace="{ row }">
          <span class="tabular-nums">{{ (row as PlanSummary).maxAttachmentsPerPlace }}</span>
        </template>

        <template #cell-users="{ row }">
          <span class="tabular-nums">{{ (row as PlanSummary)._count?.users ?? 0 }}</span>
        </template>

        <template #cell-isActive="{ row }">
          <span
            class="badge badge-sm"
            :class="(row as PlanSummary).isActive !== false ? 'badge-success badge-soft' : 'badge-ghost'"
          >
            {{ (row as PlanSummary).isActive !== false ? t('common.active') : t('common.disabled') }}
          </span>
        </template>

        <template #cell-actions="{ row }">
          <div v-if="canManage" class="flex justify-end gap-1.5">
            <UiButton variant="ghost" size="xs" icon="fa-solid fa-pen" @click="openEditModal(row as PlanSummary)">
              {{ t('common.edit') }}
            </UiButton>
            <UiButton
              v-if="!(row as PlanSummary).isDefault && ((row as PlanSummary)._count?.users ?? 0) === 0"
              variant="ghost"
              size="xs"
              icon="fa-solid fa-trash"
              class="text-error"
              @click="handleDelete(row as PlanSummary)"
            >
              {{ t('common.delete') }}
            </UiButton>
          </div>
        </template>
      </UiDataTable>
    </div>

    <!-- Create / Edit Plan Modal -->
    <dialog class="modal" :class="{ 'modal-open': modalOpen }">
      <div class="modal-box max-w-md space-y-4">
        <h3 class="text-lg font-bold">
          {{ editingId ? t('admin.editPlan') : t('admin.createPlan') }}
        </h3>

        <p v-if="errorMessage" class="alert alert-error text-xs py-2">{{ errorMessage }}</p>

        <form class="space-y-3" @submit.prevent="handleSubmit">
          <FormInput v-model="form.name" :label="t('admin.planName')" placeholder="Pro" required />

          <FormField :label="t('admin.planSlug')" :hint="t('admin.planSlugHint')">
            <FormInput v-model="form.slug" placeholder="pro" />
          </FormField>

          <FormField
            :label="t('admin.planPriceCents')"
            :hint="`${t('admin.planPriceHint')} (${formatPlanPrice(form.priceCents)})`"
          >
            <FormInput v-model.number="form.priceCents" type="number" min="0" />
          </FormField>

          <div class="space-y-2 rounded-xl border border-base-200 bg-base-200/30 p-3">
            <FormToggle v-model="form.unlimitedPlaces" :label="t('admin.planUnlimitedPlaces')" />
            <FormInput
              v-if="!form.unlimitedPlaces"
              v-model.number="form.maxPlaces"
              type="number"
              min="1"
              :label="t('admin.planMaxPlaces')"
              required
            />
          </div>

          <FormInput
            v-model.number="form.maxAttachmentsPerPlace"
            type="number"
            min="1"
            :label="t('admin.planMaxAttachments')"
            required
          />

          <div class="flex items-center justify-between pt-1">
            <FormToggle v-model="form.isDefault" :label="t('admin.setAsDefaultPlan')" />
            <FormToggle v-model="form.isActive" :label="t('common.active')" />
          </div>

          <div class="modal-action">
            <UiButton type="button" variant="ghost" @click="modalOpen = false">
              {{ t('common.cancel') }}
            </UiButton>
            <UiButton type="submit" variant="primary" :loading="saving">
              {{ t('common.save') }}
            </UiButton>
          </div>
        </form>
      </div>
      <form method="dialog" class="modal-backdrop" @click="modalOpen = false">
        <button type="button">{{ t('common.close') }}</button>
      </form>
    </dialog>
  </div>
</template>
