<script setup lang="ts">
import type {
  CategoryItem,
  CreatePlacePayload,
  LngLatTuple,
  Place,
  UpdatePlacePayload,
  UserUsage,
} from '~/types/map';

interface DraftPlaceImage {
  attachmentId: string;
  url: string;
  isExisting: boolean;
}

interface UploadProgressItem {
  tempId: string;
  name: string;
  progress: number;
  error: string | null;
}

const props = defineProps<{
  isOpen: boolean;
  coordinates: LngLatTuple | null;
  categories: CategoryItem[];
  initialPlace?: Place | null;
  isSubmitting?: boolean;
  usage?: UserUsage | null;
}>();

const emit = defineEmits<{
  close: [];
  submit: [payload: CreatePlacePayload | UpdatePlacePayload];
}>();

const { t } = useI18n();
const toast = useToast();
const { getCategoryLabel } = useCategories();
const { validateImageFile, uploadImage, deleteAttachment } = useAttachments();

const name = ref('');
const categoryId = ref('');
const neighborhood = ref('');
const notes = ref('');
const isPrivate = ref(false);
const draftImages = ref<DraftPlaceImage[]>([]);
const uploadQueue = ref<UploadProgressItem[]>([]);
const fileInputRef = ref<HTMLInputElement | null>(null);

const maxAttachments = computed(() => props.usage?.maxAttachmentsPerPlace ?? 3);
const isUploadingImages = computed(() => uploadQueue.value.some((item) => !item.error));

const isEditing = computed(() => Boolean(props.initialPlace));
const isLimitReached = computed(
  () =>
    !isEditing.value &&
    Boolean(
      props.usage &&
        props.usage.maxPlaces !== null &&
        props.usage.usedPlaces >= props.usage.maxPlaces,
    ),
);

const categoryOptions = computed(() =>
  props.categories.map((cat) => ({
    label: getCategoryLabel(cat),
    value: cat.id,
  })),
);

const activeCoordinates = computed<LngLatTuple | null>(
  () => props.coordinates ?? props.initialPlace?.coordinates ?? null,
);

/** Resets form fields when opening the modal for add or edit mode. */
function syncFormState() {
  uploadQueue.value = [];

  if (props.initialPlace) {
    name.value = props.initialPlace.name;
    categoryId.value = props.initialPlace.categoryId;
    neighborhood.value = props.initialPlace.neighborhood;
    notes.value = props.initialPlace.notes;
    isPrivate.value = props.initialPlace.visibility === 'PRIVATE';
    draftImages.value = (props.initialPlace.images ?? []).map((img) => ({
      attachmentId: img.attachmentId,
      url: img.url,
      isExisting: true,
    }));
    return;
  }

  name.value = '';
  const defaultCat = props.categories.find((c) => c.isDefault) ?? props.categories[0];
  categoryId.value = defaultCat?.id ?? '';
  neighborhood.value = '';
  notes.value = '';
  isPrivate.value = false;
  draftImages.value = [];
}

/** Handles multi-file selection, validates client-side, and uploads with progress. */
async function handleFilesSelected(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  input.value = '';
  if (files.length === 0) {
    return;
  }

  const remainingSlots = maxAttachments.value - draftImages.value.length;
  if (remainingSlots <= 0) {
    toast.warning(t('place.images.limitReached', { limit: maxAttachments.value }));
    return;
  }

  const selectedFiles = files.slice(0, remainingSlots);
  if (files.length > remainingSlots) {
    toast.warning(t('place.images.limitReached', { limit: maxAttachments.value }));
  }

  for (const file of selectedFiles) {
    const validationError = validateImageFile(file);
    const tempId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    if (validationError) {
      const errorMsg =
        validationError === 'FILE_TOO_LARGE'
          ? t('place.images.tooLarge')
          : t('place.images.invalidType');
      uploadQueue.value.push({ tempId, name: file.name, progress: 0, error: errorMsg });
      continue;
    }

    const queueItem = reactive<UploadProgressItem>({
      tempId,
      name: file.name,
      progress: 0,
      error: null,
    });
    uploadQueue.value.push(queueItem);

    try {
      const uploaded = await uploadImage(file, (percent) => {
        queueItem.progress = percent;
      });
      draftImages.value.push({
        attachmentId: uploaded.id,
        url: uploaded.url,
        isExisting: false,
      });
      uploadQueue.value = uploadQueue.value.filter((item) => item.tempId !== tempId);
    } catch (err) {
      const code = (err as { data?: { code?: string } })?.data?.code;
      queueItem.error =
        code === 'INVALID_FILE_TYPE'
          ? t('place.images.invalidType')
          : t('place.images.uploadFailed');
    }
  }
}

