<script setup lang="ts">
import { PLACE_TAG_OPTIONS } from '~/constants/placeTags';
import type {
  CategoryItem,
  CreatePlacePayload,
  LngLatTuple,
  Place,
  PlaceTagSlug,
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
  size: number;
  previewUrl: string | null;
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
const selectedTags = ref<PlaceTagSlug[]>([]);
const isPrivate = ref(false);
const draftImages = ref<DraftPlaceImage[]>([]);
const uploadQueue = ref<UploadProgressItem[]>([]);
const fileInputRef = ref<HTMLInputElement | null>(null);
const localCoordinates = ref<LngLatTuple | null>(null);
const isLocatingCoords = ref(false);
const isDraggingOver = ref(false);
const draggedImageIndex = ref<number | null>(null);
const dragOverImageIndex = ref<number | null>(null);

const maxAttachments = computed(() => props.usage?.maxAttachmentsPerPlace ?? 2);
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
  () => localCoordinates.value ?? props.coordinates ?? props.initialPlace?.coordinates ?? null,
);

/** Resets form fields when opening the modal for add or edit mode. */
function syncFormState() {
  uploadQueue.value = [];
  isLocatingCoords.value = false;
  localCoordinates.value = props.coordinates ?? props.initialPlace?.coordinates ?? null;

  if (props.initialPlace) {
    name.value = props.initialPlace.name;
    categoryId.value = props.initialPlace.categoryId;
    neighborhood.value = props.initialPlace.neighborhood;
    notes.value = props.initialPlace.notes;
    selectedTags.value = [...(props.initialPlace.tags ?? [])];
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
  selectedTags.value = [];
  isPrivate.value = false;
  draftImages.value = [];
}

/** Formats byte sizes into readable B / KB / MB labels. */
function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Dismisses a failed upload item and revokes its local preview URL. */
function dismissUploadError(tempId: string) {
  const target = uploadQueue.value.find((item) => item.tempId === tempId);
  if (target?.previewUrl) {
    URL.revokeObjectURL(target.previewUrl);
  }
  uploadQueue.value = uploadQueue.value.filter((item) => item.tempId !== tempId);
}

/** Handles dropped files on the attachment dropzone. */
function handleFilesDropped(event: DragEvent) {
  isDraggingOver.value = false;
  const files = Array.from(event.dataTransfer?.files ?? []);
  if (files.length > 0) {
    void processSelectedFiles(files);
  }
}

/** Handles multi-file selection from the native file input. */
function handleFilesSelected(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  input.value = '';
  if (files.length > 0) {
    void processSelectedFiles(files);
  }
}

/** Validates and uploads selected image files with per-file progress tracking. */
async function processSelectedFiles(files: File[]) {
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
    const previewUrl = import.meta.client ? URL.createObjectURL(file) : null;

    if (validationError) {
      const errorMsg =
        validationError === 'FILE_TOO_LARGE'
          ? t('place.images.tooLarge')
          : t('place.images.invalidType');
      uploadQueue.value.push({
        tempId,
        name: file.name,
        size: file.size,
        previewUrl,
        progress: 0,
        error: errorMsg,
      });
      continue;
    }

    const queueItem = reactive<UploadProgressItem>({
      tempId,
      name: file.name,
      size: file.size,
      previewUrl,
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
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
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

/** Starts dragging a photo tile to reorder it. */
function handleImageDragStart(index: number, event: DragEvent) {
  draggedImageIndex.value = index;
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(index));
  }
}

/** Tracks the hovered photo tile during drag-and-drop reordering. */
function handleImageDragOver(index: number) {
  if (draggedImageIndex.value !== null && draggedImageIndex.value !== index) {
    dragOverImageIndex.value = index;
  }
}

/** Reorders draftImages when a dragged photo is dropped onto another tile. */
function handleImageDrop(targetIndex: number) {
  const sourceIndex = draggedImageIndex.value;
  draggedImageIndex.value = null;
  dragOverImageIndex.value = null;

  if (
    sourceIndex === null ||
    sourceIndex === targetIndex ||
    sourceIndex < 0 ||
    sourceIndex >= draftImages.value.length ||
    targetIndex < 0 ||
    targetIndex >= draftImages.value.length
  ) {
    return;
  }

  const [moved] = draftImages.value.splice(sourceIndex, 1);
  if (moved) {
    draftImages.value.splice(targetIndex, 0, moved);
  }
}

/** Clears drag state when a photo drag operation ends. */
function handleImageDragEnd() {
  draggedImageIndex.value = null;
  dragOverImageIndex.value = null;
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

/** Updates the pin coordinates using the browser's current geolocation. */
function handleUseCurrentLocation() {
  if (!import.meta.client || !('geolocation' in navigator)) {
    toast.warning(t('map.geolocationUnsupported'));
    return;
  }

  isLocatingCoords.value = true;
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      localCoordinates.value = [pos.coords.longitude, pos.coords.latitude];
      isLocatingCoords.value = false;
    },
    () => {
      toast.error(t('map.geolocationError'));
      isLocatingCoords.value = false;
    },
    { enableHighAccuracy: true, timeout: 8000 },
  );
}

/** Toggles a tag chip in the place form selection. */
function toggleTag(slug: PlaceTagSlug) {
  if (selectedTags.value.includes(slug)) {
    selectedTags.value = selectedTags.value.filter((tag) => tag !== slug);
  } else {
    selectedTags.value = [...selectedTags.value, slug];
  }
}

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
    tags: selectedTags.value,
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
          class="flex max-h-[calc(100dvh-2rem)] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-base-300/80 bg-base-100 shadow-2xl"
        >
          <div class="flex shrink-0 items-center justify-between gap-2 border-b border-base-200 px-5 py-3.5">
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

          <form class="flex min-h-0 flex-1 flex-col" @submit.prevent="handleSubmit">
            <div class="scrollbar-thin flex flex-1 flex-col gap-3.5 overflow-y-auto px-5 py-4">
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

            <!-- Lightweight Place Attribute Tags -->
            <div class="space-y-1.5">
              <span class="text-xs font-semibold text-base-content">
                {{ t('place.form.tags') }}
              </span>
              <div class="flex flex-wrap gap-1.5">
                <button
                  v-for="tag in PLACE_TAG_OPTIONS"
                  :key="tag.slug"
                  type="button"
                  class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition cursor-pointer"
                  :class="
                    selectedTags.includes(tag.slug)
                      ? 'border-primary bg-primary text-primary-content shadow-xs'
                      : 'border-base-300 bg-base-200/50 text-base-content/75 hover:border-primary/40 hover:text-base-content'
                  "
                  @click="toggleTag(tag.slug)"
                >
                  <i :class="tag.icon" class="text-[11px]" />
                  <span>{{ t(tag.labelKey) }}</span>
                </button>
              </div>
            </div>

            <!-- Place Photos -->
            <div class="space-y-2.5">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-semibold text-base-content">
                  {{ t('place.images.label') }}
                </span>
                <span class="text-[11px] font-medium tabular-nums text-base-content/55">
                  {{ draftImages.length }} / {{ maxAttachments }}
                </span>
              </div>

              <input
                ref="fileInputRef"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                class="hidden"
                @change="handleFilesSelected"
              />

              <!-- Drag & Drop Zone -->
              <button
                v-if="draftImages.length < maxAttachments"
                type="button"
                class="flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-4 text-center transition cursor-pointer"
                :class="
                  isDraggingOver
                    ? 'border-primary bg-primary/5 text-primary'
                    : 'border-base-300 bg-base-200/35 text-base-content/70 hover:border-primary/50 hover:bg-base-200/60'
                "
                @click="fileInputRef?.click()"
                @dragover.prevent="isDraggingOver = true"
                @dragleave.prevent="isDraggingOver = false"
                @drop.prevent="handleFilesDropped"
              >
                <span
                  class="flex h-9 w-9 items-center justify-center rounded-xl bg-base-100 text-primary shadow-xs"
                >
                  <i class="fa-solid fa-cloud-arrow-up text-sm" />
                </span>
                <span class="text-xs font-semibold text-base-content">
                  {{ t('place.images.dropzoneTitle') }}
                </span>
                <span class="text-[11px] text-base-content/55">
                  {{
                    t('place.images.hint', {
                      used: draftImages.length,
                      max: maxAttachments,
                    })
                  }}
                </span>
              </button>

              <!-- Upload Progress Queue -->
              <div v-if="uploadQueue.length > 0" class="space-y-2">
                <div
                  v-for="item in uploadQueue"
                  :key="item.tempId"
                  class="flex items-center gap-2.5 rounded-xl border p-2"
                  :class="
                    item.error
                      ? 'border-error/30 bg-error/5'
                      : 'border-base-300/80 bg-base-100'
                  "
                >
                  <img
                    v-if="item.previewUrl"
                    :src="item.previewUrl"
                    :alt="item.name"
                    class="h-10 w-10 shrink-0 rounded-lg border border-base-300/60 object-cover"
                  />
                  <span
                    v-else
                    class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-base-200 text-base-content/50"
                  >
                    <i class="fa-regular fa-image text-sm" />
                  </span>

                  <div class="min-w-0 flex-1">
                    <div class="flex items-center justify-between gap-2 text-xs">
                      <span class="truncate font-medium text-base-content">{{ item.name }}</span>
                      <span
                        v-if="!item.error"
                        class="shrink-0 text-[11px] font-semibold tabular-nums text-primary"
                      >
                        {{ item.progress }}%
                      </span>
                    </div>

                    <p v-if="item.error" class="mt-0.5 text-[11px] text-error">
                      {{ item.error }}
                    </p>
                    <div v-else class="mt-1 flex items-center gap-2">
                      <progress
                        class="progress progress-primary h-1.5 flex-1"
                        :value="item.progress"
                        max="100"
                      />
                      <span class="shrink-0 text-[10px] tabular-nums text-base-content/50">
                        {{ formatFileSize(item.size) }}
                      </span>
                    </div>
                  </div>

                  <UiButton
                    v-if="item.error"
                    variant="ghost"
                    size="xs"
                    circle
                    icon="fa-solid fa-xmark text-xs"
                    class="shrink-0 text-base-content/50 hover:text-error"
                    :aria-label="t('place.images.removePhoto')"
                    @click="dismissUploadError(item.tempId)"
                  />
                </div>
              </div>

              <!-- Uploaded Photos Grid -->
              <div v-if="draftImages.length > 0" class="grid grid-cols-3 gap-2">
                <div
                  v-for="(img, index) in draftImages"
                  :key="img.attachmentId"
                  draggable="true"
                  class="group relative aspect-square cursor-grab overflow-hidden rounded-xl border bg-base-200 transition active:cursor-grabbing"
                  :class="
                    dragOverImageIndex === index
                      ? 'border-primary ring-2 ring-primary ring-offset-1'
                      : draggedImageIndex === index
                        ? 'border-base-300 opacity-50'
                        : 'border-base-300'
                  "
                  @dragstart="handleImageDragStart(index, $event)"
                  @dragover.prevent="handleImageDragOver(index)"
                  @drop.prevent="handleImageDrop(index)"
                  @dragend="handleImageDragEnd"
                >
                  <img
                    :src="img.url"
                    alt=""
                    draggable="false"
                    class="h-full w-full object-cover select-none"
                  />
                  <span
                    v-if="index === 0"
                    class="badge badge-primary badge-xs absolute top-1.5 left-1.5 text-[10px] font-semibold shadow-xs"
                  >
                    {{ t('place.images.coverBadge') }}
                  </span>
                  <div class="absolute right-1.5 bottom-1.5 flex items-center gap-1">
                    <UiButton
                      variant="error"
                      size="xs"
                      circle
                      icon="fa-solid fa-xmark text-[9px]"
                      class="h-5 min-h-5 w-5 opacity-90 shadow-xs"
                      :aria-label="t('place.images.removePhoto')"
                      @click="removeDraftImage(index)"
                    />
                  </div>
                </div>
              </div>
            </div>

              <FormToggle
                v-model="isPrivate"
                :label="t('place.form.privateToggle')"
                size="sm"
              />

              <div
                v-if="activeCoordinates"
                class="flex items-center justify-between gap-2 rounded-xl bg-base-200/70 px-3 py-2 text-xs text-base-content/70"
              >
                <div class="flex flex-col gap-0.5">
                  <span class="font-medium">{{ t('place.form.coordinates') }}</span>
                  <span class="font-mono tabular-nums text-[11px] text-base-content/60">
                    {{ activeCoordinates[1].toFixed(5) }}, {{ activeCoordinates[0].toFixed(5) }}
                  </span>
                </div>
                <UiButton
                  type="button"
                  variant="ghost"
                  size="xs"
                  :loading="isLocatingCoords"
                  @click="handleUseCurrentLocation"
                >
                  <i class="fa-solid fa-location-crosshairs text-[11px]" />
                  <span>{{ t('place.form.useCurrentLocation') }}</span>
                </UiButton>
              </div>
            </div>

            <div class="flex shrink-0 items-center justify-end gap-2 border-t border-base-200 px-5 py-3">
              <UiButton variant="ghost" size="sm" @click="emit('close')">
                {{ t('common.cancel') }}
              </UiButton>
              <UiButton
                type="submit"
                variant="primary"
                size="sm"
                :loading="isSubmitting"
                :disabled="!name.trim() || !categoryId || !activeCoordinates || isLimitReached || isUploadingImages"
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
