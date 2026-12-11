<script setup lang="ts">
const { login, getDefaultRoute } = useAuth();
const toast = useToast();
const { t } = useI18n();

const email = ref('');
const password = ref('');
const errorMessage = ref('');
const loading = ref(false);

/** Submits login credentials and redirects based on role permissions. */
async function handleSubmit() {
  errorMessage.value = '';
  loading.value = true;
  try {
    await login(email.value, password.value);
    toast.success(t('auth.signedInSuccess'));
    await navigateTo(getDefaultRoute());
  } catch (err: unknown) {
    const data = (err as { data?: { message?: string } })?.data;
    const message = data?.message ?? t('auth.invalidCredentials');
    errorMessage.value = message;
    toast.error(message);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <main class="min-h-screen bg-base-200 flex items-center justify-center p-4">
    <div class="card w-full max-w-md bg-base-100 shadow-sm border border-base-300">
      <div class="card-body gap-4">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h1 class="text-2xl font-bold text-base-content">{{ t('auth.signInTitle') }}</h1>
            <p class="text-sm text-base-content/70 mt-1">
              {{ t('auth.signInSubtitle') }}
            </p>
          </div>
          <UiLanguageSwitcher />
        </div>

        <div v-if="errorMessage" class="alert alert-error text-sm py-2.5">
          <span>{{ errorMessage }}</span>
        </div>

        <form class="flex flex-col gap-3" @submit.prevent="handleSubmit">
          <FormInput
            v-model="email"
            :label="t('auth.email')"
            type="email"
            :placeholder="t('auth.emailPlaceholder')"
            required
          />
          <FormInput
            v-model="password"
            :label="t('auth.password')"
            type="password"
            placeholder="••••••••"
            required
          />

          <UiButton type="submit" block :loading="loading" class="mt-2">
            {{ t('auth.signIn') }}
          </UiButton>
        </form>

        <p class="text-sm text-center text-base-content/70">
          {{ t('auth.noAccount') }}
          <NuxtLink to="/register" class="link link-primary font-medium">
            {{ t('auth.createOne') }}
          </NuxtLink>
        </p>
      </div>
    </div>
  </main>
</template>