/** Moves the selected image to index 0 so it becomes the cover photo. */
function setAsCover(index: number) {
  if (index <= 0 || index >= draftImages.value.length) {
    return;
  }
  const [selected] = draftImages.value.splice(index, 1);
  if (selected) {
    draftImages.value.unshift(selected);
  }
}

/** Removes an image from the draft list and deletes newly uploaded unattached files. */
async function removeDraftImage(index: number) {
  const target = draftImages.value[index];
  if (!target) {
    return;
  }
  draftImages.value.splice(index, 1);
  if (!target.isExisting) {
    await deleteAttachment(target.attachmentId).catch(() => undefined);
  }
}

watch(
  () => [props.isOpen, props.initialPlace?.id] as const,
  ([open]) => {
    if (open) {
      syncFormState();
    }
  },
  { immediate: true },
);

/** Emits the validated place payload for creation or update. */
function handleSubmit() {
  if (!activeCoordinates.value || !name.value.trim() || !categoryId.value || isUploadingImages.value) {
    return;
  }

  const basePayload = {
    name: name.value.trim(),
    categoryId: categoryId.value,
    neighborhood: neighborhood.value.trim(),
    notes: notes.value.trim(),
    lng: activeCoordinates.value[0],
    lat: activeCoordinates.value[1],
    visibility: (isPrivate.value ? 'PRIVATE' : 'PUBLIC') as 'PRIVATE' | 'PUBLIC',
  };

  if (props.initialPlace) {
    const originalIds = (props.initialPlace.images ?? []).map((img) => img.attachmentId);
    const currentIds = draftImages.value.map((img) => img.attachmentId);
    const addAttachmentIds = draftImages.value
      .filter((img) => !img.isExisting)
      .map((img) => img.attachmentId);
    const removeAttachmentIds = originalIds.filter((id) => !currentIds.includes(id));

    emit('submit', {
      ...basePayload,
      ...(addAttachmentIds.length > 0 ? { addAttachmentIds } : {}),
      ...(removeAttachmentIds.length > 0 ? { removeAttachmentIds } : {}),
      orderedAttachmentIds: currentIds,
    });
    return;
  }

  emit('submit', {
    ...basePayload,
    ...(draftImages.value.length > 0
      ? { attachmentIds: draftImages.value.map((img) => img.attachmentId) }
      : {}),
  });
}
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="isOpen"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]"
        @click.self="emit('close')"
      >
        <div
          class="w-full max-w-md rounded-2xl border border-base-300/80 bg-base-100 p-5 shadow-2xl"
        >
          <div class="flex items-center justify-between gap-2 border-b border-base-200 pb-3">
            <div class="flex items-center gap-2.5">
              <span
                class="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 text-primary"
              >
                <i class="fa-solid fa-location-dot text-sm" />
              </span>
              <h2 class="text-base font-bold text-base-content">
                {{ isEditing ? t('place.edit') : t('place.add') }}
              </h2>
            </div>

            <UiButton
              variant="ghost"
              size="xs"
              circle
              icon="fa-solid fa-xmark text-xs"
              :aria-label="t('common.close')"
              @click="emit('close')"
            />
          </div>

          <form class="mt-4 flex flex-col gap-3.5" @submit.prevent="handleSubmit">
            <div
              v-if="!isEditing && usage"
              class="flex items-center justify-between rounded-xl border px-3 py-2 text-xs"
              :class="
                isLimitReached
                  ? 'border-warning/40 bg-warning/10 text-warning-content'
                  : 'border-base-300/70 bg-base-200/50 text-base-content/75'
              "
            >
              <span class="font-medium">{{ t('place.quota.planLabel', { plan: usage.plan.name }) }}</span>
              <span class="font-semibold tabular-nums">
                {{
                  usage.maxPlaces === null
                    ? t('place.quota.unlimited', { used: usage.usedPlaces })
                    : t('place.quota.usedOfMax', { used: usage.usedPlaces, max: usage.maxPlaces })
                }}
              </span>
            </div>

            <p
              v-if="isLimitReached && usage?.maxPlaces !== null && usage?.maxPlaces !== undefined"
              class="rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning-content"
            >
              {{ t('place.quota.limitNotice', { limit: usage.maxPlaces, plan: usage.plan.name }) }}
            </p>
            <FormInput
              v-model="name"
              :label="t('place.form.name')"
              :placeholder="t('place.form.namePlaceholder')"
              required
              maxlength="120"
              size="sm"
            />

            <FormSelect
              v-model="categoryId"
              :label="t('place.form.category')"
              :options="categoryOptions"
              required
              size="sm"
            />

            <FormInput
              v-model="neighborhood"
              :label="t('place.form.neighborhood')"
              :placeholder="t('place.form.neighborhoodPlaceholder')"
              maxlength="120"
              size="sm"
            />

            <FormTextarea
              v-model="notes"
              :label="t('place.form.notes')"
              :placeholder="t('place.form.notesPlaceholder')"
              :rows="3"
              maxlength="1000"
              size="sm"
            />

            <FormToggle
              v-model="isPrivate"
              :label="t('place.form.privateToggle')"
              size="sm"
            />

            <!-- Place Photos -->
            <div class="space-y-2 rounded-xl border border-base-300/70 bg-base-200/35 p-3">
              <div class="flex items-center justify-between gap-2">
                <div>
                  <p class="text-xs font-semibold text-base-content">{{ t('place.images.label') }}</p>
                  <p class="text-[11px] text-base-content/55">
                    {{
                      t('place.images.hint', {
                        used: draftImages.length,
                        max: maxAttachments,
                      })
                    }}
                  </p>
                </div>

                <input
                  ref="fileInputRef"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  class="hidden"
                  @change="handleFilesSelected"
                />
                <UiButton
                  variant="outline"
                  size="xs"
                  icon="fa-regular fa-image text-xs"
                  :disabled="draftImages.length >= maxAttachments"
                  @click="fileInputRef?.click()"
                >
                  {{ t('place.images.addPhotos') }}
                </UiButton>
              </div>

              <div v-if="uploadQueue.length > 0" class="space-y-1.5">
                <div
                  v-for="item in uploadQueue"
                  :key="item.tempId"
                  class="rounded-lg bg-base-100 px-2.5 py-1.5 text-[11px]"
                >
                  <div class="flex items-center justify-between gap-2">
                    <span class="truncate font-medium text-base-content/80">{{ item.name }}</span>
                    <span v-if="item.error" class="text-error">{{ item.error }}</span>
                    <span v-else class="tabular-nums text-primary">{{ item.progress }}%</span>
                  </div>
                  <progress
                    v-if="!item.error"
                    class="progress progress-primary mt-1 h-1 w-full"
                    :value="item.progress"
                    max="100"
                  />
                </div>
              </div>

              <div v-if="draftImages.length > 0" class="grid grid-cols-3 gap-2">
                <div
                  v-for="(img, index) in draftImages"
                  :key="img.attachmentId"
                  class="group relative aspect-square overflow-hidden rounded-lg border border-base-300 bg-base-200"
                >
                  <img :src="img.url" alt="" class="h-full w-full object-cover" />
                  <span
                    v-if="index === 0"
                    class="badge badge-primary badge-xs absolute top-1 left-1 text-[10px] font-semibold"
                  >
                    {{ t('place.images.coverBadge') }}
                  </span>
                  <div class="absolute right-1 bottom-1 flex items-center gap-1">
                    <UiButton
                      v-if="index > 0"
                      variant="neutral"
                      size="xs"
                      circle
                      icon="fa-solid fa-star text-[9px]"
                      class="h-5 min-h-5 w-5 opacity-90"
                      :title="t('place.images.setAsCover')"
                      :aria-label="t('place.images.setAsCover')"
                      @click="setAsCover(index)"
                    />
                    <UiButton
                      variant="error"
                      size="xs"
                      circle
                      icon="fa-solid fa-xmark text-[9px]"
                      class="h-5 min-h-5 w-5 opacity-90"
                      :aria-label="t('place.images.removePhoto')"
                      @click="removeDraftImage(index)"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div
              v-if="activeCoordinates"
              class="flex items-center justify-between rounded-xl bg-base-200/70 px-3 py-2 text-xs text-base-content/70"
            >
              <span class="font-medium">{{ t('place.form.coordinates') }}</span>
              <span class="font-mono tabular-nums">
                {{ activeCoordinates[1].toFixed(5) }}, {{ activeCoordinates[0].toFixed(5) }}
              </span>
            </div>

            <div class="mt-1 flex items-center justify-end gap-2 border-t border-base-200 pt-3">
              <UiButton variant="ghost" size="sm" @click="emit('close')">
                {{ t('common.cancel') }}
              </UiButton>
              <UiButton
                type="submit"
                variant="primary"
                size="sm"
                :loading="isSubmitting"
                :disabled="!name.trim() || !categoryId || !activeCoordinates || isLimitReached"
              >
                {{ isEditing ? t('place.form.saveChanges') : t('place.form.createSubmit') }}
              </UiButton>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
