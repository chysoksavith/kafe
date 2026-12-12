<script setup lang="ts">
import type { DataTableColumn } from '~/components/ui/DataTable.vue';
import type { ApiResponse } from '~/types/auth';
import type { CategoryItem } from '~/types/map';

definePageMeta({ middleware: 'admin', layout: 'admin' });

const api = useApi();
const { hasPermission, user } = useAuth();
const toast = useToast();
const { t } = useI18n();
const { categories, loading, loadCategories, getCategoryIconClass } = useCategories();

const ICON_PRESETS = [
  'fa-solid fa-mug-hot',
  'fa-solid fa-mug-saucer',
  'fa-solid fa-utensils',
  'fa-solid fa-burger',
  'fa-solid fa-pizza-slice',
  'fa-solid fa-bowl-food',
  'fa-solid fa-bowl-rice',
  'fa-solid fa-cake-candles',
  'fa-solid fa-cookie-bite',
  'fa-solid fa-ice-cream',
  'fa-solid fa-martini-glass',
  'fa-solid fa-wine-glass',
  'fa-solid fa-beer-mug-empty',
  'fa-solid fa-glass-water',
  'fa-solid fa-leaf',
  'fa-solid fa-map-pin',
  'fa-solid fa-location-dot',
  'fa-solid fa-store',
  'fa-solid fa-shop',
  'fa-solid fa-tree',
  'fa-solid fa-umbrella-beach',
  'fa-solid fa-book-open',
  'fa-solid fa-laptop',
  'fa-solid fa-music',
  'fa-solid fa-star',
  'fa-solid fa-heart',
  'fa-solid fa-tag',
];

const saving = ref(false);
const errorMessage = ref('');
const modalOpen = ref(false);
const editingId = ref<string | null>(null);

const form = reactive({
  nameEn: '',
  nameKm: '',
  icon: '',
  color: '#92400e',
  sortOrder: 0,
  isDefault: false,
  isActive: true,
});

const canManage = computed(
  () => user.value?.role?.name === 'super-admin' || hasPermission('category:manage'),
);

const columns = computed<DataTableColumn[]>(() => [
  { key: 'nameEn', label: t('admin.colCategory') },
  { key: 'slug', label: t('admin.colSlug') },
  { key: 'sortOrder', label: t('admin.colOrder') },
  { key: 'isActive', label: t('admin.colStatus') },
  { key: 'actions', label: '', align: 'right' },
]);

/** Opens the modal in create mode. */
function openCreateModal() {
  editingId.value = null;
  form.nameEn = '';
  form.nameKm = '';
  form.icon = '';
  form.color = '#92400e';
  form.sortOrder = categories.value.length + 1;
  form.isDefault = false;
  form.isActive = true;
  modalOpen.value = true;
}

/** Opens the modal populated with an existing category for editing. */
function openEditModal(category: CategoryItem) {
  editingId.value = category.id;
  form.nameEn = category.nameEn;
  form.nameKm = category.nameKm;
  form.icon = category.icon ?? '';
  form.color = category.color ?? '#92400e';
  form.sortOrder = category.sortOrder;
  form.isDefault = category.isDefault;
  form.isActive = category.isActive;
  modalOpen.value = true;
}

/** Saves a new or edited category to the API. */
async function handleSubmit() {
  saving.value = true;
  errorMessage.value = '';
  const payload = {
    nameEn: form.nameEn.trim(),
    nameKm: form.nameKm.trim(),
    icon: form.icon.trim() || undefined,
    color: form.color.trim() || undefined,
    sortOrder: Number(form.sortOrder) || 0,
    isDefault: form.isDefault,
    isActive: form.isActive,
  };

  try {
    if (editingId.value) {
      await api<ApiResponse<CategoryItem>>(`/categories/${editingId.value}`, {
        method: 'PATCH',
        body: payload,
      });
      toast.success(t('admin.categoryUpdated'));
    } else {
      await api<ApiResponse<CategoryItem>>('/categories', {
        method: 'POST',
        body: payload,
      });
      toast.success(t('admin.categoryCreated'));
    }
    modalOpen.value = false;
    await loadCategories(true);
  } catch (err: unknown) {
    errorMessage.value =
      (err as { data?: { message?: string } })?.data?.message ?? t('admin.failedSaveCategory');
  } finally {
    saving.value = false;
  }
}

/** Deletes a non-default category after confirmation. */
async function handleDelete(category: CategoryItem) {
  if (category.isDefault) {
    return;
  }
  try {
    await api(`/categories/${category.id}`, { method: 'DELETE' });
    toast.success(t('admin.categoryDeleted'));
    await loadCategories(true);
  } catch (err: unknown) {
    toast.error(
      (err as { data?: { message?: string } })?.data?.message ?? t('admin.failedDeleteCategory'),
    );
  }
}

