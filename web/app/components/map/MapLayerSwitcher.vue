<script setup lang="ts">
import type { MapStyleId, MapStyleOption } from '~/types/map'

const props = defineProps<{
  styles: MapStyleOption[]
  activeStyleId: MapStyleId
}>()

const emit = defineEmits<{
  select: [styleId: MapStyleId]
}>()

const isOpen = ref(false)

const activeStyle = computed(
  () => props.styles.find((s) => s.id === props.activeStyleId) ?? props.styles[0],
)

const chooseStyle = (id: MapStyleId) => {
  emit('select', id)
  isOpen.value = false
}
</script>

<template>
  <div class="pointer-events-auto relative flex flex-col items-start gap-2">
    <!-- Layer Options Panel -->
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
        class="w-64 rounded-2xl border border-base-300/80 bg-base-100/95 p-2 shadow-xl shadow-black/10 backdrop-blur-md"
      >
        <div class="mb-1.5 flex items-center justify-between px-2 pt-1">
          <span class="text-xs font-semibold uppercase tracking-wider text-base-content/55">
            Map Layers
          </span>
          <button
            type="button"
            class="btn btn-ghost btn-xs btn-circle text-base-content/50"
            aria-label="Close layer picker"
            @click="isOpen = false"
          >
            <i class="fa-solid fa-xmark text-xs" />
          </button>
        </div>

        <div class="grid grid-cols-2 gap-1.5">
          <button
            v-for="option in styles"
            :key="option.id"
            type="button"
            class="flex flex-col items-start gap-1.5 rounded-xl border p-2 text-left transition"
            :class="
              option.id === activeStyleId
                ? 'border-amber-500 bg-amber-50/70 text-base-content shadow-xs'
                : 'border-base-300/60 bg-base-100 text-base-content/80 hover:border-base-300 hover:bg-base-200/50'
            "
            @click="chooseStyle(option.id)"
          >
            <div class="flex w-full items-center justify-between">
              <span
                class="flex h-7 w-7 items-center justify-center rounded-lg text-xs"
                :class="option.previewClass"
              >
                <i :class="option.icon" />
              </span>
              <i
                v-if="option.id === activeStyleId"
                class="fa-solid fa-circle-check text-xs text-amber-600"
              />
            </div>
            <div>
              <p class="text-xs font-semibold leading-tight">{{ option.label }}</p>
              <p class="text-[10px] leading-tight text-base-content/55">
                {{ option.description }}
              </p>
            </div>
          </button>
        </div>
      </div>
    </Transition>

    <!-- Compact Trigger Pill -->
    <button
      type="button"
      class="flex items-center gap-2.5 rounded-2xl border border-base-300/80 bg-base-100/95 px-3 py-2 text-sm font-medium text-base-content shadow-lg shadow-black/5 backdrop-blur-md transition hover:border-amber-500/40 hover:bg-base-100"
      aria-label="Select map layer"
      :aria-expanded="isOpen"
      @click="isOpen = !isOpen"
    >
      <span
        v-if="activeStyle"
        class="flex h-6 w-6 items-center justify-center rounded-lg text-xs"
        :class="activeStyle.previewClass"
      >
        <i :class="activeStyle.icon" />
      </span>
      <span>{{ activeStyle?.label ?? 'Layers' }}</span>
      <i
        class="fa-solid fa-chevron-up text-[10px] text-base-content/50 transition-transform"
        :class="{ 'rotate-180': isOpen }"
      />
    </button>
  </div>
</template>
