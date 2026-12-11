<script setup lang="ts">
import type { ToastType } from '~/composables/useToast';

const { toasts, dismiss } = useToast();

const alertClassMap: Record<ToastType, string> = {
  success: 'alert-success',
  error: 'alert-error',
  info: 'alert-info',
  warning: 'alert-warning',
};
</script>

<template>
  <div class="toast toast-top toast-end z-50 p-4">
    <div
      v-for="item in toasts"
      :key="item.id"
      class="alert shadow-lg text-sm py-2.5 px-4 flex items-center justify-between gap-3 max-w-sm"
      :class="alertClassMap[item.type]"
      role="status"
    >
      <span>{{ item.message }}</span>
      <button
        type="button"
        class="btn btn-ghost btn-xs btn-circle"
        aria-label="Dismiss notification"
        @click="dismiss(item.id)"
      >
        ✕
      </button>
    </div>
  </div>
</template>
