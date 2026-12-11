<script setup lang="ts">
export interface StatTrend {
  value: string;
  direction: 'up' | 'down' | 'neutral';
  label?: string;
}

withDefaults(
  defineProps<{
    title: string;
    value: string | number;
    subtitle?: string;
    icon?: string;
    iconBgClass?: string;
    trend?: StatTrend;
    to?: string;
    actionLabel?: string;
    loading?: boolean;
  }>(),
  {
    subtitle: undefined,
    icon: undefined,
    iconBgClass: 'bg-primary/10 text-primary',
    trend: undefined,
    to: undefined,
    actionLabel: undefined,
    loading: false,
  },
);

const trendBadgeClass: Record<StatTrend['direction'], string> = {
  up: 'text-success bg-success/10',
  down: 'text-error bg-error/10',
  neutral: 'text-base-content/70 bg-base-200',
};

const trendIconClass: Record<StatTrend['direction'], string> = {
  up: 'fa-solid fa-arrow-trend-up',
  down: 'fa-solid fa-arrow-trend-down',
  neutral: 'fa-solid fa-minus',
};
</script>

<template>
  <div class="bg-base-100 rounded-2xl border border-base-300/80 shadow-xs p-5 flex flex-col justify-between gap-4 transition-shadow hover:shadow-sm">
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0 flex-1">
        <p class="text-xs font-semibold uppercase tracking-wider text-base-content/55 truncate">
          {{ title }}
        </p>
        <div v-if="loading" class="skeleton h-8 w-24 mt-2" />
        <p v-else class="text-3xl font-bold tracking-tight text-base-content mt-1.5 truncate">
          {{ value }}
        </p>
      </div>

      <span
        v-if="icon"
        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
        :class="iconBgClass"
      >
        <i :class="icon" class="text-base" />
      </span>
    </div>

    <div
      v-if="trend || subtitle || (to && actionLabel) || $slots.footer"
      class="flex items-center justify-between gap-2 pt-2 border-t border-base-200 text-xs"
    >
      <div class="flex items-center gap-2 min-w-0">
        <span
          v-if="trend"
          class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium shrink-0"
          :class="trendBadgeClass[trend.direction]"
        >
          <i :class="trendIconClass[trend.direction]" class="text-[10px]" />
          <span>{{ trend.value }}</span>
        </span>
        <span v-if="trend?.label || subtitle" class="text-base-content/60 truncate">
          {{ trend?.label ?? subtitle }}
        </span>
      </div>

      <slot name="footer">
        <NuxtLink
          v-if="to && actionLabel"
          :to="to"
          class="inline-flex items-center gap-1 font-medium text-primary hover:underline shrink-0"
        >
          <span>{{ actionLabel }}</span>
          <i class="fa-solid fa-arrow-right text-[10px]" />
        </NuxtLink>
      </slot>
    </div>
  </div>
</template>
