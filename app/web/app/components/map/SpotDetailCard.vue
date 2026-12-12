<script setup lang="ts">
import type { CategoryItem, Place, PlaceShareItem } from '~/types/map';

const { t } = useI18n();
const toast = useToast();
const { getCategoryIconClass } = useCategories();
const { copyPlaceLink, sharePlaceByEmail, listShares, revokeShare } = usePlaceShare();

const props = defineProps<{
  spot: Place;
  category?: CategoryItem | null;
}>();

const isShareOpen = ref(false);
const shareEmail = ref('');
const isSharing = ref(false);
const isLoadingShares = ref(false);
const shares = ref<PlaceShareItem[]>([]);
const activeImageIndex = ref(0);

watch(
  () => props.spot.id,
  () => {
    isShareOpen.value = false;
    shareEmail.value = '';
    shares.value = [];
    activeImageIndex.value = 0;
  },
);

const spotImages = computed(() => props.spot.images ?? []);
const currentImage = computed(() => spotImages.value[activeImageIndex.value] ?? spotImages.value[0] ?? null);

/** Advances or rewinds the active photo in the spot gallery. */
function stepImage(delta: number) {
  const total = spotImages.value.length;
  if (total <= 1) {
    return;
  }
  activeImageIndex.value = (activeImageIndex.value + delta + total) % total;
}

const iconClass = computed(
  () => getCategoryIconClass(props.category?.icon) ?? 'fa-solid fa-location-dot',
);

const iconStyle = computed(() => {
  const color = props.category?.color?.trim();
  return color ? { backgroundColor: `${color}1a`, color } : undefined;
});

const emit = defineEmits<{
  close: [];
  toggleSave: [spotId: string];
  editSpot: [spot: Place];
  removeSpot: [spotId: string];
}>();

/** Copies the deep link for the current place to the clipboard. */
async function handleCopyLink() {
  try {
    const copied = await copyPlaceLink(props.spot.id);
    if (copied) {
      toast.success(t('place.share.linkCopied'));
    } else {
      toast.error(t('place.share.copyFailed'));
    }
  } catch {
    toast.error(t('place.share.copyFailed'));
  }
}

/** Toggles the author share panel and loads current recipients on open. */
async function handleToggleSharePanel() {
  if (!props.spot.canShare) {
    await handleCopyLink();
    return;
  }

  isShareOpen.value = !isShareOpen.value;
  if (isShareOpen.value) {
    await fetchShares();
  }
}

/** Fetches the list of users this place is shared with. */
async function fetchShares() {
  isLoadingShares.value = true;
  try {
    shares.value = await listShares(props.spot.id);
  } catch {
    shares.value = [];
  } finally {
    isLoadingShares.value = false;
  }
}

/** Submits a share invitation by email and refreshes the share list. */
async function handleShareByEmail() {
  const email = shareEmail.value.trim();
  if (!email) {
    return;
  }

  isSharing.value = true;
  try {
    await sharePlaceByEmail(props.spot.id, email);
    shareEmail.value = '';
    toast.success(t('place.share.sharedToast'));
    await fetchShares();
  } catch (err) {
    const code = (err as { data?: { code?: string } })?.data?.code;
    if (code === 'SHARE_SELF_FORBIDDEN') {
      toast.warning(t('place.share.shareSelfForbidden'));
    } else {
      toast.error(t('place.share.shareFailed'));
    }
  } finally {
    isSharing.value = false;
  }
}

/** Revokes share access for a specific recipient user. */
async function handleRevokeShare(userId: string) {
  try {
    await revokeShare(props.spot.id, userId);
    shares.value = shares.value.filter((item) => item.sharedWith.id !== userId);
    toast.success(t('place.share.revokedToast'));
  } catch {
    toast.error(t('place.share.revokeFailed'));
  }
}
</script>

