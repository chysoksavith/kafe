<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    isOpen: boolean;
    /** Ordered snap heights as percentages of viewport height (dvh), e.g. [42, 72, 88]. */
    snapPoints?: number[];
    /** Index inside snapPoints used whenever the sheet opens. */
    initialSnap?: number;
    /** Tailwind bottom offset class (defaults to sitting above the 64px mobile nav bar). */
    bottomOffsetClass?: string;
    /** Whether tapping a dimmed backdrop closes the sheet. */
    showBackdrop?: boolean;
    /** Optional z-index class for layering above map overlays. */
    zIndexClass?: string;
  }>(),
  {
    snapPoints: () => [45, 76],
    initialSnap: 0,
    bottomOffsetClass: 'bottom-16',
    showBackdrop: true,
    zIndexClass: 'z-30',
  },
);

const emit = defineEmits<{
  close: [];
}>();

const {
  sheetStyle,
  onHandlePointerDown,
  onHandlePointerMove,
  onHandlePointerUp,
} = useBottomSheet({
  isOpen: toRef(props, 'isOpen'),
  snapPoints: computed(() => props.snapPoints),
  initialSnap: props.initialSnap,
  onClose: () => emit('close'),
});

/** Closes the sheet when pressing Escape on keyboard-capable devices. */
function onKeyDown(event: KeyboardEvent) {
  if (props.isOpen && event.key === 'Escape') {
    emit('close');
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeyDown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown);
});
</script>

<template>
  <!-- Dimmed Backdrop -->
  <Transition
    enter-active-class="transition-opacity duration-200 ease-out"
    enter-from-class="opacity-0"
    enter-to-class="opacity-100"
    leave-active-class="transition-opacity duration-150 ease-in"
    leave-from-class="opacity-100"
    leave-to-class="opacity-0"
  >
    <div
      v-if="isOpen && showBackdrop"
      class="fixed inset-0 bg-black/30 backdrop-blur-[1px] sm:hidden"
      :class="[bottomOffsetClass, zIndexClass]"
      @click="emit('close')"
    />
  </Transition>

  <!-- Resizable Native-Feel Bottom Sheet -->
  <Transition name="kafe-sheet">
    <section
      v-if="isOpen"
      role="dialog"
      aria-modal="true"
      class="fixed inset-x-0 flex w-full flex-col overflow-hidden rounded-t-3xl border-t border-base-300/80 bg-base-100 shadow-2xl will-change-transform sm:hidden"
      :class="[bottomOffsetClass, zIndexClass]"
      :style="sheetStyle"
    >
      <!-- Draggable Grab Handle Zone -->
      <div
        class="flex shrink-0 touch-none select-none items-center justify-center py-3 cursor-grab active:cursor-grabbing"
        @pointerdown="onHandlePointerDown"
        @pointermove="onHandlePointerMove"
        @pointerup="onHandlePointerUp"
        @pointercancel="onHandlePointerUp"
      >
        <span class="h-1.5 w-11 rounded-full bg-base-300 transition-colors hover:bg-base-content/30" />
      </div>

      <!-- Scrollable Sheet Content -->
      <div class="flex min-h-0 flex-1 flex-col overflow-hidden">
        <slot />
      </div>
    </section>
  </Transition>
</template>
