<script setup lang="ts">
const { token, user, isAdmin, fetchMe, logout } = useAuth();
const toast = useToast();
const { t } = useI18n();

const initials = computed(() => {
  const name = user.value?.name?.trim() || user.value?.email || 'U';
  return name.slice(0, 2).toUpperCase();
});

onMounted(async () => {
  if (!token.value) {
    await navigateTo('/login');
    return;
  }
  if (!user.value) {
    await fetchMe();
  }
  if (!user.value) {
    await navigateTo('/login');
  }
});

/** Signs out and redirects to the login page. */
async function handleLogout() {
  logout();
  toast.info(t('auth.signedOut'));
  await navigateTo('/login');
}
</script>

<template>
  <div class="min-h-screen bg-base-200/70 flex flex-col">
    <!-- Top Header -->
    <header class="navbar h-16 min-h-16 bg-base-100 border-b border-base-300 px-4 lg:px-6 sticky top-0 z-20">
      <div class="flex-1 flex items-center gap-2.5">
        <NuxtLink to="/" class="flex items-center gap-2.5">
          <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-base-200/70 p-1">
            <img src="/images/favicon.ico" :alt="t('brand.name')" class="h-full w-full rounded-md object-contain" />
          </span>
          <span class="font-bold text-base-content">{{ t('brand.name') }}</span>
        </NuxtLink>
      </div>

      <div class="flex-none flex items-center gap-2">
        <UiLanguageSwitcher />
        <UiButton to="/" variant="ghost" size="sm">
          <i class="fa-solid fa-map-location-dot text-xs" />
          <span class="hidden sm:inline">{{ t('common.backToMap') }}</span>
        </UiButton>
        <UiButton v-if="isAdmin" to="/admin" variant="outline" size="sm">
          <i class="fa-solid fa-gauge-high text-xs" />
          <span class="hidden sm:inline">{{ t('auth.admin') }}</span>
        </UiButton>
        <AuthUserMenu />
      </div>
    </header>

    <!-- Main Profile Content -->
    <main class="flex-1 px-4 py-8 lg:py-12">
      <div class="max-w-2xl mx-auto flex flex-col gap-6">
        <div>
          <h1 class="text-2xl font-bold text-base-content">{{ t('auth.profile') }}</h1>
          <p class="text-sm text-base-content/65 mt-0.5">
            {{ t('auth.profileSubtitle') }}
          </p>
        </div>

        <section
          v-if="user"
          class="bg-base-100 rounded-2xl border border-base-300/80 shadow-xs overflow-hidden"
        >
          <!-- Profile Identity Banner -->
          <div class="p-6 flex items-center gap-4 border-b border-base-200 bg-base-200/30">
            <div class="avatar placeholder shrink-0">
              <div v-if="user.avatarUrl" class="w-16 rounded-full ring-2 ring-base-300">
                <img :src="user.avatarUrl" :alt="user.name" />
              </div>
              <div
                v-else
                class="w-16 rounded-full bg-primary text-primary-content text-xl font-bold flex items-center justify-center"
              >
                <span>{{ initials }}</span>
              </div>
            </div>

            <div class="min-w-0">
              <h2 class="text-xl font-bold text-base-content truncate">{{ user.name }}</h2>
              <p class="text-sm text-base-content/65 truncate">{{ user.email }}</p>
            </div>
          </div>

          <!-- Account Details List -->
          <dl class="divide-y divide-base-200 px-6">
            <div class="py-4 flex items-center justify-between gap-4">
              <dt class="text-sm text-base-content/65">{{ t('auth.fullName') }}</dt>
              <dd class="text-sm font-medium text-base-content">{{ user.name }}</dd>
            </div>

            <div class="py-4 flex items-center justify-between gap-4">
              <dt class="text-sm text-base-content/65">{{ t('auth.emailAddress') }}</dt>
              <dd class="text-sm font-medium text-base-content">{{ user.email }}</dd>
            </div>
          </dl>

          <!-- Footer Actions -->
          <div class="px-6 py-4 bg-base-200/30 border-t border-base-200 flex items-center justify-between gap-3">
            <UiButton to="/" variant="ghost" size="sm">
              <i class="fa-solid fa-arrow-left text-xs" />
              <span>{{ t('common.backToMap') }}</span>
            </UiButton>
            <UiButton variant="error" outline size="sm" @click="handleLogout">
              <i class="fa-solid fa-right-from-bracket text-xs" />
              <span>{{ t('auth.signOut') }}</span>
            </UiButton>
          </div>
        </section>
      </div>
    </main>
  </div>
</template>
