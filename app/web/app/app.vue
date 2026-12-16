<script setup lang="ts">
const { locale } = useI18n();
const config = useRuntimeConfig();

useHead({
  htmlAttrs: {
    lang: locale,
  },
});
</script>

<template>
  <NuxtRouteAnnouncer />
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
  <UiToastContainer />
  <UiQueryDebugBar v-if="config.public.queryDebug" />
</template>