onMounted(() => {
  loadCategories(true);
});
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold text-base-content">{{ t('admin.categories') }}</h1>
        <p class="text-sm text-base-content/65">{{ t('admin.categoriesSubtitle') }}</p>
      </div>
      <UiButton v-if="canManage" variant="primary" size="sm" icon="fa-solid fa-plus" @click="openCreateModal">
        {{ t('admin.createCategory') }}
      </UiButton>
    </div>

    <div class="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-xs">
      <UiDataTable
        :columns="columns"
        :data="categories"
        :loading="loading"
        :show-pagination="false"
        :empty-text="t('common.noRecordsFound')"
      >
        <template #cell-nameEn="{ row }">
          <div class="flex items-center gap-2.5">
            <span
              class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-black/10 text-xs text-white"
              :style="{ backgroundColor: (row as CategoryItem).color ?? '#92400e' }"
            >
              <i
                v-if="getCategoryIconClass((row as CategoryItem).icon)"
                :class="getCategoryIconClass((row as CategoryItem).icon)"
              />
            </span>
            <div>
              <div class="flex items-center gap-2 font-medium text-base-content">
                <span>{{ (row as CategoryItem).nameEn }}</span>
                <span
                  v-if="(row as CategoryItem).isDefault"
                  class="badge badge-primary badge-xs font-semibold"
                >
                  {{ t('admin.defaultBadge') }}
                </span>
              </div>
              <div class="text-xs text-base-content/60">{{ (row as CategoryItem).nameKm }}</div>
            </div>
          </div>
        </template>

        <template #cell-slug="{ row }">
          <code class="rounded bg-base-200 px-1.5 py-0.5 text-xs">{{ (row as CategoryItem).slug }}</code>
        </template>

        <template #cell-isActive="{ row }">
          <span
            class="badge badge-sm"
            :class="(row as CategoryItem).isActive ? 'badge-success badge-soft' : 'badge-ghost'"
          >
            {{ (row as CategoryItem).isActive ? t('common.active') : t('common.disabled') }}
          </span>
        </template>

        <template #cell-actions="{ row }">
          <div v-if="canManage" class="flex justify-end gap-1.5">
            <UiButton variant="ghost" size="xs" icon="fa-solid fa-pen" @click="openEditModal(row as CategoryItem)">
              {{ t('admin.edit') }}
            </UiButton>
            <UiButton
              v-if="!(row as CategoryItem).isDefault"
              variant="ghost"
              size="xs"
              icon="fa-solid fa-trash"
              class="text-error"
              @click="handleDelete(row as CategoryItem)"
            >
              {{ t('common.delete') }}
            </UiButton>
          </div>
        </template>
      </UiDataTable>
    </div>

    <!-- Create / Edit Modal -->
    <dialog class="modal" :class="{ 'modal-open': modalOpen }">
      <div class="modal-box max-w-md space-y-4">
        <h3 class="text-lg font-bold">
          {{ editingId ? t('admin.editCategory') : t('admin.createCategory') }}
        </h3>

        <p v-if="errorMessage" class="alert alert-error text-xs py-2">{{ errorMessage }}</p>

        <form class="space-y-3" @submit.prevent="handleSubmit">
          <FormInput v-model="form.nameEn" :label="t('admin.categoryNameEn')" placeholder="Café" required />
          <FormInput v-model="form.nameKm" :label="t('admin.categoryNameKm')" placeholder="កាហ្វេ" required />

          <div class="space-y-2.5">
            <FormField :label="t('admin.categoryIcon')" :hint="t('admin.categoryIconHint')">
              <div class="flex items-center gap-2">
                <FormInput
                  v-model="form.icon"
                  class="flex-1"
                  placeholder="fa-solid fa-mug-hot"
                />
                <div
                  class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-base-300 text-sm text-white shadow-xs"
                  :style="{ backgroundColor: form.color || '#92400e' }"
                >
                  <i v-if="getCategoryIconClass(form.icon)" :class="getCategoryIconClass(form.icon)" />
                  <i v-else class="fa-solid fa-icons opacity-60" />
                </div>
              </div>
            </FormField>

            <div class="grid grid-cols-9 gap-1.5 rounded-xl border border-base-200 bg-base-200/40 p-2">
              <button
                v-for="preset in ICON_PRESETS"
                :key="preset"
                type="button"
                :title="preset"
                class="flex h-8 w-full items-center justify-center rounded-lg border text-xs transition cursor-pointer"
                :class="
                  getCategoryIconClass(form.icon) === preset
                    ? 'border-primary bg-primary/10 text-primary shadow-xs'
                    : 'border-base-300/80 bg-base-100 text-base-content/70 hover:bg-base-200 hover:text-base-content'
                "
                @click="form.icon = preset"
              >
                <i :class="preset" />
              </button>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <FormInput v-model="form.color" :label="t('admin.categoryColor')" placeholder="#92400e" />
            <FormInput
              v-model.number="form.sortOrder"
              type="number"
              :label="t('admin.colOrder')"
            />
          </div>

          <div class="flex items-center justify-between pt-1">
            <FormToggle v-model="form.isDefault" :label="t('admin.setAsDefaultCategory')" />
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
