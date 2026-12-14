<script setup lang="ts">
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  type ChartData,
  type ChartOptions,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'vue-chartjs';

ChartJS.register(
  ArcElement,
  BarElement,
  CategoryScale,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
);

const props = withDefaults(
  defineProps<{
    type: 'line' | 'bar' | 'doughnut';
    data: ChartData<'line' | 'bar' | 'doughnut'>;
    options?: ChartOptions<'line' | 'bar' | 'doughnut'>;
    heightClass?: string;
  }>(),
  {
    options: () => ({}),
    heightClass: 'h-56',
  },
);

const mergedOptions = computed<ChartOptions<any>>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  ...props.options,
}));

const chartComponent = computed(() => {
  if (props.type === 'bar') {
    return Bar;
  }
  if (props.type === 'doughnut') {
    return Doughnut;
  }
  return Line;
});
</script>

<template>
  <ClientOnly>
    <div :class="heightClass" class="relative w-full">
      <component :is="chartComponent" :data="data as any" :options="mergedOptions" />
    </div>
    <template #fallback>
      <div :class="heightClass" class="w-full rounded-xl bg-base-200/50 animate-pulse" />
    </template>
  </ClientOnly>
</template>