<template>
  <div
    class="w-72 max-w-[calc(100vw-3rem)] rounded-2xl border border-base-300/80 bg-base-100/95 p-3.5 shadow-xl shadow-black/15 backdrop-blur-md"
  >
    <div class="flex items-start justify-between gap-2">
      <div class="flex items-center gap-2.5">
        <span
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
          :style="iconStyle"
        >
          <i :class="iconClass" class="text-sm" />
        </span>
        <div>
          <div class="flex items-center gap-1.5">
            <h2 class="text-sm font-bold leading-snug text-base-content">{{ spot.name }}</h2>
            <span
              v-if="spot.visibility === 'PRIVATE'"
              class="badge badge-xs border-base-300 bg-base-200 text-[10px] font-semibold text-base-content/70"
            >
              {{ t('place.privateBadge') }}
            </span>
          </div>
          <p v-if="spot.neighborhood" class="text-xs text-base-content/60">
            {{ spot.neighborhood }}
          </p>
        </div>
      </div>

      <UiButton
        variant="ghost"
        size="xs"
        circle
        icon="fa-solid fa-xmark text-xs"
        class="text-base-content/50 hover:text-base-content"
        :aria-label="t('map.closeSpotDetails')"
        @click="emit('close')"
      />
    </div>

    <div
      v-if="currentImage"
      class="relative mt-2.5 h-36 w-full overflow-hidden rounded-xl border border-base-300/70 bg-base-200"
    >
      <img
        :src="currentImage.url"
        :alt="currentImage.altText ?? spot.name"
        class="h-full w-full object-cover"
      />
      <template v-if="spotImages.length > 1">
        <UiButton
          variant="ghost"
          size="xs"
          circle
          icon="fa-solid fa-chevron-left text-[10px]"
          class="absolute top-1/2 left-1.5 h-6 min-h-6 w-6 -translate-y-1/2 bg-base-100/85 text-base-content shadow"
          :aria-label="t('place.images.previousPhoto')"
          @click="stepImage(-1)"
        />
        <UiButton
          variant="ghost"
          size="xs"
          circle
          icon="fa-solid fa-chevron-right text-[10px]"
          class="absolute top-1/2 right-1.5 h-6 min-h-6 w-6 -translate-y-1/2 bg-base-100/85 text-base-content shadow"
          :aria-label="t('place.images.nextPhoto')"
          @click="stepImage(1)"
        />
        <span
          class="absolute right-1.5 bottom-1.5 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-white"
        >
          {{ activeImageIndex + 1 }} / {{ spotImages.length }}
        </span>
      </template>
    </div>

    <p v-if="spot.notes" class="mt-3 text-xs leading-relaxed text-base-content/80">
      {{ spot.notes }}
    </p>

    <div
      class="mt-2.5 flex items-center justify-between gap-2 text-[11px] font-medium text-base-content/50"
    >
      <span class="flex items-center gap-1.5 tabular-nums">
        <i class="fa-solid fa-map-pin text-[10px]" />
        {{ spot.coordinates[1].toFixed(5) }}, {{ spot.coordinates[0].toFixed(5) }}
      </span>
      <span class="truncate">{{ spot.author.name }}</span>
    </div>

    <div class="mt-3 flex items-center justify-between gap-2 border-t border-base-300/60 pt-2.5">
      <div class="flex items-center gap-1">
        <UiButton
          variant="ghost"
          size="xs"
          :icon="spot.saved ? 'fa-solid fa-bookmark text-[11px]' : 'fa-regular fa-bookmark text-[11px]'"
          :class="spot.saved ? 'bg-primary/10 text-primary' : 'text-base-content/70'"
          @click="emit('toggleSave', spot.id)"
        >
          {{ spot.saved ? t('common.saved') : t('common.save') }}
        </UiButton>

        <UiButton
          variant="ghost"
          size="xs"
          :icon="spot.canShare ? 'fa-solid fa-share-nodes text-[11px]' : 'fa-regular fa-copy text-[11px]'"
          :class="isShareOpen ? 'bg-primary/10 text-primary' : 'text-base-content/70'"
          @click="handleToggleSharePanel"
        >
          {{ spot.canShare ? t('place.share.title') : t('place.share.copyLink') }}
        </UiButton>
      </div>

      <div v-if="spot.canEdit || spot.canDelete" class="flex items-center gap-1">
        <UiButton
          v-if="spot.canEdit"
          variant="ghost"
          size="xs"
          icon="fa-regular fa-pen-to-square text-[11px]"
          class="text-base-content/70"
          :aria-label="t('common.edit')"
          @click="emit('editSpot', spot)"
        />

        <UiButton
          v-if="spot.canDelete"
          variant="ghost"
          size="xs"
          icon="fa-regular fa-trash-can text-[11px]"
          class="text-error/80 hover:bg-error/10 hover:text-error"
          :aria-label="t('common.delete')"
          @click="emit('removeSpot', spot.id)"
        />
      </div>
    </div>

    <div v-if="isShareOpen && spot.canShare" class="mt-2.5 space-y-2 border-t border-base-300/60 pt-2.5">
      <div class="flex items-center justify-between gap-2">
        <span class="text-[11px] font-semibold text-base-content/70">
          {{ t('place.share.title') }}
        </span>
        <UiButton
          variant="ghost"
          size="xs"
          icon="fa-regular fa-copy text-[11px]"
          class="text-primary"
          @click="handleCopyLink"
        >
          {{ t('place.share.copyLink') }}
        </UiButton>
      </div>

      <form class="flex items-center gap-1.5" @submit.prevent="handleShareByEmail">
        <FormInput
          v-model="shareEmail"
          type="email"
          size="xs"
          class="flex-1"
          :placeholder="t('place.share.emailPlaceholder')"
          required
        />
        <UiButton
          type="submit"
          variant="primary"
          size="xs"
          :loading="isSharing"
        >
          {{ t('place.share.send') }}
        </UiButton>
      </form>

      <div v-if="isLoadingShares" class="flex justify-center py-1">
        <span class="loading loading-spinner loading-xs text-primary" />
      </div>

      <div v-else-if="shares.length > 0" class="space-y-1">
        <p class="text-[10px] font-semibold uppercase tracking-wide text-base-content/50">
          {{ t('place.share.sharedWithTitle') }}
        </p>
        <ul class="max-h-24 space-y-1 overflow-y-auto">
          <li
            v-for="item in shares"
            :key="item.id"
            class="flex items-center justify-between gap-2 rounded-lg bg-base-200/60 px-2 py-1 text-[11px]"
          >
            <span class="truncate text-base-content/80">
              {{ item.sharedWith.email }}
            </span>
            <UiButton
              variant="ghost"
              size="xs"
              circle
              icon="fa-solid fa-xmark text-[10px]"
              class="h-5 min-h-5 w-5 text-base-content/50 hover:text-error"
              :aria-label="t('place.share.revoke')"
              @click="handleRevokeShare(item.sharedWith.id)"
            />
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>
