<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    size?: 'xs' | 'sm' | 'md' | 'lg';
  }>(),
  {
    size: 'sm',
  },
);

const sizeClass = computed(() => {
  switch (props.size) {
    case 'xs':
      return 'h-3.5 w-3.5';
    case 'sm':
      return 'h-4 w-4';
    case 'md':
      return 'h-7 w-7';
    case 'lg':
      return 'h-10 w-10';
  }
});
</script>

<template>
  <img
    src="/images/favicon.ico"
    alt=""
    aria-hidden="true"
    :class="[
      'inline-block shrink-0 animate-pulse rounded-md object-contain select-none',
      sizeClass,
    ]"
  />
</template>
