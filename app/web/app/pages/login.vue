<script setup lang="ts">
const { login, getDefaultRoute } = useAuth();
const toast = useToast();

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
    toast.success('Signed in successfully');
    await navigateTo(getDefaultRoute());
  } catch (err: unknown) {
    const data = (err as { data?: { message?: string } })?.data;
    const message = data?.message ?? 'Invalid email or password';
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
        <div>
          <h1 class="text-2xl font-bold text-base-content">Sign in to Kafe</h1>
          <p class="text-sm text-base-content/70 mt-1">
            Discover and pin the best coffee spots.
          </p>
        </div>

        <div v-if="errorMessage" class="alert alert-error text-sm py-2.5">
          <span>{{ errorMessage }}</span>
        </div>

        <form class="flex flex-col gap-3" @submit.prevent="handleSubmit">
          <FormInput
            v-model="email"
            label="Email"
            type="email"
            placeholder="you@example.com"
            required
          />
          <FormInput
            v-model="password"
            label="Password"
            type="password"
            placeholder="••••••••"
            required
          />

          <UiButton type="submit" block :loading="loading" class="mt-2">
            Sign in
          </UiButton>
        </form>

        <p class="text-sm text-center text-base-content/70">
          Don't have an account?
          <NuxtLink to="/register" class="link link-primary font-medium">
            Create one
          </NuxtLink>
        </p>
      </div>
    </div>
  </main>
</template>
