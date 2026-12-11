<script setup lang="ts">
const { register, getDefaultRoute } = useAuth();
const toast = useToast();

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
    toast.success('Account created successfully');
    await navigateTo(getDefaultRoute());
  } catch (err: unknown) {
    const data = (err as { data?: { message?: string; errors?: string[] } })?.data;
    const message = data?.errors?.[0] ?? data?.message ?? 'Registration failed';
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
          <h1 class="text-2xl font-bold text-base-content">Create account</h1>
          <p class="text-sm text-base-content/70 mt-1">
            Join Kafe to pin and review coffee spots.
          </p>
        </div>

        <div v-if="errorMessage" class="alert alert-error text-sm py-2.5">
          <span>{{ errorMessage }}</span>
        </div>

        <form class="flex flex-col gap-3" @submit.prevent="handleSubmit">
          <FormInput
            v-model="name"
            label="Name"
            type="text"
            placeholder="Alice"
            required
          />
          <FormInput
            v-model="email"
            label="Email"
            type="email"
            placeholder="alice@example.com"
            required
          />
          <FormInput
            v-model="password"
            label="Password"
            type="password"
            placeholder="Minimum 8 characters"
            hint="At least 8 characters"
            required
          />

          <UiButton type="submit" block :loading="loading" class="mt-2">
            Create account
          </UiButton>
        </form>

        <p class="text-sm text-center text-base-content/70">
          Already have an account?
          <NuxtLink to="/login" class="link link-primary font-medium">
            Sign in
          </NuxtLink>
        </p>
      </div>
    </div>
  </main>
</template>
