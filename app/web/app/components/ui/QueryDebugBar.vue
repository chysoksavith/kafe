<script setup lang="ts">
const isDev = import.meta.dev;
const isOpen = ref(false);
const { entries, clear } = useQueryDebug();

const totals = computed(() => {
  let queries = 0;
  let duplicates = 0;
  let dbMs = 0;
  for (const item of entries.value) {
    queries += item.queries;
    duplicates += item.duplicates;
    dbMs += item.dbMs;
  }
  return {
    queries,
    duplicates,
    dbMs: Math.round(dbMs * 10) / 10,
  };
});
</script>

<template>
  <ClientOnly>
    <div
      v-if="isDev && entries.length > 0"
      class="fixed bottom-3 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2"
    >
      <!-- Expanded Request Query Log -->
      <div
        v-if="isOpen"
        class="w-[min(92vw,34rem)] overflow-hidden rounded-2xl border border-base-300 bg-base-100/95 shadow-2xl backdrop-blur-md"
      >
        <div class="flex items-center justify-between border-b border-base-200 px-3 py-2 text-xs">
          <span class="font-semibold text-base-content">
            SQL Profiler ({{ entries.length }} requests)
          </span>
          <div class="flex items-center gap-1">
            <button
              type="button"
              class="btn btn-ghost btn-xs text-base-content/60"
              @click="clear"
            >
              Clear
            </button>
            <button
              type="button"
              class="btn btn-ghost btn-xs btn-circle text-base-content/60"
              @click="isOpen = false"
            >
              <i class="fa-solid fa-xmark text-xs" />
            </button>
          </div>
        </div>

        <div class="scrollbar-thin max-h-56 divide-y divide-base-200 overflow-y-auto text-[11px]">
          <div
            v-for="item in entries"
            :key="item.id"
            class="flex items-center justify-between gap-2 px-3 py-1.5"
          >
            <div class="flex min-w-0 items-center gap-1.5">
              <span class="badge badge-xs font-mono font-semibold">{{ item.method }}</span>
              <span class="truncate font-mono text-base-content/80">{{ item.path }}</span>
            </div>
            <div class="flex shrink-0 items-center gap-2 tabular-nums">
              <span class="font-semibold text-base-content">{{ item.queries }} SQL</span>
              <span
                v-if="item.duplicates > 0"
                class="rounded bg-warning/20 px-1.5 py-0.5 font-semibold text-warning-content"
              >
                {{ item.duplicates }} dup
              </span>
              <span class="text-base-content/55">{{ item.dbMs }}ms</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Compact Floating Pill -->
      <button
        type="button"
        class="flex items-center gap-2 rounded-full border border-base-300/90 bg-base-100/95 px-3 py-1 text-[11px] font-medium shadow-lg backdrop-blur-md transition hover:border-primary/50 cursor-pointer"
        @click="isOpen = !isOpen"
      >
        <i class="fa-solid fa-database text-[10px] text-primary" />
        <span class="tabular-nums font-semibold text-base-content">{{ totals.queries }} SQL</span>
        <span
          v-if="totals.duplicates > 0"
          class="rounded-full bg-warning/20 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-warning-content"
        >
          {{ totals.duplicates }} dup
        </span>
        <span class="tabular-nums text-base-content/60">{{ totals.dbMs }}ms</span>
      </button>
    </div>
  </ClientOnly>
</template>
