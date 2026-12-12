<script setup lang="ts">
import type { CategoryItem, CreatePlacePayload, LngLatTuple, Place, UserUsage } from '~/types/map';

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
  submit: [payload: CreatePlacePayload];
}>();

const { t } = useI18n();
const { getCategoryLabel } = useCategories();

const name = ref('');
const categoryId = ref('');
const neighborhood = ref('');
const notes = ref('');
const isPrivate = ref(false);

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
  if (props.initialPlace) {
    name.value = props.initialPlace.name;
    categoryId.value = props.initialPlace.categoryId;
    neighborhood.value = props.initialPlace.neighborhood;
    notes.value = props.initialPlace.notes;
    isPrivate.value = props.initialPlace.visibility === 'PRIVATE';
    return;
  }

  name.value = '';
  const defaultCat = props.categories.find((c) => c.isDefault) ?? props.categories[0];
  categoryId.value = defaultCat?.id ?? '';
  neighborhood.value = '';
  notes.value = '';
  isPrivate.value = false;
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
  if (!activeCoordinates.value || !name.value.trim() || !categoryId.value) {
    return;
  }

  emit('submit', {
    name: name.value.trim(),
    categoryId: categoryId.value,
    neighborhood: neighborhood.value.trim(),
    notes: notes.value.trim(),
    lng: activeCoordinates.value[0],
    lat: activeCoordinates.value[1],
    visibility: isPrivate.value ? 'PRIVATE' : 'PUBLIC',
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
