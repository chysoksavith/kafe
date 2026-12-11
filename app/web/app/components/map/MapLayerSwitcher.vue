<script setup lang="ts">
import type { MapStyleId, MapStyleOption } from '~/types/map'
import type { TranslationKey } from '~/composables/useI18n'

const { t } = useI18n()

const styleLabelKeys: Record<MapStyleId, TranslationKey> = {
  positron: 'map.layerLight',
  liberty: 'map.layerStreet',
  satellite: 'map.layerSatellite',
}

/** Returns the localized label for a map style option. */
function getStyleLabel(option: MapStyleOption): string {
  return t(styleLabelKeys[option.id])
}

const props = defineProps<{
  styles: MapStyleOption[]
  activeStyleId: MapStyleId
}>()

const emit = defineEmits<{
  select: [styleId: MapStyleId]
}>()

const isOpen = ref(false)
const rootRef = ref<HTMLElement | null>(null)

const activeStyle = computed(
  () => props.styles.find((s) => s.id === props.activeStyleId) ?? props.styles[0],
)

const chooseStyle = (id: MapStyleId) => {
  emit('select', id)
  isOpen.value = false
}

const handleOutsideClick = (event: MouseEvent) => {
  if (isOpen.value && rootRef.value && !rootRef.value.contains(event.target as Node)) {
    isOpen.value = false
  }
}

onMounted(() => window.addEventListener('click', handleOutsideClick))
onBeforeUnmount(() => window.removeEventListener('click', handleOutsideClick))
</script>

<template>
  <div ref="rootRef" class="pointer-events-auto relative flex flex-col items-start gap-2.5">
    <!-- Google Maps-style Layer Picker Popover -->
    <Transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="translate-y-2 opacity-0 scale-95"
      enter-to-class="translate-y-0 opacity-100 scale-100"
      leave-active-class="transition duration-100 ease-in"
      leave-from-class="translate-y-0 opacity-100 scale-100"
      leave-to-class="translate-y-2 opacity-0 scale-95"
    >
      <div
        v-if="isOpen"
        class="rounded-2xl border border-base-300/80 bg-base-100/95 p-2.5 shadow-xl shadow-black/12 backdrop-blur-md"
      >
        <div class="flex items-start gap-2.5">
          <button
            v-for="option in styles"
            :key="option.id"
            type="button"
            class="group flex w-16 flex-col items-center gap-1.5 cursor-pointer"
            @click="chooseStyle(option.id)"
          >
            <div
              class="relative h-14 w-14 overflow-hidden rounded-xl border-2 bg-base-200 transition-all"
              :class="
                option.id === activeStyleId
                  ? 'border-primary ring-2 ring-primary/20 shadow-xs'
                  : 'border-base-300/70 group-hover:border-base-content/30'
              "
            >
              <img
                :src="option.previewImage"
                :alt="getStyleLabel(option)"
                class="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
              />
            </div>
            <span
              class="text-[11px] leading-none transition-colors"
              :class="
                option.id === activeStyleId
                  ? 'font-semibold text-primary'
                  : 'font-medium text-base-content/75 group-hover:text-base-content'
              "
            >
              {{ getStyleLabel(option) }}
            </span>
          </button>
        </div>
      </div>
    </Transition>

    <!-- Google Maps-style Square Layers Tile -->
    <button
      type="button"
      class="group relative h-16 w-16 overflow-hidden rounded-2xl border-2 border-white bg-base-100 shadow-lg shadow-black/15 transition hover:scale-[1.03] active:scale-95 cursor-pointer"
      :aria-label="t('map.selectLayer')"
      :aria-expanded="isOpen"
      @click="isOpen = !isOpen"
    >
      <img
        v-if="activeStyle"
        :src="activeStyle.previewImage"
        :alt="getStyleLabel(activeStyle)"
        class="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
      />
      <div
        class="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-gradient-to-t from-black/70 via-black/35 to-transparent px-1.5 pt-3 pb-1 text-white"
      >
        <i class="fa-solid fa-layer-group text-[10px]" />
        <span class="text-[11px] font-semibold tracking-tight">{{ t('map.layers') }}</span>
      </div>
    </button>
  </div>
</template>
