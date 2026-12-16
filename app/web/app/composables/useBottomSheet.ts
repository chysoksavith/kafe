import type { Ref } from 'vue';

export interface UseBottomSheetOptions {
  isOpen: Ref<boolean>;
  snapPoints: Ref<readonly number[]>;
  initialSnap?: number;
  onClose: () => void;
}

/** Provides native-feel pointer/touch drag resizing, snap points, and swipe-to-dismiss for mobile bottom sheets. */
export function useBottomSheet(options: UseBottomSheetOptions) {
  const sortedSnaps = computed(() => {
    const valid = options.snapPoints.value.filter((n) => Number.isFinite(n) && n > 10 && n <= 95);
    return valid.length > 0 ? [...valid].sort((a, b) => a - b) : [45, 76];
  });

  const currentSnapIndex = ref(0);
  const currentHeightVh = ref(45);
  const dismissOffsetPx = ref(0);
  const isDragging = ref(false);
  const isSnapping = ref(false);

  let snapTimer: ReturnType<typeof setTimeout> | null = null;
  let startY = 0;
  let startHeightPx = 0;
  let lastY = 0;
  let lastTime = 0;
  let velocityY = 0;
  let hasMoved = false;

  /** Enables smooth height/transform spring animation briefly during a snap release. */
  function triggerSnapTransition() {
    if (snapTimer) {
      clearTimeout(snapTimer);
    }
    isSnapping.value = true;
    snapTimer = setTimeout(() => {
      isSnapping.value = false;
      snapTimer = null;
    }, 300);
  }

  /** Resets sheet height back to the configured initial snap point. */
  function resetToInitialSnap() {
    if (snapTimer) {
      clearTimeout(snapTimer);
      snapTimer = null;
    }
    const snaps = sortedSnaps.value;
    const idx = Math.min(Math.max(options.initialSnap ?? 0, 0), snaps.length - 1);
    currentSnapIndex.value = idx;
    currentHeightVh.value = snaps[idx]!;
    dismissOffsetPx.value = 0;
    isDragging.value = false;
    isSnapping.value = false;
  }

  watch(
    options.isOpen,
    (open) => {
      if (open) {
        resetToInitialSnap();
      }
    },
    { immediate: true },
  );

  /** Starts tracking a touch or mouse drag gesture on the sheet grab handle. */
  function onHandlePointerDown(event: PointerEvent) {
    if (event.button !== 0 && event.pointerType === 'mouse') {
      return;
    }
    const target = event.currentTarget as HTMLElement | null;
    target?.setPointerCapture?.(event.pointerId);

    const vh = window.innerHeight || 800;
    isDragging.value = true;
    hasMoved = false;
    startY = event.clientY;
    lastY = event.clientY;
    lastTime = performance.now();
    velocityY = 0;
    startHeightPx = (currentHeightVh.value / 100) * vh;
    dismissOffsetPx.value = 0;
  }

  /** Updates sheet height or downward dismiss pull 1:1 with the pointer. */
  function onHandlePointerMove(event: PointerEvent) {
    if (!isDragging.value) {
      return;
    }

    const now = performance.now();
    const dt = Math.max(now - lastTime, 1);
    velocityY = (event.clientY - lastY) / dt;
    lastY = event.clientY;
    lastTime = now;

    const deltaY = event.clientY - startY;
    if (Math.abs(deltaY) > 4) {
      hasMoved = true;
    }

    const vh = window.innerHeight || 800;
    const snaps = sortedSnaps.value;
    const minPx = (snaps[0]! / 100) * vh;
    const maxPx = (snaps[snaps.length - 1]! / 100) * vh;
    const rawPx = startHeightPx - deltaY;

    if (rawPx < minPx) {
      currentHeightVh.value = snaps[0]!;
      dismissOffsetPx.value = Math.max(0, minPx - rawPx);
    } else {
      dismissOffsetPx.value = 0;
      const clampedPx = rawPx > maxPx ? maxPx + (rawPx - maxPx) * 0.2 : rawPx;
      currentHeightVh.value = Math.min(94, (clampedPx / vh) * 100);
    }
  }

  /** Snaps to the nearest or flicked snap point, or dismisses when dragged down far enough. */
  function onHandlePointerUp() {
    if (!isDragging.value) {
      return;
    }
    isDragging.value = false;

    const snaps = sortedSnaps.value;

    if (!hasMoved && snaps.length > 1) {
      triggerSnapTransition();
      const nextIdx = (currentSnapIndex.value + 1) % snaps.length;
      currentSnapIndex.value = nextIdx;
      currentHeightVh.value = snaps[nextIdx]!;
      dismissOffsetPx.value = 0;
      return;
    }

    const isFastFlickDown = velocityY > 0.65;
    const isFastFlickUp = velocityY < -0.65;

    if (
      dismissOffsetPx.value > 85 ||
      (isFastFlickDown && currentSnapIndex.value === 0 && dismissOffsetPx.value > 15)
    ) {
      dismissOffsetPx.value = 0;
      isSnapping.value = false;
      options.onClose();
      return;
    }

    triggerSnapTransition();
    dismissOffsetPx.value = 0;

    if (isFastFlickUp) {
      const nextIdx = Math.min(currentSnapIndex.value + 1, snaps.length - 1);
      currentSnapIndex.value = nextIdx;
      currentHeightVh.value = snaps[nextIdx]!;
      return;
    }

    if (isFastFlickDown) {
      const nextIdx = Math.max(currentSnapIndex.value - 1, 0);
      currentSnapIndex.value = nextIdx;
      currentHeightVh.value = snaps[nextIdx]!;
      return;
    }

    let closestIdx = 0;
    let minDiff = Number.POSITIVE_INFINITY;
    for (let i = 0; i < snaps.length; i++) {
      const diff = Math.abs(snaps[i]! - currentHeightVh.value);
      if (diff < minDiff) {
        minDiff = diff;
        closestIdx = i;
      }
    }
    currentSnapIndex.value = closestIdx;
    currentHeightVh.value = snaps[closestIdx]!;
  }

  onBeforeUnmount(() => {
    if (snapTimer) {
      clearTimeout(snapTimer);
    }
  });

  const sheetStyle = computed(() => ({
    height: `${currentHeightVh.value}dvh`,
    transform: dismissOffsetPx.value > 0 ? `translate3d(0, ${dismissOffsetPx.value}px, 0)` : undefined,
    transition: isDragging.value
      ? 'none'
      : isSnapping.value
        ? 'height 280ms cubic-bezier(0.22, 1, 0.36, 1), transform 280ms cubic-bezier(0.22, 1, 0.36, 1)'
        : undefined,
  }));

  return {
    isDragging,
    currentSnapIndex,
    sheetStyle,
    onHandlePointerDown,
    onHandlePointerMove,
    onHandlePointerUp,
  };
}
