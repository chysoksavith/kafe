<script setup lang="ts">
const { register, getDefaultRoute } = useAuth();
const toast = useToast();
const { t } = useI18n();

const name = ref('');
const email = ref('');
const password = ref('');
const errorMessage = ref('');
const loading = ref(false);

/** Registers a new account and redirects based on role permissions. */
async function handleSubmit() {
  errorMessage.value = '';
  loading.value = true;
  try {
    await register(name.value, email.value, password.value);
    toast.success(t('auth.accountCreatedSuccess'));
    await navigateTo(getDefaultRoute());
  } catch (err: unknown) {
    const data = (err as { data?: { message?: string; errors?: string[] } })?.data;
    const message = data?.errors?.[0] ?? data?.message ?? t('auth.registrationFailed');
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
            <h1 class="text-2xl font-bold text-base-content">{{ t('auth.createAccount') }}</h1>
            <p class="text-sm text-base-content/70 mt-1">
              {{ t('auth.createAccountSubtitle') }}
            </p>
          </div>
          <UiLanguageSwitcher />
        </div>

        <div v-if="errorMessage" class="alert alert-error text-sm py-2.5">
          <span>{{ errorMessage }}</span>
        </div>

        <form class="flex flex-col gap-3" @submit.prevent="handleSubmit">
          <FormInput
            v-model="name"
            :label="t('auth.name')"
            type="text"
            :placeholder="t('auth.namePlaceholder')"
            required
          />
          <FormInput
            v-model="email"
            :label="t('auth.email')"
            type="email"
            :placeholder="t('auth.registerEmailPlaceholder')"
            required
          />
          <FormInput
            v-model="password"
            :label="t('auth.password')"
            type="password"
            :placeholder="t('auth.passwordMinPlaceholder')"
            :hint="t('auth.passwordMinHint')"
            required
          />

          <UiButton type="submit" block :loading="loading" class="mt-2">
            {{ t('auth.createAccount') }}
          </UiButton>
        </form>

        <p class="text-sm text-center text-base-content/70">
          {{ t('auth.alreadyHaveAccount') }}
          <NuxtLink to="/login" class="link link-primary font-medium">
            {{ t('auth.signIn') }}
          </NuxtLink>
        </p>
      </div>
    </div>
  </main>
</template>
